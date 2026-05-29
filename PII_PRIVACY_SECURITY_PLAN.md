# PII Privacy, Security, and Fraud-Prevention Plan

## Purpose

This document describes the current privacy/security posture of the W-2 and I-9 onboarding simulation app, the known gaps, and the plan required before using it with real user PII or employment eligibility documents.

This is not legal advice. Before collecting or processing real PII, government IDs, I-9 documents, SSNs, or document images, the final design must be reviewed by Legal, Security, Privacy, Compliance, and the owners of any production document-validation program.

## Executive Summary

The current app is a simulation that sends sensitive profile and document data to external workflow and AI services. It currently uses:

- Replit/Node/Express for the app backend.
- n8n webhooks for Document Validation, I-9 verification, and audit logging.
- Google Gemini Vision inside n8n for document analysis.
- Google Drive for uploaded document images.
- Google Sheets for audit logging.
- Optional local Python OCR fallback for document validation.

For a production system handling real PII, the recommended direction is:

1. Do not rely on public unauthenticated n8n webhooks for sensitive document verification.
2. Do not store full PII, SSNs, document images, or public Drive links in Google Sheets.
3. Move sensitive processing into a controlled backend service with strict authentication, retention, logging, encryption, and access controls.
4. Use direct enterprise LLM/provider APIs or a vetted gateway with a signed Data Processing Agreement (DPA), zero-retention/no-training terms, regional controls where needed, and auditable access logs.
5. Do not replace production identity/fraud systems such as Persona without Security/Fraud approval. If Persona prevents browser access and this app creates a browser-based path around that control, treat that as a fraud risk and presumed fraud unless explicitly approved.

## Current Data Flow

1. User enters W-2/profile details in the browser.
2. User uploads identity/I-9 document images.
3. Frontend sends base64 images plus profile data to the Express API.
4. Express forwards identity requests to `DOCUMENT_VALIDATION_SERVICE_URL`.
5. Express forwards I-9 requests to `I9_VERIFICATION_URL`.
6. n8n converts base64 images to binary and uploads document images to Google Drive.
7. n8n sends document images and profile fields to Gemini Vision for extraction and validation.
8. n8n returns analysis, flags, user messages, and Google Drive file IDs.
9. Frontend records audit attempts and summaries through `/api/audit-log`.
10. Express forwards audit logs to `AUDIT_LOG_WEBHOOK_URL` when configured.
11. Audit workflow writes normalized event data to Google Sheets.

## Data Categories Processed

Potentially sensitive fields include:

- Legal first, middle, and last name.
- Date of birth.
- SSN or partial SSN.
- Address, email, phone number.
- Citizenship/immigration attestation status.
- I-9 selected document types.
- Government ID images.
- Passport/passport card, driver license, state ID, permanent resident card, EAD, SS card, birth certificate, and other I-9 document images.
- Extracted document numbers, DOB, expiry dates, issue dates, addresses, A-numbers, and MRZ text.
- Google Drive file IDs/links.
- Verification outcome, fraud flags, mismatch flags, and feedback text.

## Current PII Protection Measures

Measures already present or partially present:

- The app uses server-side routes rather than calling n8n directly from the frontend.
- The backend retries failed n8n verification calls and returns controlled failure messages.
- The audit endpoint validates event shape before forwarding.
- `AUDIT_LOG_WEBHOOK_SECRET` can add a shared-secret header for audit logging.
- `DOCUMENT_VALIDATION_SERVICE_SECRET` can add a shared-secret header for document validation.
- Images are cleared on back navigation in the frontend flow to reduce accidental reuse.
- The final UX states that the simulation does not complete real onboarding.
- Recent n8n prompt/formatter rules reject:
  - Screenshots.
  - Screen captures/photos of screens.
  - Scans.
  - Xerox/photocopies.
  - Printed copies.
  - Black-and-white copies.
  - Digital copies.
  - Tampered/sample/template documents.
- n8n formatter safety nets block critical model flags even if the model response is inconsistent.
- Document validation has a local Python OCR fallback option for resilience when n8n is unavailable.

These measures help, but they are not sufficient for production processing of real PII without additional controls listed below.

## Key Privacy and Security Gaps

### 1. Public Webhook Exposure

n8n webhooks are externally reachable URLs. If a webhook URL leaks or is guessed, it can receive sensitive payloads or abuse traffic.

Required controls:

- Require signed requests or HMAC authentication for every n8n webhook.
- Validate timestamp and nonce to prevent replay.
- Reject unsigned requests.
- Rate-limit requests by session/IP/account.
- Keep webhook URLs out of public repos, logs, screenshots, and docs.

### 2. PII in Google Drive and Google Sheets

Document images are uploaded to Google Drive and audit rows can include PII and Drive links. Google Sheets is not appropriate as the primary system of record for sensitive onboarding documents.

Required controls:

- Store only minimum audit data required.
- Do not store SSNs, full document numbers, full addresses, or public document links in Sheets.
- Replace Drive links with internal opaque IDs.
- Restrict Drive and Sheet access to a small approved group.
- Disable public link sharing.
- Add retention/deletion automation.
- Encrypt sensitive data at rest with managed keys where possible.
- Maintain an access review process.

### 3. LLM Data Processing Risk

Images and extracted PII are sent to an LLM provider through n8n. Provider terms, retention, training use, subprocessors, regions, and logging must be reviewed.

Required controls:

- Use enterprise terms with no training on submitted data.
- Confirm zero-retention or limited-retention mode where available.
- Execute a DPA and review subprocessors.
- Confirm data residency and cross-border transfer terms.
- Ensure prompts and outputs are not logged in provider dashboards beyond approved retention.
- Redact/minimize fields sent to the model when possible.

### 4. n8n Execution Logs

n8n executions may retain request payloads, images, extracted text, prompts, and model responses.

Required controls:

- Disable or minimize successful execution data retention.
- Shorten retention windows.
- Restrict n8n workspace access.
- Review credentials and workflow sharing.
- Avoid logging base64 images or full PII in Code nodes.
- Periodically purge old execution records.

### 5. Replit/Runtime Logs

Server logs currently include request IDs and some context. They should never include document images, SSNs, full names with DOB, or raw payloads.

Required controls:

- Scrub PII from logs.
- Keep logs structured and minimal.
- Apply retention limits.
- Restrict Replit project access.
- Store secrets only in Replit Secrets or a managed secrets store.

### 6. Browser-Based Document Capture Risk

The user raised that Persona prevents browser access and labels this as presumed fraud. If this app creates a browser-based document capture path that bypasses Persona controls, that is a major fraud and policy risk.

Required controls:

- Do not use this browser flow as a production replacement for Persona unless Fraud/Security explicitly approves.
- If Persona blocks browser access for this use case, mirror that policy here.
- Add device/app attestation or require native app capture for production.
- Add explicit warning that browser uploads are simulation-only.
- Prevent production acceptance of documents captured through a browser if policy labels that as presumed fraud.

## n8n vs OpenRouter vs Direct LLM API

### Option A: Keep n8n as Orchestration

Pros:

- Fast workflow iteration.
- Easy Google Drive/Sheets integration.
- Easy fallback and routing logic.

Cons:

- More places where PII can be logged.
- Webhook exposure risk.
- Workflow editor/admin access becomes sensitive.
- Harder to enforce code review, typed validation, and secrets hygiene.
- Execution history can become a PII repository.

Recommended only for:

- Internal prototypes.
- Non-production demos.
- Limited pilots with non-sensitive or synthetic data.

If kept for production:

- Put n8n behind authenticated backend-only calls.
- Require HMAC signed requests.
- Minimize execution retention.
- Disable payload logging where possible.
- Restrict workflow and credential access.
- Replace Google Sheets/Drive storage with controlled storage.

### Option B: Use OpenRouter

Pros:

- Single API surface for multiple models.
- Easier model switching.

Cons:

- Adds another data processor/subprocessor.
- Requires review of OpenRouter retention/training/subprocessor terms.
- Some downstream model providers may still process data depending on routing.
- More complex compliance story unless enterprise terms and routing restrictions are available.

Recommendation:

- Do not use OpenRouter for real PII unless Legal/Security approve its DPA, retention guarantees, provider routing controls, and no-training terms.
- If used, pin approved models/providers and disable fallback to unapproved providers.

### Option C: Direct Enterprise LLM/API Integration

Pros:

- Fewer intermediaries.
- Cleaner security and compliance boundary.
- Easier to enforce no-training/zero-retention terms.
- Easier audit trail and access-control story.
- Easier to implement request signing, data minimization, and redaction.

Cons:

- More engineering work.
- Need backend service ownership and monitoring.
- Need structured prompt/version management.

Recommendation:

- For real PII production use, prefer direct enterprise APIs from a controlled backend service over n8n or OpenRouter.
- Keep n8n only for non-sensitive workflow prototyping or behind strict controls.

## Recommended Production Architecture

1. Browser/native app sends images to the app backend using authenticated sessions.
2. Backend validates session, rate limits, and creates an internal verification ID.
3. Backend uploads encrypted image to controlled private object storage.
4. Backend calls approved LLM/document verification provider directly.
5. Backend stores only minimal structured result fields.
6. Backend writes audit events to a secure audit store, not a general Google Sheet.
7. Audit rows contain opaque IDs, outcome, timestamps, model/prompt version, and non-PII reason codes.
8. Raw document images expire automatically after a short retention period.
9. Access to images/results is limited to approved roles with access logging.
10. All production acceptance decisions are reconciled with existing Persona/Fraud policy.

## Answers to Reviewer Questions

### What measures have been taken to protect PII?

Current measures:

- Server-side API routes proxy verification calls.
- Optional shared secret headers exist for identity and audit webhooks.
- Audit events are schema-validated before forwarding.
- The UI communicates that the flow is a simulation.
- Images are cleared when users navigate back in upload steps.
- n8n prompts and formatter rules reject screenshots, xerox/photocopies, scanned copies, tampered/sample/template documents, and side mismatches.
- Critical flags block continuation.

Required before production:

- HMAC auth on all webhooks.
- No public Drive links in audit logs.
- No SSNs or full document numbers in Sheets.
- Encryption, retention, deletion, and access review.
- DPA/no-training/retention review for LLM providers.
- Restricted n8n/Replit/Google access.
- Logs scrubbed for PII.


### Who has access to this information?

Current likely access groups:

- Developers with repo/Replit access.
- n8n workspace users with workflow/execution access.
- Google Drive credential owner and anyone with access to the Drive folder.
- Google Sheet users with access to the audit sheet.
- LLM provider processing systems and approved subprocessors.

Required access model:

- Define named roles: developer, operator, reviewer, security admin.
- Use least privilege.
- Remove broad Drive/Sheet sharing.
- Require periodic access reviews.
- Enable audit logs for access to documents and results.
- Keep credentials in managed secrets only.

### Can you share the testing done on this app?

Existing testing evidence in the repo:

- API tests cover n8n unavailable behavior, n8n response normalization, audit event forwarding, audit shared-secret header, and local audit skip behavior.
- Validation tests cover W-2/profile matching and document-upload validation cases.
- Manual webhook tests have been run during development for identity and I-9 document verification, including passport/passport card and side-detection cases.
- JSON workflow validation checks have been run after recent n8n edits.
- Formatter JavaScript syntax checks have been run for Identity and I-9 formatter nodes.

Required production test plan:

- Automated redaction/logging tests to verify no SSN/base64/document image is logged.
- Security tests for webhook auth, replay, missing signature, stale timestamp, and rate limiting.
- Fraud tests for screenshots, scans, photocopies, xerox copies, tampered templates, wrong side, wrong list, expired documents, name mismatch, DOB mismatch, suffix mismatch, and non-US documents.
- Provider failure tests for n8n/LLM timeout, malformed JSON, empty analysis, and fallback behavior.
- Access-control tests for Drive/object storage and audit records.
- Retention/deletion tests proving images and logs are deleted on schedule.

### What fraud prevention measures have been taken?

Current fraud controls:

- Document type matching.
- I-9 List A/B/C mismatch checks.
- Front/back side mismatch checks.
- Name and DOB match checks.
- Expiration checks.
- Tamper/sample/template rejection.
- Screenshot/screen-capture rejection.
- Scan/xerox/photocopy/printed-copy rejection.
- Human review flags for critical mismatches.
- Suffix matching rules for Jr/Sr/II/III/IV.
- A-number cross-checking for permanent resident cards was previously added in the I-9 flow.

Required production controls:

- Device and app integrity checks.
- Native app-only capture if Persona policy requires it.
- Liveness/selfie checks only through approved legal and privacy review if used.
- Velocity/rate limits.
- Duplicate document detection.
- Known fraud pattern detection.
- Reviewer queue with reason codes and audit trail.
- Policy alignment with Persona and fraud operations.

### Are you aware that Persona prevents browser access and that this will be labeled as presumed fraud?

Yes. That is a critical production policy concern.

If Persona blocks browser access for this document capture path, this app must not be used to bypass that control. For production, the app should either:

- remain simulation-only, or
- enforce the same browser restriction, or
- route users to the approved native app/Persona flow, or
- receive explicit written approval from Fraud, Security, Legal, and the identity platform owner before browser capture is allowed.

Any production acceptance of real identity/I-9 documents through a browser flow should be considered high risk and potentially presumed fraud unless the fraud policy is changed and approved.

## Compliance Considerations

Potentially relevant laws and obligations may include:

- GDPR/UK GDPR where applicable.
- CCPA/CPRA where applicable.
- State privacy laws.
- I-9 recordkeeping and employment eligibility obligations.
- FTC safeguards and unfair/deceptive practices considerations.
- Contractual obligations with Instawork users, customers, vendors, and subprocessors.
- Privacy laws that apply to selfie, face, or document validation workflows.
- Data breach notification laws.

Production readiness requires:

- Data inventory and Record of Processing Activities where applicable.
- Lawful basis/notice/consent review.
- Retention schedule.
- Data subject request handling.
- Vendor DPA/subprocessor review.
- Security review and threat model.
- Incident response runbook.

## Minimum Production Control Checklist

### Must Have Before Real PII

- Authentication on app sessions.
- HMAC-signed backend-to-n8n or direct provider calls.
- No public unauthenticated verification webhooks.
- No raw PII or document images in logs.
- No SSNs or full document numbers in Google Sheets.
- No public Google Drive links.
- Private encrypted document storage.
- Retention/deletion automation.
- Least-privilege access controls.
- Provider DPA/no-training/retention review.
- Approved fraud policy for browser/native capture.
- Security test plan passing.
- Incident response owner and escalation path.

### Should Have Soon After

- Central audit store with immutable append-only records.
- Structured reason codes instead of free-text PII.
- Model and prompt versioning.
- Human review tool with role-based access.
- Automated PII scanning on logs/audit exports.
- Monitoring and alerting for webhook abuse.
- Quarterly access reviews.

## Implementation Plan

### Phase 1: Immediate Hardening

Owner: app/backend + n8n owner.

1. Add HMAC auth to Identity, I-9, and audit webhooks.
2. Require backend-only calls to n8n.
3. Remove public Drive URLs from frontend/audit logs.
4. Stop logging full names, DOBs, SSNs, document numbers, and base64 images.
5. Reduce n8n execution retention and disable unnecessary payload logging.
6. Restrict Google Drive and Sheet access.
7. Add a simulation-only notice wherever real documents are requested.

### Phase 2: Data Minimization

Owner: app/backend + privacy.

1. Define the minimum audit schema.
2. Replace PII fields in audit logs with opaque session/document IDs.
3. Mask SSN/document numbers.
4. Store reason codes instead of full LLM explanations when possible.
5. Add retention/deletion jobs for document images and audit exports.

### Phase 3: Provider Decision

Owner: engineering + security + legal.

1. Review n8n, Google, Gemini, OpenRouter, and any direct LLM provider terms.
2. Confirm DPA, no-training, retention, subprocessors, and data residency.
3. Choose between:
   - direct enterprise LLM API from backend, recommended for production;
   - n8n with strict controls, acceptable for prototype/limited pilot;
   - OpenRouter only if enterprise terms and provider routing controls are approved.
4. Document approved providers and blocked providers.

### Phase 4: Fraud Alignment

Owner: Fraud/Security/Identity platform.

1. Confirm Persona browser-blocking policy.
2. Decide whether browser capture is prohibited here.
3. If prohibited, route users to the native app/Persona flow.
4. If allowed, document exception approval and compensating controls.
5. Add fraud analytics and reviewer escalation.

### Phase 5: Production Verification

Owner: QA + security.

1. Run functional verification tests.
2. Run fraud-case tests.
3. Run PII leakage tests.
4. Run webhook abuse tests.
5. Run retention/deletion tests.
6. Sign off with Legal, Security, Privacy, Fraud, and Product.

## Recommended Decision

For production real-PII usage, do not use the current n8n + Google Drive + Google Sheets architecture as-is.

Recommended path:

1. Keep this app as a simulation/prototype.
2. Build a controlled backend verification service for any real PII.
3. Use direct approved enterprise LLM/document verification APIs from that backend.
4. Remove public webhook and general-purpose spreadsheet storage from the sensitive path.
5. Align capture rules with Persona/Fraud policy before any real submission is accepted.

