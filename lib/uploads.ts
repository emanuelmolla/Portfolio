import { randomUUID } from 'node:crypto'
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import sharp from 'sharp'

/**
 * Image uploads, stored in Cloudflare R2.
 *
 * ONE seam. Everything above this file asks for `uploadImage(file)` and gets back
 * a url plus real dimensions; nothing above it knows who stores the bytes, because
 * Media.url is only ever a string and the schema has no opinion about who serves it.
 *
 * WHY R2 AND NOT CLOUDINARY (changed 2026-12-15). The deciding argument is egress.
 * Cloudinary's free tier spends one credit budget on bandwidth and transformations
 * together, and the entire point of this rewrite is to be crawled hard by search
 * engines, link-preview bots and AI crawlers. That is exactly the traffic shape
 * that eats a bandwidth budget, and R2 does not charge for egress at all. The
 * domain living on Cloudflare is what makes the bucket servable under a subdomain
 * in the first place.
 *
 * WHAT THAT COSTS US. R2 is object storage and nothing else: it will not resize,
 * convert or blur anything. Cloudinary rendered the blur placeholder from a URL,
 * so that work is now `sharp`, here, at upload time. The old comment in this file
 * argued against sharp on the grounds that it adds a native dependency to a
 * serverless function for one 600-byte thumbnail. That was true while a
 * transformation service was already in the stack. It stops being an argument once
 * the store cannot transform, and Next's own image optimiser pulls sharp in anyway.
 *
 * WHY THE BYTES STILL GO THROUGH THE SERVER. R2's native pattern is a presigned
 * PUT straight from the browser, which would also lift the request-size ceiling
 * described on MAX_IMAGE_BYTES. It is deliberately not used here: a presigned PUT
 * lets the client write ANY bytes to that key, so the magic-byte check could only
 * run after the object already existed, and validating-then-storing is the
 * stronger property. The ceiling is not binding for screenshots either, since the
 * ones in public/shots run 15KB to 96KB. If a genuinely large file ever needs
 * uploading, presigning is the documented upgrade and it touches only this file
 * and useUpload.ts.
 */

export interface UploadResult {
  url: string
  width: number
  height: number
  bytes: number
  format: string
  /**
   * A data: URI holding a 16px-wide blurred JPEG, for next/image's `placeholder`.
   * Null when it could not be produced: the renderer treats it as optional, so a
   * missing one costs a plain box rather than a broken image.
   */
  blurDataURL: string | null
}

export type Uploaded = { ok: true; image: UploadResult } | { ok: false; error: string }

/**
 * Vercel caps a serverless function's request body at 4.5MB, so anything larger
 * is rejected by the platform before this code runs and the editor would see a
 * generic network failure instead of a reason. Refusing it here, under that
 * ceiling, is the difference between a message and a mystery.
 *
 * This ceiling is a property of routing the bytes through the function, not of
 * R2, which takes multi-gigabyte objects. See the presigning note above.
 */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024

/**
 * Magic bytes, not the Content-Type the browser sent.
 *
 * File.type is derived from the extension on most platforms, so it is a claim
 * about the filename rather than about the contents. Same reasoning as the resume
 * PDF check, and the same reason it is worth doing: renaming notes.txt to
 * shot.png is enough to pass a MIME check.
 */
export function imageFormat(bytes: Uint8Array): string | null {
  const b = bytes
  if (b.length < 12) return null

  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png'
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg'
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'gif'

  // RIFF....WEBP
  const riff = String.fromCharCode(b[0], b[1], b[2], b[3])
  const webp = String.fromCharCode(b[8], b[9], b[10], b[11])
  if (riff === 'RIFF' && webp === 'WEBP') return 'webp'

  // ....ftypavif / ftypheic
  const brand = String.fromCharCode(b[4], b[5], b[6], b[7], b[8], b[9], b[10], b[11])
  if (brand.startsWith('ftyp') && /avif|heic|mif1/.test(brand)) return 'avif'

  return null
}

/** The content type R2 should serve the object back as. */
export function contentTypeFor(format: string): string {
  return `image/${format}`
}

export function uploadsConfigured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET &&
      process.env.R2_PUBLIC_BASE_URL
  )
}

/** Shown in the admin diagnostics panel, so it names the bucket, never the keys. */
export function storageLabel(): string {
  return process.env.R2_BUCKET ?? ''
}

/** Everything the site uploads goes here, so it is separable from v1's files. */
const FOLDER = 'portfolio'

/**
 * The object key.
 *
 * A UUID, with the original filename kept only as a readable suffix. Two reasons:
 * screenshots are routinely called `Screenshot 2026-12-15 at 09.41.22.png` and
 * would collide or need escaping, and a guessable key in a public bucket lets
 * someone enumerate what is stored.
 *
 * The extension comes from the sniffed format and never from the name, so a file
 * called shot.png that is really a JPEG is stored and served as the JPEG it is.
 */
export function objectKey(originalName: string, format: string): string {
  const stem = originalName
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)

  const id = randomUUID()
  return stem ? `${FOLDER}/${id}-${stem}.${format}` : `${FOLDER}/${id}.${format}`
}

/** Joins the public base and the key without doubling or dropping the slash. */
export function publicUrl(key: string): string {
  const base = (process.env.R2_PUBLIC_BASE_URL ?? '').replace(/\/+$/, '')
  return `${base}/${key}`
}

/**
 * The blurred placeholder, generated from the bytes we already hold.
 *
 * Cloudinary used to render this from a URL, which meant a network round-trip
 * back out to the store in the middle of an upload request, with a timeout and a
 * silent null on failure. Doing it in-process removes that failure mode.
 *
 * It is deliberately NOT a reason to fail an upload. A placeholder is a nicety;
 * losing a screenshot because its thumbnail did not render is not a trade worth
 * making, so every failure path here returns null and the upload still counts.
 *
 * 16px wide: large enough to carry the colours, small enough that the data URI
 * stays under a kilobyte and can sit in the HTML without paying for itself twice.
 * A real 1440x900 screenshot comes out around 300 bytes.
 */
export async function blurPlaceholder(bytes: Uint8Array): Promise<string | null> {
  try {
    const buf = await sharp(bytes).resize(16).blur(2).jpeg({ quality: 40 }).toBuffer()

    // A placeholder bigger than a couple of kilobytes is no longer a placeholder;
    // it is a second image shipped inline on every render.
    if (buf.byteLength === 0 || buf.byteLength > 4096) return null

    return `data:image/jpeg;base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

/**
 * Intrinsic dimensions, read off the file.
 *
 * Required, not optional: next/image cannot reserve space without them, and the
 * resulting layout shift is a Core Web Vitals signal working directly against the
 * ranking goal this rewrite exists to serve. Cloudinary returned these in its
 * upload response; sharp reads them from the header, which is the same
 * information from a source we control.
 */
export async function imageSize(
  bytes: Uint8Array
): Promise<{ width: number; height: number } | null> {
  try {
    const { width, height } = await sharp(bytes).metadata()
    if (!width || !height) return null
    return { width, height }
  } catch {
    return null
  }
}

let client: S3Client | null = null

/** For scripts that load credentials after this module was first imported. */
export function resetR2Client(): void {
  client = null
}

/**
 * One client per process, like the database pool and for the same reason: a
 * serverless instance handles many invocations and rebuilding the signer on each
 * one is waste. R2 ignores the region but the SDK requires one, and `auto` is
 * what Cloudflare documents.
 */
export function r2(): S3Client {
  client ??= new S3Client({
    region: 'auto',
    /**
     * R2_ENDPOINT overrides the derived endpoint, for pointing at a local
     * S3-compatible server in development. Unset in production, where the
     * account id is the only thing that should decide where bytes go.
     */
    endpoint:
      process.env.R2_ENDPOINT || `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    forcePathStyle: Boolean(process.env.R2_ENDPOINT),
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID as string,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY as string,
    },
  })
  return client
}

export async function uploadImage(file: File): Promise<Uploaded> {
  if (!uploadsConfigured()) {
    return { ok: false, error: 'Uploads are not configured. See R2_* in .env.example.' }
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      error: `That file is ${(file.size / 1024 / 1024).toFixed(1)}MB. The limit is ${
        MAX_IMAGE_BYTES / 1024 / 1024
      }MB.`,
    }
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  const format = imageFormat(bytes)
  if (!format) {
    return {
      ok: false,
      error:
        'That is not an image. The file does not begin like a PNG, JPEG, GIF, WebP or AVIF, whatever it is named.',
    }
  }

  // Before the bytes are stored, not after. This is the reason the upload is
  // proxied rather than presigned; see the note at the top of this file.
  const size = await imageSize(bytes)
  if (!size) {
    return { ok: false, error: 'That image could not be read, so its dimensions are unknown.' }
  }

  const key = objectKey(file.name, format)

  try {
    await r2().send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: key,
        Body: bytes,
        ContentType: contentTypeFor(format),
        /**
         * The key carries a UUID and is never reused, so the object at a given
         * URL can never change. That makes it safe to cache forever, which is
         * the point of putting it behind a CDN at all.
         */
        CacheControl: 'public, max-age=31536000, immutable',
      })
    )
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }

  return {
    ok: true,
    image: {
      url: publicUrl(key),
      width: size.width,
      height: size.height,
      bytes: bytes.byteLength,
      format,
      blurDataURL: await blurPlaceholder(bytes),
    },
  }
}
