import './config/env.js'; // must stay first: the modules below read process.env
import express from 'express';
import cors from 'cors';
import tourRoutes from './routes/tourRoutes.js';
import guideRoutes from './routes/guideRoutes.js';
import errorHandler from './middleware/errorHandler.js';
import { dataSource } from './db/repository.js';
import { qwenEnabled } from './utils/qwen.js';

// The Express app without app.listen(): server.js runs it locally, and
// api/index.js hands it to Vercel as a serverless function for the online demo.
const app = express();
const origins = (process.env.CORS_ORIGINS || process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((o) => o.trim());
app.use(cors({ origin: origins }));
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', async (_req, res) => {
  res.json({ ok: true, data: await dataSource(), guide: qwenEnabled() ? 'qwen' : 'knowledge' });
});
app.use('/api', tourRoutes);
app.use('/api/guide', guideRoutes);

app.use(errorHandler);

export default app;
