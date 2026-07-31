# AgriGuard

[![AGRI-GUARD CI/CD Pipeline](https://github.com/disha-birari/AGRI-GUARD-/actions/workflows/ci.yml/badge.svg)](https://github.com/disha-birari/AGRI-GUARD-/actions/workflows/ci.yml)

Precision agronomy, multilingual crop advisory, market intelligence, and a role-based direct/B2B agricultural marketplace built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS 4**, and **Supabase**.

---

## Table of Contents

- [Overview](#overview)
- [Architecture & Role-Isolated Workspaces](#architecture--role-isolated-workspaces)
- [Core Modules & Safety Guardrails](#core-modules--safety-guardrails)
- [6-Stage Commercial Trade Lifecycle](#6-stage-commercial-trade-lifecycle)
- [API Reference](#api-reference)
- [Database Schema & Migrations](#database-schema--migrations)
- [Optional Python Crop Doctor Service](#optional-python-crop-doctor-service)
- [Supported Languages](#supported-languages)
- [Local Setup](#local-setup)
- [Testing & Verification](#testing--verification)
- [Known Limitations](#known-limitations)

---

## Overview

AgriGuard unifies farm-level agronomic decision support with a verified multi-role agricultural commerce platform:

- **Agronomic Decision Support:** Foliar screening with non-leaf rejection, perceptual dHash/SHA-256 duplicate checks, OCR pesticide label & Soil Health Card parsing, FAO-56 `Kc` irrigation & water-variance tracking, Pre-Harvest Interval (PHI) safety enforcement, PMFBY loss estimation, and a 9-language ICAR RAG voice advisor.
- **Safety-First AI:** Chemical pesticide recommendations are gated behind strict verification checks (`crop`, `diagnosis`, `location`, `product_label_and_concentration`, `safety_and_phi_info`, and confidence `>= 0.65`), escalating uncertain cases to human agronomists.
- **Verified Multi-Role Commerce:** Direct farmer-to-consumer (`Kisan-to-Kitchen`), B2B multi-farmer RFQs, FPO bulk aggregation with pro-rata payouts, agri-inputs marketplace, equipment rentals (`Krishi-Share`), logistics estimation, and an escrow-backed 6-stage commercial trade desk.

---

## Architecture & Role-Isolated Workspaces

AgriGuard enforces role-based access control across client workspaces, server-side API auth guards (`lib/server-auth.ts`), and Supabase Row-Level Security (RLS):

| Role | Workspace Routes | Key Capabilities |
| :--- | :--- | :--- |
| **Farmer / Seller** | `/app/dashboard`, `/app/direct`, `/seller/dashboard` | Crop diagnostics (`/app/scanner`), OCR label & soil card parser (`/app/ocr`), multilingual voice advisor (`/app/voice`), FAO-56 drip & soil ledger (`/app/irrigation`), weather spray window (`/app/weather`), mandi arbitrage (`/app/markets`), glut forecast (`/app/glut-forecast`), PMFBY & schemes (`/app/insurance`, `/app/schemes`), machinery rentals (`/app/machinery`), expert consultation (`/app/consultation`), KYC (`/app/verification`), and seller trade desk |
| **Commercial Buyer** | `/buyer/dashboard` | Dedicated workflows for **Wholesaler**, **Retailer**, **Restaurant**, **Exporter**, **Dealer**, and **Society** buyers: harvest catalog, multi-farmer RFQs, threaded negotiations, contract signing, delivery confirmation, escrow settlement, and PDF receipts |
| **Agronomist Expert** | `/expert/dashboard` | Escalated scan review queue, prescription verification, and live farmer consultation chat |
| **Operations Admin** | `/admin/dashboard`, `/admin/operations`, `/admin/verifications` | Platform telemetry, registered users/roles, KYC verification queue, and operational oversight |
| **Public & Shared** | `/`, `/marketplace`, `/inputs`, `/mandi-prices`, `/crop-doctor`, `/services` | Live public telemetry (Open-Meteo spray window & `ET0` + `/api/markets`), B2B/direct catalog, agri-inputs catalog, mandi rates, and crop doctor overview |

---

## Core Modules & Safety Guardrails

| Module | Source | Description |
| :--- | :--- | :--- |
| **Agronomic Calculations** | `lib/agri-calculations.ts` | Crop-specific FAO-56 `Kc` curves (`Tomato`, `Onion`, `Wheat`, `Chilli`, `Grapes`), emitter spacing & flow rate, soil-efficiency water savings vs. flood baseline, PMFBY stage caps & indemnity factors, input warnings, and explicit uncertainty bounds |
| **Agronomic Safety Gate** | `lib/agronomy-safety.ts` | Blocks chemical recommendations unless `crop`, `diagnosis`, `location`, `product_label_and_concentration`, `safety_and_phi_info`, and confidence `>= 0.65` are verified; unknown queries trigger clarification and escalation to `/app/consultation` |
| **Hybrid ICAR RAG Engine** | `lib/rag-engine.ts` | BM25 + 256-dim local trigram embedding cosine search (`lib/embeddings.ts`) with semantic caching (`lib/ai-cache.ts`) across 14 crop/disease protocols |
| **Multilingual NLP Router** | `lib/nlp-engine.ts`, `lib/voice-triage.ts` | Intent classification, crop/location/chemical entity extraction, and voice triage before diagnosis |
| **Foliar CV & Duplicate Hash** | `lib/ml-classifier.ts`, `lib/image-hash.ts` | RGB/HSV pixel feature extraction (non-leaf rejection) plus perceptual dHash & SHA-256 duplicate checks |
| **OCR Label & Soil Card Parser** | `lib/ocr-engine.ts`, `lib/client-ocr.ts` | Parses pesticide active ingredients/PHI and Soil Health Card NPK/pH values without fabricating missing fields |
| **PHI & Geo Safety** | `lib/phi-tracker.ts`, `lib/geo.ts` | Enforces longest active Pre-Harvest Interval waiting period across sprays and resolves user district/state coordinates |
| **Trade, FPO & Logistics** | `lib/trade-engine.ts`, `lib/fpo-aggregation.ts`, `lib/logistics.ts` | Buyer personas (`BUYER_PROFILES`), 6-stage lifecycle (`TRADE_STAGES`), 2% escrow fee breakdown, FPO pro-rata payouts, and vehicle transport/weight-discrepancy checks |
| **Security & Auth** | `lib/server-auth.ts`, `lib/rate-limit.ts`, `lib/api-schemas.ts` | Server-side auth verification, Zod request validation, and sliding-window rate limiting on AI and OTP endpoints |
| **PDF & Calendar Export** | `lib/pdf-builder.ts`, `lib/calendar-export.ts` | In-browser multi-page PDF 1.4 generation for contracts/payouts and RFC-5545 `.ics` spray/activity exports |

---

## 6-Stage Commercial Trade Lifecycle

```text
Enquiry (RFQ) ─▶ Quotation ─▶ Negotiation ─▶ Contract Signed ─▶ Order & Dispatch ─▶ Escrow Settlement
```

- Every state transition is enforced server-side in `app/api/trade/route.ts` with conflict guards (`409` on double-signing, quoting closed enquiries, settling before delivery, or double-settlement).
- Signed contracts and settled payouts generate downloadable PDF documents via `lib/pdf-builder.ts`.

---

## API Reference

All API routes live under `app/api/` with Zod schema validation (`lib/api-schemas.ts`) and server auth/rate-limit guards where applicable:

| Endpoint | Purpose |
| :--- | :--- |
| `/api/trade` | 6-stage RFQ, quotation, counter-offer, rejection, contract signing, dispatch/delivery, settlement, and append-only `trade_transactions` ledger |
| `/api/direct` | Kisan-to-Kitchen direct harvest batch listings and consumer/society pre-orders |
| `/api/marketplace` | B2B produce listings and multi-farmer RFQ matching |
| `/api/inputs` | Verified agri-inputs catalog with crop-protection label safety metadata |
| `/api/fpo` | FPO bulk aggregation batches and pro-rata farmer payouts |
| `/api/logistics` | Vehicle transport cost estimation and delivery weight-discrepancy tracking |
| `/api/payments` | Advance/balance payment terms and HMAC-SHA256 signed webhook verification |
| `/api/markets` | Net mandi realization after Haversine transport, loading, commission, and packaging deductions (`source`, `confidence`, `uncertaintyPct`, `disclaimer`) |
| `/api/glut` | Harvest glut warning with optional live AGMARKNET modal price pull (`source`, `confidence`, `uncertaintyBand`, `disclaimer`) |
| `/api/voice` | Multilingual Agri-Voice advisor combining NLP routing, ReAct tools, semantic cache, local ICAR RAG, optional LLM augmentation, and the safety gate |
| `/api/scan` | Leaf scan analysis and diagnostic triage |
| `/api/ocr` | Pesticide label & Soil Health Card OCR extraction |
| `/api/transcribe` | Voice audio transcription |
| `/api/chat` | Live farmer-expert consultation messages |
| `/api/consultations` | Agronomist escalation queue and consultation metrics |
| `/api/community` | Regional outbreak radar reporting |
| `/api/machinery`, `/api/machinery/rentals` | Krishi-Share equipment rental listings, overlap checks, and bookings |
| `/api/verification` | Multi-role KYC, GSTIN, and document expiry verification |
| `/api/auth/otp` | Rate-limited OTP authentication |
| `/api/admin/overview` | Platform-wide operational telemetry for admins |

---

## Database Schema & Migrations

- **Base Schema:** `supabase_schema.sql`
- **Versioned Migrations (`supabase/migrations/`):** 14 incremental SQL migrations covering:
  - Relational trade & immutable audit triggers (`20261227000100_relational_trade_and_audit.sql`)
  - Identity & KYC verification (`20261227000200_identity_and_verification.sql`)
  - Farms, fields, crops & activities (`20261227000300_farms_fields_crops_activities.sql`)
  - B2B Marketplace, Agri-Inputs, Crop Doctor, Expert Consultation, Mandi Intelligence, Irrigation/Soil, Equipment Rental, FPO Group Selling, Logistics, Payments/Invoices/Disputes, and Schemes/Insurance (`20261227000400` through `20261227001300`)

All private tables enforce participant-scoped RLS using `(select auth.uid())::text` and the `public.is_admin()` helper.

---

## Optional Python Crop Doctor Service

`services/crop-doctor-api/` provides a standalone **FastAPI** inference service scaffold (`main.py`, `agronomy_planner.py`):

- Runs OpenCV/Pillow image quality checks (resolution, brightness, blur variance) before routing to a calibrated model checkpoint.
- Returns an honest low-confidence screening response requiring agronomist escalation when no externally validated checkpoint is loaded.

```bash
cd services/crop-doctor-api
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

---

## Supported Languages

- **Voice / ICAR RAG Advisor (9 languages):** English, Hindi (`हिंदी`), Marathi (`मराठी`), Tamil (`தமிழ்`), Telugu (`తెలుగు`), Kannada (`ಕನ್ನಡ`), Bengali (`বাংলা`), Gujarati (`ગુજરાતી`), Punjabi (`ਪੰਜਾਬੀ`)
- **UI Navigation & Labels (5 languages):** English, `हिंदी`, `தமிழ்`, `తెలుగు`, `मराठी`

---

## Local Setup

### Prerequisites

- **Node.js** 20+ and **npm**
- *Optional:* Supabase project, Gemini/Groq/OpenRouter keys, `data.gov.in` API key, Python 3.11+ (for `services/crop-doctor-api`)

### Installation

```bash
git clone https://github.com/disha-birari/AGRI-GUARD-.git
cd AGRI-GUARD-
npm install
cp .env.example .env.local
```

### Environment Variables (`.env.local`)

All environment variables are optional for local demo/in-memory evaluation; configure them for persistent storage and live external integrations:

| Variable | Category | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Database / Auth | Supabase project URL (falls back to local/in-memory mode if unset) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Database / Auth | Supabase anonymous client key |
| `SUPABASE_SERVICE_ROLE_KEY` | Database / Auth | Server-side Supabase service role key for privileged operations |
| `GEMINI_API_KEY` | AI / Voice | Enables Gemini-augmented responses after local RAG & safety gate checks |
| `GROQ_API_KEY` | AI / Voice | Optional Groq LLM provider key |
| `OPENROUTER_API_KEY` | AI / Voice | Optional OpenRouter LLM provider key |
| `DATA_GOV_API_KEY` | Market Data | Enables live AGMARKNET modal prices in `/api/markets` and `/api/glut` |
| `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` | OTP / SMS | Enables live SMS OTP delivery via MSG91 |
| `RAZORPAY_KEY_ID`, `CASHFREE_APP_ID`, `PAYMENT_WEBHOOK_SECRET` | Payments | Payment gateway identifiers and HMAC-SHA256 webhook verification secret |
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_POSTHOG_KEY` | Observability | Optional Sentry error tracking and PostHog analytics |

### Development Commands

```bash
npm run dev               # Start local Next.js dev server (http://localhost:3000)
npm run build             # Production build
npm run start             # Start production server
npm run lint              # Run ESLint
npm test                  # Run unit & engine verification suite (55 assertions across 32 modules)
npm run seed:test         # Print staging/test seed fixture JSON
npm run test:integration  # Run live HTTP API integration & race-condition tests
npm run test:e2e          # Run Playwright browser E2E tests (e2e/marketplace.spec.ts)
```

---

## Testing & Verification

The GitHub Actions workflow (`.github/workflows/ci.yml`) validates every push and pull request to `main` across four gates:

1. `npm run lint` — ESLint static analysis
2. `npx tsc --noEmit` — TypeScript strict type checking
3. `npm test` — 55 automated unit/engine assertions across 32 modules (agronomic math, safety gates, RAG, NLP, CV/dHash, OCR, PDF builder, PHI tracker, trade lifecycle, FPO payouts, logistics, webhooks, schemes, and voice triage)
4. `npm run build` — Full Next.js production build

---

## Known Limitations

- **Supabase optional fallback:** Without Supabase credentials, authentication uses browser `localStorage` and API trade routes use in-memory stores (non-persistent across server restarts).
- **Live mandi & arrival data:** Without `DATA_GOV_API_KEY`, `/api/markets` uses reference APMC baseline prices (`±10%` uncertainty) and `/api/glut` uses a heuristic baseline (`±30%` uncertainty).
- **Payment gateway settlement:** Escrow holds and settlements are modeled in the relational database and `trade_transactions` ledger; live UPI/bank settlement disbursement requires external gateway credentials.
- **PMFBY estimates:** Loss payouts are indicative stage-aware estimates (`±20%` variance) and do not replace official Crop Cutting Experiments (CCE) or insurer surveyor verification.
- **E2E tests:** `npm run test:e2e` requires a running app server and Playwright browser binaries installed locally.
