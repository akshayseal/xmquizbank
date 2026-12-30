# XM Question Bank

A team question bank for Xpress Minds quizzes: shared database, logins with roles, and AI tools to generate, frame-from-a-link and fact-check questions.

**Stack:** Netlify (hosting + serverless functions) · Supabase (database + logins) · Claude API (generation and checking).

## Roles
- **contributor**: can add questions as Drafts and edit or delete only their own Drafts. Can use Generate.
- **reviewer**: can edit anything, mark Verified/Approved, run AI verify, import and export.
- **admin**: everything a reviewer can, plus changing roles (in Supabase).

## One-time setup (about 30 minutes)

### 1. Supabase (database and logins)
1. Create a free project at supabase.com.
2. SQL Editor > New query > paste all of `schema.sql` > Run.
3. Authentication > Sign In / Providers > turn **off** "Allow new users to sign up" (so only invited people can get in).
4. Authentication > Users > **Invite user** for yourself and each team member or contributor.
5. Authentication > URL Configuration: set Site URL to your Netlify address once you have it.
6. Make yourself admin: SQL Editor, run
   `update profiles set role = 'admin' where email = 'you@xpressminds.com';`
   Promote trusted editors with `set role = 'reviewer'`. Everyone else stays a contributor.
7. Project Settings > API: copy the **Project URL** and the **anon public key**.

### 2. Put the keys in the app
Edit `public/config.js` and paste the Project URL and anon key. (The anon key is designed to be public. The database rules in `schema.sql` are what protect your data.)

### 3. Deploy to Netlify
Netlify's drag-and-drop does not run functions, so use Git or the CLI:
- **Git:** push this folder to a GitHub repo, then Netlify > Add new site > Import from Git. Publish directory and functions folder are already set in `netlify.toml`.
- **CLI:** `npm i -g netlify-cli`, then `netlify deploy --prod` from this folder.

### 4. Environment variables (Netlify > Site configuration > Environment variables)
| Name | Value |
|---|---|
| `ANTHROPIC_API_KEY` | from console.anthropic.com (set a monthly spend limit there) |
| `SUPABASE_URL` | same Project URL as above |
| `SUPABASE_ANON_KEY` | same anon key as above |
| `CLAUDE_MODEL` | optional, defaults to `claude-sonnet-5-5` |

Redeploy after adding them. The AI verify step uses Claude's web search tool: make sure web search is enabled for your organization in the Anthropic Console.

### 5. Load your 102 starter questions
Sign in as admin > **Import** > choose `seed/xm_question_import.json` > Add to bank.

## How the AI part works
- **Generate > From a brief:** picks up to 6 approved questions of the same format (same topic first) from your bank as style examples, then drafts new ones.
- **Generate > From a link:** reads the page, proposes 3 to 5 ways to frame questions (format and reason), you pick one, and it writes questions from that angle.
- **AI verify:** a first pass researches the question on the web without seeing your answer, a second pass compares it with your answer and returns pass / flag / fail with reasons and sources. Treat it as a second pair of eyes, not a replacement for a human reviewer.
- Generated questions always land as **Draft**. Only a reviewer can move them forward.

## Known limits (v0.1)
- Netlify functions have a short time limit (about 10 seconds on many plans; check your plan's current limit). Generation is capped at 6 questions per request for this reason. AI verify makes two model calls and may time out on busy pages. If so, raise the function timeout in Netlify or tell Claude to move it to a background function.
- Links must be public web pages. PDFs and pages behind logins are not read yet.
- Connect-round images are described in text, not uploaded.
- No duplicate detection yet (planned next, using embeddings).
