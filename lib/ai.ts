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
};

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
    defaultModels: ["llama-3.3-70b-versatile", "openai/gpt-oss-120b"],
  },
  {
    name: "cerebras",
    keyEnv: "CEREBRAS_API_KEY",
    modelsEnv: "CEREBRAS_MODELS",
    baseUrl: "https://api.cerebras.ai/v1",
    defaultModels: ["gpt-oss-120b", "llama-3.3-70b"],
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

function coolDown(t: Target, status: number) {
  // Busy (429) or server trouble: rest 60 s. Retired/unknown model (404) or bad
  // request for this model (400): skip for 30 min. Bad key (401/403): 10 min.
  const ms = status === 404 || status === 400 ? 30 * 60_000 : status === 401 || status === 403 ? 10 * 60_000 : 60_000;
  coolUntil.set(keyOf(t), Date.now() + ms);
}

const TIMEOUT_MS = 25_000;

export async function chat(messages: ChatMessage[], tools: ToolDef[]) {
  const all = targets();
  const now = Date.now();
  // Try rested models first; if every model is cooling down, try them all anyway.
  const ready = all.filter((t) => (coolUntil.get(keyOf(t)) ?? 0) <= now);
  const order = ready.length ? ready : all;

  const errors: string[] = [];
  for (const t of order) {
    try {
      const res = await fetch(`${t.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${t.apiKey}`, "Content-Type": "application/json", ...t.headers },
        body: JSON.stringify({ model: t.model, messages, tools, tool_choice: "auto", temperature: 0.3 }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) {
        coolDown(t, res.status);
        throw new Error(`${res.status}: ${(await res.text()).slice(0, 300)}`);
      }
      const data = await res.json();
      const msg = data?.choices?.[0]?.message;
      if (!msg || (!msg.content && !msg.tool_calls?.length)) {
        coolDown(t, 503);
        throw new Error("empty response");
      }
      if (errors.length) console.warn(`[ai] answered by ${keyOf(t)} after: ${errors.join(" | ")}`);
      return {
        content: (msg.content as string | null) ?? null,
        tool_calls: ((msg.tool_calls as ToolCall[] | undefined) ?? []).map((c, i) => ({
          ...c,
          id: c.id || `call_${Date.now()}_${i}`,
          type: "function" as const,
        })),
        model: keyOf(t),
      };
    } catch (e) {
      const err = e as Error;
      if (err.name === "TimeoutError" || err.name === "AbortError") coolDown(t, 503);
      else if (!/^\d{3}:/.test(err.message)) coolDown(t, 503); // network error
      errors.push(`${keyOf(t)} ${err.message}`);
      console.error(`[ai] ${keyOf(t)} failed: ${err.message}`);
    }
  }
  throw new Error(`All AI models failed. ${errors.join(" | ")}`);
}
