import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { initDb } from './db.js';
import { seedIfEmpty } from './seed.js';
import zoneRoutes from './routes/zones.js';
import courierRoutes from './routes/couriers.js';
import orderRoutes from './routes/orders.js';
import paymentRoutes from './routes/payments.js';
import deliveryRoutes from './routes/deliveries.js';
import reportRoutes from './routes/reports.js';

const app = express();
const PORT = Number(process.env.PORT || 3003);
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || './uploads');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOAD_DIR));

app.use('/api/zones', zoneRoutes);
app.use('/api/couriers', courierRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/deliveries', deliveryRoutes);
app.use('/api/reports', reportRoutes);

app.use((err, _req, res, _next) => {
  if (err?.statusCode === 502 || err?.statusCode === 503) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  console.error('[order-service] error:', err);
  return res.status(500).json({ error: 'Terjadi kesalahan pada order-service.' });
});

async function startWithRetry(retries = 10, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await initDb();
      await seedIfEmpty();
      app.listen(PORT, () => {
        console.log(`[order-service] listening on port ${PORT}`);
      });
      return;
    } catch (err) {
      console.warn(`[order-service] DB not ready (attempt ${attempt}/${retries}): ${err.message}`);
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

startWithRetry();
