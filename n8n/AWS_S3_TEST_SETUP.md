# Identity Verification — AWS S3 Test Workflow

This document explains how to import and run `identity-verification-aws-s3-test.workflow.json`, a derivative of `Identity Verification - ChatGPT Vision (5).json` that swaps the Google Drive upload for a direct AWS S3 PUT into `instawork-prod-ops-w2-i9-docs-dev`.

The workflow is intentionally inactive on import (`"active": false`) and uses a separate webhook path (`identity/verify-document-test`) so it never collides with production traffic.

---

## Why this workflow doesn't use n8n's AWS credential

n8n's `predefinedCredentialType: aws` HTTP-request signer pre-flights every S3 upload with an `s3:GetBucketLocation` call. The dev IAM user `prod-ops-n8n-w2-i9-automation-dev` has an **explicit deny** on `s3:GetBucketLocation`, which makes that signer unusable here (and IAM cannot be opened up).

The workflow sidesteps the entire problem by **hand-rolling the AWS SigV4 signature in a Code node** and sending the PUT through a plain HTTP Request node with no credential bound. The only AWS API call the workflow makes is the actual `PutObject` — nothing else.

> Validated locally with `node n8n/test-payloads/_verify-sigv4.mjs` → HTTP 200 from S3 using the dev key, file persisted under `identity-verification/<requestId>/...`.

---

## 1. Bucket + credential summary

| Setting | Value |
| --- | --- |
| Region | `us-west-2` |
| Bucket | `instawork-prod-ops-w2-i9-docs-dev` |
| Object key prefix | `identity-verification/<requestId>/<filename>` |
| Server-side encryption | `AES256` |
| Webhook path | `POST /webhook/identity/verify-document-test` |
| IAM user | `prod-ops-n8n-w2-i9-automation-dev` |
| Access key id | `IV_AWS_ACCESS_KEY_ID` secure value |
| Secret access key | `IV_AWS_SECRET_ACCESS_KEY` secure value |
| Optional overrides | n8n Variables `IV_AWS_ACCESS_KEY_ID`, `IV_AWS_SECRET_ACCESS_KEY`, `IV_AWS_REGION`, `IV_AWS_BUCKET` |

Set the n8n Variables (Settings → Variables) before running the workflow. The workflow intentionally does not store AWS keys inline.

---

## 2. One-time setup in n8n

### 2a. Set credentials in n8n Variables

Set:

| Variable | Value |
| --- | --- |
| `IV_AWS_ACCESS_KEY_ID` | new access key id |
| `IV_AWS_SECRET_ACCESS_KEY` | new secret access key |
| `IV_AWS_REGION` | `us-west-2` (only override if changed) |
| `IV_AWS_BUCKET` | `instawork-prod-ops-w2-i9-docs-dev` (only override if changed) |

The Code node reads `$vars.IV_AWS_*` and fails fast if the keys are missing.

### 2b. Confirm the Gemini credential exists

The `Analyze ID Document` and `Analyze ID Document (Fallback)` nodes reference the existing `Prod Ops Gemini Key` Google PaLM credential (id `m4VCWj43BbfwQLJf`). Same credential as the production workflow — no setup needed.

### 2c. Import the workflow

1. **Workflows → Import from File → `n8n/identity-verification-aws-s3-test.workflow.json`**.
2. **No AWS credential to wire up.** The `Upload ID Image To S3` node has no credential dropdown to fill in.
3. Confirm the `Analyze ID Document` nodes resolve `Prod Ops Gemini Key` automatically.
4. Toggle the workflow **active** (top-right of the canvas).

---

## 3. Smoke test it

A sample payload is at `n8n/test-payloads/drivers-license-front.json`.

```bash
curl -X POST "https://instawork.app.n8n.cloud/webhook/identity/verify-document-test" \
  -H "Content-Type: application/json" \
  --data @n8n/test-payloads/drivers-license-front.json
```

A successful response looks like:

```json
{
  "success": true,
  "requestId": "test-dl-front-001",
  "source": "n8n-gemini-vision",
  "s3FileKey": "identity-verification/test-dl-front-001/test-dl-front-001-drivers-license-front.png",
  "s3FileUrl": "https://instawork-prod-ops-w2-i9-docs-dev.s3.us-west-2.amazonaws.com/identity-verification/test-dl-front-001/test-dl-front-001-drivers-license-front.png",
  "userMessage": "...",
  "analysis": { ... }
}
```

If S3 rejects the PUT, the `Prepare Context Data` node throws with the S3 response body inline so you can see exactly what AWS complained about (e.g. `<Error><Code>AccessDenied</Code><Message>...</Message></Error>`).

---

## 4. What changed vs. the original

The original `Identity Verification - ChatGPT Vision (5).json` flowed:

```
Webhook → Validate → Convert Base64 → Upload to Google Drive → Prepare Context → Gemini → Format → Respond
```

This test workflow flows:

```
Webhook → Validate → Convert + Sign for S3 (hand-rolled SigV4)
       → HTTP PUT to S3 (no n8n credential, signed headers from previous node)
       → Prepare Context → Gemini (2.5-flash → 2.0-flash fallback) → Format → Respond 200
```

Concrete changes:

1. **Storage swap** — Google Drive node removed.
2. **Signing moved client-side** — `Convert Base64 To Binary` was replaced by `Convert + Sign for S3`, a single Code node that decodes the image, sanitises the S3 key, and computes the SigV4 `Authorization` header inline using Node's built-in `crypto`. No AWS API calls.
3. **HTTP Request node has no credential** — `authentication` is not set; the four `x-amz-*` headers + `Authorization` + `Content-Type` are passed in from the Code node as plain header parameters. Body is `binaryData` from the `data` field.
4. **No `GetBucketLocation`** — bypassing n8n's predefined AWS credential type avoids the explicit-deny crash that broke earlier attempts.
5. **URL-safe S3 keys** — `requestId`, `selectedDocumentType`, and `documentSide` are sanitised to `[A-Za-z0-9._-]` so the SigV4 canonical URI exactly matches the wire URI.
6. **IAM allow-list prefix** — keys are written under `identity-verification/...` (matches the `s3:PutObject` allow-list for the dev IAM user).
7. **AES256 SSE** — the request is signed with `x-amz-server-side-encryption: AES256` so objects are encrypted at rest.
8. **Downstream renamed** — `googleDriveFileId` is gone. `Prepare Context Data` and `Format Final Response` expose `s3FileKey` + `s3FileUrl` instead.
9. **Webhook path** — `identity/verify-document-test`, kept separate from prod.
10. **No pin data, no dry run, inactive on import** — clean importable file. Toggle active in n8n when ready.
11. **No separate S3-failure responder** — if S3 returns non-2xx, the `Prepare Context Data` Code node throws with the AWS XML response body in the error message. n8n surfaces that in Executions and (with `Respond to Webhook` set up downstream) you can wire a dedicated handler later if needed.

---

## 5. Pointing the React app at this webhook (optional)

```bash
export DOCUMENT_VALIDATION_SERVICE_URL="https://instawork.app.n8n.cloud/webhook/identity/verify-document-test"
npm run dev:server
```

The server (`server/app.ts`) reads `DOCUMENT_VALIDATION_SERVICE_URL` and proxies the browser request — same contract as the original Google Drive workflow.

---

## 6. Local SigV4 sanity test

The included `n8n/test-payloads/_verify-sigv4.mjs` runs the exact same signing algorithm the workflow uses and PUTs a tiny PNG directly to S3. Use it any time you want to verify the dev credentials still work without going through n8n:

```bash
node n8n/test-payloads/_verify-sigv4.mjs
```

A successful run prints `HTTP status: 200` and an ETag.
