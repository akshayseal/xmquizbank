export const json = (o, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

// Only signed-in team members may spend AI credits.
export async function guard(req) {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const t = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!t) return json({ error: "Not signed in" }, 401);
  const r = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, {
    headers: { authorization: "Bearer " + t, apikey: process.env.SUPABASE_ANON_KEY },
  });
  return r.ok ? null : json({ error: "Not signed in" }, 401);
}

export async function claude({ system, messages, tools, max_tokens = 3500 }) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL || "claude-sonnet-5-5",
      max_tokens, system, messages, ...(tools ? { tools } : {}),
    }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error?.message || "Claude API error");
  return d;
}

export const text = (d) => (d.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");

export function parseJSON(s) {
  const a = s.search(/[\[{]/), z = Math.max(s.lastIndexOf("]"), s.lastIndexOf("}"));
  if (a < 0 || z < a) throw new Error("The model did not return JSON. Try again.");
  return JSON.parse(s.slice(a, z + 1));
}

export const SCHEMA = {
  mcq: '{"q":"question","opts":"exactly 4 options, one per line","ans":"text of the correct option, identical to one option"}',
  short: '{"q":"question","ans":"one or two words","alt":"other accepted answers, or empty"}',
  match: '{"q":"instruction","pairs":"exactly 6 lines, each written Clue = Answer","decoys":"3 lines of wrong options"}',
  pounce: '{"q":"question that can be answered by one team on a pounce","ans":"answer","alt":"other accepted answers, or empty"}',
  powered: '{"c1":"hardest clue (+8/-4)","c2":"medium clue (+6/-3)","c3":"easiest clue, ends For 4 points, name this ... (+4/-2)","ans":"answer","alt":"accept and prompt notes"}',
  normal: '{"q":"pyramidal buzzer question, hardest clue first and easiest last, ending For the point, name this ...","ans":"answer","alt":"accept and prompt notes"}',
  connect: '{"items":"3 to 5 lines, each describing one image to source","ans":"the common theme","alt":"other accepted answers, or empty"}',
  wipeout: '{"theme":"team theme","yes":"exactly 5 lines, all correct","no":"exactly 4 lines, plausible but clearly incorrect"}',
};

export const RULES = `You write quiz questions for Xpress Minds, an Indian quizzing company, for school and corporate audiences.
- Every question must have ONE defensible answer. If two answers could be argued, rewrite it.
- Avoid facts that change (current office holders, records, prices) unless the question states the year.
- Prefer specific, surprising, verifiable facts over trivia everyone has seen. Indian context is welcome, never forced.
- Never copy sentences from a source page. Write in your own words.
- Keep wrong options and decoys plausible but unambiguously wrong.
- Reply with JSON only, no commentary.`;

export function askText(fmt, f) {
  const L = (s) => (s || "").split("\n").map((x) => x.trim()).filter(Boolean);
  if (fmt === "mcq") return `${f.q}\nOptions:\n${L(f.opts).join("\n")}`;
  if (fmt === "powered") return [f.c1, f.c2, f.c3].join("\n");
  if (fmt === "wipeout") return `Theme: ${f.theme}\nWhich of these belong to the theme?\n${[...L(f.yes), ...L(f.no)].sort().join("\n")}`;
  if (fmt === "connect") return `What common theme links these?\n${L(f.items).join("\n")}`;
  if (fmt === "match") {
    const pr = L(f.pairs).map((x) => x.split("="));
    return `${f.q || "Match each clue to the right option"}\nClues: ${pr.map((x) => x[0].trim()).join("; ")}\nOptions: ${[...pr.map((x) => x.slice(1).join("=").trim()), ...L(f.decoys)].sort().join("; ")}`;
  }
  return f.q;
}
