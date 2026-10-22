# Implementation Plan — AI Internship Finder (Revised)

> **Do not start coding until the user approves the revised requirements.md,
> design.md, and this plan.** Tasks are ordered to de-risk the live-data and
> free-tier dependencies early. Each task cites the requirement(s) it satisfies.

## Phase 0 — Multi-Provider Feasibility & Setup (de-risk before building)
> **Goal of this phase:** prove we can retrieve **real internship data from at least
> two independent sources** AND a viable **broad, employer-agnostic discovery**
> strategy before committing to full implementation, and lay down the modular provider
> abstraction. Live tests run in the allowlisted networked env.
- [x] **0.2** **Two-source live feasibility test (core Phase-0 proof):** standalone script hits Greenhouse + Lever and asserts real intern listings with resolving links. — **PASSED** (Greenhouse 1,819 postings/63 intern; Lever 299/80 intern; links resolve). Workday probe **blocked** by proxy.
- [x] **0.2b** **Reachability diagnosis:** mapped each domain to reachable vs proxy-blocked. Reachable: Greenhouse, Lever, Adzuna, USAJOBS, Gemini, npm. Blocked (403/000): Workday, JSearch/RapidAPI, Arbeitnow, Remotive, Findwork, The Muse, SmartRecruiters global. Recorded in design §1 honesty note #2.
- [x] **0.2c** **Broad-search API evaluation (R10/R11):** availability/use/cost/coverage of Adzuna + alternatives → design §1.2a/§1.2b. **Decision (owner $0 target): JSearch FREE tier is primary; Adzuna's £8/mo plan rejected.** Capacity analysis: ~200 req/mo is enough for personal use *with* caching + budget caps; free Greenhouse/Lever/USAJOBS carry most load. No credit card on RapidAPI → no overage possible.
- [x] **0.2d** **Comparison harness built:** `phase0/compare-providers.mjs` + `SETUP.md` (dry-run default, secrets never printed, git-ignored `.env`). Available to compare JSearch vs Adzuna on identical queries once JSearch is allowlisted.
- [x] **0.3** Define the `JobProvider` interface + normalized `Listing` + `ProviderRegistry` + employer-map schema (the extension points). _(R-MOD)_ — **done** in `shared/` (type-checked strict).
- [ ] **0.1** **Confirm provider terms + free-tier figures** from authoritative pages: **JSearch BASIC free quota (confirm ~200/mo on dashboard; subscribe with NO card)**, Greenhouse, Lever, USAJOBS. Record in design §1.2a/§1.2b. _(R3, R10, R11)_
- [ ] **0.2e** **Run the JSearch vs Adzuna comparison** (once `jsearch.p.rapidapi.com` allowlisted + key set): `node phase0/compare-providers.mjs --run`. Confirm JSearch free tier returns real multi-employer internships with working links across the 4 fields; record confirmed metrics. _(AT-1, AT-20, R11)_
- [ ] **0.4** Define the **`BroadSearchProvider`** interface (employer-agnostic query → `Listing[]`) + implement **`JSearchProvider`** behind it (primary); keep `AdzunaProvider` as a disabled optional adapter. Implement `GreenhouseProvider` + `LeverProvider` as **supplementary**. Capture fixtures. _(R10.1, R10.2, R10.7, R11.2, AT-1c, AT-22)_
- [ ] **0.4b** **Budget guard + cache**: implement the hard monthly/daily call budget + TTL cache + debounce in the proxy; at cap, skip JSearch and serve free sources + cache. _(R11.3–R11.6, AT-23, AT-25, AT-26)_
- [ ] **0.5** Scaffold frontend (Vite+React+TS+Tailwind) + Express/TS proxy with `.env` + `/api/health`; confirm keys never reach client; wire Gemini env (optional). _(stack §2, N2, AT-10, AT-18)_
- [ ] **0.6** Obtain JSearch free key (no card); obtain USAJOBS key; implement `UsaJobsProvider`; record confirmed quota in design §1.2b. _(N4, R3, R11)_
- [ ] **0.7** Verify hosting: deploy hello-world backend (Render) + frontend (Netlify/Vercel); confirm cold-start; note in README. _(design §7, AT-11)_
- [x] **0.9** **Report Phase-0 findings to the user** before full implementation. — this report delivered; **awaiting broad-strategy approval before Phase 1.**

## Phase 1 — Student Profile (discipline-agnostic)
- [ ] **1.1** `ProfileForm` with discipline-agnostic fields + examples (not tech-only). _(R1.1–R1.3, R-PERS)_
- [ ] **1.2** Validation: required = field + ≥1 skill/interest; clear messages. _(R1.4, R1.7)_
- [ ] **1.3** Persist to localStorage; load on refresh; edit + re-search. _(R1.5, R1.6)_
- [ ] **1.4** Privacy notice + "clear my data" control. _(N2, R8.4)_

## Phase 2 — Resume Upload & Extraction (MVP)
- [ ] **2.1** `/api/resume`: multer memory upload; **validate** type/MIME/size/integrity; reject invalid. _(R2.1, R2.2, AT-4)_
- [ ] **2.2** Extract via `pdf-parse` (PDF) + `mammoth` (DOCX) → structured fields; flag low-confidence; no invention. _(R2.3, R2.6)_
- [ ] **2.3** `ReviewScreen`: editable extracted fields; nothing used until confirmed. _(R2.4, R2.5, R8.4)_
- [ ] **2.4** Discard buffer by default; consent-gated storage path (documented); failure → manual fallback. _(R2.7, R2.8, N2)_

## Phase 3 — Multi-Provider Search Service
- [ ] **3.1** `SearchService` + `/api/search`: fan out in parallel to enabled providers via the registry; student field/skills → query; merge → normalized `Listing[]`. _(R3.1, R3.2, R3.7, R-MOD)_
- [ ] **3.2** **Deduplication** across providers with original-link preservation (primary + `alternateLinks`). _(R3.10, AT-1c)_
- [ ] **3.3** Per-provider resilience: timeout, retry/backoff, **error isolation** (one failure doesn't fail the search), TTL cache, rate-limit guard, debounce; report unavailable sources. _(R3.5, R3.8, R3.11, N4, AT-1b)_
- [ ] **3.4** **No-fabrication-on-failure** guarantee enforced + tested. _(R3.9, N1, AT-7)_
- [ ] **3.5** `SearchView` + `ListingCard` w/ real apply links (new tab, `noopener`), source badges, alternate-link display. _(R3.2, R8.3)_
- [ ] **3.6** Honest states: loading, empty across all providers (no placeholders), partial-availability, error. _(R3.4, R3.5, AT-8)_

## Phase 4 — Proactive, Interest-Driven Discovery (R9)
- [ ] **4.1** Related-title expansion module: interest → related role titles/keywords (data-driven synonym map; extensible across disciplines), seeded with the author's interests (tech/AI consulting, cloud, cybersecurity, business technology, digital transformation). _(R9.2)_
- [ ] **4.2** Interest→employer mapping **config** with verified `sourceType` per employer (from Task 0.1b): consulting/cloud/cyber → PwC, Deloitte, Accenture, IBM, Capgemini, AWS, Microsoft, Google, Oracle + non-tech areas. Each entry routes to the right adapter. _(R9.3, R9.5, R-PERS, R-MOD)_
- [ ] **4.3** `WorkdayProvider` adapter (keyless CXS, per verified tenant, conservative + cached) for employers whose `sourceType=workday` (e.g., PwC, Accenture). _(R9.5, §1.5)_
- [ ] **4.4** `DiscoveryService`: route each mapped employer to its verified source (greenhouse/lever/workday), send unsupported/aggregator-only employers + expanded titles to the **aggregator**, collect **real** listings only, attach `DiscoveryProvenance`. _(R9.1, R9.3, R9.5, R9.8)_
- [ ] **4.5** **Open discovery beyond the map:** expanded-title queries to Adzuna/USAJOBS surface employers not in the seed map; verify results include ≥1 non-mapped employer. _(R9.4, AT-16)_
- [ ] **4.6** **Grounding guard** (critical): expansion/mapping/verification produce queries/targets only; a title/employer with no live posting yields nothing; tests prove no fabricated company/role/link, incl. for 🔴 employers (Deloitte/Oracle). _(R9.7, N1, AT-13, AT-17)_
- [ ] **4.7** Optional **Gemini** semantic re-rank of interest-fit via the LLM/embeddings interface; bounded, additive, **deterministic fallback** when Gemini off/failed. _(R9.6, R9.9, AT-18)_

## Phase 5 — Hybrid Two-Dimensional Matching, Explanations, Ranking
- [ ] **5.1** Requirement extractor: required/preferred/unknown + skill tokens. _(R4.3)_
- [ ] **5.2** Deterministic `MatchEngine` computing **two separate scores** — qualification-fit and interest-fit — with documented formulas + strength buckets (authoritative). _(R4.1, R4.2, R4.6, R4.7, R7.1)_
- [ ] **5.3** Skill-gap + transferable-skill suggestions (labeled; multi-discipline dictionary). _(R6.1–R6.3, R-PERS)_
- [ ] **5.4** Optional **LLM layer** behind an interface: transferable skills, title expansion (feeds Phase 4), semantic interest re-rank, evidence-based explanations; constrained to real data; graceful no-AI mode. _(R4.4, R4.5, R5.6, R9.4)_
- [ ] **5.5** Explanation builder covering **both dimensions**, grounded only in `MatchResult`; required/preferred labels; "shown because…" discovery rationale; never implies qualification from interest; AI-assist indicator. _(R5.1–R5.6, R9.6, AT-14)_
- [ ] **5.6** "How ranking works" panel showing both dimension scores + sort/filter by interest-fit OR qualification-fit. _(R7.1–R7.3)_

## Phase 6 — Testing (acceptance + unit)
- [ ] **6.1** Unit tests (Vitest): extractor, two-dimensional scorer, expansion, explanation builder vs fixtures + multi-discipline synthetic profiles. _(N5, AT-9, AT-14)_
- [ ] **6.2** Resume tests: valid PDF + valid DOCX extract correctly (**AT-3**); invalid/oversized/empty/corrupt rejected (**AT-4**).
- [ ] **6.3** API/provider tests (Supertest + fixtures): real-shape listings from ≥2 private-sector providers + resolving links (**AT-1, AT-2, AT-15**); one-provider-down still returns others (**AT-1b, AT-7**); dedup preserves all links (**AT-1c**); new mock provider added with no core changes (**AT-1d**); empty across all providers (**AT-8**).
- [ ] **6.4** **Discovery tests:** "technology consulting" profile surfaces real openings from mapped employers' boards with provenance (**AT-12**); empty expansion/employer yields nothing — no fabrication (**AT-13**).
- [ ] **6.5** Matching tests: missing-qualification profile → honest low qualification-fit + gaps, no invention (**AT-6**); high interest + low qualification is labeled distinctly, not conflated (**AT-14**); explanations evidence-based (**AT-5**).
- [ ] **6.6** Security tests: no keys in client bundle (**AT-10**); resume not persisted without consent.
- [ ] **6.7** Discipline-agnostic tests: non-tech profiles (nursing, accounting, communications) produce sensible discovery + output (**AT-9**).

## Phase 7 — Deploy & Review
- [ ] **7.1** Deploy frontend (Netlify/Vercel) + backend (Render); public URL live (**AT-11**).
- [ ] **7.2** README: run/deploy steps, key setup, data-source limits + caveats, cold-start note, discovery/employer-map explanation, privacy + resume-risk assessment, limitations.
- [ ] **7.3** Final data-integrity audit: every displayed field traces to a real source/profile; AI text + discovery provenance grounded.
- [ ] **7.4** Open PR for review.

## Explicitly Deferred (post-MVP)
- Server-side accounts & persistence, saved searches, email alerts, application tracking.
- Additional data providers beyond Greenhouse, Lever, USAJOBS, Adzuna.

## Testing Strategy (summary)
- **Offline/deterministic:** extractor, two-dimensional scorer, title expansion,
  discovery grounding guard, explanation builder, resume parsing, **each provider's
  normalization**, dedup, provider-isolation — run against **recorded fixtures +
  sample resumes** → **zero network cost**, deterministic.
- **Acceptance tests AT-1…AT-15** map 1:1 to requirements §5.
- **Phase-0 + live smoke tests** (manual, networked env): confirm ≥2 independent
  real private-sector sources, working links, proactive discovery, and deployment.
- **No watch mode** in this env — run with `vitest --run`.
```
