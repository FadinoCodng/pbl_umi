import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { initDb } from './db.js';
import { seedIfEmpty } from './seed.js';
import authRoutes from './routes/auth.js';
import addressRoutes from './routes/addresses.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/addresses', addressRoutes);

app.use((err, _req, res, _next) => {
  console.error('[auth-service] error:', err);
  res.status(500).json({ error: 'Terjadi kesalahan pada auth-service.' });
});

async function startWithRetry(retries = 10, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await initDb();
      await seedIfEmpty();
      app.listen(PORT, () => {
        console.log(`[auth-service] listening on port ${PORT}`);
      });
      return;
    } catch (err) {
      console.warn(`[auth-service] DB not ready (attempt ${attempt}/${retries}): ${err.message}`);
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

startWithRetry();
