import { json, guard, claude, text, parseJSON, SCHEMA, RULES } from "../lib/ai.mjs";
export const config = { path: "/api/generate" };

export default async (req) => {
  const bad = await guard(req); if (bad) return bad;
  try {
    const b = await req.json();
    if (!SCHEMA[b.fmt]) return json({ error: "Unknown format" }, 400);
    const n = Math.min(Math.max(+b.count || 3, 1), 6);
    const ex = (b.examples || []).slice(0, 6).map((e) => JSON.stringify(e.f)).join("\n");
    const system = `${RULES}\n\nFormat: ${b.fmt}. Each question is an object: ${SCHEMA[b.fmt]}\nReturn a JSON array of ${n} items shaped {"f":{...},"src":"url or source name if any","notes":"one line for the reviewer: what to double-check"}.` +
      (ex ? `\n\nHouse-style examples of approved ${b.fmt} questions. Match their length, tone and conventions:\n${ex}` : "");
    let user = `Write ${n} ${b.fmt} question(s).\nTopic: ${b.topic || "any"}\nDifficulty: ${b.df || "Medium"}\nAudience: ${b.audience || "general quiz audience"}\n${b.extra ? "Extra instructions: " + b.extra + "\n" : ""}`;
    if (b.pageText) user += `\nBase them on this angle: ${b.angleIdea}\nSource URL: ${b.url}\nSOURCE PAGE TEXT (facts only, do not copy wording):\n${String(b.pageText).slice(0, 14000)}`;
    const d = await claude({ system, messages: [{ role: "user", content: user }], max_tokens: 4000 });
    const arr = parseJSON(text(d));
    const out = (Array.isArray(arr) ? arr : [arr]).map((x) => ({ fmt: b.fmt, f: x.f || x, src: x.src || b.url || "", notes: x.notes || "" }));
    return json({ questions: out });
  } catch (e) { return json({ error: e.message }, 500); }
};
