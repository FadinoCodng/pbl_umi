import path from 'node:path';
import multer from 'multer';

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const idPart = req.params.id || req.params.orderId || 'proof';
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    cb(null, `${idPart}-${Date.now()}${ext}`);
  },
});

export const uploadPaymentProofMiddleware = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
});
