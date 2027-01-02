import "server-only";
import type { S3Client } from "@aws-sdk/client-s3";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { env, isProduction } from "@/config/env";
import { hmac, safeEqual } from "./ids";

const URL_TTL_SEC = 5 * 60;
const onS3 = () => Boolean(env.S3_RESUME_BUCKET);

let client: Promise<S3Client> | undefined;
/** One client for the whole process, so its connections are used again. */
function s3(): Promise<S3Client> {
  return (client ??= import("@aws-sdk/client-s3").then(({ S3Client }) => new S3Client({ region: env.AWS_REGION, ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}) })));
}

// ---- Local stand-in for S3. It only exists outside production. ----
function localPath(key: string): string {
  if (isProduction) throw new Error("S3 is not configured");
  if (!/^[\w-]+(?:\/[\w-]+)*\.(?:pdf|docx)$/.test(key)) throw new Error("bad storage key");
  return path.join(process.cwd(), ".data", "storage", ...key.split("/"));
}
const localSig = (method: string, key: string, exp: number, size: number) => hmac(env.CSRF_SECRET, `store:${method}:${key}:${exp}:${size}`);

function localUrl(method: "GET" | "PUT", key: string, size = 0): string {
  const exp = Math.floor(Date.now() / 1000) + URL_TTL_SEC;
  return `/api/v1/dev-storage?${new URLSearchParams({ key, exp: String(exp), size: String(size), sig: localSig(method, key, exp, size) })}`;
}

export function checkLocalUrl(method: "GET" | "PUT", q: URLSearchParams): { key: string; size: number } | null {
  if (isProduction || onS3()) return null;
  const key = q.get("key") ?? "";
  const exp = Number(q.get("exp"));
  const size = Number(q.get("size"));
  if (!(exp > Date.now() / 1000) || !safeEqual(q.get("sig") ?? "", localSig(method, key, exp, size))) return null;
  return { key, size };
}
export async function saveLocalFile(key: string, body: Buffer): Promise<void> {
  await mkdir(path.dirname(localPath(key)), { recursive: true });
  await writeFile(localPath(key), body);
}

// ---- Used by the app ----
/** The exact size and type are part of the signature, so a different file is refused by S3. */
export async function getUploadUrl(key: string, contentType: string, size: number): Promise<string> {
  if (!onS3()) return localUrl("PUT", key, size);
  const [{ PutObjectCommand }, { getSignedUrl }] = await Promise.all([import("@aws-sdk/client-s3"), import("@aws-sdk/s3-request-presigner")]);
  return getSignedUrl(await s3(), new PutObjectCommand({ Bucket: env.S3_RESUME_BUCKET, Key: key, ContentType: contentType, ContentLength: size }), {
    expiresIn: URL_TTL_SEC,
    signableHeaders: new Set(["content-type", "content-length"]),
  });
}

export async function getDownloadUrl(key: string, fileName: string): Promise<string> {
  if (!onS3()) return localUrl("GET", key);
  const [{ GetObjectCommand }, { getSignedUrl }] = await Promise.all([import("@aws-sdk/client-s3"), import("@aws-sdk/s3-request-presigner")]);
  const safe = fileName.replace(/[^\w.-]+/g, "-");
  return getSignedUrl(await s3(), new GetObjectCommand({ Bucket: env.S3_RESUME_BUCKET, Key: key, ResponseContentDisposition: `attachment; filename="${safe}"` }), { expiresIn: URL_TTL_SEC });
}

export async function getFileSize(key: string): Promise<number | null> {
  try {
    if (!onS3()) return (await stat(localPath(key))).size;
    const { HeadObjectCommand } = await import("@aws-sdk/client-s3");
    return (await (await s3()).send(new HeadObjectCommand({ Bucket: env.S3_RESUME_BUCKET, Key: key }))).ContentLength ?? null;
  } catch {
    return null;
  }
}

export async function readStoredFile(key: string): Promise<Buffer> {
  if (!onS3()) return readFile(localPath(key));
  const { GetObjectCommand } = await import("@aws-sdk/client-s3");
  const res = await (await s3()).send(new GetObjectCommand({ Bucket: env.S3_RESUME_BUCKET, Key: key }));
  if (!res.Body) throw new Error("empty object");
  return Buffer.from(await res.Body.transformToByteArray());
}

export async function saveFile(key: string, body: Buffer, contentType: string): Promise<void> {
  if (!onS3()) return saveLocalFile(key, body);
  const { PutObjectCommand } = await import("@aws-sdk/client-s3");
  await (await s3()).send(new PutObjectCommand({ Bucket: env.S3_RESUME_BUCKET, Key: key, Body: body, ContentType: contentType }));
}

export async function deleteFile(key: string): Promise<void> {
  if (!onS3()) return rm(localPath(key), { force: true });
  const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
  await (await s3()).send(new DeleteObjectCommand({ Bucket: env.S3_RESUME_BUCKET, Key: key }));
}

/** Deletes everything in one candidate's folder, also files the database no longer knows, such as `exports/<id>`. */
export async function deleteFolder(folder: string): Promise<void> {
  if (!/^[a-z]+\/[\w-]+$/.test(folder)) throw new Error("bad storage folder");
  if (!onS3()) {
    if (isProduction) throw new Error("S3 is not configured");
    return rm(path.join(process.cwd(), ".data", "storage", ...folder.split("/")), { recursive: true, force: true });
  }
  const { DeleteObjectsCommand, ListObjectsV2Command } = await import("@aws-sdk/client-s3");
  const Bucket = env.S3_RESUME_BUCKET;
  let next: string | undefined;
  do {
    const page = await (await s3()).send(new ListObjectsV2Command({ Bucket, Prefix: `${folder}/`, ContinuationToken: next }));
    const Objects = (page.Contents ?? []).map(({ Key }) => ({ Key }));
    if (Objects.length) {
      const { Errors } = await (await s3()).send(new DeleteObjectsCommand({ Bucket, Delete: { Objects, Quiet: true } }));
      if (Errors?.length) throw new Error(`${Errors.length} files could not be deleted`);
    }
    next = page.NextContinuationToken;
  } while (next);
}
