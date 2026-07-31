# AgriGuard

Precision agronomy, multilingual crop advisory, market intelligence, and a role-based direct/B2B harvest marketplace built with Next.js 16 (App Router), React 19, TypeScript, and Supabase.

## Architecture & Role-Isolated Workspaces

AgriGuard separates users into four role-based workspaces guarded by `AppLayout` and Supabase Row-Level Security (RLS):

| Role | Workspace Route | Key Capabilities |
| :--- | :--- | :--- |
| **Farmer / Seller** | `/app/dashboard`, `/app/direct` | Crop diagnostics, OCR label & soil card parser, multilingual voice advisor, FAO-56 drip ledger, weather spray window, Mandi-Pro arbitrage, PMFBY estimator, machinery rentals, and seller trade desk |
| **Commercial Buyer** | `/buyer/dashboard` | Dedicated workflows for **Wholesaler**, **Retailer**, **Restaurant**, **Exporter**, **Dealer**, and **Society** buyers: harvest catalog, RFQs, threaded negotiations, contract signing, delivery confirmation, escrow settlement, and PDF receipts |
| **Agronomist Expert** | `/expert/dashboard` | Escalated scan review queue, prescription verification, and live farmer consultation chat |
| **Operations Admin** | `/admin/dashboard` | Platform telemetry, registered users/roles, and operational oversight |

### 6-Stage Commercial Trade Lifecycle

`Enquiry (RFQ)` → `Quotation` → `Negotiation` → `Contract Signed` → `Order & Dispatch` → `Escrow Settlement`

- Every transition is enforced server-side in `app/api/trade/route.ts` with conflict guards (`409` on double-signing, quoting closed enquiries, settling before delivery, or double-settlement).
- Signed contracts and settled payouts generate downloadable PDF documents (`lib/pdf-builder.ts`).

## Core Modules

| Module | Source | Description |
| :--- | :--- | :--- |
| **Validated Agronomic Calculations** | `lib/agri-calculations.ts` | Crop-specific FAO-56 `Kc` curves (`Tomato`, `Onion`, `Wheat`, `Chilli`, `Grapes`), user-editable emitter spacing & flow rate, soil-efficiency water savings vs flood baseline, PMFBY stage caps & indemnity factors, input warnings, and explicit uncertainty bounds |
| **Agronomic Safety Gate** | `lib/agronomy-safety.ts` | Blocks chemical pesticide recommendations unless `crop`, `diagnosis`, `location`, `product_label_and_concentration`, `safety_and_phi_info`, and confidence ≥ `0.65` are verified; unknown queries trigger clarification and escalation to `/app/consultation` |
| **Hybrid ICAR RAG Engine** | `lib/rag-engine.ts` | BM25 + 256-dim local trigram embedding cosine search across 14 crop/disease protocols |
| **Multilingual NLP Router** | `lib/nlp-engine.ts` | Intent classification, crop/location/chemical entity extraction, and automatic module routing |
| **Foliar CV & Duplicate Hash** | `lib/ml-classifier.ts`, `lib/image-hash.ts` | RGB/HSV pixel feature extraction (non-leaf rejection) plus perceptual dHash & SHA-256 duplicate checks |
| **OCR Label & Soil Card Parser** | `lib/ocr-engine.ts` | Parses pesticide active ingredients/PHI and Soil Health Card NPK/pH values without fabricating missing fields |
| **Trade Engine** | `lib/trade-engine.ts` | Shared buyer personas (`BUYER_PROFILES`), 6-stage lifecycle metadata (`TRADE_STAGES`), and settlement fee breakdown (2% platform fee) |
| **Public Telemetry** | `app/page.tsx` | Fetches live Open-Meteo spray window & reference `ET₀` for Nashik reference coords plus `/api/markets` price with source label and timestamp; illustrative scan UI is explicitly badged `SAMPLE DATA` |

## API Reference

| Endpoint | Methods | Purpose |
| :--- | :--- | :--- |
| `/api/trade` | `GET`, `POST` | Full RFQ, quotation, counter-offer, rejection, contract signing, dispatch/delivery, settlement, and append-only `trade_transactions` ledger |
| `/api/direct` | `GET`, `POST` | Kisan-to-Kitchen direct harvest batch listings and consumer/society pre-orders |
| `/api/markets` | `GET` | Net mandi realization after Haversine transport deductions; validates weight/coords and returns `source`, `confidence`, `uncertaintyPct`, and `disclaimer` |
| `/api/glut` | `GET` | Harvest glut warning with optional live AGMARKNET modal price pull, `source`, `confidence`, `uncertaintyBand`, and disclaimer |
| `/api/voice` | `POST` | Multilingual Agri-Voice advisor combining NLP routing, live ReAct tools, semantic cache, local ICAR RAG, Gemini (optional), and the strict agronomic safety gate |
| `/api/scan` | `POST` | Leaf scan analysis endpoint |
| `/api/ocr` | `POST` | Pesticide label & Soil Health Card OCR extraction |
| `/api/chat` | `GET`, `POST` | Live farmer-expert consultation messages |
| `/api/community` | `GET`, `POST` | Regional outbreak radar reporting |
| `/api/machinery` | `GET`, `POST` | Krishi-Share equipment rental listings and bookings |
| `/api/transcribe` | `POST` | Voice audio transcription |

## Database Schema & Migrations

- **Root Schema:** `supabase_schema.sql`
- **Versioned Migration:** `supabase/migrations/20261227000100_relational_trade_and_audit.sql`

Normalized relational trade tables (replacing legacy opaque `jsonb` blobs):
- `trade_enquiries` (RFQs, buyer type, status checks, indexes on `buyer_id`, `seller_id`, `batch_id`, `status`)
- `trade_negotiations` (threaded offers/counter-offers referencing `trade_enquiries`)
- `trade_contracts` (unique per enquiry, delivery/order lifecycle)
- `trade_settlements` (enforces `gross_amount_inr = platform_fee_inr + net_seller_payout_inr`)
- `trade_transactions` (append-only financial ledger: `escrow_hold`, `escrow_release`, `platform_fee`, `seller_payout`, `refund`)
- `audit_logs` (immutable change log populated by triggers on `trade_enquiries`, `trade_contracts`, and `trade_settlements`)

All private trade tables enforce participant-scoped RLS using `(select auth.uid())::text` and the `public.is_admin()` helper.

## Supported Languages

- **Voice / ICAR RAG Advisor (9 languages):** English, Hindi (हिंदी), Marathi (मराठी), Tamil (தமிழ்), Telugu (తెలుగు), Kannada (ಕನ್ನಡ), Bengali (বাংলা), Gujarati (ગુજરાતી), Punjabi (ਪੰਜਾਬੀ)
- **UI Navigation & Labels (5 languages):** English, हिंदी, தமிழ், తెలుగు, मराठी

## Local Setup

### Prerequisites
- Node.js 20+
- npm
- Optional: Supabase project and API keys

### Environment Variables (`.env.local`)
| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Enables persistent Supabase Auth & Postgres storage (falls back to local/in-memory demo mode if unset) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Supabase anonymous client key |
| `GEMINI_API_KEY` | Optional | Enables LLM-augmented responses after local RAG & safety gate checks |
| `DATA_GOV_API_KEY` | Optional | Enables live AGMARKNET modal prices in `/api/markets` and `/api/glut` (otherwise uses reference baseline with explicit low-confidence labels) |

### Commands

```bash
npm install          # Install dependencies
npm run dev          # Start local Next.js dev server
npm run build        # Production build
npm run lint         # ESLint check
npm test             # Run unit/engine verification suite (32 tests)
npm run seed:test    # Print staging/test seed fixture JSON
npm run test:integration  # Run live HTTP API integration & race-condition tests
npm run test:e2e     # Run Playwright browser E2E tests (e2e/marketplace.spec.ts)
```

## Known Limitations

- **Supabase optional fallback:** When Supabase env vars are absent, authentication uses browser `localStorage` and API trade routes use in-memory arrays (not persistent across server restarts).
- **Live mandi & arrival data:** Without `DATA_GOV_API_KEY`, `/api/markets` uses reference APMC baseline prices (`±10%` uncertainty) and `/api/glut` uses a heuristic baseline (`±30%` uncertainty). Historical arrival-volume regression is not yet connected.
- **Payment gateway:** Escrow holds and settlements are modeled in the relational database and transaction ledger; live UPI/bank/payment-gateway settlement integration is not yet connected.
- **PMFBY estimates:** Loss payouts are indicative stage-aware estimates (`±20%` variance) and never replace official Crop Cutting Experiments (CCE) or insurer surveyor verification.
- **E2E tests:** `npm run test:e2e` requires a running server and Playwright browser binaries installed locally.
