import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { initDb, pool } from './db.js';
import { seedIfEmpty } from './seed.js';
import categoryRoutes from './routes/categories.js';
import productRoutes from './routes/products.js';
import tableRoutes from './routes/tables.js';
import settingsRoutes from './routes/settings.js';

const app = express();
const PORT = Number(process.env.PORT || 3002);

app.use(cors());
app.use(express.json());

app.get('/api/catalog/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', service: 'catalog-service' });
});

app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/tables', tableRoutes);
app.use('/api/settings', settingsRoutes);

app.use((err, _req, res, _next) => {
  console.error('[catalog-service] error:', err);
  res.status(500).json({ error: 'Terjadi kesalahan pada catalog-service.' });
});

async function startWithRetry(retries = 10, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await initDb();
      await seedIfEmpty();
      app.listen(PORT, () => {
        console.log(`[catalog-service] listening on port ${PORT}`);
      });
      return;
    } catch (err) {
      console.warn(`[catalog-service] DB not ready (attempt ${attempt}/${retries}): ${err.message}`);
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

startWithRetry();
