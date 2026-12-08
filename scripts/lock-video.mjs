// Encrypts the walkthrough video and its poster for the passcode-protected /wearable-video/ page.
//
//   VIDEO_PASSCODE='…' node scripts/lock-video.mjs path/to/video.mp4 path/to/poster.jpg
//
// Writes two ciphertext blobs under public/video/ with random names and src/data/wearable-video.lock.json
// (salt, PBKDF2 iterations, a small check ciphertext, and the blob paths). The passcode itself is never
// written anywhere: the page derives the AES key from what the viewer types and decrypts in the browser.
// Re-run with a new cut or a new passcode; the old blobs are removed first.
import { createCipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const [videoPath, posterPath] = process.argv.slice(2);
const passcode = process.env.VIDEO_PASSCODE;
if (!videoPath || !posterPath || !passcode) {
  console.error("usage: VIDEO_PASSCODE='…' node scripts/lock-video.mjs <video.mp4> <poster.jpg>");
  process.exit(1);
}

const ITERATIONS = 300000;
const salt = randomBytes(16);
const key = pbkdf2Sync(passcode.normalize('NFKC'), salt, ITERATIONS, 32, 'sha256');

// Layout of every blob: iv (12 bytes) || ciphertext || GCM tag (16 bytes), which is what WebCrypto expects.
const seal = (plain) => {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  return Buffer.concat([iv, c.update(plain), c.final(), c.getAuthTag()]);
};

const outDir = join('public', 'video');
mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) if (f.endsWith('.bin')) unlinkSync(join(outDir, f));

const name = () => randomBytes(16).toString('hex') + '.bin';
const videoName = name();
const posterName = name();
writeFileSync(join(outDir, videoName), seal(readFileSync(videoPath)));
writeFileSync(join(outDir, posterName), seal(readFileSync(posterPath)));

const lock = {
  salt: salt.toString('base64'),
  iterations: ITERATIONS,
  check: seal(Buffer.from('amplifly')).toString('base64'),
  video: `/video/${videoName}`,
  poster: `/video/${posterName}`,
  videoType: 'video/mp4',
  posterType: 'image/jpeg',
};
writeFileSync(join('src', 'data', 'wearable-video.lock.json'), JSON.stringify(lock, null, 2) + '\n');
console.log('wrote', lock.video, lock.poster, 'and src/data/wearable-video.lock.json');
