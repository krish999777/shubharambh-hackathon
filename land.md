# Implementation Plan & Product Specification (`land.md`)

> **Project:** MyScheme Clone & Intelligent Citizen Welfare Discovery Platform  
> **Workspace Root:** `/Users/krishshah/all coding stuff/subh hack`  
> **Companion Docs:** [`agent.md`](./agent.md) (engineering rules) | [`architecture.md`](./architecture.md) (technical architecture)

---

## 1. Product Vision & Feasibility Reality Check

### 1.1 Vision
Replicate the complete discovery experience of **`myscheme.gov.in`**—housing the full Central and State/UT government scheme directory with structured search, faceted filters, and the multi-step eligibility form—and elevate it with two major citizen-first capabilities:
1. **1-Click DigiLocker Auto-Fill & Document Readiness:** Automatically extract verified citizen profile attributes and inventory existing issued documents so users spend seconds rather than minutes filling forms—and immediately see which required documents they already own.
2. **Zero-Login Conversational AI Assistant:** Let any citizen talk naturally to an AI assistant without logging in, filling lengthy forms, or connecting DigiLocker, receiving instant, accurate, citation-backed scheme recommendations.

### 1.2 DigiLocker Feasibility Assessment (What Is & Isn't Possible)
* **Regulatory Access Gate:** Official DigiLocker / MeriPehchaan / API Setu Requester credentials (including official sandboxes) are restricted to **registered legal entities** (Company, LLP, Trust, Government agency with CIN/GSTIN/PAN and NeGD review). Independent developers cannot directly obtain official API Setu keys.
  * **Our Solution:** Build a **3-mode Pluggable DigiLocker Adapter**:
    1. **Official / Aggregator OAuth 2.0 + PKCE:** Ready for API Setu or licensed KYC aggregators (Setu, Sandbox.co.in, Signzy, Decentro, IDfy).
    2. **Direct DigiLocker PDF/XML Upload (Zero-Key Real Testing):** Citizens download their own Aadhaar XML / Caste / Income / Domicile PDFs from their DigiLocker app and drop them in; parsed transiently in memory.
    3. **Interactive OAuth Simulator:** Full realistic DigiLocker login → OTP → consent screen → issued documents demo flow.
* **Document & Data Coverage Gap:**
  * DigiLocker uses user-consent OAuth (`files/issued` + `/oauth2/3/xml/eaadhaar`). It **can** extract: Name, DOB/Age, Gender, State/District (e-Aadhaar XML), Social Category (Caste Certificate), Annual Income & issue date (Income Certificate), State Domicile, Education level (Marksheets/ABC ID), Disability % (UDID), and Ration Card status—*provided those certificates are issued in the user's DigiLocker*.
  * DigiLocker **cannot** reliably infer current employment status (e.g., unemployed vs. gig worker vs. aspiring entrepreneur) or current academic enrollment if documents aren't linked.
  * **Our Solution:** DigiLocker **pre-fills everything available** and dynamically asks only the **2–4 missing questions**, while scoring **Document Readiness** across matching schemes.

### 1.3 `myscheme.gov.in` Data Acquisition Feasibility
* The entire directory (5,000+ Central and State/UT schemes across 15+ categories) can be populated by combining structured public snapshots with an automated, rate-limited sync script parsing `myscheme.gov.in` sitemaps and public endpoints, followed by an eligibility rule normalization pass.

---

## 2. Landing Page & User Experience Blueprint

The landing page (`/`) mirrors the clarity and trust of `myscheme.gov.in` while spotlighting all three discovery modes right above the fold:

### 2.1 Landing Page Sections
1. **Top Navigation Bar:**
   * Brand Logo + *"Citizen Scheme Discovery Portal"* badge
   * Links: `All Schemes`, `Check Eligibility`, `Ask AI Assistant (No Login)`, `DigiLocker Readiness`
   * Language Switcher (`English` / `हिन्दी` toggle) + Accessibility text-size controls
2. **Hero Section (Three Entry Paths):**
   * **Primary Search Bar:** Instant autocomplete search (*"Search schemes by name, keyword, benefit, or ministry..."*)
   * **Three Action Cards:**
     1. **Fill Eligibility Form:** *"Answer quick questions to find matching Central & State schemes"*
     2. **Auto-Fill via DigiLocker:** *"Fetch verified documents to auto-fill your profile & check document readiness"*
     3. **Talk to AI Assistant (No Login):** *"Describe your situation in plain English or Hindi—no account required"*
3. **Live Directory Metrics Strip:**
   * Total Schemes (`5,000+`), Central Sector Schemes, State/UT Schemes, Ministries & Departments covered, Last Synced timestamp.
4. **Browse by Category Grid:**
   * Interactive cards with icons & live scheme counts for all `myscheme.gov.in` sectors:
     * Social Welfare & Empowerment | Education & Learning | Agriculture, Rural & Environment | Skills & Employment | Banking, Financial Services & Insurance | Health & Wellness | Housing & Shelter | Business & Entrepreneurship | Women & Child | Sports & Culture | Science, IT & Communications | Transport & Infrastructure | Travel & Tourism | Utility & Sanitation | Public Safety, Law & Justice.
5. **Browse by State / UT & Central Ministries:**
   * Quick state selector pills / India State list + Top Ministries directory.
6. **Comparison Strip ("Choose How You Discover"):**
   * Side-by-side guidance helping citizens choose between Browse/Filter, Eligibility Wizard, DigiLocker Verification, or Zero-Login Chat.
7. **Footer & Transparency Disclaimer:**
   * Official data attribution (`myscheme.gov.in`), privacy notice (*"Zero raw Aadhaar/document storage"*), and sync status.

---

## 3. Detailed Feature Specification

### Module A: Complete Scheme Directory, Search & Filters (`/schemes`, `/schemes/[slug]`)
* **Hybrid Search:** Combines exact keyword/BM25 (`tsvector`), fuzzy matching, and semantic vector search (`pgvector`).
* **Multi-Faceted Filter Sidebar:**
  * Scheme Level (`All`, `Central`, `State/UT`)
  * State / Union Territory (multi-select)
  * Category / Sector (multi-select)
  * Ministry / Department
  * Social Category (`General`, `SC`, `ST`, `OBC`, `Minority`, `PVTG`)
  * Target Beneficiary (`Students`, `Farmers`, `Women`, `Senior Citizens`, `Differently Abled`, `Entrepreneurs`, `Unemployed`)
  * Benefit Type (`Cash / DBT`, `Scholarship`, `Loan`, `Subsidy`, `Insurance`, `Training`, `Equipment`)
  * Application Mode (`Online`, `Offline`)
* **Scheme Detail Page (`/schemes/[slug]`):**
  * Sticky left section navigation: **Details**, **Benefits**, **Eligibility**, **Exclusions**, **Application Process**, **Documents Required**, **FAQs**.
  * Prominent **"Apply on Official Portal"** CTA linking out to the authoritative ministry/state application website.
  * **"Check My Eligibility for This Scheme"** quick check widget.

### Module B: Eligibility Form & Matching Engine (`/eligibility`)
* **Multi-Step Guided Wizard** replicating `myscheme.gov.in`:
  1. **Demographics:** Gender (`Male` / `Female` / `Transgender`), Age / Date of Birth.
  2. **Location:** State / UT, District (optional), Area of Residence (`Urban` / `Rural`).
  3. **Social Identity:** Category (`General`, `OBC`, `SC`, `ST`), Minority status (`Yes/No`).
  4. **Special Status:** Differently Abled (`Yes/No` + Disability %), BPL / Antyodaya Ration Card holder (`Yes/No`).
  5. **Education & Occupation:** Currently a Student (`Yes/No` + Level: Class 1–12, ITI/Diploma, UG, PG, PhD), Employment Status (`Student`, `Unemployed`, `Farmer`, `Salaried`, `Self-Employed/MSME`, `Artisan`, `Daily Wage Worker`).
  6. **Financials:** Annual Family Income (numeric or standard brackets: `< ₹1L`, `₹1L–₹2.5L`, `₹2.5L–₹5L`, `₹5L–₹8L`, `> ₹8L`).
* **Matching Output:**
  * **Exact Matches:** All structured rules satisfied.
  * **Verify Additional Criteria:** Structured rules satisfied, but scheme contains niche unstructured rules (e.g., *"Must own < 2 hectares of cultivable land"*), highlighted transparently.
  * **Near-Miss Insights (Optional Tab):** Schemes missed by a small margin or missing a single certificate (e.g., missing UDID card).

### Module C: DigiLocker Auto-Fill & Document Readiness (`/digilocker` + Wizard Integration)
* **Connect / Upload Flow:**
  * Triggered from Landing Page or Step 0 of the Eligibility Wizard.
  * Supports OAuth 2.0 + PKCE redirect (Official/Aggregator), Demo Simulator modal, or direct **DigiLocker PDF/XML file dropzone**.
* **Auto-Extraction & Review Card:**
  * Displays extracted attributes alongside confidence/source badge (e.g., `Age: 21 — from e-Aadhaar XML`, `Category: OBC — from Caste Certificate`).
  * Prompts user **only for missing fields** (e.g., *"Are you currently employed?"*).
* **Document Readiness Score:**
  * Matches user's verified DigiLocker document types (`Aadhaar`, `PAN`, `Caste Certificate`, `Income Certificate`, `Domicile`, `Marksheet`, `Ration Card`, `UDID`) against each scheme's `documents_required` list.
  * Renders per-scheme checklist: **Ready (`3/4 docs verified`)**, **Missing (`Bank Passbook`)**, and **Validity Warnings** (e.g., *"Income Certificate issued > 12 months ago—renewal recommended"*).

### Module D: Zero-Login AI Scheme Chatbot (Global Floating Drawer + `/chat`)
* **Zero-Login Instant Access:** Opens immediately with starter prompts (*"I'm a 20-year-old SC student in Maharashtra..."*, *"Schemes for women starting a small business"*).
* **Conversational Slot-Filling:** Extracts `UserProfile` attributes incrementally across turns; displays a live collapsible **"Your Detected Profile"** pill bar above the chat input so users can inspect or edit extracted traits anytime.
* **Grounded Tool-Calling:** Triggers the same deterministic `matchSchemes` engine and `pgvector` knowledge search; renders interactive **Scheme Cards** inline with match reasoning, document lists, and official Apply links.
* **Follow-Up Deep Q&A:** Answers questions like *"How do I apply for the 2nd scheme?"* or *"Am I excluded if I already get a central scholarship?"* strictly from retrieved DB text.

---

## 4. Phased Implementation Plan

### Phase 1: Foundation & Scheme Data Ingestion Pipeline
* **Tasks:**
  1. Scaffold Next.js (`apps/web`) + Tailwind + TypeScript + Python ingestion workspace (`services/ingest`).
  2. Stand up PostgreSQL + `pgvector` and apply initial database migrations (`schemes`, `scheme_eligibility_rules`, `scheme_documents`, `scheme_embeddings`, `sync_runs`).
  3. Build `fetch_schemes.py` to ingest full `myscheme.gov.in` directory (or seed snapshot + live incremental sync).
  4. Build `normalize_rules.py` to convert raw eligibility prose into structured fields (`min_age`, `max_age`, `states`, `categories`, `max_income`, `occupations`, etc.) + unstructured fallback rules.
  5. Build `embed_schemes.py` to generate semantic embeddings for search & RAG.
* **Acceptance Criteria:** Database populated with full Central & State scheme records; structured rules populated; embeddings indexed; idempotent re-sync verified.

### Phase 2: Scheme Directory, Hybrid Search & Detail Pages
* **Tasks:**
  1. Implement `/api/schemes`, `/api/schemes/[slug]`, and `/api/facets` endpoints combining FTS (`tsvector`), `pgvector` similarity, and faceted filters.
  2. Build Landing Page (`/`), Search & Filter Directory (`/schemes`), and Full Scheme Detail View (`/schemes/[slug]`).
  3. Implement URL-synced filter state so filtered searches are shareable and bookmarkable.
* **Acceptance Criteria:** Sub-second filtered search across thousands of schemes; complete scheme detail tabs; responsive mobile/desktop UI.

### Phase 3: Eligibility Wizard & Deterministic Matching Engine
* **Tasks:**
  1. Implement the shared deterministic `matchSchemes(profile)` module (`ELIGIBLE`, `PARTIAL_VERIFY`, `NEAR_MISS`).
  2. Expose `POST /api/eligibility/match` with Zod validation and match-explanation payloads.
  3. Build the multi-step Eligibility Wizard (`/eligibility`) with live estimated match count, step validation, and results dashboard.
* **Acceptance Criteria:** 100% unit test pass rate on boundary conditions; clear distinction between exact matches and schemes needing extra manual verification.

### Phase 4: DigiLocker Integration & Document Readiness Engine
* **Tasks:**
  1. Implement `DigiLockerProvider` interface with `simulator`, `upload`, and `oauth` (Aggregator/Official PKCE) implementations.
  2. Build XML/PDF parsers for `e-Aadhaar XML`, Caste, Income, Domicile, UDID, Ration Card, and Marksheets (ephemeral memory processing, zero raw PII storage).
  3. Build the Document Readiness & Expiry Checker matching extracted user documents against `scheme_documents`.
  4. Wire DigiLocker output into the Eligibility Wizard (auto-fill + prompt only missing fields) and add readiness badges on scheme cards.
* **Acceptance Criteria:** End-to-end auto-fill works seamlessly in Simulator and Real PDF/XML Upload modes; expired certificate warning verified; zero raw Aadhaar digits persisted in DB.

### Phase 5: Zero-Login AI Chatbot (Slot-Filling + Grounded RAG)
* **Tasks:**
  1. Implement `POST /api/chat` orchestrator with tool calling (`update_user_profile`, `find_eligible_schemes`, `get_scheme_details`, `search_scheme_knowledge`).
  2. Implement citation-enforced system prompts (zero ungrounded claims).
  3. Build global floating chat drawer + `/chat` full-screen view with anonymous `localStorage` session persistence, detected profile chips, and inline Scheme Cards.
  4. Add rate limiting and input sanitization for unauthenticated chat access.
* **Acceptance Criteria:** Zero-login conversation accurately narrows down eligible schemes in 1–3 turns, cites DB records only, and seamlessly hands off profile state to `/schemes` or `/eligibility`.

### Phase 6: Polish, Multilingual Support, Testing & Deployment
* **Tasks:**
  1. Add English + Hindi/Hinglish support in UI/chatbot (and optional browser voice input).
  2. Build "Benefit Stacking" / Scheme Comparison drawer (compare up to 3 schemes side-by-side).
  3. Run end-to-end QA suite, Lighthouse/accessibility audit, and deployment configuration.
* **Acceptance Criteria:** Clean production build, passing test suite, verified security/privacy guarantees.

---

## 5. High-Impact Differentiators Included in Scope

1. **DigiLocker PDF/XML Upload Fallback:** Enables real document auto-fill immediately without waiting weeks for government entity onboarding.
2. **Document Readiness & Certificate Expiry Alerts:** Flags missing documents and warns when an Income/Caste certificate is past standard validity.
3. **Near-Miss Recommendations:** Surfaces high-value schemes just outside a user's current profile or unlocked by obtaining one specific certificate (e.g., UDID).
4. **Side-by-Side Scheme Comparison:** Compare benefits, income limits, and documents across 2–3 shortlisted schemes.
5. **Privacy-First Ephemeral Parsing:** Explicit citizen trust banner guaranteeing no permanent storage of Aadhaar or personal certificates.

---

## 6. Required API Keys, Credentials & Open Decisions Checklist

| Item | Required For | Notes / Status |
| :--- | :--- | :--- |
| **`DATABASE_URL`** | PostgreSQL + `pgvector` | Local Docker Postgres (free) or Supabase |
| **`GEMINI_API_KEY`** *(or `OPENAI_API_KEY`)* | Rule normalization, Embeddings, AI Chatbot | Required before Phase 1 rule extraction & Phase 5 |
| **`DIGILOCKER_MODE`** | `simulator` / `upload` / `aggregator` / `official` | Start with `simulator` + `upload`; swap in OAuth keys anytime |
| **DigiLocker / Aggregator Keys** | Live OAuth 2.0 `CLIENT_ID`, `CLIENT_SECRET`, `REDIRECT_URI` | Optional for MVP; required only for live OAuth |
| **`SESSION_SECRET`** | Signing ephemeral PKCE & OAuth state cookies | Generated locally |
| **Multilingual / Voice** | Optional Bhashini key or Gemini + Web Speech API | Confirm English-only vs. English + Hindi/Hinglish |
