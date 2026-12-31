import { Router } from 'express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import multer from 'multer';
import { requireAdmin } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { AppError } from '../../lib/AppError.js';
import { logger } from '../../lib/logger.js';
import {
  getPresignedUploadUrl,
  isBlobStorageEnabled,
  uploadFileToBlob,
} from '../../services/storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '../../../public/uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

// ext -> canonical MIME. Used both as the allowlist and to set a correct
// Content-Type on the stored blob (browsers sometimes send octet-stream).
const EXT_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp',
  '.tiff': 'image/tiff', '.avif': 'image/avif',
  '.mp4': 'video/mp4', '.webm': 'video/webm',
};
const MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/png': '.png',
  'image/webp': '.webp', 'image/gif': '.gif', 'image/bmp': '.bmp',
  'image/tiff': '.tiff', 'image/avif': '.avif',
  'video/mp4': '.mp4', 'video/webm': '.webm',
};

// The stored extension decides how the file is served, so it must come from
// the allowlist: a named-extension file must have an allowed one (blocks
// "x.html" sent as image/png); an extensionless file takes its MIME's ext.
function safeExt(file: Express.Multer.File): string | null {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext) return Object.hasOwn(EXT_MIME, ext) ? ext : null;
  return MIME_EXT[file.mimetype] ?? null;
}

// Blob mode: multer writes to OS temp, we stream to Blob, then delete.
// Disk mode: multer writes straight into public/uploads (served at /uploads).
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, isBlobStorageEnabled() ? os.tmpdir() : uploadsDir),
  filename: (_req, file, cb) => {
    const ext = safeExt(file) ?? '.bin'; // unreachable: fileFilter rejects null
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 80 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (safeExt(file)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.originalname}. Use JPEG, PNG, WebP, GIF, AVIF, MP4, or WebM.`));
    }
  },
});

// Wrap multer in a promise so asyncHandler can catch its errors (required for Express 5)
function runUpload(req: Request, res: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    upload.single('file')(req, res, (err) => {
      if (err) reject(err instanceof multer.MulterError
        ? new AppError(400, err.message)
        : err instanceof Error ? new AppError(400, err.message) : err);
      else resolve();
    });
  });
}

const router = Router();
router.use(requireAdmin);

// POST /api/admin/upload — multipart file upload, returns hosted URL.
// Blob mode: fileUrl is an absolute https://<account>.blob.core.windows.net/... URL.
router.post('/upload', asyncHandler(async (req, res) => {
  await runUpload(req, res);
  if (!req.file) throw new AppError(400, 'No file uploaded');
  const file = req.file;
  const ext = path.extname(file.filename); // allowlisted by safeExt()

  if (isBlobStorageEnabled()) {
    try {
      const contentType = EXT_MIME[ext] ?? 'application/octet-stream';
      const fileUrl = await uploadFileToBlob({ filePath: file.path, contentType, ext });
      res.json({ fileUrl, fullUrl: fileUrl });
    } finally {
      fs.promises.unlink(file.path).catch((err: unknown) => {
        logger.warn({ err, path: file.path }, 'Failed to remove temp upload');
      });
    }
    return;
  }

  const proto = req.get('x-forwarded-proto') ?? req.protocol;
  const host = req.get('x-forwarded-host') ?? req.get('host') ?? 'localhost:5000';
  const fileUrl = `/uploads/${file.filename}`;
  res.json({ fileUrl, fullUrl: `${proto}://${host}${fileUrl}` });
}));

const CONTENT_TYPE_EXTS: Record<string, string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'image/avif': ['avif'],
  'video/mp4': ['mp4'],
  'video/webm': ['webm'],
};

const uploadUrlSchema = z
  .object({
    contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm']),
    ext: z.string().min(1).max(10).transform((e) => e.replace(/^\./, '').toLowerCase()),
  })
  .refine((v) => CONTENT_TYPE_EXTS[v.contentType]?.includes(v.ext), {
    message: 'ext does not match contentType',
    path: ['ext'],
  });

// POST /api/admin/upload-url — 60s write-only SAS URL for a direct browser PUT
// to Azure Blob. Client must PUT the file with the returned `headers`.
router.post(
  '/upload-url',
  validate({ body: uploadUrlSchema }),
  asyncHandler(async (req, res) => {
    if (!isBlobStorageEnabled()) {
      throw new AppError(503, 'Direct uploads need Azure Blob Storage configured; use /api/admin/upload', 'STORAGE_NOT_CONFIGURED');
    }
    const { contentType, ext } = req.body as z.infer<typeof uploadUrlSchema>;
    res.json(getPresignedUploadUrl({ contentType, ext }));
  }),
);

const urlOnlySchema = z.object({ url: z.string().min(1) });

// POST /api/admin/images/url-only — store any public image URL directly
router.post(
  '/images/url-only',
  validate({ body: urlOnlySchema }),
  asyncHandler(async (req, res) => {
    const { url } = req.body as z.infer<typeof urlOnlySchema>;
    res.json({ fileUrl: url });
  }),
);

export default router;
