# Implementation Plan & Product Specification (`land.md`)

> **Project:** MyScheme Clone & Citizen Welfare Discovery Platform  
> **Stack:** React + TypeScript (Vite + Tailwind CSS) · Express + TypeScript · PostgreSQL (`pgsql`)  
> **Workspace Root:** `/Users/krishshah/all coding stuff/subh hack`  
> **Companion Docs:** [`agent.md`](./agent.md) | [`architecture.md`](./architecture.md)

---

## 1. Product Vision & Phased Scope Strategy

### 1.1 Product Vision
Build a fast, faithful, citizen-first clone of **`myscheme.gov.in`** housing the full Central and State/UT government scheme directory with structured search, multi-faceted filtering, comprehensive scheme detail pages, and an interactive eligibility checker—architected cleanly so **DigiLocker Auto-Fill**, **Zero-Login Conversational AI**, and **Jev System One Decision Routing** plug straight in during Phase 2+.

### 1.2 Explicit V1 Scope vs. Future Roadmap

| Capability | Status | Details |
| :--- | :---: | :--- |
| **Full Scheme Directory (4,693 `myscheme.gov.in` schemes)** | **Implemented** | Central + State/UT schemes ingested into PostgreSQL |
| **Full-Text & Fuzzy Search + Multi-Faceted Filtering** | **Implemented** | PostgreSQL `tsvector` + `pg_trgm` + State, Category, Level, Gender, Caste, Residence, Disability, BPL, Mode filters |
| **Scheme Detail View** | **Implemented** | Overview, Benefits, Eligibility, Application Process, Interactive Documents Checklist, Official Apply Link |
| **Multi-Step Eligibility Form ("Find Schemes for You")** | **Implemented** | Exact 6-step `myscheme.gov.in` questionnaire (Age, Gender, State, Residence, Caste/Minority/Marital, Disability/BPL/Distress, Student/Gov/Employment/Occupation, Income) |
| **Email + Password Auth & Document List (`/login`, `/my-documents`)** | **Implemented** | Citizens log in, search & select from all scheme documents, and see per-scheme **In Your List** vs. **Not in Your List** comparisons |
| **Zero-Login Conversational AI Chatbot (`gemini-4-hydrogen`)** | **Implemented** | Natural language slot-filling + deterministic SQL eligibility + `gemini-embedding-001` hybrid RAG |
| **Jev (`~typesafe/jev-latest` via OpenRouter)** | **Implemented** | Calibrated `Choice`/`Score`/`Noul` batch enrichment, fast chat intent routing, and response grounding guardrails |

---

## 2. Landing Page & Core UI Blueprint (V1)

### 2.1 Landing Page (`/`)
1. **Top Navigation Bar:**
   * Official-style clean citizen header (*"MyScheme Directory"*), quick links to **All Schemes** (`/schemes`), **Find Schemes for You** (`/eligibility`), and **About / Data Source**.
2. **Hero Section:**
   * Headline + subtitle explaining one-stop discovery across Central & State/UT schemes.
   * **Instant Search Bar:** Searches scheme titles, ministries, benefits, and keywords directly into `/schemes?q=...`.
   * **Primary CTAs:** *"Find Schemes For You"* (launches Eligibility Wizard) and *"Browse All Schemes"* (opens filtered directory).
3. **Live Database Metrics Strip:**
   * Live PostgreSQL counts: **Total Schemes**, **Central Schemes**, **State/UT Schemes**, **Ministries & Departments**.
4. **Browse by Category Grid (15 `myscheme.gov.in` Sectors):**
   * Interactive cards with icons & live counts for:
     * Agriculture, Rural & Environment · Banking, Financial Services and Insurance · Business & Entrepreneurship · Education & Learning · Health & Wellness · Housing & Shelter · Public Safety, Law & Justice · Science, IT & Communications · Skills & Employment · Social welfare & Empowerment · Sports & Culture · Transport & Infrastructure · Travel & Tourism · Utility & Sanitation · Women and Child.
5. **Browse by State / UT Quick Grid:**
   * Clickable State/UT pills displaying scheme counts and jumping directly to `/schemes?state=...`.
6. **Footer:**
   * Attribution to `myscheme.gov.in` public directory data + clear note on direct official portal redirects.

---

## 3. V1 Feature Specification (Implementing Now)

### Module A: Scheme Directory, Search & Filters (`/schemes`)
* **PostgreSQL Full-Text Search (`tsvector` + `websearch_to_tsquery`):** Weighted across scheme name (`A`), ministry/department/state (`B`), and description/benefits/eligibility (`C`), plus `ILIKE` substring fallback for partial words/acronyms.
* **Multi-Faceted Filter Sidebar:**
  * Scheme Level (`All`, `Central`, `State`)
  * State / UT selector (with counts)
  * Category / Sector (multi-select)
  * Gender (`All`, `Female`, `Male`)
  * Social Category (`SC`, `ST`, `OBC`, `General`)
  * Area of Residence (`Both`, `Rural`, `Urban`)
  * Special Criteria toggles (`Differently Abled / PwD`, `BPL`, `Student Schemes`)
  * Application Mode (`Online`, `Offline`, `Online - via CSC`)
* **URL-Synchronized State:** Active search query, page, sort (`relevance` / `name_asc` / `name_desc`), and filters persist in URL query parameters for sharing & back-button navigation.

### Module B: Scheme Detail Page (`/schemes/:slug`)
* **Breadcrumb & Header:** State/Central badge, Level badge, Categories, Nodal Ministry/Department, Target Beneficiaries, **Apply on Official Portal** CTA, and **View on myScheme.gov.in** link.
* **Section Navigation:** Clean anchored tabs/sections for:
  1. **Details & Overview**
  2. **Benefits**
  3. **Eligibility Criteria** (plus structured badge summary: Age, Gender, Income Cap, Caste, State, Residence, Disability, BPL)
  4. **Application Process** (with `Online` / `Offline` mode badge)
  5. **Documents Required** (structured checklist parsed from scheme requirements)

### Module C: Multi-Step Eligibility Form (`/eligibility`)
* **Guided 5-Step Wizard:**
  1. **Demographics:** Gender (`Male` / `Female` / `Transgender`) + Age
  2. **Location & Residence:** State / UT + Area (`Rural` / `Urban`)
  3. **Social Category:** (`General`, `OBC`, `SC`, `ST`)
  4. **Special Status:** Differently Abled (`Yes/No`) + BPL Ration Card Holder (`Yes/No`)
  5. **Education, Occupation & Income:** Student Status (`Yes/No`), Primary Occupation/Target (`Farmer`, `Student`, `Unemployed`, `Entrepreneur / MSME`, `Artisan / Weaver`, `Worker / Labourer`, `Fisherman`, `Salaried / Other`), Annual Family Income (INR input + quick preset chips)
* **Matching Results View:**
  * Shows total matched Central + State schemes, filterable inline by Category or Level (`Central` vs `State`), with **"Why This Matched"** badges (e.g., *Matches Age 21*, *State: Gujarat*, *Income ≤ ₹2.5L*) and **"Verify Text Criteria"** notes where prose rules apply.

---

## 4. Future Phases (Researched & Documented for Later Implementation)

### Phase 2: DigiLocker Auto-Fill & Document Readiness
* Pluggable `DigiLockerProvider` supporting Official API Setu / MeriPehchaan OAuth 2.0 + PKCE, KYC Aggregator sandboxes (Setu, Sandbox.co.in, Decentro, Signzy), Demo Simulator, and zero-key **Local DigiLocker PDF/XML Upload** (`e-Aadhaar XML`, Caste, Income, Domicile, UDID, Ration Card, Marksheets).
* Ephemeral parsing (zero raw PII stored) that pre-fills the Eligibility Form and adds a **Document Readiness Badge** (`3/4 docs ready`) and certificate expiry alerts.

### Phase 3: Zero-Login AI Chatbot + **Jev** System One Decision Layer
* **What is Jev (TypeSafe AI)?**
  * **Jev** is a specialized **"System One model"** released by **TypeSafe AI** (September 2026) engineered for fast, structured software decision-making rather than prose generation.
  * Trained via **Reinforcement Learning for Calibrated Decisions (RLCD)**, Jev evaluates a `State` against typed **Question Primitives**:
    * **`Choice`**: Selects from discrete options with a calibrated probability distribution & confidence score.
    * **`Score`**: Evaluates an input on an ordered rubric/scale.
    * **`Noul`**: Binary Yes/No truth probability (`0..1`).
    * **`Box`**: Spatial/image coordinate extraction.
  * **Performance & Economics:** ~70ms–500ms latency, ultra-low input cost (~$0.042 / 1M input tokens, output tokens free), zero JSON parsing failures. Native English optimization (regional Indian languages like Hindi are better handled by a multilingual System 2 LLM / Bhashini upstream).
* **How Jev Fits Into This Project Later:**
  1. **Offline Scheme Enrichment:** Using `Choice` and `Noul` primitives to classify raw scheme prose into missing structured facets (`is_student_scheme`, `occupation`, `benefit_type`) with confidence thresholds so low-confidence rows are flagged for review.
  2. **Sub-500ms Chat Intent Routing & Guardrails:** Routing incoming citizen messages (simple directory lookup vs. profile slot update vs. scheme eligibility check) and validating whether retrieved scheme rules satisfy an edge-case unstructured criterion before a conversational LLM (Gemini/OpenAI) writes the friendly reply.
  3. **Result Relevance Reranking:** Scoring candidate schemes using Jev's `Score` primitive alongside PostgreSQL search ranks.

---

## 5. V1 Implementation Steps (Active Now)

1. **PostgreSQL Schema & Real Data Ingestion (`server/src/db/`, `server/src/scripts/ingest.ts`):** Create `schemes` and `sync_runs` tables with GIN FTS + array indexes and ingest all ~4,693 real `myscheme.gov.in` schemes.
2. **Express + TypeScript Backend (`server/src/`):** Build validated endpoints (`GET /api/schemes`, `GET /api/schemes/:slug`, `GET /api/facets`, `POST /api/eligibility/match`, `GET /api/health`).
3. **React + TypeScript Frontend (`client/src/`):** Build responsive Tailwind UI covering Homepage (`/`), Directory & Filters (`/schemes`), Scheme Detail (`/schemes/:slug`), and Eligibility Wizard (`/eligibility`).
4. **End-to-End Verification:** Migrate, ingest live PostgreSQL data, run TypeScript checks & production builds, and verify all API routes and UI flows.
