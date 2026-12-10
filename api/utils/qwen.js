// Local Qwen client over an OpenAI-compatible endpoint (Ollama, LM Studio, vLLM).
// Disabled until QWEN_BASE_URL is set; the guide then answers from the knowledge base.

export const DEFAULT_MODEL = 'qwen3:4b-instruct';

export function qwenEnabled() {
  return Boolean(process.env.QWEN_BASE_URL);
}

export function qwenModel() {
  return process.env.QWEN_MODEL || DEFAULT_MODEL;
}

const num = (v, fallback) => (Number.isFinite(Number(v)) && v !== '' && v !== undefined ? Number(v) : fallback);

export function buildContext(location, pois, knowledge) {
  const lines = [
    `Lokasi aktif: ${location.name} (${location.code})`,
    `Ringkasan: ${location.summary}`,
    ...pois.map((p) => `Titik: ${p.name}: ${p.description}`),
    ...knowledge.map((k) => `Info: ${k.topic}: ${k.content}`),
  ];
  return lines.join('\n');
}

export async function askQwen({ context, message, history = [] }) {
  const base = process.env.QWEN_BASE_URL.replace(/\/$/, '');
  const system = [
    'Kamu adalah pemandu virtual kampus BINUS University @Bandung (Paskal).',
    'Jawab dalam bahasa yang dipakai pengguna, singkat (maksimal 4 kalimat).',
    'Gunakan HANYA informasi pada KONTEKS. Jika jawabannya tidak ada di konteks,',
    'katakan bahwa informasi itu belum tersedia dan sarankan bertanya ke resepsionis.',
    'Jangan memberi petunjuk rute langkah demi langkah dan jangan menjawab topik di luar kampus.',
    '',
    'KONTEKS:',
    context,
  ].join('\n');

  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(process.env.QWEN_API_KEY ? { Authorization: `Bearer ${process.env.QWEN_API_KEY}` } : {}),
    },
    body: JSON.stringify({
      model: qwenModel(),
      temperature: num(process.env.QWEN_TEMPERATURE, 0.3),
      max_tokens: num(process.env.QWEN_MAX_TOKENS, 300),
      messages: [{ role: 'system', content: system }, ...history.slice(-6), { role: 'user', content: message }],
      // hosted Qwen3 (e.g. Groq): QWEN_REASONING_EFFORT=none skips the hidden reasoning step
      ...(process.env.QWEN_REASONING_EFFORT ? { reasoning_effort: process.env.QWEN_REASONING_EFFORT } : {}),
    }),
    signal: AbortSignal.timeout(num(process.env.QWEN_TIMEOUT_MS, 60_000)),
  });
  if (!res.ok) throw new Error(`Qwen HTTP ${res.status}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content || '';
  // a "thinking" Qwen model writes its reasoning in <think>…</think>; Bina only says the answer
  return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

// Knowledge-base answer used while Qwen is off or unreachable.
export function answerFromKnowledge({ location, pois, knowledge, message }) {
  const words = message.toLowerCase().split(/[^a-z0-9]+/i).filter((w) => w.length > 2);
  const entries = [
    ...pois.map((p) => ({ title: p.name, text: p.description })),
    ...knowledge.map((k) => ({ title: k.topic, text: k.content })),
  ];
  const scored = entries
    .map((e) => {
      const hay = `${e.title} ${e.text}`.toLowerCase();
      return { ...e, score: words.reduce((s, w) => s + (hay.includes(w) ? 1 : 0), 0) };
    })
    .filter((e) => e.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length) return scored.slice(0, 2).map((e) => e.text).join(' ');
  return `${location.summary} Untuk pertanyaan lain, silakan tanyakan ke resepsionis di Lantai 1.`;
}
