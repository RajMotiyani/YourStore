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
    defaultModels: ["gemini-3.8-flash", "gemini-3.8-flash-lite"],
  },
  {
    name: "groq",
    keyEnv: "GROQ_API_KEY",
    modelsEnv: "GROQ_MODELS",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModels: ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "openai/gpt-oss-20b"], // each model has its own rate limit
  },
  {
    name: "cerebras",
    keyEnv: "CEREBRAS_API_KEY",
    modelsEnv: "CEREBRAS_MODELS",
    baseUrl: "https://api.cerebras.ai/v1",
    defaultModels: ["gpt-oss-120b", "llama-3.3-70b", "qwen-3-235b-a22b-instruct-2507"],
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

function targets(): Target[] {
  const list: Target[] = [];
  for (const p of PROVIDERS) {
    const apiKey = process.env[p.keyEnv];
    if (!apiKey) continue;
    // Old single-model setting (GEMINI_MODEL / GROQ_MODEL) still works and goes first.
    const legacy = process.env[p.keyEnv.replace("_API_KEY", "_MODEL")];
    const fromEnv = process.env[p.modelsEnv]?.split(",").map((m) => m.trim()).filter(Boolean);
    const models = [...new Set([...(legacy ? [legacy] : []), ...(fromEnv?.length ? fromEnv : p.defaultModels)])];
    for (const model of models)
      list.push({ provider: p.name, model, baseUrl: p.baseUrl, apiKey, headers: p.extraHeaders ?? {} });
  }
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

function coolDown(t: Target, status: number, waitMs: number | null = null) {
  let ms: number;
  if (status === 404 || status === 400) ms = 30 * 60_000; // retired model / unsupported request
  else if (status === 401 || status === 403) ms = 10 * 60_000; // bad key
  else ms = Math.min(waitMs ?? 20_000, 60_000); // busy: what the provider asked, max 1 min
  coolUntil.set(keyOf(t), Date.now() + ms);
}

const TIMEOUT_MS = 25_000;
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
      coolDown(t, res.status, retryAfterMs(res, body));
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
  const all = targets();
  const errors: string[] = [];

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
