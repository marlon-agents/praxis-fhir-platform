# AGENTS.md — Engineering Guardrails for Praxis FHIR Platform

This repository (`praxis-fhir-platform`) is an online psychotherapy clinical platform built for the German/EU healthcare market (DSGVO/GDPR compliant, `europe-west3` Frankfurt residency). All human engineers and AI coding agents MUST follow the architectural boundaries, privacy invariants, and verification gates below.

---

## 1. Stack Snapshot

| Layer | Technology | Notes |
| --- | --- | --- |
| Web Framework | Next.js 16 (App Router, `output: 'standalone'`) | Node 22 LTS, port `8080` in Docker / Cloud Run |
| UI & Styling | React 19, MUI 7, Emotion (`@emotion/react`, `@emotion/styled`) | **No `@mui/icons-material`** — use inline SVGs / MUI `SvgIcon` |
| Data Fetching & Forms | SWR 2, `react-hook-form` 7, `@hookform/resolvers` 5, `zod` 3 | Single-source validation in `src/lib/schemas.ts` |
| Internationalization | `i18next` + `react-i18next` | German (`de`) default primary locale; English (`en`) toggle |
| Clinical Data (FHIR R4) | Medplum (`@medplum/core`, `@medplum/fhirtypes`) | Hybrid store: `FHIR_MODE=mock` (in-memory) or `FHIR_MODE=medplum` |
| Automation | 10 Medplum Bots (`bots/*.bot.ts`, `bots/registry.ts`) | Tested deterministically with `@medplum/mock` `MockClient` |
| Telemedicine | Provider Adapter (`Twilio` default, `LiveKit`, `RED Medical`) | Controlled by `VIDEO_PROVIDER=twilio\|livekit\|red` |
| AI & Voice | Google Gemini (`europe-west3`) + ElevenLabs TTS | Mandatory PHI sanitization + hard DSGVO voice block |
| Testing | Vitest 3 (`tests/unit/*`) + Playwright (`e2e/*`) | Fast-fail verification pyramid in CI |
| Production Hosting | GCP Cloud Run (`europe-west3` Frankfurt) + GitHub Actions | Workload Identity Federation + GCP Secret Manager |

---

## 2. Hard Architectural Boundaries

### 2.1 Configuration & Secrets (`src/lib/env.ts`)
- Read all environment variables strictly through `getEnv()` in `src/lib/env.ts`. Do not scatter unvalidated `process.env.*` lookups inside domain modules or components.
- Never commit secrets, API keys, service account JSON keys, or real patient data to Git. Production secrets MUST be bound via `secretKeyRef` to GCP Secret Manager in `infra/cloud-run/*.service.yaml`.

### 2.2 FHIR R4 & Clinical Store (`src/modules/fhir/*`, `src/app/api/fhir/*`)
- Every API route (`POST /api/fhir/patients`, `POST /api/fhir/appointments`, `POST /api/fhir/encounters`, etc.) MUST validate its request body with Zod schemas imported from `src/lib/schemas.ts`.
- Keep hybrid mode working out of the box: `FHIR_MODE=mock` MUST require zero external network calls or Docker containers so local development, Vitest, and CI `@smoke` runs remain fast and deterministic.
- When `FHIR_MODE=medplum` is active, all reads/writes MUST map cleanly to standard FHIR R4 resources (`Patient`, `Practitioner`, `Appointment`, `Encounter`, `Claim`, `Consent`, `Schedule`, `AuditEvent`).
- Preserve German clinical domain semantics: insurance types (`GKV`, `PKV`, `Selbstzahler`), explicit DSGVO consent (`consentSigned: true`), and German psychotherapy billing codes (`EBM-35151`, `EBM-35425`, `GOP-812`, `GOP-870`).

### 2.3 Telemedicine Video Adapter (`src/modules/video/*`, `src/app/api/video/*`)
- All video providers MUST implement the `VideoProvider` interface in `src/modules/video/types.ts` (`id`, `kbwCertified`, `createSession(params)`).
- Route and UI code MUST resolve providers through `getVideoProvider()` — never tightly couple UI or API handlers to Twilio, LiveKit, or RED Medical SDK internals.
- `kbwCertified: true` is reserved strictly for `RedVideoProvider` (KBV-certified German telehealth target). Do not mislabel Twilio or LiveKit as KBV-certified.
- Maintain clean mock fallback behavior when provider credentials are absent so local and CI tests run offline.

### 2.4 AI, Voice & PHI / DSGVO Compliance (`src/modules/ai/*`, `src/lib/logger.ts`)
- **Mandatory PHI Sanitization Before Gemini**: Every call to `generateClinicalSummary()` MUST sanitize clinical text with `sanitizePhi()` (`src/modules/ai/phi-sanitizer.ts`) BEFORE sending any payload to Gemini. Never bypass or reorder this step.
- **EU AI Processing Region**: Keep `GEMINI_REGION` pinned to `europe-west3` (Frankfurt) for EU data residency.
- **Hard DSGVO Voice Guard (ElevenLabs)**: `generateVoiceBriefing()` MUST throw `PhiPolicyError` (mapped to HTTP `422` in `src/app/api/ai/voice/route.ts`) if `confirmNoPhi !== true` OR if `sanitizePhi(text).containsPhi === true`. Never disable, downgrade to warning, or skip this gate.
- **PHI-Free Structured Logging**: Use `createCorrelationId()` and `logStructured()` from `src/lib/logger.ts` for all server-side logs, and propagate `X-Correlation-ID` on API responses. Never call raw `console.log()` with request payloads, clinical notes, patient names, emails, phone numbers, dates of birth, or insurance numbers.

### 2.5 Frontend, i18n & Lean Dependency Policy (`src/components/*`, `src/locales/*`)
- **Do NOT install or import `@mui/icons-material`**. It adds ~130 MB of disk overhead and slows builds; use lightweight inline SVG elements or MUI `SvgIcon`.
- **Zod v3 + Hook Form Compatibility**: Keep `zod` (`^3.24.4`) and `@hookform/resolvers` (`^5.0.1`) aligned and share form schemas directly from `src/lib/schemas.ts`.
- **German Primary Localization**: Default locale is `de` (`lang="de"`). Every new UI label, error message, or clinical disclaimer MUST be added to both `src/locales/de.ts` and `src/locales/en.ts`.
- **Stable E2E Test Contracts**: Do not rename or remove `data-testid` attributes relied upon by `e2e/clinical-smoke.spec.ts` without updating the E2E suite in the same change (`lang-toggle-en`, `lang-toggle-de`, `open-new-patient-btn`, `patient-submit-btn`, `tab-clinical`, `tab-telemedicine`, `tab-ai`, `tab-bots`, `launch-video-btn`, `video-session-result`, `ai-summarize-btn`, `ai-redaction-badge`, `run-bot-04-claim-generator`).

---

## 3. Medplum Bot Idempotency & Execution Rules (`bots/*`)

The platform maintains 10 Medplum Bots across three categories:
- **Notifications (3)**: `01-appointment-reminder`, `02-intake-welcome`, `03-crisis-escalation`
- **Billing (3)**: `04-claim-generator`, `05-claim-status-sync`, `06-invoice-reconciliation`
- **Automation (4)**: `07-encounter-auto-close`, `08-consent-expiry-check`, `09-practitioner-availability`, `10-audit-compliance-digest`

Every bot MUST satisfy these invariants:
1. **Medplum Handler Signature**: Export `handler(medplum, event)` typed against `@medplum/core` so each bot runs both in Medplum Cloud/Docker (`vmcontext`) and inside Vitest with `@medplum/mock` `MockClient`.
2. **Deterministic Idempotency**: Key executions by `idempotencyKey` (or deterministic fallback derived from `botId` + `resourceId`). Re-running with the same key MUST return `deduplicated: true` without creating duplicate FHIR resources, notifications, or billing claims.
3. **Structured Auditability**: Always return `correlationId`, `idempotencyKey`, `deduplicated`, `summary`, and `createdResources[]`.
4. **Registry Completeness**: Every bot MUST be registered in `bots/registry.ts` with its category, FHIR Subscription trigger criteria, and description.
5. **Test Isolation**: Unit tests MUST reset in-memory deduplication state via `resetIdempotencyCache()` between test cases.

---

## 4. Mandatory Pre-PR Verification Loop

Before marking any task complete or opening a pull request, run the full verification sequence in strict fast-fail order (identical to `.github/workflows/ci.yml`):

```bash
npm run typecheck      # 1. Zero TypeScript errors (strict mode)
npm run lint           # 2. Zero ESLint warnings/errors
npm run test:unit      # 3. All Vitest unit + @medplum/mock bot tests pass
npm run build          # 4. Next.js 16 standalone production build succeeds
npm run test:e2e:smoke # 5. Playwright @smoke clinical E2E flow passes
```

For quick local iteration before the full build + E2E check, run:

```bash
npm run verify         # Runs typecheck -> lint -> test:unit
```

Do not skip failing checks, weaken TypeScript strictness, add `@ts-ignore`, or silence failing assertions to get a green build.

---

## 5. Living Architecture & Documentation Hygiene

Keep operational and architectural docs in lockstep with code changes in the **same PR**:

| Change Made | Required Accompanying Updates |
| --- | --- |
| New or renamed environment variable | `src/lib/env.ts`, `.env.example`, `docker-compose.yml`, `infra/cloud-run/*.service.yaml`, `README.md` |
| New secret / third-party API key | Add `secretKeyRef` in `infra/cloud-run/*.service.yaml` and list in `README.md` Secret Manager table |
| New Medplum Bot or changed trigger | `bots/registry.ts`, `tests/unit/bots.test.ts`, `.github/workflows/deploy-cloud-run.yml`, `README.md` |
| New API route or architectural boundary | Update `AGENTS.md` and `README.md` architecture overview |
| Changed UI `data-testid` or core workflow | Update `e2e/clinical-smoke.spec.ts` and `AGENTS.md` Section 2.5 |

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
