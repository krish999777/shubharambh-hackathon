# Agent Operating Guide (`agent.md`)

> **Project:** MyScheme Clone — Citizen Welfare Scheme Discovery Platform  
> **Workspace Root:** `/Users/krishshah/all coding stuff/subh hack`  
> **Confirmed Stack:** **React + TypeScript** (Vite + Tailwind CSS) · **Express + TypeScript** · **PostgreSQL (`pgsql`)**  
> **Related Docs:** [`architecture.md`](./architecture.md) (system design, schema & future AI/Jev/DigiLocker architecture) · [`land.md`](./land.md) (implementation roadmap, feature spec & landing blueprint)

---

## 1. Mission & Implemented Scope (Full Build Complete)

### Implemented Scope (Active Now)
1. **Complete Scheme Directory (`myscheme.gov.in` parity):** Ingested 4,693 real Central and State/UT government schemes into PostgreSQL with full metadata, benefits, eligibility text, application steps, required documents, and official apply links.
2. **Search & Multi-Faceted Filtering:** PostgreSQL Full-Text Search (`tsvector` + GIN) + `pg_trgm` fuzzy matching combined with multi-facet filters (Level, State/UT, Category, Ministry/Department, Benefit Type, Application Mode, Gender, Caste, Residence, Disability, BPL, Student).
3. **Scheme Detail Pages:** Structured detail views mirroring `myscheme.gov.in` (Details, Benefits, Eligibility, Application Process, Interactive Documents Checklist, Official Links).
4. **Multi-Step Eligibility Form ("Find Schemes for You"):** Guided 6-step citizen form mirroring `myscheme.gov.in` (Gender, Age, State, Residence, Caste/Minority/Marital Status, Disability/BPL/Distress, Student/Gov Employee/Occupation, Annual Income) backed by deterministic PostgreSQL filtering.
5. **Zero-Login Conversational AI Chatbot + Hybrid RAG (`gemini-4-hydrogen` + `gemini-embedding-001`):** Tool-calling assistant grounded strictly in PostgreSQL scheme data, accessible via `/chat` and global floating drawer without login.
6. **Jev (`~typesafe/jev-latest` via OpenRouter):** System One model running batch scheme enrichment (`jev:enrich`), sub-500ms chat intent/profile routing, and post-response grounding verification.
7. **Email + Password Auth & Document Wallet (`/login`, `/my-documents`):** Citizens sign in with email & password (`scrypt` hashed in PostgreSQL), search & select documents from the canonical + live scheme catalog (`user_documents`), and see per-scheme **In Your List** vs. **Not in Your List** comparisons.

---

## 2. Repository Layout

```text
.
├── agent.md                      # Agent rules, conventions & scope boundaries (this file)
├── land.md                       # Feature spec, landing blueprint & phased roadmap
├── architecture.md               # Technical architecture, PostgreSQL schema & future AI/Jev/DigiLocker design
├── package.json                  # Root orchestration scripts (dev, build, typecheck, db:migrate, ingest)
├── .env.example                  # Documented environment template
├── server/                       # Express + TypeScript API & PostgreSQL ingestion
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── config/               # Environment validation (Zod)
│       ├── db/                   # PostgreSQL pool, schema.sql & migration runner
│       ├── types/                # Shared API & domain schemas (Zod)
│       ├── services/             # schemeSearch.ts & eligibilityEngine.ts
│       ├── routes/               # /api/schemes, /api/facets, /api/eligibility, /api/health
│       ├── scripts/              # ingest.ts (CSV/myScheme importer -> PostgreSQL)
│       └── index.ts              # Express server entrypoint
└── client/                       # React + TypeScript (Vite + Tailwind CSS)
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    └── src/
        ├── api/                  # Typed API client wrapper
        ├── types/                # Frontend domain types
        ├── components/           # Navbar, Footer, SchemeCard, FilterSidebar, StepIndicator
        ├── pages/                # HomePage, DirectoryPage, SchemeDetailPage, EligibilityPage
        ├── App.tsx
        └── main.tsx
```

---

## 3. Engineering Rules & Guardrails

### 3.1 Single Source of Truth for Eligibility & Search
* **Deterministic SQL Matching:** All eligibility checks in V1 (and future AI/DigiLocker extensions) **must** execute deterministically through `server/src/services/eligibilityEngine.ts` against normalized PostgreSQL columns.
* **Strict Null-Safe Semantics:** Unspecified user fields must not falsely disqualify a scheme; schemes with non-numeric/prose-only rules are still returned and marked transparently when manual verification of text criteria is advised.

### 3.2 Data Integrity & Attribution
* Every imported scheme retains `slug`, `official_url` (`myscheme.gov.in` link), `apply_url` (official ministry/state application URL), and `scraped_at`.
* Ingestion (`server/src/scripts/ingest.ts`) must be **idempotent** (`ON CONFLICT (slug) DO UPDATE`), normalize multi-word categories containing commas (e.g., `Agriculture,Rural & Environment`, `Banking,Financial Services and Insurance`, `Public Safety,Law & Justice`, `Science, IT & Communications`), and sanitize HTML `<br>` line breaks cleanly.

### 3.3 Type Safety & Input Validation
* Validate all Express query parameters and request bodies with **Zod**.
* Use parameterized PostgreSQL queries (`$1, $2, ...`) exclusively—never interpolate user strings into SQL.
* Maintain TypeScript `strict: true` across both `server/` and `client/`.

### 3.4 Future Phase Seam Discipline (AI, Jev & DigiLocker)
* Keep `eligibilityEngine.ts` decoupled from HTTP/UI so future **DigiLocker attribute extraction**, **Conversational AI tool calls**, and **Jev System One decision calls** (`Choice` / `Score` / `Noul`) can call the exact same `matchSchemes(profile)` service without refactoring V1.
* When implementing **Jev** in future phases:
  * Never replace deterministic numeric checks (age, income ceiling, state match) with probabilistic Jev calls; use **Jev** strictly for **unstructured text classification, chatbot intent routing, RAG result scoring, and confidence-calibrated gatekeeping** (and account for Jev's English-native optimization when handling Hindi/regional inputs).
* When implementing **DigiLocker** in future phases:
  * Enforce OAuth 2.0 + PKCE, ephemeral in-memory parsing of Aadhaar XML/certificates, and zero raw PII persistence.

---

## 4. Verification & Definition of Done (V1)

Before completing V1 work, verify:
1. **Database & Ingestion:** `npm run db:migrate` and `npm run ingest` succeed cleanly and populate PostgreSQL (`schemes` count matches dataset, GIN/B-tree indexes built).
2. **Typecheck & Build:** `npm run typecheck` and `npm run build` pass with zero errors in both `server/` and `client/`.
3. **API Verification:** `/api/health`, `/api/facets`, `/api/schemes` (keyword + multi-facet filtering + pagination), `/api/schemes/:slug`, and `POST /api/eligibility/match` return accurate HTTP 200 responses from live PostgreSQL data.
4. **UI Verification:** Live Vite React app renders Homepage, Directory with live filters & search, Scheme Detail view, and Multi-Step Eligibility Form cleanly without console/runtime errors.
