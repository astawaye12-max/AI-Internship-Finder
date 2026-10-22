# Design & Technology Stack — AI Internship Finder (Revised)

Proposes the data-source strategy, stack, architecture, resume pipeline, hybrid
matching, hosting plan, and security posture. **No application code until approved.**

## 1. Data Source Strategy — Modular Multi-Provider Architecture

The product must use **real, current** internships with **genuine apply links**.
Rather than depend on any single API, the system uses a **modular multi-provider
architecture**: each data source is an independent *provider* behind a common
interface, and the search service aggregates, normalizes, and deduplicates across
whichever providers are enabled and healthy. **If one provider fails or is disabled,
the others still return real results** — and the app never fabricates listings to
fill the gap.

### 1.1 Provider evaluation (verified against official documentation, Oct 2026)

| Provider | Auth | Public endpoint | Apply link field | Coverage | Key terms / restrictions |
|---|---|---|---|---|---|
| **Greenhouse Job Board API** | **None** — public read-only GET | `https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs?content=true` (+ `/jobs/{id}`) | `absolute_url` | Internships at companies using Greenhouse ATS | Docs state Job Board data is public and **no auth is required for GET**; only the application-submission POST needs Basic Auth. Queried **per company board token**. Read-only — we never POST applications. |
| **Lever Postings API** | **None** — public read-only GET | `https://api.lever.co/v0/postings/{company_slug}?mode=json` | `hostedUrl` / `applyUrl` | Internships at companies using Lever ATS | Officially intended for **building a job site**. No API key for the public postings endpoint. Queried **per company slug**. Supports source-side filters (team, location, commitment). |
| **USAJOBS** | Free API key + User-Agent (email) | `https://data.usajobs.gov/api/search` | source posting URL | US **federal** internships (Pathways, etc.) | Free. Headers `Host`, `User-Agent`, `Authorization-Key`. Fair-use rate limit; paging up to 500/page. Data-use terms restrict use to the registered requester. |
| **Workday (CXS)** | **None** — keyless public POST | `https://{tenant}.myworkdayjobs.com/wday/cxs/{tenant}/{site}/jobs` | constructed from `externalPath` | Internships at the **many large enterprises on Workday** (PwC, Accenture, NVIDIA, Salesforce, Adobe…) | 🟡 Keyless but **per-tenant & brittle**: the endpoint the careers page itself calls; ~2,000-job ceiling, pagination traps; **each tenant's site terms apply**. Integrated read-only, conservatively, **only for verified tenants** (see §1.5). |
| **Adzuna** (keyword aggregator) | Free `app_id` + `app_key` | `/v1/api/jobs/{country}/search/{page}` | `redirect_url` | ~1.5M jobs, ~16 countries; **indexes many employers whose own ATS we can't read** | Free developer access commonly cited at **~250–500 calls/month**. **ToS caveat:** free framing is personal/non-commercial; academic/commercial use under a **14-day validation trial** — grey area, **conditional** (§1.3). **Now strategically important** as the legitimate path to 🔴/🟡 enterprises (§1.5). |
| LinkedIn Jobs API | Partner approval only | — | — | Huge | No free self-serve API → **Rejected** |
| Scraping arbitrary career pages | — | — | — | Varies | ToS/legal + maintenance risk → **Rejected for a student MVP** |

### 1.1a CORE PRINCIPLE — Broad, employer-agnostic discovery is PRIMARY (R10)
This is a **general-purpose** internship platform for students of **all majors**.
The architecture is built **broad-first**:
- A **broad-search provider** (a keyword/aggregator API that spans *many employers
  the app never enumerates*) is the **primary discovery engine**. It is driven by the
  student's resume/skills/interests/field — not by a fixed employer list — and can
  surface companies the student has never heard of.
- **Per-company board providers (Greenhouse, Lever) and any employer map are STRICTLY
  SUPPLEMENTARY.** They enrich/confirm results and add direct-from-employer links, but
  they NEVER determine or restrict which employers can be recommended.
- The system understands **related occupations, transferable skills, and semantic
  similarity** (R9) rather than exact-keyword matching alone.
- The system **never fabricates postings** and **never claims complete market
  coverage** — results are "real openings from our connected sources," explicitly
  partial. (R10.5, N1)

### 1.2 Provider classes (broad-first)
| Class | Providers | Role |
|---|---|---|
| **Broad discovery (PRIMARY)** | **Adzuna** (keyword aggregator, many employers) — primary; **JSearch/RapidAPI**, **Jooble**, **Careerjet** as alternatives (see §1.2a) | The main engine: employer-agnostic, resume/interest-driven search across many companies. |
| **Supplementary direct boards** | **Greenhouse**, **Lever** (keyless public APIs); future **Workday/Ashby/SmartRecruiters** | Enrich/confirm + direct employer links for companies that happen to be on these ATSs. **Never gate** the result set. |
| **Supplementary federal** | **USAJOBS** | Adds federal/Pathways internships. |

> **Why Greenhouse/Lever can't be primary:** they are **per-company** APIs — you must
> name a board token/slug; there is no global search. They are perfect *supplements*
> (clean, keyless, real links) but cannot deliver employer-agnostic discovery on their
> own. Hence a broad-search API is required for the core vision.

### 1.2a Broad-search API evaluation (availability, use, cost, coverage — Oct 2026)
| API | Access & cost | Coverage | Permitted use | Verdict |
|---|---|---|---|---|
| **Adzuna** | Free dev `app_id`+`app_key`; free tier commonly cited **~250–500 calls/month** (confirm at signup) | Broad aggregator, ~1.5M jobs, ~16 countries; `redirect_url` apply links | Free framing personal/non-commercial; academic/commercial under a **14-day validation** clause — grey area | ✅ **Primary** (reachable now; viable with aggressive caching) |
| **JSearch (RapidAPI)** | Freemium; small free quota then paid | Very broad (Google-for-Jobs backed) | Commercial OK on paid tiers | 🟡 Strong alt — **currently blocked** in sandbox (needs allowlist) |
| **Jooble REST API** | Free key but **500 requests LIFETIME** (not monthly); per-country key | Broad aggregator | Integration-oriented | 🟡 Backup/validation only — lifetime cap too small to run the app |
| **Careerjet** | Pay-per-result (via Apify); 70 markets | Broad | Paid | 🟡 Paid fallback |
| Coresignal / TheirStack / Bright Data | Paid (and mostly blocked) | Very broad / LinkedIn-grade | Commercial | ❌ Out of budget for a student MVP |

**Recommendation:** **Adzuna as the primary broad-discovery engine**, behind a
`BroadSearchProvider` interface so **JSearch or Jooble can be swapped/added** without
touching matching/UI (R-MOD). Caching + debounce keep us inside Adzuna's free cap;
if Adzuna's terms prove unsuitable for ongoing personal use, JSearch (once allowlisted)
is the designated replacement. Greenhouse/Lever remain as supplementary enrichment.

### 1.3 Provider status & roles (broad-first)
- **Adzuna (PRIMARY broad discovery; key, conditional on terms):** the main engine of
  employer-agnostic discovery. Reachable now (verified Phase 0). Enabled once a free key
  is added and the academic/personal-use terms are confirmed (Task 0.1/0.3). If unsuitable,
  JSearch/Jooble replace it via the same interface.
- **Greenhouse (SUPPLEMENTARY, no key):** clean public API; enriches results for companies
  on Greenhouse. Verified reachable + returning real intern listings (Phase 0).
- **Lever (SUPPLEMENTARY, no key):** same, for Lever companies. Verified reachable (Phase 0).
- **USAJOBS (SUPPLEMENTARY after free key):** federal internships.
- **Workday CXS / SmartRecruiters (OPTIONAL future supplements):** only if a specific
  employer warrants it and the source is verified legitimate/reliable; **never** required
  for coverage. (Workday currently blocked in sandbox.)

> The old framing ("Adzuna conditional/disabled-by-default; Greenhouse/Lever as backbone")
> is **superseded**: broad discovery is now primary and the employer map is supplementary.

> ### ⚠️ Honesty notes (you asked me to verify before claiming anything)
> 1. **Terms pages couldn't be auto-read.** Adzuna, USAJOBS, Greenhouse, Lever, and
>    Workday docs all block automated fetching (HTTP 403), so the endpoint/terms
>    details above come from official doc **snippets + reputable secondary sources**,
>    not a verbatim read. Task 0.1 re-confirms each provider's **and each Workday
>    tenant's** terms from the authoritative page before that source is enabled, and
>    records the verified per-employer `sourceType` into §1.5.
> 2. **Phase 0 live results (VERIFIED, Oct 2026) — now run in an allowlisted env:**
>    - ✅ **Greenhouse** reachable: **1,819 real postings** across 3 boards, 63
>      intern-level, resolving apply links (e.g., Stripe "Data Analyst, Intern").
>    - ✅ **Lever** reachable: **299 real postings** @ Palantir, 80 intern-level,
>      resolving links. **Core two-source assertion PASSED.**
>    - ✅ **Adzuna reachable** (returned its own error page without a key → connection
>      OK; needs free `app_id`/`app_key`).
>    - ✅ **USAJOBS reachable** (Akamai 403 → 401 with headers → needs free key).
>    - ✅ **Gemini reachable** (`PERMISSION_DENIED` → needs API key). ✅ **npm reachable.**
>    - ❌ **Blocked by egress proxy (403 CONNECT / 000):** Workday
>      (`*.myworkdayjobs.com`), **JSearch/RapidAPI**, Arbeitnow, Remotive, Findwork,
>      The Muse, and SmartRecruiters' global search host.
> 3. **Adzuna academic/personal-use caveat still stands** and its exact free monthly
>    cap remains "confirm at signup" (ToS page blocks automated reads). Adzuna is now
>    the **primary broad-discovery** source but its enablement is still gated on the
>    terms check (Task 0.1/0.3); JSearch is the designated replacement if needed
>    (requires allowlisting `jsearch.p.rapidapi.com`).

### 1.4 How real data is obtained & tested
- **Obtained:** backend `SearchService` fans out to enabled providers in parallel,
  each adapter maps its raw JSON → normalized `Listing`, then results are merged,
  **deduplicated**, and ranked. Original apply links are preserved verbatim.
- **Tested:** unit/integration tests run against **recorded real JSON fixtures** per
  provider (zero network, deterministic). **Phase 0 live smoke test** (run locally)
  proves ≥2 independent sources return real listings with resolving links (AT-1, AT-2).

### 1.5 Per-employer source verification — for the SUPPLEMENTARY layer only (R9.5)
> **Scope correction:** per-employer integration is now **supplementary** — broad
> discovery (§1.1a–1.3) is primary and does NOT depend on this table. This section
> governs *only* the optional direct-board enrichment layer. The example employers
> below are illustrative; the platform is **general-purpose and employer-agnostic**,
> and must never be restricted to these names.

Research (Oct 2026) confirmed: **you cannot assume an employer uses Greenhouse/Lever.**
When we *do* add a direct board for enrichment, its real source must be verified and
classified by how legitimately/reliably it can be read.

| Employer | Verified posting source | Access classification | Integration path |
|---|---|---|---|
| **PwC** | **Workday** (`pwc.wd3.myworkdayjobs.com`) | 🟡 Workday CXS endpoint — keyless but brittle/per-tenant | Workday adapter (verify tenant) **or** aggregator |
| **Accenture** | **Workday** (`accenture.wd103.myworkdayjobs.com`) | 🟡 same | Workday adapter **or** aggregator |
| **Deloitte** | **Avature** (`deloitteus.avature.net`) | 🔴 no reliable public API | aggregator only, or omit |
| **IBM** | Custom enterprise careers platform | 🔴/🟡 no clean documented public API | aggregator |
| **Capgemini** | SmartRecruiters / custom (verify in 0.1) | 🟡 SmartRecruiters has a public API if used | verify, then adapter or aggregator |
| **AWS / Amazon** | Amazon.jobs custom platform | 🟡 has a semi-public JSON search; verify terms | verify, else aggregator |
| **Microsoft** | Custom careers platform | 🔴/🟡 no clean public API | aggregator |
| **Google** | Custom careers platform | 🔴/🟡 no clean public API | aggregator |
| **Oracle** | **Oracle Recruiting Cloud** | 🔴 "no public-facing API to retrieve jobs" (needs client creds) | aggregator only, or omit |

**Access classifications**
- 🟢 **Clean public API** (keyless, documented, reliable): **Greenhouse, Lever**
  (and **Ashby, SmartRecruiters** as drop-in future adapters, same pattern).
- 🟡 **Accessible but brittle / needs per-tenant verification**: **Workday CXS**
  (`{tenant}.myworkdayjobs.com/wday/cxs/.../jobs`, a POST endpoint the careers page
  itself calls; keyless but per-tenant, has a ~2,000-job ceiling and pagination
  traps; each tenant's site terms apply). Integrated **only** per verified tenant,
  conservatively, read-only, with caching — or skipped in favor of the aggregator.
- 🔴 **No reliable/legitimate public API**: **Avature (Deloitte), Oracle Recruiting
  Cloud (Oracle)**, and most large custom platforms. These are **not** integrated
  directly. We reach such employers **indirectly via the keyword aggregator
  (Adzuna)**, which legitimately indexes many of them, or we simply omit them.
  **We never fabricate a posting or link for an employer we cannot legitimately read.**

**Design consequences**
- The **keyword aggregator (Adzuna) is promoted in importance**: it is the legitimate
  path to 🔴/🟡 enterprises (query by company name + expanded titles) without touching
  an inaccessible ATS. This also strengthens the private-sector-coverage requirement.
- Each employer entry in the map carries its **verified `sourceType`** (`greenhouse` |
  `lever` | `workday` | `aggregator-only` | `unsupported`), so the system routes to the
  right adapter and **degrades gracefully** (aggregator or omit) when direct access
  isn't legitimate/reliable — satisfying "verify the actual source; integrate only
  what's legitimate and reliable."
- **Phase 0 Task 0.1 verifies each seeded employer's source for real** and records the
  `sourceType` back into this table before any employer is queried directly.

### 1.6 Broad discovery is the ceiling-free default; the map only supplements (R10)
- **Broad provider returns many employers automatically:** the primary engine (Adzuna,
  driven by the student's resume/skills/interests) surfaces real roles at companies
  **never enumerated by the app** — including ones the student has never heard of. This
  is the default path for every student, every major.
- **The employer map adds, never subtracts:** direct-board employers can only *add*
  extra results/links; removing the entire map must not remove a student's ability to
  discover internships. A regression test asserts broad discovery works with an **empty
  employer map** (AT-19).
- **Discipline-agnostic by construction:** because discovery is keyword/semantic over a
  broad aggregator, nursing, accounting, communications, etc. all work without any
  curated employer list for their field.
  Students in any field benefit from keyword-based open discovery even with an empty
  employer map for their area.

## 2. Technology Stack (approved, kept small for one student)

| Layer | Choice | Why it stays manageable |
|---|---|---|
| Frontend | **React + TypeScript + Vite** | One dev server, fast builds, type safety against malformed data. |
| Styling | **Tailwind CSS** | Professional UI fast; responsive utilities. |
| State | React hooks + Context | No Redux; minimal surface. |
| Backend | **Node + Express (TypeScript)** single proxy | Hides keys, caches, normalizes providers, runs resume extraction + optional LLM call. One process. |
| Resume parsing | **`pdf-parse` (PDF)** + **`mammoth` (DOCX)** on the server | Mature, lightweight; parse in memory, discard by default. |
| File upload | **`multer`** memory storage + validation (`file-type` MIME sniff) | No files written to disk unless consented. |
| Hybrid AI | **Google Gemini** (free tier) behind a pluggable LLM/embeddings interface, fully **optional**; **deterministic matching is the fallback** | App works with Gemini disabled/failed; provider swappable via one env var. (user decision) |
| Matching/Ranking | **Plain TypeScript module, rule-based** | Deterministic, testable, transparent — the authoritative score. |
| Persistence | Browser **localStorage** (profile); resume **transient** unless consented | No personal-data DB in MVP. |
| Testing | **Vitest** + React Testing Library; **Supertest** for the proxy | Run with `--run` (no watch in this env). Fixtures for API + sample resumes. |
| Tooling | ESLint + Prettier | Consistency. |

## 3. Architecture

```
┌───────────────────────────── Browser (React + TS + Tailwind) ─────────────────────────────┐
│ ProfileForm ─┐                                                                              │
│ ResumeUpload ─┼─► (file) ─► OUR backend /api/resume ──► extracted fields                     │
│              │                                   │                                          │
│              │         ◄── ReviewScreen (edit/correct) ◄──┘   (student confirms)            │
│              └─► confirmed profile ─► localStorage                                          │
│                      │                                                                      │
│                      ▼                                                                      │
│ SearchView ─► /api/search ─► Listing[]  ─►  MatchEngine (shared TS, deterministic)          │
│                                                   │                                         │
│                                                   ├─► (optional) /api/explain (LLM)          │
│                                                   ▼                                         │
│ ResultsList → ListingCard (score, required/preferred, skill gaps, transferable, apply ↗)    │
└───────────────────────────────────────────┬───────────────────────────────────────────────┘
                                            │ HTTPS (browser → our backend only)
                                            ▼
┌───────────────────────── Backend proxy (Express, TypeScript) ─────────────────────────────┐
│ • Holds USAJOBS/Adzuna/LLM keys in env (never shipped); Greenhouse/Lever need no key        │
│ • /api/search → SearchService:                                                              │
│     ├─ ProviderRegistry (enabled + healthy providers only)                                  │
│     ├─ fan out in PARALLEL to each JobProvider.search()                                      │
│     ├─ per-provider: timeout, retry/backoff, rate-limit guard, TTL cache, error isolation   │
│     ├─ normalize each → Listing[]  →  MERGE  →  DEDUPLICATE  →  rank                          │
│     └─ a failing/disabled provider is skipped (logged); NEVER fabricate to fill the gap     │
│ • /api/resume: multer(memory) → validate → pdf-parse/mammoth → extract → DISCARD by default │
│ • /api/explain (optional): send ONLY structured match evidence + posting text to LLM         │
└───────────────────────────────┬───────────────────────────────────────────────────────────┘
                                │ server-to-server HTTPS (per provider, isolated)
      ┌─────────────┬───────────┼───────────────┬───────────────────┬──────────────────┐
      ▼             ▼           ▼               ▼                   ▼                  ▼
 GreenhouseP.    LeverP.   UsaJobsP.        AdzunaP.          (future provider)   LLM API
 (no key)        (no key)  (free key)   (conditional/off)      drop-in adapter    (optional)
```

**Key decisions**
- **Browser never calls any external API directly** — keys stay on the proxy. Greenhouse/Lever need no key but are still proxied for caching, normalization, and dedup. (N2)
- **Every provider implements one `JobProvider` interface** → adding a source is a new
  adapter + a registry entry; **matching, ranking, dedup, and UI are untouched**. (R-MOD)
- **Provider failures are isolated:** one provider timing out or erroring does not fail
  the search; healthy providers still return. The app **never fabricates** listings. (R3.8, R3.9)
- **Deterministic match is authoritative; AI is additive/optional.** (R4)

### 3.1 JobProvider interface (the extension point)
```ts
interface JobProvider {
  readonly id: ProviderId;                 // 'greenhouse' | 'lever' | 'usajobs' | 'adzuna' | ...
  readonly requiresKey: boolean;
  isEnabled(): boolean;                     // env/config + key presence + terms-confirmed flag
  search(query: SearchQuery): Promise<Listing[]>;  // maps raw → normalized; throws on failure
}
```
`SearchService` depends only on this interface. A new provider (e.g., Ashby,
SmartRecruiters, a RapidAPI aggregator) is added by writing one adapter and
registering it — no change to normalization consumers, matching, or the UI. (R-MOD)

### 3.2 Normalization, deduplication & link preservation
- **Normalize:** each adapter maps provider-specific JSON into the shared `Listing`
  shape (§5), copying the **original apply URL verbatim** and recording `source`.
- **Deduplicate:** the same role can appear via multiple providers (e.g., a company
  on both Greenhouse and an aggregator). Dedup key = normalized(`company` + `title` +
  coarse `location`), with a URL/host check. When duplicates merge, we **keep every
  original apply link** (primary + alternates) so no real source link is lost. (R3.10)
- **No cross-provider invention:** merging only combines fields that each provider
  actually returned; nothing is synthesized.

### 3.3 Proactive Discovery Pipeline (R9) — expand the *query*, never the *results*
The agent turns a student's interests/qualifications into real openings they never
explicitly searched for. Every stage below affects **what we query and how we rank**;
the actual listings always come verbatim from a connected provider.

```
confirmed profile (interests, field, skills)
        │
        ▼
(1) Interest → related-title expansion        (data-driven synonyms + optional LLM)
    "technology consulting" →
      ["technology consultant intern", "IT advisory intern",
       "digital transformation intern", "business technology analyst intern"]
        │
        ▼
(2) Interest → employer mapping (config)      interestArea → [employers with real boards]
    consulting → [PwC, Deloitte, Accenture, IBM, ...]   (extensible, multi-discipline)
    nursing    → [hospital systems ...]   finance → [firms ...]
        │
        ▼
(3) Query connected providers with (1)+(2):
    • Keyword providers (USAJOBS, Adzuna): run the expanded titles as queries
    • Per-company providers (Greenhouse, Lever): fetch the mapped employers' REAL
      boards, filter to internship-level roles
        │
        ▼
(4) REAL Listing[]  → normalize → dedup (§3.2)
        │
        ▼
(5) Two-dimensional scoring (§6): deterministic interest-fit + qualification-fit,
    optional semantic re-rank of interest-fit (R9.4)
        │
        ▼
(6) Attach DiscoveryProvenance ("shown because you're interested in technology
    consulting; real opening at Deloitte from their job board")  → results
```

**Grounding guarantees (R9.5, N1):**
- Expansion/mapping **only generate queries and employer targets**, never postings.
- If an expanded title or mapped employer returns **no** real openings, the pipeline
  yields **nothing** for it — no placeholder company, role, or link is created.
- The `interest→employer` map is a **config file** (seeded per discipline, extensible);
  mapped employers appear in results **only when they actually have a matching open
  posting** retrieved live. A mapped employer with no current openings simply doesn't appear.
- The optional LLM may *propose* additional related titles, but each proposed title is
  still executed as a real provider query — unmatched proposals produce no listings.

**Private-sector coverage (R3.12):** because discovery leans on Greenhouse + Lever
(private-sector company boards) plus keyword providers, the system does not depend on
USAJOBS; federal results are supplementary.

## 4. Resume Upload & Extraction Pipeline (MVP)

1. **Upload** (`multer` memory storage, size cap e.g. 5 MB).
2. **Validate:** extension ∈ {pdf, docx}; MIME sniff with `file-type`; non-empty; not
   corrupt (parser must succeed). Reject otherwise with a specific message. (AT-4)
3. **Extract:** `pdf-parse` / `mammoth` → raw text → a conservative extractor pulls
   skills, education/major, grad year, experience entries, interests. Low-confidence
   items are **flagged**, never silently asserted. (R2.6)
4. **Review:** return structured fields to an **editable ReviewScreen**; nothing is
   used for matching until the student confirms. (R2.4, R2.5)
5. **Discard / consent:** the uploaded buffer is dropped after extraction. If the
   student explicitly opts in, we may persist text (scope + mechanism documented
   before building that opt-in). Default = no storage. (R2.7)
6. **Fallback:** extraction failure → graceful manual entry. (R2.8)

## 5. Normalized Data Model

```ts
type ProviderId = 'greenhouse' | 'lever' | 'workday' | 'usajobs' | 'adzuna';
// Future drop-in adapters (same interface): 'ashby' | 'smartrecruiters'
type EmployerSourceType = 'greenhouse' | 'lever' | 'workday' | 'aggregator-only' | 'unsupported';

interface Listing {
  id: string;               // stable hash of source + external id
  title: string; company: string; location: string;
  isRemote: boolean;
  description: string;      // verbatim snippet from source — never edited
  applyUrl: string;         // PRIMARY source link — never fabricated
  source: ProviderId;
  alternateLinks?: { source: ProviderId; url: string }[]; // preserved on dedup merge (R3.10)
  postedAt?: string; salaryText?: string; category?: string;
}

interface Requirement { text: string; kind: 'required' | 'preferred' | 'unknown'; skillTokens: string[]; }

interface StudentProfile {
  fieldOfStudy: string;          // discipline-agnostic (R-PERS)
  graduationYear?: number;
  skills: string[];
  experience: ExperienceItem[];  // structured + free text
  interests: string[];
  preferredLocations: string[];
  remoteOk: boolean;
  source: 'manual' | 'resume' | 'mixed';
}

// Two-dimensional fit (R4.1, R4.7): interest-fit and qualification-fit are SEPARATE.
interface MatchResult {
  listingId: string;

  // Dimension A — Qualification fit (do they MEET the requirements?)
  qualificationScore: number;    // 0–100, deterministic formula ONLY
  qualificationStrength: 'strong' | 'partial' | 'weak';
  matched: string[];
  missingRequired: Requirement[];
  missingPreferred: Requirement[];
  transferable: { have: string; mayHelpWith: string; aiSuggested: boolean }[];

  // Dimension B — Career-interest fit (do they WANT this kind of role?)
  interestScore: number;         // 0–100, deterministic base + optional semantic signal
  interestStrength: 'strong' | 'moderate' | 'weak';
  interestSignals: string[];     // which interests/field aligned

  locationFit: 'match' | 'remote-ok' | 'mismatch' | 'unknown';
  discovery?: DiscoveryProvenance;  // present when surfaced via expansion (R9.6)
  explanation: string;              // covers BOTH dimensions; evidence-based
  aiAssisted: boolean;
}

// Why a listing was surfaced proactively (R9.6) — grounded, never fabricated
interface DiscoveryProvenance {
  reason: 'interest-expansion' | 'employer-mapping' | 'direct-match';
  fromInterest?: string;         // e.g., "technology consulting"
  viaTitle?: string;             // e.g., expanded title "IT advisory intern"
  viaEmployer?: string;          // e.g., "Deloitte" (only because it had a REAL opening)
}
```

## 6. Hybrid Matching & Ranking

**Deterministic layer (authoritative, discipline-agnostic) — two separate scores:**
- Extract requirements from posting text; classify **required** vs **preferred** via
  cue words ("required/must have" vs "preferred/nice to have/a plus"); no cue →
  `unknown` (never guessed as required).
- Match requirement skill tokens against the student's confirmed skills + a
  **general, multi-discipline** skills dictionary (not tech-only). (R-PERS)
- **Qualification fit (Dimension A) — "do they meet the requirements?":**
  ```
  qualificationScore = 70*requiredCoverage + 30*preferredCoverage   // clamp 0–100
  qualificationStrength = >=70 'strong' : >=40 'partial' : 'weak'
  ```
- **Career-interest fit (Dimension B) — "do they want this kind of role?":**
  ```
  interestScore = 60*interestKeywordAlignment + 25*fieldAlignment
                + 15*(optional semanticSimilarity)                  // clamp 0–100
  interestStrength = >=70 'strong' : >=40 'moderate' : 'weak'
  ```
  `semanticSimilarity` (R9.4) is the ONLY place AI/embeddings touch the score, it is
  additive within the interest dimension, bounded, and omitted (reweighted to the
  deterministic parts) when the AI layer is off. It **never** affects qualification fit.
- **These two scores are reported and ranked separately — never merged into one
  ambiguous number.** A role can be `interest: strong / qualification: weak` and is
  labeled exactly that way. (R4.1, R4.7) Weights live in one constants file and appear
  in the "How ranking works" panel.

**AI layer (optional, additive — never authoritative):**
- May (a) suggest **transferable skills** (labeled suggestions, `aiSuggested:true`),
  (b) propose **related job titles** for discovery (R9.2) and interpret free-text
  **career interests** into match signals, (c) **semantically re-rank interest-fit**
  of already-retrieved real listings (R9.4), (d) write **evidence-based explanations**
  constrained to the structured `MatchResult`.
- Hard constraints: operate only on confirmed profile + real posting text + real
  retrieved listings; **never invent qualifications, postings, companies, or links**;
  never change the qualification score; if unavailable, the system still returns full
  deterministic discovery + results. (R4.5, R9.5, R9.7)
- Any AI-proposed related title is executed as a **real provider query** — if it
  matches no live posting, it produces no listing. Semantic re-rank only reorders
  listings that were actually retrieved.
- Prompt design pins the model to provided evidence and asks it to cite the exact
  matched/missing items; output is validated to reference only known data.

## 7. Hosting / Deployment Plan (you asked to check constraints + costs)

| Option | What runs there | Cost | Constraint to know |
|---|---|---|---|
| **Frontend: Vercel or Netlify (static/Hobby)** | React build (static) | **$0** | Vercel **Hobby is non-commercial/personal only** — fine for your personal + course use; **do not** monetize on it. Netlify free is a neutral alternative. |
| **Backend: Render Web Service (free)** *(recommended)* | Express proxy + resume parsing + LLM call | **$0** | Free web services **spin down after ~15 min idle** (~1-min cold start); **750 instance-hours/month**; recent plan change reduced free **bandwidth to ~5 GB/month**. Acceptable for a personal/low-traffic app. |
| Alt backend: Fly.io / Railway | Same | Free trial/credits then low cost | Watch for credit expiry; keep as backup. |
| Alt all-in-one: Vercel serverless functions | Proxy as functions | $0 Hobby (non-commercial) | 300 s function limit; cold starts; same Hobby non-commercial rule. |

**Recommendation:** **Netlify/Vercel (frontend) + Render free Web Service (backend proxy)**.
Document the Render cold-start caveat in the README so the first request after idle
is expectedly slow. **Projected MVP hosting cost: $0**, with the honest caveats above.

## 8. Security & Privacy

- **Keys server-side only** (USAJOBS, Adzuna, LLM) in env vars; `.env` git-ignored;
  verified absent from the client bundle as an acceptance test. Greenhouse/Lever are
  keyless but still proxied (cache/normalize/dedup). (AT-10, R-SEC)
- **File validation:** extension + MIME sniff + size cap + parser-integrity check;
  reject invalid/oversized/corrupt files with clear messages. (R2.2, AT-4)
- **No resume persistence without explicit consent:** default transient in-memory
  processing, buffer discarded post-extraction. (R2.7)
- **Third-party LLM exposure:** if resume-derived text is sent to an LLM, disclose it
  and gate behind consent; prefer sending only the minimal structured fields needed.
- **Resume-data risk assessment (still a required deliverable):** PII in resumes
  (address, phone, employers); LLM vendor exposure; injection via file content
  (treat as untrusted, sanitize before render); retention/deletion if ever stored.
  Mitigations: transient processing, consent gating, minimal data to third parties.
- Apply links: `rel="noopener noreferrer"`, new tab. Privacy notice in UI.

## 9. Cost Summary (honest)
- **Greenhouse:** $0 — public, no-auth, read-only. No account, no key.
- **Lever:** $0 — public, no-auth, read-only. No account, no key.
- **Workday CXS:** $0 — keyless; per verified tenant, read-only, used conservatively (§1.5).
- **USAJOBS:** $0 — free key; US federal internships.
- **Adzuna:** $0 on free developer access **within caps**, but **conditional/disabled
  by default** pending the academic + personal-use terms check (§1.3, Task 0.3).
- **LLM (optional):** $0 on a free tier (e.g., Gemini free tier ~15 req/min, ~1,000
  req/day as researched Oct 2026). AI is optional, so a $0 no-AI mode always exists.
- **Hosting:** $0 on Netlify/Vercel + Render free, with cold-start + bandwidth caveats.
- **Total MVP running cost: $0.** Crucially, **two independent sources (Greenhouse +
  Lever) are free and keyless**, so the app delivers real data even if Adzuna stays
  disabled and before any key is obtained — the design no longer depends on any single
  provider or on resolving the Adzuna caveat.
