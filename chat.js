const { SYSTEM_PROMPT } = require("./prompt");

const MODEL = process.env.MODEL || "claude-sonnet-5-5";
const MAX_CHARS = 1500;      // per message
const MAX_MESSAGES = 12;     // history sent
const DAILY_LIMIT = 60;      // per IP, best effort (resets when the function restarts)
const hits = new Map();

const json = (status, body) => ({
  statusCode: status,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body)
});

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed." });

  const invite = process.env.INVITE_CODE;
  const key = process.env.ANTHROPIC_API_KEY;
  if (!invite || !key) return json(500, { error: "Server not configured yet." });
  if ((event.headers["x-invite-code"] || "") !== invite) return json(401, { error: "Bad access code." });

  const ip = event.headers["x-nf-client-connection-ip"] || event.headers["x-forwarded-for"] || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const id = ip + day;
  hits.set(id, (hits.get(id) || 0) + 1);
  if (hits.get(id) > DAILY_LIMIT) return json(429, { error: "Daily limit reached. Try again tomorrow." });

  let messages;
  try { messages = JSON.parse(event.body || "{}").messages; } catch (e) { return json(400, { error: "Bad request." }); }
  if (!Array.isArray(messages) || messages.length === 0) return json(400, { error: "No message." });

  messages = messages.slice(-MAX_MESSAGES)
    .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map(m => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length) return json(400, { error: "No message." });

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 700, system: SYSTEM_PROMPT, messages })
    });
    const data = await r.json();
    if (!r.ok) return json(502, { error: "The assistant is unavailable right now. Try again shortly." });
    const reply = (data.content || []).filter(c => c.type === "text").map(c => c.text).join("\n").trim();
    return json(200, { reply: reply || "No answer came back. Try rephrasing." });
  } catch (e) {
    return json(502, { error: "Couldn’t reach the assistant. Try again." });
  }
};
