import { json, guard, claude, text, parseJSON, askText } from "../lib/ai.mjs";
export const config = { path: "/api/verify" };

export default async (req) => {
  const bad = await guard(req); if (bad) return bad;
  try {
    const { fmt, f } = await req.json();
    // Pass 1: answer independently from the web, without seeing the proposed answer.
    const d1 = await claude({
      system: "You are a careful fact-checker. Answer the quiz question below using web search. Give your answer, the key supporting facts with dates, and say plainly if more than one answer is defensible or if the wording is unclear.",
      messages: [{ role: "user", content: askText(fmt, f) }],
      tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 3 }],
      max_tokens: 1500,
    });
    const found = text(d1);
    const sources = [];
    for (const b of d1.content || []) if (b.type === "web_search_tool_result" && Array.isArray(b.content))
      for (const s of b.content) if (s.url && !sources.includes(s.url)) sources.push(s.url);
    // Pass 2: compare with the proposed answer.
    const d2 = await claude({
      system: `You review quiz questions. Compare the independent research with the proposed question and answer.
Reply with JSON only: {"verdict":"pass|flag|fail","issues":["short problems, empty if pass"],"fix":"a corrected answer or rewording if needed, else empty"}
pass = research agrees and the answer is unambiguous. flag = plausible but ambiguous, time-sensitive, or weakly sourced. fail = research contradicts the answer or the question has no clear answer.`,
      messages: [{ role: "user", content: `QUESTION (${fmt}) WITH PROPOSED ANSWER:\n${JSON.stringify(f)}\n\nINDEPENDENT RESEARCH:\n${found}` }],
      max_tokens: 800,
    });
    return json({ ...parseJSON(text(d2)), sources: sources.slice(0, 5), checked_at: new Date().toISOString() });
  } catch (e) { return json({ error: e.message }, 500); }
};
