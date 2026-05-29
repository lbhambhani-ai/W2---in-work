// Standalone SigV4 verifier - mirrors the n8n Code-node logic verbatim.
// Run: node n8n/test-payloads/_verify-sigv4.mjs
import crypto from 'node:crypto';

const accessKey = process.env.IV_AWS_ACCESS_KEY_ID;
const secretKey = process.env.IV_AWS_SECRET_ACCESS_KEY;
const region = 'us-west-2';
const bucket = 'instawork-prod-ops-w2-i9-docs-dev';
const service = 's3';

if (!accessKey || !secretKey) {
  throw new Error('Set IV_AWS_ACCESS_KEY_ID and IV_AWS_SECRET_ACCESS_KEY before running this verifier.');
}

const requestId = `sigv4-verify-${Date.now()}`;
const safe = (v) => String(v).trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'x';
const fileName = `${safe(requestId)}-drivers-license-front.png`;
const s3Key = `identity-verification/${safe(requestId)}/${fileName}`;

// Use the same tiny PNG body the test payload uses, decoded
const base64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const buffer = Buffer.from(base64, 'base64');
const mimeType = 'image/png';

const host = `${bucket}.s3.${region}.amazonaws.com`;
const method = 'PUT';

const now = new Date();
const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
const dateStamp = amzDate.substring(0, 8);

const payloadHash = crypto.createHash('sha256').update(buffer).digest('hex');

const canonicalUri = '/' + s3Key.split('/').map((seg) => encodeURIComponent(seg)).join('/');

const sse = 'AES256';
const canonicalHeaders =
  `content-type:${mimeType}\n` +
  `host:${host}\n` +
  `x-amz-content-sha256:${payloadHash}\n` +
  `x-amz-date:${amzDate}\n` +
  `x-amz-server-side-encryption:${sse}\n`;
const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date;x-amz-server-side-encryption';

const canonicalRequest = [
  method,
  canonicalUri,
  '',
  canonicalHeaders,
  signedHeaders,
  payloadHash,
].join('\n');

const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
const stringToSign = [
  'AWS4-HMAC-SHA256',
  amzDate,
  credentialScope,
  crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
].join('\n');

const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
const kDate = hmac('AWS4' + secretKey, dateStamp);
const kRegion = hmac(kDate, region);
const kService = hmac(kRegion, service);
const kSigning = hmac(kService, 'aws4_request');
const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
const url = `https://${host}${canonicalUri}`;

console.log('=== SigV4 inputs ===');
console.log('URL:                 ', url);
console.log('amzDate:             ', amzDate);
console.log('payloadHash:         ', payloadHash);
console.log('credentialScope:     ', credentialScope);
console.log('canonicalRequest:\n' + canonicalRequest);
console.log('---');
console.log('PUTting', buffer.length, 'bytes to S3...');

const res = await fetch(url, {
  method: 'PUT',
  headers: {
    Authorization: authorization,
    'Content-Type': mimeType,
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    'x-amz-server-side-encryption': sse,
  },
  body: buffer,
});

console.log('=== Response ===');
console.log('HTTP status:', res.status);
console.log('ETag:       ', res.headers.get('etag'));
console.log('x-amz-request-id:', res.headers.get('x-amz-request-id'));
const body = await res.text();
if (body) console.log('body:\n' + body);

if (res.status >= 200 && res.status < 300) {
  console.log('\n✅ SigV4 algorithm is correct. S3 accepted the PUT.');
  console.log('   Key:    ', s3Key);
  console.log('   Bucket: ', bucket);
} else {
  console.log('\n❌ S3 rejected the PUT. See body above.');
  process.exit(1);
}
