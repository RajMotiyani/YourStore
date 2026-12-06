export type Msg = { id: string; role: string; body: string; created_at: string; image_url?: string | null; options?: string[] | null; typing?: boolean };

/** Show WhatsApp-style *bold* and clickable links, like the customer sees them. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+|\/shop\/[0-9a-f-]{36}[^\s]*|\*[^*\n]+\*)/g);
  return (
    <>
      {parts.map((t, i) =>
        /^(https?:\/\/|\/shop\/)/.test(t) ? (
          <a key={i} href={t} target="_blank" rel="noreferrer">{t}</a>
        ) : /^\*[^*\n]+\*$/.test(t) ? (
          <b key={i}>{t.slice(1, -1)}</b>
        ) : (
          t
        )
      )}
    </>
  );
}

const WHO: Record<string, string> = { customer: "Customer", bot: "Bot", owner: "You" };

export function Messages({ messages }: { messages: Msg[] }) {
  if (messages.length === 0) return <div className="chat"><p className="muted">No messages yet.</p></div>;
  return (
    <div className="chat">
      {messages.map((m) => (
        <div key={m.id} className={`bubble ${m.role}`} style={m.typing ? { fontStyle: "italic", opacity: 0.7 } : undefined}>
          <div className="who">
            {WHO[m.role] ?? m.role} · {new Date(m.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}
          </div>
          {m.image_url && (
            <img src={m.image_url} alt="" style={{ display: "block", maxWidth: 220, borderRadius: 8, marginBottom: 4 }} />
          )}
          <Rich text={m.body} />
        </div>
      ))}
    </div>
  );
}
