# Nitish's Resume Chatbot

A small chat app so recruiters can ask questions about your work experience and get answers
grounded in your actual resume. It has two parts:

- `public/index.html` — the chat page recruiters see (plus `public/resume.pdf`, a downloadable copy
  of your resume).
- `netlify/functions/chat.js` — a serverless backend that calls Claude (Anthropic's API) using an
  API key that stays private on the server. The resume content it answers from lives in
  `netlify/functions/resume-content.js`.

Nothing here calls any AI service until you deploy it and add your own API key — no cost is
incurred just by having these files.

## 1. Get an Anthropic API key

1. Go to https://console.anthropic.com and sign in (or create an account).
2. Add billing / credits (usage is pay-as-you-go; this bot uses a small, cheap model and caps
   replies at 500 tokens, so cost per conversation is low — typically a fraction of a cent).
3. Go to **API Keys** and create a new key. Copy it somewhere safe — you'll paste it into Netlify,
   not into any file in this project.

## 2. Deploy to Netlify (free tier is enough)

Netlify Functions need your code to live in a Git repo (drag-and-drop deploy only works for the
static files, not the backend function), so:

1. Create a new **GitHub** repo (public or private, either works) and push this whole
   `resume-chatbot` folder to it.
2. Go to https://app.netlify.com → **Add new site** → **Import an existing project** → connect
   GitHub → pick your repo.
3. Netlify will auto-detect the settings from `netlify.toml` (publish dir `public`, functions dir
   `netlify/functions`). Click **Deploy**.
4. Once deployed, go to **Site configuration → Environment variables** and add:
   - `ANTHROPIC_API_KEY` = the key you copied in step 1
   - (optional) `CLAUDE_MODEL` = a specific model name if you want to override the default
     (`claude-3-5-haiku-latest`) — e.g. use a stronger model for more nuanced answers.
5. Trigger a redeploy (Netlify does this automatically after you save env vars, or click
   **Deploys → Trigger deploy**).
6. Your chatbot is now live at the `https://your-site-name.netlify.app` URL Netlify gives you. You
   can rename this to something cleaner under **Site configuration → Change site name**, or attach
   your own custom domain.

That URL is the link you share with recruiters.

## 3. Test it

Open the live URL, try the suggested questions, and try asking something off-topic (like "what's
the weather") to confirm it politely redirects instead of hallucinating.

## Updating your resume content

Edit `netlify/functions/resume-content.js` (plain text, easy to edit) and push the change — Netlify
redeploys automatically. If you also want the downloadable PDF to match, replace
`public/resume.pdf` with an updated export of your resume.

## Cost & abuse safeguards already built in

- Replies are capped at 500 tokens and conversation history sent per request is capped at the last
  20 messages, so a single runaway conversation can't spike your bill.
- The default model (`claude-3-5-haiku-latest`) is Anthropic's cheapest, fastest tier — plenty
  capable for Q&A grounded in a resume.
- The system prompt instructs the bot to stay on-topic and never invent facts not in your resume.

If you want harder abuse protection later (e.g. a daily spend cap, IP-based rate limiting), that's
a reasonable next step — Netlify supports rate-limiting rules on functions, or you can add a simple
counter using Netlify Blobs.
