#!/usr/bin/env node
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';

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

async function upload() {
  const fileStream = fs.createReadStream(filePath);
  const fileStat = fs.statSync(filePath);

  console.log(`[R2] Caricamento di ${key} (${(fileStat.size / (1024 * 1024)).toFixed(2)} MB) su bucket '${bucket}'...`);

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: fileStream,
    ContentLength: fileStat.size,
    ContentType: contentType || 'application/octet-stream',
  });

  await s3.send(command);
  console.log(`[R2] Caricamento completato con successo: ${key}`);
}

upload().catch((err) => {
  console.error('[R2] Errore durante il caricamento:', err.message || err);
  process.exit(1);
});

