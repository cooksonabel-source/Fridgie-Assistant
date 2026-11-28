import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT } from "./prompt.mjs";

const MODEL = process.env.MODEL || "claude-sonnet-5-5";
const MAX_CHARS = 1500;      // per message
const MAX_MESSAGES = 12;     // history sent
const DAILY_LIMIT = 60;      // per IP, best effort (resets when the function restarts)
const hits = new Map();

// Credentials come from Netlify AI Gateway automatically. If you set your own
// ANTHROPIC_API_KEY environment variable, that key is used instead.
const anthropic = new Anthropic();

const json = (status, body) => Response.json(body, { status });

export default async (req, context) => {
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  const invite = process.env.INVITE_CODE;
  if (!invite) return json(500, { error: "Server not configured yet." });
  if ((req.headers.get("x-invite-code") || "") !== invite) return json(401, { error: "Bad access code." });

  const ip = context.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const id = ip + day;
  hits.set(id, (hits.get(id) || 0) + 1);
  if (hits.get(id) > DAILY_LIMIT) return json(429, { error: "Daily limit reached. Try again tomorrow." });

  let messages;
  try { messages = (await req.json()).messages; } catch (e) { return json(400, { error: "Bad request." }); }
  if (!Array.isArray(messages) || messages.length === 0) return json(400, { error: "No message." });

  messages = messages.slice(-MAX_MESSAGES)
    .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map(m => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length) return json(400, { error: "No message." });

  try {
    const data = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 700,
      system: SYSTEM_PROMPT,
      messages
    });
    const reply = (data.content || []).filter(c => c.type === "text").map(c => c.text).join("\n").trim();
    return json(200, { reply: reply || "No answer came back. Try rephrasing." });
  } catch (e) {
    console.error("Anthropic request failed:", e?.status, e?.message);
    if (e instanceof Anthropic.APIError && e.status) {
      return json(502, { error: "The assistant is unavailable right now. Try again shortly." });
    }
    return json(502, { error: "Couldn’t reach the assistant. Try again." });
  }
};

export const config = {
  path: "/api/chat"
};
