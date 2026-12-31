// One-shot: copy server/public/uploads/* into Azure Blob and rewrite every
// stored media URL that points at /uploads/<file> to its Blob URL.
//
//   npm run migrate:uploads -- --dry-run   # report only
//   npm run migrate:uploads                # upload + rewrite
//
// Idempotent: existing blobs are skipped, already-rewritten URLs don't match.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import {
  isBlobStorageEnabled,
  uploadFileToBlob,
  verifyBlobStorage,
} from '../services/storage.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Banner from '../models/Banner.js';
import Order from '../models/Order.js';

const dryRun = process.argv.includes('--dry-run');
const out = (msg: string): void => {
  process.stdout.write(`${msg}\n`);
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, '../../public/uploads');

const EXT_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp',
  '.tiff': 'image/tiff', '.avif': 'image/avif',
  '.mp4': 'video/mp4', '.webm': 'video/webm',
};

if (!isBlobStorageEnabled()) {
  process.stderr.write('Set AZURE_STORAGE_ACCOUNT and AZURE_STORAGE_KEY first.\n');
  process.exit(1);
}
await verifyBlobStorage();

// 1. Upload local files -> map filename => blob URL
const files = fs.existsSync(uploadsDir)
  ? fs.readdirSync(uploadsDir).filter((f) => Object.hasOwn(EXT_MIME, path.extname(f).toLowerCase()))
  : [];
const urlFor = new Map<string, string>();
for (const name of files) {
  const ext = path.extname(name).toLowerCase();
  const blobName = `uploads/legacy/${name}`;
  const base = (env.AZURE_STORAGE_PUBLIC_URL
    ?? `https://${env.AZURE_STORAGE_ACCOUNT}.blob.core.windows.net/${env.AZURE_STORAGE_CONTAINER}`)
    .replace(/\/+$/, '');
  if (dryRun) {
    urlFor.set(name, `${base}/${blobName}`);
    continue;
  }
  const url = await uploadFileToBlob({
    filePath: path.join(uploadsDir, name),
    contentType: EXT_MIME[ext] ?? 'application/octet-stream',
    ext,
    blobName,
  });
  urlFor.set(name, url);
}
out(`${dryRun ? '[dry-run] would upload' : 'Uploaded'} ${urlFor.size} file(s) from ${uploadsDir}`);

// Matches "/uploads/<file>" relative, or "http(s)://any-host/uploads/<file>".
const LEGACY = /^(?:https?:\/\/[^/]+)?\/uploads\/([^/?#]+)(?:[?#].*)?$/;
let missing = 0;
function rewrite(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const m = LEGACY.exec(url);
  if (!m?.[1]) return undefined;
  const next = urlFor.get(decodeURIComponent(m[1]));
  if (!next) {
    missing += 1;
    out(`  ! no local file for ${url} (left unchanged)`);
  }
  return next;
}

// 2. Rewrite DB references (raw collection ops: no hooks, no validation churn)
await mongoose.connect(env.MONGO_URI);
let changedDocs = 0;

async function migrate(
  label: string,
  collection: mongoose.mongo.Collection,
  patch: (doc: mongoose.mongo.Document) => Record<string, unknown> | null,
): Promise<void> {
  let n = 0;
  for await (const doc of collection.find({})) {
    const set = patch(doc);
    if (!set) continue;
    n += 1;
    if (!dryRun) await collection.updateOne({ _id: doc['_id'] }, { $set: set });
  }
  changedDocs += n;
  out(`${label}: ${n} document(s) ${dryRun ? 'would change' : 'updated'}`);
}

const singleFields = (fields: string[]) => (doc: mongoose.mongo.Document) => {
  const set: Record<string, unknown> = {};
  for (const f of fields) {
    const next = rewrite(doc[f]);
    if (next) set[f] = next;
  }
  return Object.keys(set).length ? set : null;
};

await migrate('categories', Category.collection, singleFields(['image']));
await migrate('banners', Banner.collection, singleFields(['image', 'videoUrl', 'posterUrl']));
await migrate('products', Product.collection, (doc) => {
  const images = Array.isArray(doc['images']) ? (doc['images'] as unknown[]) : [];
  let hit = false;
  const next = images.map((u) => {
    const r = rewrite(u);
    if (r) hit = true;
    return r ?? u;
  });
  return hit ? { images: next } : null;
});
await migrate('orders', Order.collection, (doc) => {
  const items = Array.isArray(doc['items']) ? (doc['items'] as Record<string, unknown>[]) : [];
  let hit = false;
  const next = items.map((it) => {
    const r = rewrite(it['image']);
    if (!r) return it;
    hit = true;
    return { ...it, image: r };
  });
  return hit ? { items: next } : null;
});

await mongoose.disconnect();
out(`Done. ${changedDocs} document(s) ${dryRun ? 'would change' : 'changed'}; ${missing} reference(s) had no local file.`);
process.exit(0);
