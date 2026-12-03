# System & Technical Architecture (`architecture.md`)

> **Project:** MyScheme Clone — Scheme Directory, Deterministic Eligibility Engine, DigiLocker Auto-Fill & Zero-Login AI Chatbot  
> **Workspace Root:** `/Users/krishshah/all coding stuff/subh hack`  
> **Companion Docs:** [`agent.md`](./agent.md) | [`land.md`](./land.md)

---

## 1. High-Level Architecture Overview

The system separates **offline data ingestion/normalization** from **online citizen discovery**, ensuring that every discovery surface (Search & Filters, Eligibility Form, DigiLocker Auto-Fill, and Zero-Login AI Chatbot) resolves eligibility through a **single deterministic matching engine** backed by PostgreSQL + `pgvector`.

```mermaid
flowchart TD
    User["Citizen (Browser / Mobile - Zero Login)"] --> WebUI["Next.js Web App (App Router + Tailwind)"]

    WebUI -->|"Search & Facets"| SearchAPI["GET /api/schemes & /api/facets"]
    WebUI -->|"Wizard Submit"| EligAPI["POST /api/eligibility/match"]
    WebUI -->|"OAuth / Upload / Sim"| DigiAPI["DigiLocker Adapter (/api/digilocker/*)"]
    WebUI -->|"Natural Chat"| ChatAPI["POST /api/chat (Orchestrator)"]

    DigiAPI -->|"Ephemeral Parse (No Raw PII Stored)"| Parser["XML/PDF Attribute Extractor"]
    Parser -->|"Pre-filled UserProfile + DocTypes"| EligAPI

    ChatAPI -->|"Tool: update_profile / find_schemes"| EligEngine["Shared Deterministic Eligibility Engine"]
    ChatAPI -->|"Tool: search_knowledge"| SearchService["Hybrid Search Service (FTS + Vector)"]
    ChatAPI <-->|"Slot Extraction & Grounded Synthesis"| LLM["LLM Provider (Gemini / OpenAI)"]

    SearchAPI --> SearchService
    EligAPI --> EligEngine

    EligEngine --> DB[("PostgreSQL + pgvector")]
    SearchService --> DB

    Ingest["Python Ingestion Pipeline (Offline / Scheduled)"] -->|"Fetch & Sync"| MyScheme["myscheme.gov.in (Sitemap / Endpoints)"]
    Ingest -->|"Normalize Rules & Embeddings"| LLM
    Ingest -->|"Upsert Schemes, Rules & Vectors"| DB
```

---

## 2. Technology Stack & Component Responsibilities

| Component | Technology | Responsibility |
| :--- | :--- | :--- |
| **Frontend UI** | Next.js (App Router), React, TypeScript, Tailwind CSS | SSR scheme detail pages, directory filters, multi-step wizard, DigiLocker connect/upload UI, floating/full-screen chat |
| **Application API** | Next.js Route Handlers (`/api/*`) + Zod | Request validation, rate limiting, search APIs, eligibility engine, DigiLocker OAuth/parsers, LLM tool orchestration |
| **Core Database** | PostgreSQL 16 + `pgvector` | Normalized scheme catalog, structured eligibility rules, document requirements, vector embeddings for RAG |
| **Data Pipeline** | Python 3.11+ (`httpx`, `beautifulsoup4`, `pydantic`, `psycopg`) | Crawling/importing `myscheme.gov.in`, extracting structured eligibility rules, generating embeddings |
| **LLM & Embeddings** | Gemini API *(or OpenAI)* | Batch eligibility normalization (offline) + conversational slot-filling & grounded response synthesis (online) |
| **Security & Sessions** | `HttpOnly` encrypted cookies (`iron-session` / `jose`) + `localStorage` | Ephemeral PKCE/OAuth state on server; anonymous chat & profile state on client |

---

## 3. Data Ingestion & Normalization Pipeline (`services/ingest`)

### 3.1 Ingestion Stages
1. **Discovery (`fetch_schemes.py`):**
   * Reads `myscheme.gov.in` sitemap / public catalog endpoints (and optionally seeds from an existing structured dataset snapshot for rapid bootstrap).
   * Respects rate limits (configurable concurrency + jitter) and records sync metadata in `sync_runs`.
   * Extracts raw scheme fields: `slug`, `title`, `ministry`, `department`, `level` (`CENTRAL` / `STATE`), `state_name`, `categories`, `tags`, `brief_description`, `benefits_md`, `eligibility_md`, `exclusions_md`, `application_process_md`, `documents_required[]`, `faqs[]`, `official_url`.
2. **Rule Normalization (`normalize_rules.py`):**
   * Uses deterministic regex/keyword parsers + structured LLM extraction (validated with Pydantic) to map `eligibility_md` into typed columns inside `scheme_eligibility_rules`:
     * Age bounds (`min_age`, `max_age`), `genders[]`, `states[]` (empty/wildcard = all India), `categories[]` (`GENERAL`, `OBC`, `SC`, `ST`, `MINORITY`, `PVTG`), `max_income`, `occupations[]`, `is_student_required`, `education_levels[]`, `requires_disability`, `min_disability_pct`, `requires_bpl`, `residence_types[]` (`URBAN`, `RURAL`).
   * Preserves un-normalizable conditions (e.g., *"Must have planted 50 saplings"* or *"Landholding under 2 hectares"*) in `unstructured_criteria[]` so the UI knows when to flag `PARTIAL_VERIFY`.
3. **Document Tag Normalization (`normalize_docs.py`):**
   * Maps free-text document requirements (e.g., *"Aadhar Card"*, *"UIDAI ID"*, *"Caste Certificate from Tehsildar"*) to canonical `doc_type` codes (`AADHAAR`, `PAN`, `CASTE_CERT`, `INCOME_CERT`, `DOMICILE_CERT`, `MARKSHEET`, `UDID`, `RATION_CARD`, `BANK_PASSBOOK`, `LAND_RECORD`) for DigiLocker Document Readiness matching.
4. **Vector Embedding (`embed_schemes.py`):**
   * Splits each scheme into semantic sections (`overview`, `benefits`, `eligibility`, `process_docs`, `faqs`), generates dense embeddings, and stores them in `scheme_embeddings` with an `HNSW` index.

---

## 4. Database Schema (PostgreSQL + `pgvector`)

```mermaid
erDiagram
    SCHEMES ||--|| SCHEME_ELIGIBILITY_RULES : "has normalized rules"
    SCHEMES ||--o{ SCHEME_DOCUMENTS : "requires"
    SCHEMES ||--o{ SCHEME_EMBEDDINGS : "indexed into"
    SYNC_RUNS ||--o{ SCHEMES : "updated by"

    SCHEMES {
        uuid id PK
        text slug UK
        text title
        text level
        text state_code
        text ministry
        text department
        text_array categories
        text_array benefit_types
        text application_mode
        text official_url
        text source_url
        jsonb content_sections
        jsonb faqs
        tsvector search_vector
        timestamptz last_synced_at
    }

    SCHEME_ELIGIBILITY_RULES {
        uuid scheme_id PK_FK
        int min_age
        int max_age
        text_array genders
        text_array states
        text_array social_categories
        text_array occupations
        text_array education_levels
        text_array residence_types
        bigint max_annual_income
        boolean is_student_only
        boolean is_pwd_only
        int min_disability_pct
        boolean is_bpl_only
        boolean is_minority_only
        text_array unstructured_criteria
        boolean has_unstructured_rules
    }

    SCHEME_DOCUMENTS {
        uuid id PK
        uuid scheme_id FK
        text canonical_doc_type
        text display_label
        text notes
        boolean is_mandatory
    }

    SCHEME_EMBEDDINGS {
        uuid id PK
        uuid scheme_id FK
        text section_type
        text chunk_text
        vector embedding
    }

    SYNC_RUNS {
        uuid id PK
        timestamptz started_at
        timestamptz finished_at
        text status
        int schemes_processed
        jsonb errors
    }
```

### Indexing Strategy
* **Full-Text Search:** `GIN` index on `schemes.search_vector` (weighted `A`: `title`, `B`: `categories/tags/ministry`, `C`: `benefits/eligibility`).
* **Faceted & Eligibility Filtering:** `GIN` indexes on array columns (`states`, `categories`, `social_categories`, `occupations`, `benefit_types`) and B-tree indexes on `level`, `state_code`, `min_age`, `max_age`, `max_annual_income`.
* **Vector Similarity:** `HNSW` index (`vector_cosine_ops`) on `scheme_embeddings.embedding`.

---

## 5. Core Engines: Search & Deterministic Eligibility

### 5.1 Hybrid Search Ranking
When a query string `q` + sidebar facets are submitted to `GET /api/schemes`:
1. Apply deterministic SQL `WHERE` clauses for all active sidebar facets.
2. If `q` is present, combine:
   * PostgreSQL `ts_rank_cd(search_vector, websearch_to_tsquery('english', q))`
   * Cosine similarity against `scheme_embeddings` (`1 - (embedding <=> query_vec)`)
3. Fuse rankings via **Reciprocal Rank Fusion (RRF)** so exact acronym matches (e.g., `"PM-KISAN"`, `"NSP"`) and semantic queries (e.g., `"loan for street vendor"`) both surface accurately at the top.

### 5.2 Shared Deterministic Eligibility Engine (`matchSchemes`)
Input: `UserProfile` (populated from Manual Form, DigiLocker, or Chatbot Slots):
```ts
type UserProfile = {
  age?: number;
  gender?: "MALE" | "FEMALE" | "TRANSGENDER";
  state?: string;              // ISO / normalized State-UT code
  residenceType?: "URBAN" | "RURAL";
  socialCategory?: "GENERAL" | "OBC" | "SC" | "ST";
  isMinority?: boolean;
  isDifferentlyAbled?: boolean;
  disabilityPct?: number;
  isBpl?: boolean;
  isStudent?: boolean;
  educationLevel?: string;
  occupation?: string;
  annualIncome?: number;       // in INR
  verifiedDocTypes?: string[]; // From DigiLocker (e.g. ["AADHAAR", "CASTE_CERT"])
};
```

**Evaluation Rules (Null-Safe & Inclusive):**
* A rule constraint only disqualifies a user if **both** the scheme specifies a restriction **and** the user provided a conflicting value:
  * *Example:* If `rule.max_annual_income = 250000` and `user.annualIncome = 300000` → `INELIGIBLE` (and flagged as `NEAR_MISS` if within 20%).
  * If `rule.states` is non-empty and does not include `"ALL_INDIA"` or `user.state` → `INELIGIBLE`.
  * If `user` hasn't answered an attribute yet (common mid-conversation in Chatbot), do not treat it as failed; instead track it in `missingCheckFields[]` so the UI/Chatbot knows what to ask next!
* **Classification Buckets:**
  1. **`ELIGIBLE`:** All structured rules pass AND `has_unstructured_rules === false`.
  2. **`PARTIAL_VERIFY`:** All structured rules pass, `has_unstructured_rules === true` (returns exact `unstructured_criteria[]` text for user verification).
  3. **`NEAR_MISS`:** Fails exactly 1 soft/numeric threshold marginally (e.g., income slightly above cap) or requires a single unverified certificate (e.g., UDID).
* **Document Readiness Score:** Cross-references `user.verifiedDocTypes` against `scheme_documents`:
  * Computes `readyCount / totalMandatoryCount`, `missingDocs[]`, and `expiryWarnings[]`.

---

## 6. DigiLocker Architecture & Privacy Flow

### 6.1 Pluggable Adapter Pattern
All DigiLocker operations go through a single interface `DigiLockerProvider`:
* `OfficialApiSetuProvider` (MeriPehchaan OAuth 2.0 + PKCE + API Setu Pull/Issued APIs)
* `AggregatorSandboxProvider` (Setu / Sandbox.co.in / Decentro / Signzy adapter)
* `LocalDocumentUploadProvider` (Parses user-uploaded DigiLocker PDFs / Aadhaar XMLs locally)
* `SimulatorProvider` (Full interactive OAuth & consent simulation with realistic payloads for testing/demos)

### 6.2 OAuth 2.0 + PKCE + Extraction Sequence

```mermaid
sequenceDiagram
    actor Citizen
    participant Web as Next.js Frontend
    participant API as DigiLocker Adapter API
    participant DL as DigiLocker / Aggregator OAuth
    participant Engine as Eligibility & Doc Engine

    Citizen->>Web: Click "Auto-Fill with DigiLocker"
    Web->>API: GET /api/digilocker/authorize
    API->>API: Generate PKCE code_verifier & state
    API-->>Web: Set HttpOnly state cookie + Redirect URL
    Web->>DL: Redirect to DigiLocker / MeriPehchaan Consent
    Citizen->>DL: Login (Mobile/Aadhaar + OTP) & Grant Consent
    DL-->>Web: Callback ?code=...&state=...
    Web->>API: GET /api/digilocker/callback
    API->>API: Verify state cookie matches
    API->>DL: POST /token (code + code_verifier)
    DL-->>API: Access Token (in-memory only)
    API->>DL: GET /oauth2/3/xml/eaadhaar & /oauth2/1/files/issued
    DL-->>API: Signed e-Aadhaar XML + Issued Document URIs
    API->>DL: Fetch selected Caste/Income/Domicile/UDID XML/PDF
    API->>API: Extract normalized profile fields + docTypes + issue dates
    Note over API: Raw Aadhaar & PDFs purged immediately from memory
    API-->>Web: Return ExtractedProfile + DocReadiness + MissingFields
    Web->>Engine: POST /api/eligibility/match (with ExtractedProfile)
    Engine-->>Citizen: Auto-filled schemes + "2 questions left" + Doc Readiness badges
```

### 6.3 Document-to-Profile Mapping Table

| DigiLocker Document (`doctype` / Endpoint) | Extracted Attributes | Target `UserProfile` / Readiness Field |
| :--- | :--- | :--- |
| **e-Aadhaar XML** (`/oauth2/3/xml/eaadhaar`) | DOB → `age`, Gender, State/District | `age`, `gender`, `state`, `AADHAAR` |
| **Caste Certificate** | Category (`SC`/`ST`/`OBC`), Issue Authority | `socialCategory`, `CASTE_CERT` |
| **Income Certificate** | Annual Family Income, `issueDate` (validity check!) | `annualIncome`, `INCOME_CERT` |
| **Domicile Certificate** | Resident State | `state`, `DOMICILE_CERT` |
| **UDID Card** | Disability Status, Percentage | `isDifferentlyAbled`, `disabilityPct`, `UDID` |
| **Ration Card** | Card Type (`BPL` / `AAY` / `APL`) | `isBpl`, `RATION_CARD` |
| **CBSE / Univ Marksheet / ABC ID** | Highest Passed / Current Level | `educationLevel`, `MARKSHEET` |
| **PAN Card** | Verified ID presence (no PAN stored) | `PAN` |

### 6.4 Security & Data Minimization Guardrails
* **Zero Raw PII Storage:** Aadhaar numbers, raw XML blobs, and certificate PDFs are **never** written to disk or PostgreSQL.
* **Certificate Freshness Check:** Income certificates older than 12 months (or state-specific validity) trigger a non-blocking `EXPIRY_WARNING` badge without breaking matching.
* **PKCE + CSRF Protection:** Every OAuth state is single-use with a 10-minute TTL.

---

## 7. Zero-Login AI Chatbot Architecture

### 7.1 Design Goals
* **Zero Login:** Accessible immediately via anonymous browser session (`localStorage` storing `conversationHistory` and `detectedProfile`).
* **Hybrid Slot-Filling + Deterministic Matching + Grounded RAG:** Never rely on LLM parametric memory for government schemes.

### 7.2 Chat Request Lifecycle

```mermaid
sequenceDiagram
    actor Citizen
    participant ChatUI as Chat Drawer / Page (localStorage)
    participant ChatAPI as POST /api/chat
    participant LLM as LLM Orchestrator
    participant Tools as Deterministic Tools & RAG
    participant DB as PostgreSQL + pgvector

    Citizen->>ChatUI: "21yo OBC student in Maharashtra, income 1.8L"
    ChatUI->>ChatAPI: message + currentProfile + recentMessages
    ChatAPI->>LLM: Send system prompt + tool definitions
    LLM-->>ChatAPI: ToolCall: update_user_profile(age=21, category=OBC, state=MH, isStudent=true, income=180000)
    LLM-->>ChatAPI: ToolCall: find_eligible_schemes(profile)
    ChatAPI->>Tools: Execute matchSchemes(mergedProfile)
    Tools->>DB: Deterministic SQL eligibility query
    DB-->>Tools: Top matching schemes + missingCheckFields
    Tools-->>ChatAPI: Structured scheme results
    ChatAPI->>LLM: Provide verified DB results + grounding rule
    LLM-->>ChatAPI: Plain-language answer + scheme slugs + next clarifying question
    ChatAPI-->>ChatUI: Streamed response + Scheme Cards + updatedProfile
    ChatUI-->>Citizen: Interactive Scheme Cards + "Open in Directory" button
```

### 7.3 Chatbot Tool Definitions
1. `update_user_profile(partialProfile)`: Merges newly stated user attributes into the active session profile.
2. `find_eligible_schemes(profile, limit, categoryFilter?)`: Calls the deterministic `matchSchemes` engine and returns verified matches + top missing attributes that would refine results.
3. `get_scheme_details(slug)`: Fetches full eligibility rules, benefits, application steps, exclusions, and documents for a specific scheme.
4. `search_scheme_knowledge(query, state?, category?)`: Runs hybrid vector + FTS search on `scheme_embeddings` for thematic questions (*"How does DBT work for scholarships?"* or *"schemes for dairy farming"*).

### 7.4 Anti-Hallucination & Safety Guardrails
* System prompt explicitly restricts output claims to tool responses; responses include clickable `/schemes/[slug]` and `official_url` links.
* Rate limiting (e.g., sliding window per IP/session token) and max payload limits protect unauthenticated `/api/chat`.
* Optional bilingual system instructions allow seamless responses in English, Hindi (Devanagari), or Hinglish matching the user's input language.

---

## 8. API Endpoint Contract Summary

| Method & Path | Purpose | Auth / Session |
| :--- | :--- | :--- |
| `GET /api/schemes` | Hybrid search + faceted filter + pagination | Public |
| `GET /api/schemes/[slug]` | Full scheme details, documents, FAQs, official URL | Public |
| `GET /api/facets` | Dynamic counts for States, Categories, Ministries, Benefit Types | Public |
| `POST /api/eligibility/match` | Deterministic eligibility + near-miss + doc readiness calculation | Public |
| `GET /api/digilocker/authorize` | Initiates PKCE OAuth flow (or Simulator modal) | Ephemeral OAuth State Cookie |
| `GET /api/digilocker/callback` | Exchanges code, extracts profile & docTypes transiently, purges raw docs | Ephemeral OAuth State Cookie |
| `POST /api/digilocker/parse-upload` | Parses user-uploaded DigiLocker PDF/XML locally in memory | Public (Rate-limited) |
| `POST /api/chat` | Conversational slot-filling + deterministic tools + grounded RAG stream | Public (Rate-limited) |
| `GET /api/health` | DB, `pgvector`, and scheme sync health check | Public |

---

## 9. Deployment & Scalability Notes
* **Web + API:** Deployable on Vercel, Railway, Fly.io, or Docker Compose.
* **Database:** Managed PostgreSQL with `pgvector` (Supabase / Neon / RDS) or containerized `pgvector/pgvector:pg16`.
* **Sync Job:** Cron / GitHub Actions running `services/ingest` weekly (or on-demand) to keep `myscheme.gov.in` catalog fresh without downtime (`UPSERT` transactions).
