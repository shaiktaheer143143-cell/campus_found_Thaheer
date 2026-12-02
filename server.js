import { env } from './src/config/env.js';
import { createApp } from './src/app.js';

const app = createApp();

app.listen(env.port, () => {
  console.log(`Campus Lost & Found Portal running at http://localhost:${env.port}`);
});
