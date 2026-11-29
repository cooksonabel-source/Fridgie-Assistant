import * as P from "./prompt.mjs";
const d = P.default;
const SYSTEM_PROMPT = P.SYSTEM_PROMPT || (typeof d === "string" ? d : d && d.SYSTEM_PROMPT)
  || "You are a field assistant for refrigeration and HVAC technicians. Be brief and practical.";

const MODEL = process.env.MODEL || "claude-sonnet-5-5";
const MAX_CHARS = 8000, MAX_MESSAGES = 40, DAILY_LIMIT = Infinity, MAX_IMAGES = 3, MAX_IMG_CHARS = 4500000;
const hits = new Map();

const IMAGE_RULES = `

PHOTOS
- Users may attach photos (data plates, gauges, displays, components, wiring).
- When reading a plate or display, state exactly what you read, flag anything unclear, and ask the tech to confirm before using it for decoding or diagnosis.
- Never diagnose from a photo alone. Combine it with the tech's description and readings.
- Do not identify or comment on people in photos.`;

const json = (status, body) => ({ statusCode: status, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed." });
  const invite = process.env.INVITE_CODE, key = process.env.ANTHROPIC_API_KEY;
  if (!invite || !key) return json(500, { error: "Server not configured yet." });
  if ((event.headers["x-invite-code"] || "") !== invite) return json(401, { error: "Bad access code." });

  const ip = event.headers["x-nf-client-connection-ip"] || event.headers["x-forwarded-for"] || "unknown";
  const id = ip + new Date().toISOString().slice(0, 10);
  hits.set(id, (hits.get(id) || 0) + 1);
  if (hits.get(id) > DAILY_LIMIT) return json(429, { error: "Daily limit reached. Try again tomorrow." });

  let messages;
  try { messages = JSON.parse(event.body || "{}").messages; } catch (e) { return json(400, { error: "Bad request." }); }
  if (!Array.isArray(messages) || !messages.length) return json(400, { error: "No message." });

  // DIAGNOSTIC: what did the phone actually send?
  console.log("body kb:", Math.round((event.body || "").length / 1024),
    "| images received per message:", JSON.stringify(messages.map(m => (m && Array.isArray(m.images)) ? m.images.map(s => typeof s === "string" ? s.length : "not-a-string") : 0)));

  const received = messages.reduce((n, m) => n + ((m && Array.isArray(m.images)) ? m.images.length : 0), 0);
  const sizes = [].concat(...messages.map(m => (m && Array.isArray(m.images)) ? m.images.map(s => typeof s === "string" ? Math.round(s.length / 1024) + "kb" : "bad") : []));
  if (messages.some(m => m && Array.isArray(m.images) && m.images.some(s => typeof s === "string" && s.length >= MAX_IMG_CHARS))) return json(413, { error: "That photo is too large. Try a smaller one." });
  messages = messages.slice(-MAX_MESSAGES)
    .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map(m => {
      const text = m.content.slice(0, MAX_CHARS);
      const raw = m.role === "user" && Array.isArray(m.images) ? m.images : [];
      const imgs = raw.filter(s => typeof s === "string" && s.length > 100).slice(0, MAX_IMAGES);
      if (!imgs.length) return { role: m.role, content: text };
      return { role: m.role, content: [
        ...imgs.map(data => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } })),
        { type: "text", text }
      ] };
    });
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length) return json(400, { error: "No message." });

  // DIAGNOSTIC: how many photo blocks are going to the AI?
  console.log("photo blocks sent to AI:", messages.filter(m => Array.isArray(m.content)).length, "| model:", MODEL);

  const sent = messages.filter(m => Array.isArray(m.content)).length;
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 2000, system: SYSTEM_PROMPT + IMAGE_RULES, messages })
    });
    const data = await r.json();
    if (!r.ok) {
      console.log("API error:", r.status, JSON.stringify(data).slice(0, 400));
      return json(502, { error: "The assistant is unavailable right now. Try again shortly." });
    }
    const reply = (data.content || []).filter(c => c.type === "text").map(c => c.text).join("\n").trim();
    if (!reply) console.log("empty reply", data.stop_reason, JSON.stringify(data.content || []).slice(0, 300));
    const dbg = `\n\n[debug v3: photos received ${received} (${sizes.join(", ") || "none"}), photo messages sent to AI ${sent}, limits ${MAX_IMAGES}/${MAX_IMG_CHARS}, model ${MODEL}]`;
    return json(200, { reply: (reply || `No answer came back (${data.stop_reason || "unknown"}). Try rephrasing.`) + dbg });
  } catch (e) {
    console.log("fetch failed:", String(e).slice(0, 200));
    return json(502, { error: "Couldn’t reach the assistant. Try again." });
  }
};
