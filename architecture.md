# System & Technical Architecture (`architecture.md`)

> **Project:** MyScheme Clone — Citizen Scheme Directory & Eligibility Platform  
> **Stack:** **React + TypeScript** (Vite + Tailwind CSS) · **Express + TypeScript** · **PostgreSQL (`pgsql`)**  
> **Workspace Root:** `/Users/krishshah/all coding stuff/subh hack`  
> **Companion Docs:** [`agent.md`](./agent.md) | [`land.md`](./land.md)

---

## 1. High-Level Architecture (V1 Implemented + Future Extension Seams)

V1 establishes a clean, decoupled **React SPA + Express REST API + PostgreSQL** architecture focused on the full scheme directory, search/facets, scheme details, and deterministic eligibility matching. Future modules (**DigiLocker**, **Conversational AI Chatbot**, and **Jev System One**) are shown as dashed extension seams ready to attach to the shared eligibility and search services without rewriting V1.

```mermaid
flowchart TD
    Citizen["Citizen Browser (Zero Login)"] --> ReactApp["React + TypeScript SPA (Vite + Tailwind)"]

    ReactApp -->|"GET /api/schemes & /api/facets"| ExpressAPI["Express + TypeScript API Server"]
    ReactApp -->|"GET /api/schemes/:slug"| ExpressAPI
    ReactApp -->|"POST /api/eligibility/match"| ExpressAPI

    ExpressAPI --> SearchService["Scheme Search & Facet Service"]
    ExpressAPI --> EligEngine["Deterministic Eligibility Engine"]

    SearchService --> PG[("PostgreSQL 18 (tsvector FTS + GIN/B-Tree Indexes)")]
    EligEngine --> PG

    Ingest["Ingestion CLI (server/src/scripts/ingest.ts)"] -->|"Parse & Normalize Schemes Dataset"| PG

    %% Future Phase Extension Seams (Not Implemented in V1)
    FutureDL["Future: DigiLocker Adapter (PKCE / PDF Upload)"] -.->|"Pre-fills UserProfile"| EligEngine
    FutureChat["Future: Zero-Login AI Chatbot (System 2 LLM)"] -.->|"Calls Tools"| EligEngine
    FutureChat -.->|"Calls Search"| SearchService
    FutureJev["Future: Jev by TypeSafe AI (System One Model)"] -.->|"Fast Routing / Scoring / Noul Checks"| FutureChat
    FutureJev -.->|"Confidence-Calibrated Rule Tagging"| Ingest
```

---

## 2. Technology Stack (V1)

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| **Frontend** | React 19 + TypeScript + Vite + Tailwind CSS + React Router | Fast SPA UX, strict type safety, crisp responsive styling matching `myscheme.gov.in` |
| **Backend API** | Node.js + Express + TypeScript + Zod + Helmet + CORS | Clean REST JSON endpoints, strict schema validation, single-language TypeScript domain types |
| **Database** | PostgreSQL (`pg` driver) | Native `tsvector` weighted Full-Text Search, `TEXT[]` GIN array filtering, range/boolean indexes |
| **Data Ingestion** | TypeScript CLI (`csv-parse` + `pg`) | Idempotent batch `UPSERT` of ~4,693 real `myscheme.gov.in` scheme records into PostgreSQL |

---

## 3. PostgreSQL Schema & Indexing (`server/src/db/schema.sql`)

```mermaid
erDiagram
    SCHEMES {
        serial id PK
        text slug UK
        text name
        text description
        text ministry
        text department
        text level
        text state
        text_array categories
        text_array beneficiary_types
        text benefit_type
        text_array application_modes
        text benefits
        text eligibility_text
        text application_process
        text documents_required
        text apply_url
        text official_url
        int eligibility_age_min
        int eligibility_age_max
        text eligibility_gender
        text_array eligibility_caste
        bigint eligibility_income_max
        text eligibility_residence
        text_array eligibility_state
        boolean eligibility_disability
        boolean eligibility_bpl
        boolean is_student_scheme
        text_array employment_targets
        tsvector search_vector
        timestamptz scraped_at
    }

    SYNC_RUNS {
        serial id PK
        timestamptz started_at
        timestamptz finished_at
        text source
        int total_ingested
        text status
        text notes
    }
```

### Indexing Strategy
* **Weighted Full-Text Search:** Generated stored `TSVECTOR` column (`A`: `name`, `B`: `ministry + department + state`, `C`: `description + benefits + eligibility_text`) backed by a `GIN` index (`idx_schemes_search_vector`).
* **Array Facet Indexes:** `GIN` indexes on `categories`, `eligibility_state`, `eligibility_caste`, `application_modes`, and `employment_targets` for instant `@>` and `&&` array overlap queries.
* **Scalar Filter Indexes:** B-tree indexes on `level`, `state`, `eligibility_gender`, `eligibility_residence`, `eligibility_income_max`, `(eligibility_age_min, eligibility_age_max)`, `eligibility_disability`, `eligibility_bpl`, and `is_student_scheme`.

---

## 4. Data Ingestion & Normalization (`server/src/scripts/ingest.ts`)

1. **Source Loading:** Reads the structured `myscheme.gov.in` catalog CSV (`SCHEMES_CSV_PATH` or cached download), parsing ~4,693 Central and State/UT schemes.
2. **Category Comma Normalization:** Official `myscheme.gov.in` category strings include internal commas without spaces (e.g., `Agriculture,Rural & Environment`, `Banking,Financial Services and Insurance`, `Public Safety,Law & Justice`, `Science, IT & Communications`). The normalizer matches canonical category tokens accurately so categories are never split into fragments.
3. **Structured Derivation:**
   * **`level`:** `'Central'` when `state === 'Central'`, otherwise `'State'`.
   * **`application_modes[]`:** Extracted from `[Online]`, `[Offline]`, `[Online - via CSC]` markers in `application_process`.
   * **`benefit_type`:** Derived cleanly (`Cash / DBT`, `Scholarship`, `Loan / Credit`, `Insurance`, `Training / Skill`, `In-Kind / Subsidy`).
   * **`is_student_scheme` & `employment_targets[]`:** Deterministically inferred from `categories`, `beneficiary_type`, `name`, and `eligibility_text` (`Farmer`, `Student`, `Unemployed`, `Entrepreneur / MSME`, `Artisan / Weaver`, `Worker / Labourer`, `Fisherman`).
   * **Sanitization:** Cleans `"null"` sentinel values, normalizes `<br>` tags into line breaks, and parses JSON arrays (`eligibility_caste`, `eligibility_state`).
4. **Idempotent Upsert:** Batches rows into PostgreSQL using `ON CONFLICT (slug) DO UPDATE`, tracking run metrics in `sync_runs`.

---

## 5. Search & Deterministic Eligibility Services

### 5.1 Search & Facet Service (`server/src/services/schemeSearch.ts`)
* Accepts `q`, `level`, `state`, `category`, `gender`, `caste`, `residence`, `applicationMode`, `disabilityOnly`, `bplOnly`, `studentOnly`, `benefitType`, `sort`, `page`, and `limit`.
* Combines `websearch_to_tsquery('english', q)` with safe `ILIKE` substring matching on `name` so partial acronyms/titles (e.g., `"PM"`, `"Kisan"`, `"Scholarship"`) always rank accurately.
* Returns paginated scheme cards plus metadata (`total`, `page`, `totalPages`).
* `/api/facets` queries aggregated `COUNT(*)` buckets across States, Categories, Levels, Genders, Castes, Application Modes, and Benefit Types for live sidebar counts.

### 5.2 Deterministic Eligibility Engine (`server/src/services/eligibilityEngine.ts`)
Evaluates a validated `UserProfile`:
```ts
export interface UserProfileInput {
  age?: number;
  gender?: "male" | "female" | "transgender";
  state?: string;
  residence?: "rural" | "urban";
  caste?: "General" | "OBC" | "SC" | "ST";
  disability?: boolean;
  bpl?: boolean;
  isStudent?: boolean;
  occupation?: string;
  annualIncome?: number;
}
```
**Matching Semantics:**
1. **State & Central Inclusion:** Matches if `'All'` is in `eligibility_state` (Central schemes) **OR** `user.state` matches `eligibility_state` / `state`.
2. **Age Bounds:** Passes if `eligibility_age_min IS NULL OR age >= eligibility_age_min` AND `eligibility_age_max IS NULL OR age <= eligibility_age_max`.
3. **Gender:** Passes if `eligibility_gender = 'all'` OR matches `user.gender` (note: if user is `transgender`, `all`-gender schemes match).
4. **Caste / Social Category:** Passes if `eligibility_caste` is empty (`{}`) OR contains `user.caste`.
5. **Income Ceiling:** Passes if `eligibility_income_max IS NULL OR annualIncome <= eligibility_income_max`.
6. **Residence:** Passes if `eligibility_residence = 'both'` OR matches `user.residence`.
7. **Disability / BPL / Student / Occupation:** Targeted schemes (`eligibility_disability = true`, `eligibility_bpl = true`, `is_student_scheme = true`, non-empty `employment_targets`) require the matching user attribute, while general schemes remain eligible.
8. **Match Explanation & Relevance Ranking:** Computes `matchedReasons[]` (e.g., `"Central Scheme"`, `"Income within ₹3,00,000 limit"`, `"Eligible for OBC"`, `"Matches State: Gujarat"`) and sorts **State-specific exact matches + targeted matches** alongside **Central matches**.

---

## 6. Express API Endpoints (Full Implementation)

| Method & Path | Description | Validation |
| :--- | :--- | :--- |
| `GET /api/health` | PostgreSQL connectivity + scheme/embedded/Jev counts + feature flags | — |
| `GET /api/facets` | Distinct filter options & counts (States, Categories, Castes, Modes, Levels) | — |
| `GET /api/schemes` | Paginated search + multi-facet filtering + sorting | Zod query schema |
| `GET /api/schemes/:slug` | Full scheme record + related schemes | Slug validation |
| `POST /api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me` | Email + password auth (`crypto.scrypt` + 30-day PostgreSQL session tokens) | Zod auth schemas + Bearer auth |
| `GET /api/documents/catalog`, `GET/POST/DELETE /api/documents/my` | Searchable canonical + live scheme documents catalog and user document list CRUD | Bearer auth for `/my` |
| `POST /api/eligibility/match` | Deterministic 6-step profile matching + `matchReasons` + `documentComparison` (`inYourList` vs `notInYourList`) | Zod `EligibilityInputSchema` |
| `POST /api/chat` | Gemini 4 Hydrogen zero-login chat + Jev router + hybrid RAG tools | Rate-limited Zod schema |

---

## 7. AI, Jev & User Document Comparison Architecture (Implemented)

### 7.1 Hybrid AI Layer: **Jev (TypeSafe AI)** + **Gemini 4 Hydrogen** (`gemini-4-hydrogen`) + **Hybrid Vector RAG**
* **Jev System One (`~typesafe/jev-latest` via OpenRouter `/api/alpha/decisions`):** Runs calibrated `Choice`, `Score`, and `Noul` evaluations for offline batch scheme tagging (`jev_tags` JSONB), sub-500ms online chat intent/profile routing, and post-response English grounding checks.
* **Gemini 4 Hydrogen (`@google/genai` with `ThinkingLevel.LOW`):** Handles multi-turn tool calling (`update_user_profile`, `find_eligible_schemes`, `search_scheme_knowledge`, `get_scheme_details`) while preserving `thoughtSignature` metadata across rounds.
* **Hybrid RAG (`gemini-embedding-001` 768-dim stored in PostgreSQL `REAL[]`):** Combines cosine similarity across embedded schemes with PostgreSQL `tsvector` + `pg_trgm` lexical candidates.

### 7.2 Auth, Per-Scheme Document Comparison & Multilingual Translation (`authService` + `documentService` + `translationService`)
* Citizens authenticate with email & password (`users` + `user_sessions` + `user_profiles` + `user_documents`).
* `searchDocumentCatalog` exposes both curated canonical document groups (with real scheme usage counts) and distinct document requirements pulled from all 4,693 PostgreSQL schemes.
* `compareSchemeDocuments` evaluates every scheme's `documents_required[]` against the user's saved `user_documents`, returning exact `inYourList` matches and `notInYourList` missing items on both `/eligibility` and `/schemes/:slug`.
* Full UI localization (`English`, `हिन्दी (Hindi)`, `मराठी (Marathi)`), Devanagari search resolution (`resolveEnglishSearchQuery`), and PostgreSQL-cached Gemini scheme translation (`scheme_translations`).

---

## 8. Welfare Intelligence Layer — BenefitStack (Implemented)

BenefitStack is the first of the five welfare-intelligence features. It shares one domain pipeline that the remaining features (Digital Twin, Adaptive Questionnaire, Impact Simulator, AI Navigator) will reuse:

```text
CitizenProfile (server/src/types/profile.ts — one Zod contract, tri-state facts)
  → eligibilityEngine.evaluateEligibility()   PASS / FAIL / UNKNOWN per criterion, with evidence
  → benefitStackService.computeBenefitStack() classify → resolve compatibility → optimise
  → benefitOptimizer.optimizeBenefits()       exact branch-and-bound
```

| Module | Responsibility |
| :--- | :--- |
| `server/src/services/eligibilityEngine.ts` | Pure, explainable rule evaluator. Unknown facts are UNKNOWN (never pass/fail). Statuses: `ELIGIBLE`, `NEEDS_INFORMATION`, `RESOLVABLE`, `INELIGIBLE`. `criteriaFromSchemeSummary()` maps directory columns into the same criteria (provenance `DATASET_STRUCTURED` / `DATASET_INFERRED`). |
| `server/src/services/benefitOptimizer.ts` | Exact constrained subset selection: pairwise compatibility (`VERIFIED_COMPATIBLE` / `VERIFIED_INCOMPATIBLE` / `UNKNOWN`, unlisted pairs are UNKNOWN, no transitivity), higher-order `AT_MOST` group limits, disjoint combined caps. Include-first DFS branch-and-bound with greedy warm start and an admissible bound. Results are `PROVEN_OPTIMAL` or, if the node budget runs out, `BEST_FOUND_WITHIN_BUDGET` with the proven upper bound. |
| `server/src/services/benefitStackService.ts` | Normalises amounts to a 12/36/60-month horizon, separates direct cash from insurance/loans/in-kind, separates entitlements from selection-based/reimbursement benefits, resolves compatibility (explicit rule → exclusion clause → both exclusion lists complete → otherwise UNKNOWN), runs the optimiser, explains exclusions, and evaluates a citizen's manual selection. |
| `server/src/data/benefitCatalogue.ts` | Curated, evidence-backed Central scheme subset (official quote + URL per fact). Validated at startup by `catalogueIntegrity.ts`. |
| `server/src/data/syntheticBenefitFixtures.ts` | Clearly labelled synthetic fixture (A/B/C/D). Served only by `/api/benefitstack/demo`; never mixed with curated results. |

### API

| Method & Path | Description |
| :--- | :--- |
| `GET /api/benefitstack/catalogue` | Curated catalogue summary with evidence and rules |
| `POST /api/benefitstack/evaluate` | `{ profile, horizonMonths, selectedIds? }` → recommended optimum, manual-selection evaluation, exclusions with reasons, conditional / non-cash / needs-information / ineligible buckets |
| `POST /api/benefitstack/demo` | Same response over the synthetic fixture only |

### Frontend
* `client/src/state/CitizenProfileContext.tsx` — session-level shared profile. The eligibility wizard publishes confirmed facts on submit and reads shared facts on load.
* `client/src/pages/BenefitStackPage.tsx` (`/benefitstack`) — renders backend decisions only. Requests are debounced, aborted when superseded and sequence-checked so an older response can never overwrite a newer calculation.

### Local development without PostgreSQL
`npm run db:dev` starts a dev-only embedded PostgreSQL 18 (`embedded-postgres`, data in `server/.pgdata`). It is never imported by the API server.
