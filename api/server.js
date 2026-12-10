import app from './app.js';
import { dataSource } from './db/repository.js';
import { qwenEnabled } from './utils/qwen.js';

const port = Number(process.env.PORT) || 3000;
app.listen(port, async () => {
  console.log(`API on http://localhost:${port}  data=${await dataSource()}  guide=${qwenEnabled() ? 'qwen' : 'knowledge'}`);
});
