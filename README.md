# Sitzung — Online Psychotherapy Platform (FHIR R4 / EU-DSGVO)

**Live Demo (Vercel · Frankfurt `fra1`):** [https://sitzung.vercel.app](https://sitzung.vercel.app)

Production-oriented clinical platform for German/EU online psychotherapy practices (**Online-Psychotherapie**), built on **Next.js 16 (App Router)**, **React 19**, **MUI 7** with a bespoke editorial clinical design system (`Newsreader` + `IBM Plex Sans`/`Mono`, lateral **Karteikarte**), **Medplum FHIR R4**, **10 Idempotent Medplum Bots**, a **Provider-Agnostic Telemedicine Video Adapter**, **EU-Region AI & DSGVO-Guarded Voice**, and **Vercel (`fra1`) / GCP Cloud Run (`europe-west3` Frankfurt)** deployment manifests.

---

## Architecture Overview

```text
                        ┌──────────────────────────────────────────────┐
                        │   Browser (Therapist / Practice Admin UI)    │
                        │   German (de) primary · English (en) toggle  │
                        └──────────────────────┬───────────────────────┘
                                               │ HTTPS (X-Correlation-ID)
                                               ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                 Next.js 16 App Router (Cloud Run: europe-west3)              │
│   MUI 7 + SWR + react-hook-form/Zod · Standalone Node 22 Container (:8080)   │
├─────────────────────┬────────────────────────┬───────────────────────────────┤
│  FHIR & Bots API    │  Telemedicine Adapter  │  EU AI & Voice Privacy Layer  │
│  /api/fhir/*        │  /api/video/session    │  /api/ai/summarize            │
│  /api/bots/*        │  VIDEO_PROVIDER=       │  /api/ai/voice                │
│  /api/health        │   twilio|livekit|red   │  sanitizePhi() -> Gemini EU   │
│                     │                        │  422 PHI Block -> ElevenLabs  │
└─────────┬───────────┴───────────┬────────────┴───────────────┬───────────────┘
          │                       │                            │
          ▼                       ▼                            ▼
┌─────────────────────┐ ┌──────────────────────┐ ┌─────────────────────────────┐
│  Hybrid FHIR Store  │ │  Video Providers     │ │  External AI (EU / DPA)     │
│  • mock (in-memory  │ │  • Twilio (default)  │ │  • Google Gemini            │
│    DE seed data)    │ │  • LiveKit (switch)  │ │    (europe-west3 Frankfurt) │
│  • medplum (live    │ │  • RED Medical       │ │  • ElevenLabs TTS           │
│    Medplum R4 :8103 │ │    (KBV-certified)   │ │    (strict No-PHI 422 gate) │
│    + 10 Bots + PG + │ └──────────────────────┘ └─────────────────────────────┘
│    Redis)           │
└─────────────────────┘
```

### Clinical Domain Highlights (Germany / EU)
- **German-first UI (`de` default, `en` toggle)**: Supports German psychotherapy workflows including **Erstgespräch**, **Einzeltherapie**, **Akutbehandlung**, and **Gruppentherapie**.
- **German Insurance & Billing**: Supports `GKV`, `PKV`, and `Selbstzahler` patient records plus **EBM** (`EBM-35151`, `EBM-35425`) and **GOP** (`GOP-812`, `GOP-870`) encounter-to-claim generation.
- **DSGVO / GDPR Privacy Controls**:
  - Explicit patient consent validation (`consentSigned: true`) at intake.
  - Deterministic PHI pseudonymization (`sanitizePhi()`) before any Gemini request (names, emails, German phone numbers, DOB/dates, GKV/PKV insurance numbers).
  - Hard HTTP `422` block preventing PHI from reaching ElevenLabs TTS unless `confirmNoPhi: true` **and** automated PHI detection passes cleanly.
  - Structured JSON logs with automatic `[REDACTED_PHI]` scrubbing and end-to-end `X-Correlation-ID` propagation.
  - EU data residency pinned to **GCP `europe-west3` (Frankfurt)**.

---

## Repository Structure

```text
praxis-fhir-platform/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── health/route.ts              # Cloud Run & Docker health probe
│   │   │   ├── fhir/{overview,patients,appointments,encounters,claims}/route.ts
│   │   │   ├── bots/{route.ts,run/route.ts} # 10 Medplum Bots catalog & runner
│   │   │   ├── video/session/route.ts       # Twilio / LiveKit / RED adapter API
│   │   │   └── ai/{summarize,voice}/route.ts# Gemini EU & ElevenLabs DSGVO API
│   │   ├── layout.tsx                       # lang="de", AppProviders wrapper
│   │   └── page.tsx                         # Main ClinicalDashboard
│   ├── components/                          # MUI 7 UI (inline SVGs, no icons-material)
│   ├── locales/                             # de.ts (default), en.ts, i18n.ts
│   ├── lib/                                 # env.ts (Zod), logger.ts (PHI scrub), schemas.ts
│   └── modules/
│       ├── fhir/                            # Hybrid mock/Medplum store, DTO mappers, SWR hooks
│       ├── video/                           # VideoProvider interface + Twilio/LiveKit/RED
│       └── ai/                              # phi-sanitizer.ts, gemini-eu.ts, elevenlabs.ts
├── bots/                                    # 10 idempotent Medplum Bots + registry.ts
├── tests/unit/                              # Vitest unit + @medplum/mock bot tests
├── e2e/                                     # Playwright @smoke E2E tests
├── infra/
│   ├── medplum/medplum.config.json          # Local Medplum R4 config (Docker)
│   └── cloud-run/*.service.yaml             # GCP Cloud Run manifests (europe-west3)
├── .github/workflows/                       # ci.yml (PR gate) & deploy-cloud-run.yml (CD)
├── Dockerfile                               # Multi-stage Node 22 standalone (:8080, non-root)
├── docker-compose.yml                       # Postgres 16 + Redis 7 + Medplum + Frontend
└── AGENTS.md                                # AI & engineering guardrails
```

---

## Quick Start 1: Hybrid Mock Mode (Zero Docker Needed)

Run the entire clinical workspace immediately with realistic seeded German psychotherapy data (2 practitioners, 3 patients, 2 appointments, 1 encounter, 1 billing claim, 10 runnable bots, mock video & EU AI fallback):

### Prerequisites
- **Node.js 22+** and **npm 10+**

### Steps

```bash
# 1. Create local environment file (defaults to FHIR_MODE=mock, VIDEO_PROVIDER=twilio, locale=de)
cp .env.example .env.local

# 2. Install dependencies
npm install

# 3. Start Next.js 16 dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

- Health check: [http://localhost:3000/api/health](http://localhost:3000/api/health)
- Switch between German and English using the **DE / EN** toggle in the top bar.

---

## Quick Start 2: Full Local Medplum Docker Mode

Run a production-like local stack with **PostgreSQL 16**, **Redis 7**, **Medplum FHIR R4 Server (`:8103`)**, **Medplum Admin Console (`:3001`)**, and the **Next.js Frontend (`:3000`)**:

```bash
# Start full stack (defaults to FHIR_MODE=mock until Medplum client credentials are created)
docker compose up --build
```

### Services & Ports
| Service | URL | Purpose |
| --- | --- | --- |
| Clinical Frontend | `http://localhost:3000` | Next.js 16 standalone app (container port `8080`) |
| Medplum FHIR R4 API | `http://localhost:8103` | Live FHIR R4 server (`infra/medplum/medplum.config.json`) |
| Medplum Admin App | `http://localhost:3001` | Medplum admin console to register project & ClientApplication |
| PostgreSQL 16 | `localhost:5432` | Medplum primary FHIR database (`medplum`) |
| Redis 7 | `localhost:6379` | Medplum job queue, pub/sub & caching |

### Connecting Frontend to Live Local Medplum (`FHIR_MODE=medplum`)
1. Open Medplum Admin App at [http://localhost:3001](http://localhost:3001) and sign in (or register a local project).
2. Create a **ClientApplication** in Medplum Admin and copy its `Client ID`, `Client Secret`, and `Project ID`.
3. Update `.env` (or pass environment overrides):
   ```env
   FHIR_MODE=medplum
   NEXT_PUBLIC_MEDPLUM_BASE_URL=http://medplum-server:8103/
   NEXT_PUBLIC_MEDPLUM_CLIENT_ID=<your-client-id>
   MEDPLUM_CLIENT_SECRET=<your-client-secret>
   MEDPLUM_PROJECT_ID=<your-project-id>
   ```
   *(If running Next.js outside Docker with `npm run dev`, set `NEXT_PUBLIC_MEDPLUM_BASE_URL=http://localhost:8103/`.)*
4. Restart the frontend service:
   ```bash
   docker compose up -d frontend
   ```

---

## Switching Telemedicine Video Providers

The video layer implements a clean `VideoProvider` adapter (`src/modules/video/`). Switch providers without changing application code by updating `VIDEO_PROVIDER` in `.env.local` (or Cloud Run env vars):

| `VIDEO_PROVIDER` | Provider | KBV-Certified (Germany) | Required Live Env Vars |
| --- | --- | --- | --- |
| `twilio` *(default)* | Twilio Video | No | `TWILIO_ACCOUNT_SID`, `TWILIO_API_KEY_SID`, `TWILIO_API_KEY_SECRET` |
| `livekit` | LiveKit | No (EU self-hostable bridge) | `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` |
| `red` | **RED Medical** | **Yes (`kbwCertified: true`)** | `RED_VIDEO_API_BASE_URL`, `RED_VIDEO_API_KEY`, `RED_VIDEO_PRACTICE_ID` |

- Without live credentials, every provider operates in deterministic `mode: "mock"` so local workflows and CI pass offline.
- You can also test all three adapters interactively in the UI **Telemedizin** tab using the provider selector (`providerOverride` on `POST /api/video/session`).

---

## The 10 Idempotent Medplum Bots

All 10 bots live under `bots/`, implement Medplum's `handler(medplum, event)` contract, and deduplicate repeated triggers via `idempotencyKey`:

| Bot ID | Category | FHIR Subscription Trigger | Purpose |
| --- | --- | --- | --- |
| `01-appointment-reminder` | `notifications` | `Appointment?status=booked` | Schedules 24h German/English patient reminders |
| `02-intake-welcome` | `notifications` | `Patient` | Sends onboarding & DSGVO welcome packet |
| `03-crisis-escalation` | `notifications` | `Encounter?priority=stat` | Escalates acute psychiatric/crisis encounters |
| `04-claim-generator` | `billing` | `Encounter?status=finished` | Generates EBM/GOP `Claim` from finished sessions |
| `05-claim-status-sync` | `billing` | `Claim?status=active` | Syncs claim lifecycle status with clearinghouse |
| `06-invoice-reconciliation` | `billing` | `ClaimResponse` | Reconciles payer responses and open balances |
| `07-encounter-auto-close` | `automation` | `Encounter?status=in-progress` | Auto-closes stale encounters after grace window |
| `08-consent-expiry-check` | `automation` | `Consent` | Flags expiring DSGVO / therapy consents |
| `09-practitioner-availability` | `automation` | `Schedule` | Refreshes bookable therapist slots |
| `10-audit-compliance-digest` | `automation` | `AuditEvent` | Compiles periodic DSGVO access & audit digest |

---

## Testing & Verification Pyramid

Run checks in fast-fail order (mirrors `.github/workflows/ci.yml`):

```bash
# 1. TypeScript strict check
npm run typecheck

# 2. ESLint (Next.js Core Web Vitals + TypeScript)
npm run lint

# 3. Vitest unit tests (Zod schemas, Video adapters, PHI sanitizer, all 10 Bots with @medplum/mock)
npm run test:unit

# Fast combined local check (typecheck + lint + test:unit)
npm run verify

# 4. Production build (Next.js 16 standalone)
npm run build

# 5. Playwright @smoke E2E clinical flows (DE/EN toggle, patient creation, video, Gemini EU PHI redaction, bot run)
npx playwright install chromium   # first time only
npm run test:e2e:smoke
```

Other useful commands:
- `npm run test:watch` — Interactive Vitest watch mode
- `npm run test:e2e` — Full Playwright E2E suite

---

## Deploying to GCP Cloud Run (Frankfurt — `europe-west3`)

All production workloads, Cloud SQL, Artifact Registry, and Gemini AI inference stay in **`europe-west3` (Frankfurt)** to satisfy German healthcare data residency requirements.

### 1. Provision GCP Prerequisites (`europe-west3`)
- **Artifact Registry**: Docker repository `europe-west3-docker.pkg.dev/<PROJECT_ID>/praxis-fhir`
- **Cloud SQL (PostgreSQL 16)**: Instance `<PROJECT_ID>:europe-west3:praxis-medplum-pg` with database `medplum`
- **Memorystore for Redis**: Private VPC instance in `europe-west3`
- **Serverless VPC Access Connector**: `projects/<PROJECT_ID>/locations/europe-west3/connectors/praxis-vpc-connector`
- **Cloud Storage Bucket**: Regional `europe-west3` bucket `<PROJECT_ID>-praxis-fhir-binary-eu` for Medplum FHIR binaries
- **Service Accounts**:
  - `praxis-frontend-sa@<PROJECT_ID>.iam.gserviceaccount.com` (Secret Manager Secret Accessor)
  - `praxis-medplum-sa@<PROJECT_ID>.iam.gserviceaccount.com` (Cloud SQL Client, Secret Manager Secret Accessor, Storage Object User)
  - `praxis-medplum-app-sa@<PROJECT_ID>.iam.gserviceaccount.com` (minimal runtime role)
- **Workload Identity Federation (WIF)**: Bind GitHub Actions OIDC to a deploy service account (`GCP_DEPLOY_SERVICE_ACCOUNT`) with Artifact Registry Writer, Cloud Run Admin, and Service Account User permissions.

### 2. Create GCP Secret Manager Secrets
Create the following secrets in Secret Manager (`europe-west3` replication recommended):

| Secret Name | Consuming Service | Purpose |
| --- | --- | --- |
| `medplum-client-secret` | `praxis-frontend` | Medplum OAuth2 client secret |
| `twilio-account-sid`, `twilio-api-key-sid`, `twilio-api-key-secret` | `praxis-frontend` | Twilio Video live credentials |
| `livekit-api-key`, `livekit-api-secret` | `praxis-frontend` | LiveKit credentials |
| `red-video-api-key` | `praxis-frontend` | RED Medical KBV telehealth API key |
| `gemini-api-key` | `praxis-frontend` | Google Gemini EU (`europe-west3`) API key |
| `elevenlabs-api-key` | `praxis-frontend` | ElevenLabs TTS key (guarded by 422 PHI gate) |
| `medplum-db-password`, `medplum-redis-password`, `medplum-signing-key` | `praxis-medplum-server` | Medplum PostgreSQL, Redis & JWT signing secrets |

### 3. Configure GitHub Actions Environment (`production` / `staging`)
- **Repository/Environment Variables**:
  - `GCP_PROJECT_ID`
  - `MEDPLUM_BASE_URL` (e.g. `https://fhir.praxis.de/`)
  - `MEDPLUM_CLIENT_ID`
- **Repository/Environment Secrets**:
  - `GCP_WORKLOAD_IDENTITY_PROVIDER`
  - `GCP_DEPLOY_SERVICE_ACCOUNT`
  - `MEDPLUM_CLIENT_SECRET` (for CI/CD Medplum Bot deployment)

### 4. Automated CI/CD Pipelines
- **PR Gate (`.github/workflows/ci.yml`)**: Runs `npm ci -> typecheck -> lint -> test:unit -> build -> test:e2e:smoke` on every PR to `main`, uploading the Playwright HTML report on failure.
- **CD Deploy (`.github/workflows/deploy-cloud-run.yml`)**: Runs on merge to `main` or manual `workflow_dispatch`:
  1. Authenticates to GCP via Workload Identity Federation (no static JSON keys).
  2. Builds and pushes the frontend OCI image to `europe-west3-docker.pkg.dev`.
  3. Deploys `praxis-medplum-server`, `praxis-medplum-app`, and `praxis-frontend` from `infra/cloud-run/*.service.yaml` into `europe-west3` (`minScale: "1"` on clinical services to eliminate cold starts).
  4. Verifies `/api/health` on the deployed Cloud Run URL.
  5. Deploys all 10 Medplum Bots via `@medplum/cli` (`medplum bot deploy`).
