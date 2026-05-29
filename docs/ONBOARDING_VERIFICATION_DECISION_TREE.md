# Instawork W-2 & I-9 Onboarding — Verification Decision Guide

**Audience:** Product, operations, compliance, and leadership (non-technical).  
**Companion PDF:** `ONBOARDING_VERIFICATION_DECISION_TREE.pdf` (generated from `stakeholder-decision-tree.html`).

---

## What this document covers

This guide explains how the W-2 / I-9 **simulation** decides whether a worker can continue after uploading photos and profile information.

---

## Executive summary

| Topic | Summary |
|--------|---------|
| **Verification engines** | **n8n (cloud + Gemini)** and **local Python OCR** both produce analyses that are **compared to the same pass/fail checklist**. |
| **Priority** | **n8n is higher priority** (lower latency, production path, Google Drive). When n8n returns a valid result, **that comparison outcome drives the decision**. |
| **Local OCR** | Runs only after **n8n fails 3×** (government ID only). Its result is **compared with the same rules** and used when n8n could not respond. |
| **I-9** | **n8n only** — no local OCR; single-engine comparison against I-9 rules. |
| **Worker blocked when** | Compared outcome has any **critical** issue. |

**Dual-engine comparison (identity):** n8n and local OCR are two reviewers using the **same scorecard**. n8n wins when it responds successfully; local OCR supplies the comparison when n8n cannot.

---

## n8n vs local OCR — routing and comparison

```
Worker uploads government ID photo
         │
         ▼
┌────────────────────────────┐
│ ① n8n analysis (PRIMARY)   │  Up to 3 retries · lower latency
└─────────────┬──────────────┘
              │
     Valid?   ├── Yes ──► ③ Compare n8n vs checklist ──► Final decision (n8n wins)
              │
              No (3× failed)
              │
              ▼
┌────────────────────────────┐
│ ② Local OCR analysis       │
└─────────────┬──────────────┘
              │
     Valid?   ├── Yes ──► ③ Compare local OCR vs checklist ──► Final decision (OCR used)
              │
              No ──► Service unavailable
```

### Comparison matrix (both engines)

| Compared field | Pass requires |
|----------------|---------------|
| Document visible | Recognizable US government ID |
| Document type | Matches worker selection |
| Name & DOB | Match profile (when checked) |
| Flags | No critical flags |
| Compliance eligible | `true` after comparison |

### Engine comparison table

| | n8n (primary) | Local OCR (secondary) |
|---|----------------|----------------------|
| **Role in decision** | Compared first; **wins when valid** | Compared when n8n unavailable |
| **Priority** | Higher — lower latency | After n8n fails 3× |
| **Comparison rules** | Same checklist for both | Same checklist for both |

**I-9:** n8n only → compare vs I-9 checklist (List A/B/C, immigration status). No local OCR.

---

## Regenerating the PDF

```bash
npm run docs:decision-tree-pdf
```

Output: `docs/ONBOARDING_VERIFICATION_DECISION_TREE.pdf`

---

## Technical references

- `server/app.ts` — n8n first, local OCR fallback, shared `normalizeN8nAnalysis`
- `n8n/identity-verification-n8n-workflow.json`, `n8n/i9-document-verification.workflow.json`
- `shared/validation.ts`
