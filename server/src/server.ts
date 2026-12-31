import './config/env.js';
import { env } from './config/env.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { mongoSanitizeMiddleware } from './middleware/sanitize.js';
import { pinoHttp } from 'pino-http';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import { logger } from './lib/logger.js';
import { ensureAdmin } from './lib/ensureAdmin.js';
import { verifyBlobStorage } from './services/storage.js';
import authRouter from './routes/auth.js';
import adminCategoriesRouter from './routes/admin/categories.js';
import adminProductsRouter from './routes/admin/products.js';
import adminBannersRouter from './routes/admin/banners.js';
import adminImagesRouter from './routes/admin/images.js';
import adminDashboardRouter from './routes/admin/dashboard.js';
import adminOrdersRouter from './routes/admin/orders.js';
import adminUsersRouter from './routes/admin/users.js';
import adminCouponsRouter from './routes/admin/coupons.js';
import catalogRouter from './routes/catalog.js';
import userRouter from './routes/user.js';
import ordersRouter from './routes/orders.js';
import couponsRouter from './routes/coupons.js';
import webhooksRouter from './routes/webhooks.js';
import { errorMiddleware } from './middleware/error.js';
import { AppError } from './lib/AppError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Behind Nginx: trust the first proxy hop so req.ip, secure cookies, and
// express-rate-limit read the real client IP from X-Forwarded-For.
app.set('trust proxy', 1);

app.use(helmet());
// Serve uploaded product/category images (cross-origin allowed so client on :5173 can load them)
app.use('/uploads', (_req, res, next) => {
  res.set('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(path.join(__dirname, '..', 'public', 'uploads')));
const allowedOrigins = env.CLIENT_ORIGIN.split(',').map((o) => o.trim());
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, server-to-server)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        // 403, not an unhandled 500 — a misconfigured CLIENT_ORIGIN should be
        // obvious in the response/logs, not masked as a server crash.
        callback(new AppError(403, `Origin ${origin} not allowed`, 'CORS_BLOCKED'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  }),
);
app.use(pinoHttp({
  logger,
  redact: { paths: ['req.headers.cookie', 'req.headers.authorization'], censor: '[REDACTED]' },
}));

// Webhook must be mounted BEFORE express.json() so it gets raw body for signature verification
app.use('/api/webhooks', webhooksRouter);

app.use(express.json());
app.use(cookieParser());
app.use(mongoSanitizeMiddleware);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api/auth', authRouter);
app.use('/api/admin/categories', adminCategoriesRouter);
app.use('/api/admin/products', adminProductsRouter);
app.use('/api/admin/banners', adminBannersRouter);
app.use('/api/admin', adminImagesRouter);
app.use('/api/admin/dashboard', adminDashboardRouter);
app.use('/api/admin/orders', adminOrdersRouter);
app.use('/api/admin/users', adminUsersRouter);
app.use('/api/admin/coupons', adminCouponsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/coupons', couponsRouter);
app.use('/api', catalogRouter);
app.use('/api/user', userRouter);

app.use(errorMiddleware);

async function start() {
  await mongoose.connect(env.MONGO_URI);
  logger.info('MongoDB connected');
  // Self-heal the admin on the DB we actually connected to (prevents the
  // working-local / 403-on-prod admin login caused by an unseeded prod DB).
  await ensureAdmin();
  // Media storage check: a bad key/container must be loud in logs, but must not
  // take the storefront down — only admin uploads depend on it.
  await verifyBlobStorage()
    .then((mode) => logger.info(`Media storage: ${mode === 'ok' ? 'Azure Blob' : 'local disk (/uploads)'}`))
    .catch((err: unknown) => logger.error(err, 'Azure Blob Storage check failed — admin uploads will fail'));
  app.listen(env.PORT, () => {
    logger.info(`Server running on port ${env.PORT}`);
  });
}

start().catch((err) => {
  logger.error(err, 'Failed to start server');
  process.exit(1);
});
