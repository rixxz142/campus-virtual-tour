import './config/env.js'; // must stay first: the modules below read process.env
import express from 'express';
import cors from 'cors';
import tourRoutes from './routes/tourRoutes.js';
import guideRoutes from './routes/guideRoutes.js';
import errorHandler from './middleware/errorHandler.js';
import { dataSource } from './db/repository.js';
import { qwenEnabled } from './utils/qwen.js';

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

const port = Number(process.env.PORT) || 3000;
app.listen(port, async () => {
  console.log(`API on http://localhost:${port}  data=${await dataSource()}  guide=${qwenEnabled() ? 'qwen' : 'knowledge'}`);
});
