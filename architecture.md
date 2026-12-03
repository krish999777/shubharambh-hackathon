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

## 6. Express API Endpoints (V1)

| Method & Path | Description | Validation |
| :--- | :--- | :--- |
| `GET /api/health` | PostgreSQL connectivity + total ingested scheme count | — |
| `GET /api/facets` | Distinct filter options & counts (States, Categories, Castes, Modes, Levels) | — |
| `GET /api/schemes` | Paginated search + multi-facet filtering + sorting | Zod query schema |
| `GET /api/schemes/:slug` | Full scheme record (`benefits`, `eligibility_text`, `application_process`, `documents_required`, `apply_url`, `official_url`) | Slug validation |
| `POST /api/eligibility/match` | Deterministic profile matching + `matchedReasons` + `summary` counts | Zod `UserProfileInput` |

---

## 7. Future Architecture Specifications (Deferred — Not Implemented in V1)

### 7.1 Future AI Layer: **Jev (TypeSafe AI)** + Conversational System 2 LLM
Researched for Phase 3 to avoid brittle JSON prompting, hallucinations, and high token latency:

* **What Jev Is:** **Jev** (released September 2026 by **TypeSafe AI**) is a **"System One model"** trained with **Reinforcement Learning for Calibrated Decisions (RLCD)**. Instead of generating prose, Jev evaluates a `State` against typed question primitives (`Choice`, `Score`, `Noul` binary yes/no, `Box`) and returns calibrated probabilities and confidence scores in **~70ms–500ms** (~$0.042/M input tokens, output tokens free).
* **Two-System Hybrid AI Pipeline (Future Design):**

```mermaid
flowchart LR
    Msg["Citizen Query / Raw Scheme Text"] --> JevGate["Jev System One Layer (Choice / Noul / Score)"]
    JevGate -->|"Intent & Slot Route (English)"| Router["Deterministic Router"]
    JevGate -->|"Unstructured Eligibility Check + Confidence"| Guard["Guardrail Gate"]
    Router --> EligDB["Express + PostgreSQL Eligibility Engine"]
    EligDB --> Sys2["System 2 Conversational LLM (Gemini / OpenAI / Multilingual)"]
    Guard --> Sys2
    Sys2 -->|"Grounded Citizen Reply + Citations"| Out["Chat Response"]
```

* **Exact Future Responsibilities for Jev:**
  1. **Offline Data Tagging:** Classify unstructured `eligibility_text` into `Noul` / `Choice` attributes with calibrated confidence (auto-accept >= 0.90, flag < 0.90 for manual review).
  2. **Chat Routing & Guardrails:** Fast `Choice` routing (`DIRECTORY_SEARCH`, `PROFILE_UPDATE`, `ELIGIBILITY_CHECK`, `DOCUMENT_QUESTION`) and evaluating prose-only eligibility edge cases (`Noul` probability) alongside deterministic SQL checks.
  3. **Design Constraint Noted:** Jev is natively optimized for **English**; Hindi or regional Indian queries will be normalized/translated upstream by a multilingual System 2 model (or Bhashini) before hitting Jev decision primitives.

### 7.2 Future DigiLocker Integration (Deferred)
* Pluggable `DigiLockerProvider` (`official` API Setu OAuth 2.0 + PKCE, `aggregator` sandbox, `upload` local PDF/XML parser, `simulator`) feeding verified attributes (`age`, `gender`, `state`, `caste`, `annualIncome`, `disability`, `verifiedDocTypes[]`) transiently into `eligibilityEngine.ts` with zero raw PII persisted in PostgreSQL.
