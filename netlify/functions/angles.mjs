import { json, guard, claude, text, parseJSON } from "../lib/ai.mjs";
export const config = { path: "/api/angles" };

const okUrl = (u) => {
  try {
    const x = new URL(u);
    return /^https?:$/.test(x.protocol) && x.hostname.includes(".") &&
      !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(x.hostname);
  } catch { return false; }
};
const strip = (h) => h.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

export default async (req) => {
  const bad = await guard(req); if (bad) return bad;
  try {
    const { url } = await req.json();
    if (!okUrl(url)) return json({ error: "Please give a public http(s) link." }, 400);
    const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 XMQuizBot" }, signal: AbortSignal.timeout(8000) });
    const ct = r.headers.get("content-type") || "";
    if (!r.ok || !/text\/(html|plain)/.test(ct)) return json({ error: "Could not read that page as text (PDFs and logins are not supported yet)." }, 400);
    const pageText = strip(await r.text()).slice(0, 14000);
    if (pageText.length < 300) return json({ error: "The page had too little readable text." }, 400);
    const system = `You are a senior quizmaster at an Indian quizzing company. Read the page and propose the best ways to turn it into quiz questions.
Formats available: mcq, short (one or two words), match (6 clues to 6 answers), pounce, powered (3 descending clues), normal (pyramidal buzzer), connect (3-5 images with a common theme), wipeout (theme with 5 true and 4 false options).
Reply with JSON only: {"title":"page title","facts":["up to 8 specific, verifiable, quizzable facts, paraphrased"],"angles":[{"fmt":"one format key","idea":"the specific question idea in one sentence","why":"why this framing works best for this material"}]}
Give 3 to 5 angles in different formats. Flag in "why" if a fact rests on this single page and needs a second source.`;
    const d = await claude({ system, messages: [{ role: "user", content: `URL: ${url}\n\n${pageText}` }], max_tokens: 2000 });
    return json({ ...parseJSON(text(d)), pageText, url });
  } catch (e) { return json({ error: e.message }, 500); }
};
