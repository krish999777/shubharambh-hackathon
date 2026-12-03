# Agent Operating Guide (`agent.md`)

> **Project:** MyScheme Clone — Citizen Welfare Scheme Discovery, Eligibility Matching, DigiLocker Auto-Fill & Zero-Login AI Assistant  
> **Workspace Root:** `/Users/krishshah/all coding stuff/subh hack`  
> **Related Docs:** See [`architecture.md`](./architecture.md) for system design & schemas, and [`land.md`](./land.md) for the implementation roadmap & product specification.

---

## 1. Mission & Core Product Pillars

This project builds a full-featured clone and intelligent upgrade of **myscheme.gov.in**, comprising four tightly integrated capabilities:

1. **Complete Scheme Directory (`myscheme.gov.in` parity):** Ingest and serve Central and State/UT government schemes with full details (benefits, eligibility, exclusions, application steps, required documents, FAQs, official portal links).
2. **Hybrid Search & Faceted Filtering:** Instant keyword + semantic search combined with multi-facet filters (State/UT, Ministry, Category, Scheme Level, Benefit Type, Target Group, Application Mode).
3. **Deterministic Eligibility Form + DigiLocker Auto-Fill:**
   * Multi-step eligibility wizard matching `myscheme.gov.in` fields (Age, Gender, State, Residence, Caste/Category, Disability, Student/Education, Employment/Occupation, Annual Income, BPL status).
   * Pluggable **DigiLocker Integration** (OAuth 2.0 + PKCE via Official/Aggregator APIs, Demo Simulator, and Local DigiLocker PDF/XML Upload) to auto-fill profile fields and compute per-scheme **Document Readiness**.
4. **Zero-Login Conversational AI Chatbot:** An unauthenticated assistant that extracts user profile slots from natural conversation, invokes the deterministic eligibility engine, and answers scheme questions strictly grounded in database records.

---

## 2. Target Repository Layout

Agents scaffolding or extending this repository must follow this layout (adapt paths only if explicitly agreed in [`land.md`](./land.md)):

```text
.
├── agent.md                      # Agent rules, conventions, workflows (this file)
├── land.md                       # Implementation plan, feature spec & landing blueprint
├── architecture.md               # Technical architecture, schemas, API & security design
├── .env.example                  # Documented environment variable template (no secrets)
├── apps/
│   └── web/                      # Next.js (App Router, TypeScript, Tailwind CSS)
│       ├── src/
│       │   ├── app/              # Pages & API route handlers (/api/*)
│       │   ├── components/       # UI components (Directory, Wizard, DigiLocker, Chat)
│       │   ├── lib/
│       │   │   ├── db/           # PostgreSQL client, migrations, queries
│       │   │   ├── eligibility/  # Single shared deterministic matching engine
│       │   │   ├── digilocker/   # Pluggable adapter (aggregator/official/upload/sim)
│       │   │   ├── search/       # Hybrid FTS + pgvector search service
│       │   │   └── chat/         # LLM orchestrator & grounded RAG tool handlers
│       │   └── types/            # Shared TypeScript types & Zod schemas
│       └── tests/                # Unit & integration tests
└── services/
    └── ingest/                   # Python ingestion, normalization & embedding pipeline
        ├── fetch_schemes.py      # Sitemap / API / snapshot importer for myscheme.gov.in
        ├── normalize_rules.py    # Extracts structured eligibility rules per scheme
        ├── embed_schemes.py      # Generates pgvector embeddings
        └── requirements.txt
```

---

## 3. Non-Negotiable Engineering Rules

### 3.1 Single Source of Truth for Eligibility
* **Never duplicate matching logic.** The Eligibility Wizard, DigiLocker Auto-Fill, Directory Filters, and AI Chatbot **must all call the exact same deterministic `matchSchemes(userProfile)` engine**.
* **Never let an LLM decide eligibility.** The LLM may extract `UserProfile` fields from conversation and summarize scheme details, but eligibility determinations (`ELIGIBLE`, `PARTIAL_VERIFY`, `INELIGIBLE`) must come strictly from deterministic database/rule evaluation.

### 3.2 Anti-Hallucination & Grounding in Chatbot
* Every scheme name, benefit amount, income cap, age limit, deadline, required document, and application URL stated by the chatbot **must** come from tool outputs retrieved from the database.
* If a detail is missing from the scheme record, the chatbot must state that it is unavailable and link the user to the official portal URL (`official_url`) rather than guessing.

### 3.3 DigiLocker Privacy, Security & Compliance
* **Ephemeral document handling by default:** Raw Aadhaar numbers, `e-Aadhaar` XML files, and uploaded/fetched PDFs must be parsed transiently in memory to extract structured profile fields (`age`, `gender`, `state`, `casteCategory`, `annualIncome`, `disabilityPct`, `educationLevel`, and `availableDocTypes[]`) and immediately discarded. Do **not** store raw Aadhaar numbers or raw government PDFs in PostgreSQL.
* **Mandatory PKCE & State:** OAuth 2.0 integrations must generate cryptographically random `state` and PKCE `code_verifier` / `code_challenge` (`S256`) stored in `HttpOnly`, `SameSite=Lax`, encrypted/signed short-lived session storage.
* **Pluggable Adapter Pattern:** Keep all DigiLocker vendor specifics isolated behind a `DigiLockerProvider` interface so `official`, `aggregator`, `upload`, and `simulator` modes are interchangeable via environment configuration (`DIGILOCKER_MODE`).

### 3.4 Zero-Login Guarantee for Core Access
* Browsing schemes, filtering, using the Eligibility Wizard, and chatting with the AI Assistant **must never require user registration or login**.
* Anonymous chat sessions and form states belong in browser `localStorage` / `sessionStorage` or URL query parameters.
* Protect unauthenticated `/api/chat` and `/api/digilocker/parse-upload` endpoints with input size validation and rate limiting.

### 3.5 Data Attribution & Sync Integrity
* Every scheme record must retain `source_slug`, `source_url` (`myscheme.gov.in`), `official_url` (applying ministry/state portal), and `last_synced_at`.
* Ingestion scripts must be **idempotent** (safe to re-run via `UPSERT` on `slug`) and respect rate limits and `robots.txt` when syncing public pages.

---

## 4. Coding & Documentation Standards

* **Validation:** Validate all API payloads, query params, parsed DigiLocker outputs, and LLM tool-call arguments with **Zod** (TypeScript) or **Pydantic** (Python).
* **Type Safety:** Keep TypeScript `strict: true` with zero `any` leaks across module boundaries.
* **Clean Modularity:** Keep functions small, single-purpose, and shallow-nested; use lookup tables/mappings instead of long `if/elif` chains for categories, states, and document-type mappings.
* **Environment Variables:** Never hardcode API keys or database URLs. Every new env variable must be added to `.env.example` with a comment explaining its purpose and whether it is optional.
* **UI/UX Consistency:** Follow `myscheme.gov.in` domain terminology (Central/State, Ministry, Benefits, Eligibility, Exclusions, Application Process, Documents Required, FAQs) with responsive mobile-first layouts and accessible keyboard/screen-reader semantics.

---

## 5. Verification & Definition of Done

Before considering any implementation phase complete, an agent must verify:

1. **Typecheck & Lint:** Zero TypeScript errors and zero lint errors.
2. **Eligibility Engine Unit Tests:** Pass cases covering boundary ages (`min_age`/`max_age` inclusive), income ceilings, Central vs. State residency rules, multi-category arrays (`SC`/`ST`/`OBC`/`General`), disability thresholds, and `PARTIAL_VERIFY` flags for unstructured criteria.
3. **DigiLocker Adapter Tests:** Verify XML/PDF fixture parsing, expired certificate detection (e.g., Income Certificate older than validity window), Document Readiness score calculation, and zero persistence of raw Aadhaar digits.
4. **Chatbot Tool-Calling Tests:** Verify anonymous chat extracts profile slots accurately, invokes `find_eligible_schemes`, handles missing slots gracefully, and refuses to invent schemes absent from DB results.
5. **Ingestion Integrity Check:** Confirm imported scheme count, non-empty required fields, and valid `pgvector` embeddings.

---

## 6. Current Project Status & Pending User Decisions

> **Status:** Planning & specification complete. **Do not start application coding until the user confirms the configuration choices below** (or explicitly instructs to proceed with defaults).

| Decision Area | Proposed Default | Confirmed? |
| :--- | :--- | :--- |
| **Target Context** | Prototype / Hackathon-ready MVP extensible to production | Pending |
| **Tech Stack** | Next.js (App Router, TS, Tailwind) + PostgreSQL (`pgvector`) + Python ingestion | Pending |
| **DigiLocker Mode** | Pluggable Adapter: Simulator + Real DigiLocker PDF/XML Upload + Aggregator-ready OAuth | Pending |
| **LLM Provider** | Google Gemini API (`GEMINI_API_KEY`) | Pending |
| **Languages (v1)** | English + Hindi / Hinglish chatbot support | Pending |
| **Scheme Data Scope** | Full `myscheme.gov.in` catalog (~5,000+ schemes) via seed + incremental sync | Pending |
