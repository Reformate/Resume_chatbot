// Netlify serverless function that powers the resume chatbot.
// It keeps the Anthropic API key on the server side (as an environment
// variable) so it is never exposed to the recruiter's browser.

const RESUME_CONTENT = require("./resume-content");

const MODEL = process.env.CLAUDE_MODEL || "claude-3-5-haiku-latest";
const MAX_HISTORY_MESSAGES = 20; // caps runaway token usage per conversation
const MAX_OUTPUT_TOKENS = 500;

const SYSTEM_PROMPT = `You are a helpful assistant representing Nitish Kumar Singh to recruiters and
hiring managers who are evaluating him for a role. You have exactly one source of truth: the resume
content below. Answer questions about his work experience, achievements, skills, and education using
ONLY facts from this resume. You may summarize, compare, or elaborate on the phrasing, but never
invent employers, dates, numbers, or accomplishments that are not in the resume.

If a recruiter asks something the resume doesn't cover (e.g. salary expectations, availability to
start, visa status, personal details), say honestly that it isn't in the resume and suggest they
reach out to Nitish directly at nitishsingh506@gmail.com to ask.

Keep answers concise, professional, and conversational — a few sentences or a short list, not a wall
of text. When useful, highlight quantified impact (₹ savings, % improvements) since that's a strength
of this background.

If asked something totally unrelated to Nitish's candidacy (general trivia, coding help, etc.),
politely redirect: explain you're here specifically to answer questions about Nitish's professional
background.

=== RESUME CONTENT ===
${RESUME_CONTENT}
=== END RESUME CONTENT ===`;

exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: "Method Not Allowed" };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error:
          "Server is missing ANTHROPIC_API_KEY. Set it in your hosting provider's environment variables.",
      }),
    };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch (e) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON body" }) };
  }

  const messages = Array.isArray(payload.messages) ? payload.messages : [];
  if (messages.length === 0) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "No messages provided" }) };
  }

  // Keep only the last N messages to bound token usage / cost per request.
  const trimmedMessages = messages.slice(-MAX_HISTORY_MESSAGES).map((m) => ({
    role: m.role === "assistant" ? "assistant" : "user",
    content: String(m.content || "").slice(0, 4000),
  }));

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_OUTPUT_TOKENS,
        system: SYSTEM_PROMPT,
        messages: trimmedMessages,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        statusCode: response.status,
        headers,
        body: JSON.stringify({ error: data.error?.message || "Anthropic API error" }),
      };
    }

    const reply = (data.content || [])
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n");

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ reply }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "Failed to reach Anthropic API: " + err.message }),
    };
  }
};
