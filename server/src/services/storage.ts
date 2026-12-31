// Media storage: Azure Blob Storage when configured, local disk otherwise.
//
// Blob layout: <container>/uploads/<yyyy>/<mm>/<uuid>.<ext>, container has
// anonymous *blob* read (not list) so stored URLs render directly in <img>.
import crypto from 'crypto';
import {
  BlobSASPermissions,
  BlobServiceClient,
  SASProtocol,
  StorageSharedKeyCredential,
  generateBlobSASQueryParameters,
  type ContainerClient,
} from '@azure/storage-blob';
import { env } from '../config/env.js';

export interface PresignedUploadResult {
  uploadUrl: string;
  fileUrl: string;
  /** Headers the client MUST send with the PUT to uploadUrl. */
  headers: Record<string, string>;
  expiresAt: string;
}

const SAS_TTL_SECONDS = 60;
const CACHE_CONTROL = 'public, max-age=31536000, immutable';

interface BlobCtx {
  credential: StorageSharedKeyCredential;
  container: ContainerClient;
  publicBase: string;
}

let ctx: BlobCtx | null | undefined;

function blob(): BlobCtx | null {
  if (ctx !== undefined) return ctx;
  const account = env.AZURE_STORAGE_ACCOUNT;
  const key = env.AZURE_STORAGE_KEY;
  if (!account || !key) {
    ctx = null;
    return ctx;
  }
  const credential = new StorageSharedKeyCredential(account, key);
  const service = new BlobServiceClient(`https://${account}.blob.core.windows.net`, credential);
  const container = service.getContainerClient(env.AZURE_STORAGE_CONTAINER);
  const publicBase = (env.AZURE_STORAGE_PUBLIC_URL ?? container.url).replace(/\/+$/, '');
  ctx = { credential, container, publicBase };
  return ctx;
}

export function isBlobStorageEnabled(): boolean {
  return blob() !== null;
}

function normaliseExt(ext: string): string {
  const clean = ext.replace(/^\./, '').toLowerCase();
  if (!/^[a-z0-9]{1,8}$/.test(clean)) throw new Error(`Invalid file extension: ${ext}`);
  return clean === 'jpeg' ? 'jpg' : clean;
}

export function newBlobName(ext: string): string {
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `uploads/${yyyy}/${mm}/${crypto.randomUUID()}.${normaliseExt(ext)}`;
}

function publicUrlFor(c: BlobCtx, blobName: string): string {
  return `${c.publicBase}/${blobName}`;
}

/** Upload a file already on local disk (multer temp file). Returns public URL. */
export async function uploadFileToBlob(input: {
  filePath: string;
  contentType: string;
  ext: string;
  blobName?: string;
}): Promise<string> {
  const c = blob();
  if (!c) throw new Error('Azure Blob Storage is not configured');
  const blobName = input.blobName ?? newBlobName(input.ext);
  await c.container.getBlockBlobClient(blobName).uploadFile(input.filePath, {
    blobHTTPHeaders: { blobContentType: input.contentType, blobCacheControl: CACHE_CONTROL },
  });
  return publicUrlFor(c, blobName);
}

/**
 * Short-lived, single-blob, create/write-only SAS URL for a direct browser PUT.
 * Equivalent of an S3 presigned PUT. Admin-only callers (enforced in route).
 */
export function getPresignedUploadUrl(input: {
  contentType: string;
  ext: string;
}): PresignedUploadResult {
  const c = blob();
  if (!c) throw new Error('Azure Blob Storage is not configured');
  const blobName = newBlobName(input.ext);
  const startsOn = new Date(Date.now() - 60_000); // tolerate clock skew
  const expiresOn = new Date(Date.now() + SAS_TTL_SECONDS * 1000);
  const sas = generateBlobSASQueryParameters(
    {
      containerName: c.container.containerName,
      blobName,
      permissions: BlobSASPermissions.parse('cw'),
      startsOn,
      expiresOn,
      protocol: SASProtocol.Https,
    },
    c.credential,
  ).toString();
  const blobClient = c.container.getBlockBlobClient(blobName);
  return {
    uploadUrl: `${blobClient.url}?${sas}`,
    fileUrl: publicUrlFor(c, blobName),
    headers: {
      'x-ms-blob-type': 'BlockBlob',
      'x-ms-blob-content-type': input.contentType,
      'x-ms-blob-cache-control': CACHE_CONTROL,
    },
    expiresAt: expiresOn.toISOString(),
  };
}

/** Boot-time check: container reachable with the configured key. */
export async function verifyBlobStorage(): Promise<'disabled' | 'ok'> {
  const c = blob();
  if (!c) return 'disabled';
  if (!(await c.container.exists())) {
    throw new Error(`Azure Blob container "${c.container.containerName}" does not exist`);
  }
  return 'ok';
}
