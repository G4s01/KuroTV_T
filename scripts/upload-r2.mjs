#!/usr/bin/env node
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';
import { Transform } from 'stream';

const [,, bucket, key, filePath, contentType] = process.argv;

if (!bucket || !key || !filePath) {
  console.error('Usage: node upload-r2.mjs <bucket> <key> <filePath> [contentType]');
  process.exit(1);
}

const endpoint = process.env.R2_ENDPOINT_URL;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

if (!endpoint || !accessKeyId || !secretAccessKey) {
  console.error('Errore: R2_ENDPOINT_URL, R2_ACCESS_KEY_ID o R2_SECRET_ACCESS_KEY non impostati in environment.');
  process.exit(1);
}

if (!fs.existsSync(filePath)) {
  console.error(`Errore: File non trovato ${filePath}`);
  process.exit(1);
}

const s3 = new S3Client({
  region: 'auto',
  endpoint: endpoint,
  credentials: {
    accessKeyId: accessKeyId,
    secretAccessKey: secretAccessKey,
  },
});

function formatBytes(bytes) {
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function renderProgressBar(uploaded, total, startTime) {
  const percentage = Math.min(100, Math.floor((uploaded / total) * 100));
  const barLength = 26;
  const filledLength = Math.round((barLength * percentage) / 100);
  const emptyLength = Math.max(0, barLength - filledLength);
  const bar = '█'.repeat(filledLength) + '░'.repeat(emptyLength);

  const elapsedSec = (Date.now() - startTime) / 1000;
  const speed = elapsedSec > 0 ? uploaded / elapsedSec : 0;
  const speedStr = `${formatBytes(speed)}/s`;
  const remainingSec = speed > 0 && uploaded < total ? Math.ceil((total - uploaded) / speed) : 0;
  const etaStr = remainingSec > 0 ? `ETA: ${remainingSec}s` : 'Completato';

  const output = `\r  [${bar}] ${percentage.toString().padStart(3)}% | ${formatBytes(uploaded)} / ${formatBytes(total)} | ${speedStr} | ${etaStr}`;
  process.stdout.write(output);
}

async function upload() {
  const fileStat = fs.statSync(filePath);
  const totalBytes = fileStat.size;
  const startTime = Date.now();
  let uploadedBytes = 0;

  console.log(`[R2] Caricamento di '${key}' (${formatBytes(totalBytes)}) su bucket '${bucket}'...`);
  renderProgressBar(0, totalBytes, startTime);

  const fileStream = fs.createReadStream(filePath);
  const progressStream = new Transform({
    transform(chunk, encoding, callback) {
      uploadedBytes += chunk.length;
      renderProgressBar(uploadedBytes, totalBytes, startTime);
      callback(null, chunk);
    },
  });

  fileStream.pipe(progressStream);

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: progressStream,
    ContentLength: totalBytes,
    ContentType: contentType || 'application/octet-stream',
  });

  await s3.send(command);
  renderProgressBar(totalBytes, totalBytes, startTime);
  console.log(`\n[R2] Caricamento completato con successo: ${key}`);
}

upload().catch((err) => {
  console.error('\n[R2] Errore durante il caricamento:', err.message || err);
  process.exit(1);
});
