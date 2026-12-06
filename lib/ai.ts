import "server-only";

// Talks to any OpenAI-compatible chat API. Several providers offer free tiers
// with this format, so we keep a chain of (provider, model) pairs and try them
// in order. A model that is busy (rate limited), down, slow or retired is
// skipped for a while and the next one answers instead.
//
// Add a provider by setting its API key in .env.local. Change or reorder its
// models with the matching *_MODELS variable (comma-separated).

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export type ToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
  /** Gemini 3 "thought signature"; must be sent back with the call. */
  extra_content?: { google?: { thought_signature?: string } };
};

/**
 * Gemini 3 rejects a tool call in the history that has no thought signature
 * (for example one made by Groq a moment earlier). Google's documented
 * placeholder tells it to accept such calls. Other providers get the calls
 * without Gemini's extra field.
 */
const SKIP_SIGNATURE = "skip_thought_signature_validator";
export function forProvider(provider: string, messages: ChatMessage[]): ChatMessage[] {
  return messages.map((m) => {
    if (m.role !== "assistant" || !m.tool_calls?.length) return m;
    if (provider !== "gemini") {
      return { ...m, tool_calls: m.tool_calls.map(({ extra_content: _drop, ...c }) => c) };
    }
    if (m.tool_calls.some((c) => c.extra_content?.google?.thought_signature)) return m;
    return {
      ...m,
      tool_calls: m.tool_calls.map((c, i) => (i === 0 ? { ...c, extra_content: { google: { thought_signature: SKIP_SIGNATURE } } } : c)),
    };
  });
}

export type ToolDef = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

type ProviderDef = {
  name: string;
  keyEnv: string;
  modelsEnv: string;
  baseUrl: string;
  defaultModels: string[];
  extraHeaders?: Record<string, string>;
};

// Order = preference. Defaults are free-tier models that support tool calling at
// the time of writing; providers rename models often, so override with *_MODELS.
const PROVIDERS: ProviderDef[] = [
  {
    name: "gemini",
    keyEnv: "GEMINI_API_KEY",
    modelsEnv: "GEMINI_MODELS",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModels: ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.8-flash-lite"],
  },
  {
    name: "groq",
    keyEnv: "GROQ_API_KEY",
    modelsEnv: "GROQ_MODELS",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModels: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"], // each model has its own rate limit
  },
  {
    name: "cerebras",
    keyEnv: "CEREBRAS_API_KEY",
    modelsEnv: "CEREBRAS_MODELS",
    baseUrl: "https://api.cerebras.ai/v1",
    defaultModels: ["gpt-oss-120b", "llama-3.3-70b", "qwen-3-235b-a22b-instruct-2507"],
  },
  {
    // Cloudflare Workers AI: free 10,000 "neurons" a day (no card). Needs CLOUDFLARE_ACCOUNT_ID too.
    name: "cloudflare",
    keyEnv: "CLOUDFLARE_API_TOKEN",
    modelsEnv: "CLOUDFLARE_MODELS",
    baseUrl: `https://api.cloudflare.com/client/v4/accounts/${(process.env.CLOUDFLARE_ACCOUNT_ID || "").trim()}/ai/v1`,
    defaultModels: ["@cf/openai/gpt-oss-120b", "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/openai/gpt-oss-20b"],
  },
  {
    name: "mistral",
    keyEnv: "MISTRAL_API_KEY",
    modelsEnv: "MISTRAL_MODELS",
    baseUrl: "https://api.mistral.ai/v1",
    defaultModels: ["mistral-small-latest"],
  },
  {
    name: "openrouter",
    keyEnv: "OPENROUTER_API_KEY",
    modelsEnv: "OPENROUTER_MODELS",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModels: ["meta-llama/llama-3.3-70b-instruct:free", "openai/gpt-oss-20b:free"],
    extraHeaders: { "X-Title": "DukaanBot" },
  },
];

type Target = { provider: string; model: string; baseUrl: string; apiKey: string; headers: Record<string, string> };

// ---- every free model each provider offers right now (asked from the provider, cached) ----
// Providers add and retire models often. We ask their /models list and use every
// chat model that fits, so when one is busy or out of its free quota the next one answers.
const DISCOVER_TTL_MS = 6 * 3600_000;
const discovered = new Map<string, { at: number; models: string[] }>();

const PICK: Record<string, { keep: RegExp; skip: RegExp; rank: (id: string) => number }> = {
  gemini: {
    keep: /^(gemini-\d[\d.]*-flash(-lite)?(-preview)?(-\d{2}-\d{4}|-\d{2}-\d{2})?|gemma-\d[\w.-]*)$/,
    skip: /image|tts|audio|live|embed|thinking|exp|native|robotics|computer|nano/,
    // Best first: newest Flash, then Flash-Lite (higher free limits), then Gemma (highest limits).
    rank: (id) => (id.startsWith("gemma") ? 300 : id.includes("lite") ? 200 : 100) - parseFloat(id.split("-")[1] || "0"),
  },
  groq: {
    keep: /./,
    skip: /whisper|guard|allam|tts|playai|orpheus|compound|distil|prompt|embed|vision|saba/,
    rank: (id) => (/gpt-oss-120b/.test(id) ? 0 : /qwen|llama-3\.3|llama-4|kimi/.test(id) ? 10 : /gpt-oss-20b/.test(id) ? 20 : 30),
  },
  cerebras: {
    keep: /./,
    skip: /embed|vision|whisper|guard/,
    rank: (id) => (/gpt-oss-120b/.test(id) ? 0 : /qwen|glm|llama-3\.3|llama-4/.test(id) ? 10 : 20),
  },
};

async function discoverModels(p: ProviderDef, apiKey: string): Promise<string[]> {
  const pick = PICK[p.name];
  if (!pick) return [];
  const hit = discovered.get(p.name);
  if (hit && Date.now() - hit.at < DISCOVER_TTL_MS) return hit.models;
  try {
    const res = await fetch(`${p.baseUrl}/models`, { headers: { Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(3000) });
    if (!res.ok) throw new Error(String(res.status));
    const j = (await res.json()) as { data?: { id?: string }[] };
    const ids = (j.data ?? [])
      .map((m) => String(m.id ?? "").replace(/^models\//, ""))
      .filter((id) => id && pick.keep.test(id) && !pick.skip.test(id))
      .sort((a, b) => pick.rank(a) - pick.rank(b));
    discovered.set(p.name, { at: Date.now(), models: ids });
    return ids;
  } catch (e) {
    console.warn(`[ai] could not list ${p.name} models:`, (e as Error).message);
    discovered.set(p.name, { at: Date.now() - DISCOVER_TTL_MS + 10 * 60_000, models: [] }); // retry in 10 min
    return [];
  }
}

async function targets(): Promise<Target[]> {
  const list: Target[] = [];
  const keyed = PROVIDERS.filter((p) => process.env[p.keyEnv]);
  const found = await Promise.all(keyed.map((p) => discoverModels(p, process.env[p.keyEnv]!)));
  keyed.forEach((p, i) => {
    const apiKey = process.env[p.keyEnv]!;
    // Old single-model setting (GEMINI_MODEL / GROQ_MODEL) still works and goes first.
    const legacy = process.env[p.keyEnv.replace("_API_KEY", "_MODEL")];
    const fromEnv = process.env[p.modelsEnv]?.split(",").map((m) => m.trim()).filter(Boolean);
    // Your list (or our defaults) first, then every other free model the provider offers today.
    const models = [...new Set([...(legacy ? [legacy] : []), ...(fromEnv?.length ? fromEnv : p.defaultModels), ...found[i]])];
    for (const model of models)
      list.push({ provider: p.name, model, baseUrl: p.baseUrl, apiKey, headers: p.extraHeaders ?? {} });
  });
  if (list.length === 0) throw new Error("No AI key set. Add at least GEMINI_API_KEY or GROQ_API_KEY to .env.local.");
  return list;
}

// ---- cool-down: remember which models failed recently (per server instance) ----
const coolUntil = new Map<string, number>();
const keyOf = (t: Target) => `${t.provider}/${t.model}`;

/** Seconds the provider asked us to wait (Retry-After header or "try again in 2.4s"). */
function retryAfterMs(res: Response | null, body: string): number | null {
  const h = res?.headers.get("retry-after");
  if (h && !isNaN(Number(h))) return Number(h) * 1000;
  const m = body.match(/try again in ([\d.]+)\s*(ms|s)/i);
  if (m) return Number(m[1]) * (m[2].toLowerCase() === "ms" ? 1 : 1000);
  return null;
}

function coolDown(t: Target, status: number, waitMs: number | null = null, body = "") {
  let ms: number;
  // Out of today's free quota: don't keep trying this model for a while.
  if (status === 429 && /per ?day|PerDay|RPD|TPD|daily/i.test(body)) ms = 60 * 60_000;
  else if (status === 404 || status === 400) ms = 30 * 60_000; // retired model / unsupported request
  else if (status === 401 || status === 403) ms = 10 * 60_000; // bad key
  else ms = Math.min(waitMs ?? 20_000, 60_000); // busy: what the provider asked, max 1 min
  coolUntil.set(keyOf(t), Date.now() + ms);
}

const TIMEOUT_MS = 12_000; // a slow model is skipped quickly; the next one usually answers in 1-3s
const MAX_WAIT_MS = 8_000; // if everything is busy, wait at most this long for the first one to free up

type Attempt = { ok: true; content: string | null; tool_calls: ToolCall[]; model: string } | { ok: false; error: string };

async function tryTarget(t: Target, messages: ChatMessage[], tools: ToolDef[]): Promise<Attempt> {
  let res: Response | null = null;
  try {
    res = await fetch(`${t.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${t.apiKey}`, "Content-Type": "application/json", ...t.headers },
      body: JSON.stringify({ model: t.model, messages: forProvider(t.provider, messages), tools, tool_choice: "auto", temperature: 0.3 }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      const body = await res.text();
      coolDown(t, res.status, retryAfterMs(res, body), body);
      return { ok: false, error: `${res.status}: ${body.slice(0, 200)}` };
    }
    const data = await res.json();
    const msg = data?.choices?.[0]?.message;
    if (!msg || (!msg.content && !msg.tool_calls?.length)) {
      coolDown(t, 503);
      return { ok: false, error: "empty response" };
    }
    return {
      ok: true,
      content: (msg.content as string | null) ?? null,
      tool_calls: ((msg.tool_calls as ToolCall[] | undefined) ?? []).map((c, i) => ({
        ...c,
        id: c.id || `call_${Date.now()}_${i}`,
        type: "function" as const,
      })),
      model: keyOf(t),
    };
  } catch (e) {
    coolDown(t, 503); // timeout or network error
    return { ok: false, error: (e as Error).name === "TimeoutError" ? "timed out" : (e as Error).message };
  }
}

export async function chat(messages: ChatMessage[], tools: ToolDef[]) {
  const all = await targets();
  const errors: string[] = [];
  const started = Date.now();

  // Up to 3 passes over the ready models, waiting briefly in between if all are busy.
  for (let pass = 0, waits = 0; pass < 3 && waits < 3; ) {
    const now = Date.now();
    const ready = all.filter((t) => (coolUntil.get(keyOf(t)) ?? 0) <= now);

    if (ready.length === 0) {
      // Everyone is busy. If one frees up soon (e.g. Groq "try again in 2.4s"), wait for it.
      const soonest = Math.min(...all.map((t) => coolUntil.get(keyOf(t)) ?? now));
      const wait = soonest - now;
      if (wait > MAX_WAIT_MS) break;
      await new Promise((r) => setTimeout(r, Math.max(wait, 200)));
      waits++;
      continue;
    }
    pass++;

    for (const t of ready) {
      if (Date.now() - started > 30_000) break; // keep the whole reply well inside Vercel's time limit
      const r = await tryTarget(t, messages, tools);
      if (r.ok) {
        if (errors.length) console.warn(`[ai] answered by ${r.model} after: ${errors.join(" | ")}`);
        return { content: r.content, tool_calls: r.tool_calls, model: r.model };
      }
      errors.push(`${keyOf(t)} ${r.error}`);
      console.error(`[ai] ${keyOf(t)} failed: ${r.error}`);
    }
  }
  throw new Error(`All AI models are busy or failed. ${errors.join(" | ")}`);
}
