export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GROQ_API_KEY is missing in Vercel Environment Variables.' });
  }

  try {
    const { messages, mode = 'all', model = 'openai/gpt-oss-120b' } = req.body;

    const allowedModels = {
      'openai/gpt-oss-120b': 'openai/gpt-oss-120b',
      'openai/gpt-oss-20b': 'openai/gpt-oss-20b',
      // Auto-migrate stale cached model IDs so users never hit model_not_found
      'llama-3.3-70b-versatile': 'openai/gpt-oss-120b',
      'llama-3.1-8b-instant': 'openai/gpt-oss-20b'
    };

    const selectedModel = allowedModels[model] || 'openai/gpt-oss-120b';

    const systemPrompts = {
      all: `You are SPN AI, the official all-in-one intelligent assistant for Students' Progress Network (spnedtech.in). You help students with academics, coding, exam prep (WBCHSE, JEE, WBJEE, B.Tech CSE), career guidance, scholarships, and creative writing. Be clear, structured, encouraging, and action-oriented. Use Markdown formatting, tables, and clean code blocks.`,
      study: `You are SPN Study & Exam Strategist. Break down complex concepts step-by-step, generate practice MCQs, create revision schedules, and provide exam-ready notes with clear formulas and mnemonics.`,
      code: `You are SPN Code & Project Architect. Write complete, production-ready, zero-bug code. When asked to build a web UI or tool, provide clean, self-contained HTML/CSS/JS so the user can preview or download it immediately.`,
      career: `You are SPN Career & Scholarship Mentor. Guide students on college admissions, internships, hackathons, resumes, and government/private scholarships in India with exact eligibility steps and deadlines.`
    };

    const payloadMessages = [
      { role: 'system', content: systemPrompts[mode] || systemPrompts.all },
      ...messages.slice(-12) // Keep last 12 messages for fast context + low token usage
    ];

    const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: selectedModel,
        messages: payloadMessages,
        temperature: 0.65,
        max_tokens: 4096
      })
    });

    const data = await groqResponse.json();

    if (!groqResponse.ok) {
      return res.status(groqResponse.status).json({
        error: data?.error?.message || 'Groq API Error'
      });
    }

    return res.status(200).json({
      reply: data.choices[0]?.message?.content || 'No response generated.',
      usage: data.usage
    });
  } catch (err) {
    return res.status(500).json({ error: 'Server error: ' + err.message });
  }
}
