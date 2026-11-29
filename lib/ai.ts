import "server-only";

// Talks to any OpenAI-compatible chat API. Gemini and Groq both offer one on
// their free tiers, so we try Gemini first and fall back to Groq.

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

type Provider = { name: string; baseUrl: string; apiKey: string; model: string };

function providers(): Provider[] {
  const list: Provider[] = [];
  if (process.env.GEMINI_API_KEY)
    list.push({
      name: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
    });
  if (process.env.GROQ_API_KEY)
    list.push({
      name: "groq",
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
    });
  if (list.length === 0) throw new Error("No AI key set. Add GEMINI_API_KEY or GROQ_API_KEY.");
  return list;
}

export async function chat(messages: ChatMessage[], tools: ToolDef[]) {
  let lastError: unknown;
  for (const p of providers()) {
    try {
      const res = await fetch(`${p.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${p.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: p.model, messages, tools, tool_choice: "auto", temperature: 0.3 }),
      });
      if (!res.ok) throw new Error(`${p.name} ${res.status}: ${(await res.text()).slice(0, 500)}`);
      const data = await res.json();
      const msg = data?.choices?.[0]?.message;
      if (!msg) throw new Error(`${p.name}: empty response`);
      return {
        content: (msg.content as string | null) ?? null,
        tool_calls: (msg.tool_calls as ToolCall[] | undefined) ?? [],
      };
    } catch (e) {
      console.error("[ai] provider failed:", e);
      lastError = e;
    }
  }
  throw lastError;
}
