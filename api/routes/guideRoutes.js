import { Router } from 'express';
import { getLocation, getPois, getKnowledge } from '../db/repository.js';
import { qwenEnabled, qwenModel, buildContext, askQwen, answerFromKnowledge } from '../utils/qwen.js';

const router = Router();

router.get('/status', (_req, res) => {
  res.json({ mode: qwenEnabled() ? 'qwen' : 'knowledge', model: qwenEnabled() ? qwenModel() : null });
});

router.post('/chat', async (req, res, next) => {
  const { locationId, message, history } = req.body ?? {};
  if (typeof locationId !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(locationId)) {
    return res.status(400).json({ error: 'locationId is required' });
  }
  if (typeof message !== 'string' || !message.trim() || message.length > 500) {
    return res.status(400).json({ error: 'message must be 1-500 characters' });
  }
  const safeHistory = Array.isArray(history)
    ? history
        .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }))
    : [];

  try {
    const location = await getLocation(locationId);
    if (!location) return res.status(404).json({ error: 'location not found' });
    const [pois, knowledge] = await Promise.all([getPois(locationId), getKnowledge(locationId)]);

    if (qwenEnabled()) {
      try {
        const reply = await askQwen({ context: buildContext(location, pois, knowledge), message, history: safeHistory });
        if (reply) return res.json({ reply, source: 'qwen' });
      } catch (err) {
        console.warn('[guide] Qwen failed, falling back:', err.message);
      }
    }
    res.json({ reply: answerFromKnowledge({ location, pois, knowledge, message }), source: 'knowledge' });
  } catch (e) { next(e); }
});

export default router;
