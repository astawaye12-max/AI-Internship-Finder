# Requirements — AI Internship Finder

> **Context:** ETI 200 course project (Penn State, Enterprise Technology Integration).
> A functional, **publicly deployed** web application — not a chatbot or a mockup —
> that helps college students across **any major** discover internships matching
> their qualifications and career goals.
>
> **Dual goal (per user):** satisfy the ETI 200 assignment *and* be genuinely usable
> by the author for their own **Summer 2027** internship search.

## 1. Product Vision

Help first-time internship seekers of **any discipline** find **real, current**
internships that genuinely fit their background. The system **proactively discovers**
relevant opportunities from the student's interests and qualifications — surfacing
real openings at relevant employers the student never explicitly named — explains
**why** each fits, distinguishes **career-interest fit from meeting the required
qualifications**, and shows **what's missing** — all while keeping the student in
full control of every application decision. **The system only ever recommends actual,
verifiable openings retrieved from connected sources; it never fabricates data and
never auto-applies.**

## 2. Scope

### 2.1 MVP (build first)
- Student profile creation (manual entry)
- **Resume upload (PDF/DOCX) → extract qualifications → student reviews & corrects → then matching** *(in MVP)*
- **Proactive, interest-driven internship discovery** across a modular set of legitimate providers — Greenhouse + Lever (keyless private-sector), USAJOBS (federal), Adzuna (conditional) — **not just literal title/company search** *(see R3, R9)*
- **Semantic career matching** + related job-title expansion mapping a student's interests to real openings at relevant employers *(R9)*
- **Hybrid** explainable, ranked recommendations with skill-gap analysis, **distinguishing career-interest fit from meeting required qualifications** *(R4, R5)*
- **Public deployment** on a free/low-cost host

### 2.2 Later enhancements (out of MVP)
- User accounts with server-side persistence; saved searches / email alerts
- Application tracking
- Additional data providers beyond Greenhouse, Lever, USAJOBS, Adzuna

## 3. Functional Requirements

Requirements use user-story + EARS-style phrasing. "The system" = the Internship Finder application.

### R1 — Student Profile
**User story:** As a student of any major, I want to enter my background so the system can match me to relevant internships.

1. WHEN a student opens the app for the first time THEN the system SHALL present a profile form.
2. The profile form SHALL collect: major/field of study, expected graduation year, skills (list), past work/project experience, career interests, and preferred locations (including a remote option).
3. The profile model SHALL be **discipline-agnostic** — field names, example prompts, and the skills vocabulary SHALL NOT assume a technology major (R-PERS).
4. WHEN a student submits with required fields missing THEN the system SHALL block submission and indicate which fields are required.
5. The system SHALL persist the profile locally in the browser (localStorage) so it survives a refresh WITHOUT a server account.
6. WHEN a student edits their profile THEN the system SHALL allow re-running the search against the updated profile.
7. The system SHALL treat only major/field and at least one skill or interest as strictly required; all other fields optional.

### R2 — Resume Upload & Extraction *(MVP — new)*
**User story:** As a student, I want to upload my resume so my qualifications are pulled in automatically, and I want to review and fix the extraction before it's used.

1. The system SHALL accept resume uploads in **PDF and DOCX** formats.
2. WHEN a file is uploaded THEN the system SHALL **validate** it (type/extension, MIME sniff, size cap, non-empty, not corrupt) and reject anything else with a clear message. _(see N2, R-SEC)_
3. WHEN a valid resume is uploaded THEN the system SHALL extract candidate qualifications: skills, education/major, graduation year, experience entries, and interests where present.
4. WHEN extraction completes THEN the system SHALL present the extracted fields in an **editable review screen** and SHALL NOT use them for matching until the student confirms.
5. The student SHALL be able to edit, add, or remove any extracted item before confirming. _(R7 — student control)_
6. The system SHALL NOT **invent** qualifications not supported by the resume text; low-confidence extractions SHALL be flagged for the student to verify, not silently asserted.
7. The system SHALL NOT **permanently store** the resume or its raw text without the student's **explicit consent**; by default the file is processed transiently and discarded. _(N2, R-SEC)_
8. WHEN extraction fails or yields little THEN the system SHALL fall back to manual profile entry without blocking the student.

### R3 — Live Internship Discovery (Modular Multi-Provider)
**User story:** As a student, I want to see real internships I can actually apply to, aggregated from several legitimate sources.

1. WHEN a student runs a search THEN the system SHALL retrieve current internship listings from **multiple independent legitimate providers** — Greenhouse and Lever public job-board APIs (keyless) and USAJOBS (federal), with Adzuna as a conditional provider. _(design §1)_
2. The system SHALL display for each listing: title, company, location (+ remote flag when available), a short description/snippet, the **source provider**, and a **working link to the original posting**.
3. The system SHALL NOT fabricate, infer, or alter listing details, eligibility requirements, or application links. Every displayed field SHALL trace to data returned by a source.
4. WHEN all providers return no results THEN the system SHALL show an empty-state message, not placeholder listings.
5. WHEN a provider is unavailable or rate-limited THEN the system SHALL show a clear status and, if a recent cached result exists, offer it while labeling it as cached with its timestamp.
6. The system SHALL filter retrieved listings toward internship-level / student-appropriate roles, acknowledging that source filtering is imperfect.
7. The system SHALL support students across disciplines by passing the student's own field/skills/interests into the query, not a fixed tech query. _(R-PERS)_
8. **Provider isolation:** WHEN one provider fails (timeout, error, rate-limit, disabled) THEN the system SHALL still return results from the remaining healthy providers and SHALL clearly indicate which sources were unavailable. _(fault tolerance)_
9. **No fabrication on failure:** WHEN a provider fails THEN the system SHALL NEVER synthesize or back-fill fabricated listings to compensate. _(N1)_
10. **Normalize, deduplicate, preserve links:** the system SHALL normalize all providers' results into one consistent structure, SHALL deduplicate overlapping listings for the same role, and WHEN merging duplicates SHALL **preserve every original application link** (no real source link discarded). _(design §3.2)_
11. **Caching & rate-limit handling:** the system SHALL cache provider results (TTL) and respect each provider's rate limits/fair-use, degrading gracefully rather than hammering a source.
12. **Private-sector coverage (required):** the enabled provider set SHALL include **legitimate private-sector** sources (Greenhouse + Lever public job-board APIs, optionally Adzuna). USAJOBS (federal) alone SHALL NOT be considered sufficient coverage. _(user decision)_

### R9 — Proactive, Interest-Driven Discovery (Semantic Career Matching) *(new)*
**User story:** As a student who indicates an interest (e.g., "technology consulting"), I want the agent to proactively surface real openings at relevant employers (e.g., PwC, Deloitte, Accenture, IBM) **even though I never searched for those companies**.

1. The system SHALL support **interest-driven discovery**: given the student's confirmed interests, field, and qualifications, it SHALL identify relevant opportunities **without** requiring the student to name exact job titles or companies.
2. **Related job-title expansion:** the system SHALL expand a student interest into a set of related role titles / keywords (e.g., "technology consulting" → "technology consultant intern", "digital transformation intern", "IT advisory intern", "business technology analyst") used to query keyword-capable providers.
3. **Employer mapping is a seed, not a ceiling:** the system SHALL maintain a **curated, configurable interest→employer map** as a *starting point* for discovery (e.g., the author's interests — technology/AI consulting, cloud engineering, cybersecurity, business technology, digital transformation — seeded with PwC, Deloitte, Accenture, IBM, Capgemini, AWS, Microsoft, Google, Oracle). This map SHALL be data/config-driven and extensible across disciplines (R-PERS, R-MOD).
4. **Open discovery beyond the seed map (required):** the system SHALL ALSO discover relevant openings at employers **not** in the seed map, via (a) keyword/aggregator providers queried with the expanded titles (which return roles from many employers automatically), and (b) an extensible mechanism to add newly-identified employers' verified sources to the map over time. The seed map SHALL NOT be the only way a company can appear. _(user decision)_
5. **Per-employer source verification (required — do NOT assume Greenhouse/Lever):** for each mapped employer, the system SHALL use the employer's **actual, verified job-posting source** and SHALL only integrate sources that can be accessed **legitimately and reliably** (see design §1.5). An employer whose posting source cannot be legitimately/reliably accessed SHALL be reached indirectly (e.g., via a keyword aggregator that indexes it) or omitted — **never fabricated**. _(user decision, N1)_
6. **Semantic matching:** the system MAY use **Gemini** (embeddings/LLM) to rank how well each **real** retrieved opening aligns with the student's interests/qualifications beyond literal keyword overlap. Semantic signals contribute to a transparent *interest-fit* score (R4), never to fabricating or asserting qualifications. **Deterministic matching is the fallback** when Gemini is unavailable (R4, user decision).
7. **Grounding (non-negotiable):** every discovered/recommended opening SHALL be an **actual posting retrieved from a connected, verified provider**. Expansion, employer-mapping, and source-verification steps affect only **what we query and how we rank**; they SHALL NEVER invent a company, role, posting, or apply link. If an expanded query or mapped employer yields no real postings, the system SHALL return nothing for it. _(N1)_
8. **Transparency:** WHEN a recommendation surfaced because of interest expansion / employer mapping (not a literal match) THEN the system SHALL tell the student *why* (e.g., "Shown because you're interested in technology consulting; real opening at Accenture retrieved from their Workday careers feed").
9. The AI/semantic layer SHALL be **optional and additive**: if Gemini is unavailable, the system SHALL still perform discovery using deterministic expansion + verified employer sources and return complete results.

### R10 — Broad, Employer-Agnostic Discovery is the PRIMARY Approach *(new — core product requirement)*
**User story:** As a student of any major, I want the platform to discover real internships across as many employers as its legitimate sources support — including companies I've never heard of — driven by my resume/skills/interests, not by a predefined list of companies.

1. **Broad-first architecture (required):** the primary discovery engine SHALL be a **broad, employer-agnostic job-search source** (a keyword/aggregator API spanning many employers the app does not enumerate). The student's resume, education, skills, experience, interests, and preferences SHALL drive this discovery and the ranking. _(core vision)_
2. **Supplementary-only employer integrations (required):** predefined employer maps and individual company career-board integrations (Greenhouse, Lever, etc.) SHALL be **strictly supplementary** — they MAY add results and direct-employer links but SHALL NOT determine or restrict which employers can be recommended. Removing the employer map SHALL NOT prevent discovery. _(user decision)_
3. **Discover the unknown:** the system SHALL be able to recommend relevant openings at employers that are **not** in any map and that the student never named. _(user decision)_
4. **General-purpose across disciplines:** broad discovery SHALL serve all majors/career interests equally, with no hard dependency on a curated employer list for any field. _(R-PERS)_
5. **No false coverage claims (non-negotiable):** the system SHALL NEVER invent job postings and SHALL NEVER claim complete coverage of the job market. The UI SHALL present results as "real openings from connected sources," explicitly partial. _(N1)_
6. **Semantic/occupational understanding:** discovery and ranking SHALL use related-occupation expansion, transferable-skill reasoning, and semantic similarity (R9), not exact keyword matching alone.
7. **Swappable broad provider:** the broad-search source SHALL sit behind an interface so an alternative (e.g., JSearch, Jooble, Careerjet) can replace or augment the primary without changing matching/UI. _(R-MOD; see design §1.2a)_
8. The two-dimensional distinction (career-interest fit vs qualification fit, R4) SHALL be preserved throughout broad discovery.

### R11 — Zero Operating Cost & No Surprise Charges *(new — core product requirement)*
**User story:** As the owner, I want the app to run at $0/month and never bill me, so students can use it without me paying a subscription.

1. **$0 default:** the deployed system SHALL operate at **$0 recurring cost**. No paid API plan SHALL be enabled by default. _(user decision)_
2. **Primary free broad provider:** the primary broad-discovery source SHALL be **JSearch's free (BASIC) tier**; Adzuna's paid plan SHALL NOT be used. _(user decision)_
3. **No silent upgrade / no overage:** the system SHALL NEVER automatically upgrade to a paid tier or take an action that incurs charges. Setup SHALL use **no credit card** on RapidAPI so overage is structurally impossible (requests over quota return `429`, not a bill). _(user decision)_
4. **Code-level budget guard:** the backend SHALL enforce a **hard monthly and daily call budget** for any quota-limited provider; at the cap it SHALL stop calling that provider and fall back to free/keyless sources + cache — never erroring and never charging.
5. **Efficiency requirements:** the system SHALL minimize API usage via (a) server-side TTL caching, (b) cross-field deduplication/coalescing, (c) request debounce, and (d) query minimization. _(user decision)_
6. **Graceful quota exhaustion:** WHEN the broad provider's quota is reached THEN the system SHALL continue returning real results from free supplementary sources (Greenhouse/Lever/USAJOBS) and cache, clearly indicating broad discovery is temporarily limited. _(no fabrication — N1)_
7. **Transparency:** the system SHALL expose current usage vs budget (e.g., a simple server metric/log) so the owner can confirm $0 status.
8. **Modularity preserved (R-MOD):** the broad provider SHALL remain swappable so a different free source can replace JSearch later without rebuilding the app.

### R4 — Personalized Matching (Hybrid, Two-Dimensional)
**User story:** As a student, I want each internship evaluated against my actual profile using transparent rules, with AI adding interpretation — and I want career-interest fit kept **separate** from whether I actually meet the requirements.

1. **Two distinct dimensions (required):** for every listing the system SHALL compute and report **two separate assessments**: (a) **Career-interest fit** — how well the role aligns with the student's interests/field/goals; and (b) **Qualification fit** — the extent to which the student meets the posting's stated required/preferred qualifications. These SHALL be surfaced distinctly and SHALL NOT be collapsed into a single ambiguous number. _(user decision)_
2. **Deterministic layer (authoritative):** rule-based logic SHALL handle eligibility and transparent scoring for **both** dimensions — comparing each listing's extracted requirements against the student's field, skills, interests, experience, and location preferences. _(R6)_
3. The system SHALL distinguish **required** vs **preferred** qualifications when the posting text supports it, and SHALL NOT invent the distinction when it does not.
4. **AI layer (optional, additive):** an LLM MAY (a) interpret **transferable skills**, (b) understand free-text **career interests** / semantic fit (R9.4), and (c) generate **evidence-based explanations**. It SHALL operate only on the student's confirmed profile and the real posting text.
5. The AI layer SHALL NOT invent qualifications, internships, requirements, or application links, and SHALL NOT override the deterministic scores. If the AI layer is unavailable, the system SHALL still produce complete rule-based results for both dimensions.
6. The numeric scores SHALL come from the documented deterministic formula only — never an opaque AI number. _(R6.1)_
7. The system SHALL make clear that a **strong career-interest fit does not imply the student is qualified**, and vice versa (e.g., a great-interest role where key required skills are missing is labeled accordingly). _(user decision)_

### R5 — Explainable Recommendations
**User story:** As a student, I want to understand why something is or isn't a good match, with interest-fit and qualification-fit explained separately.

1. For each listing the system SHALL present a plain-language explanation covering **both** dimensions: why it is (or isn't) a strong **career-interest** fit, and the degree to which the student **meets the required qualifications**. _(R4.1, R4.7)_
2. The explanation SHALL cite the specific profile elements / interests that aligned and the specific requirements the student does or does not meet.
3. The system SHALL clearly label which cited requirements were **required** vs **preferred**, and SHALL clearly separate interest-fit statements from qualification statements.
4. WHERE a listing was surfaced via interest expansion / employer discovery THEN the explanation SHALL say so (R9.6).
5. Explanations SHALL be **evidence-based**: every claim SHALL map to the student's confirmed profile and the actual posting text. Explanations SHALL NOT claim the student has skills/experience they did not provide, and SHALL NOT imply qualification from interest. _(N1)_
6. WHERE an AI model generated an explanation THEN the system SHALL constrain it to the structured match evidence and SHALL indicate AI assistance.

### R6 — Skill-Gap Analysis
**User story:** As a student, I want to know what I'm missing and how close I am.

1. For each listing the system SHALL list qualifications the student does not currently have.
2. WHERE a student skill is plausibly transferable to a missing requirement THEN the system SHALL surface it as a transferable skill, clearly labeled as a suggestion (not a claim of equivalence). The AI layer MAY propose these; they remain labeled suggestions.
3. The system SHALL NOT invent experience or represent a gap as already satisfied.

### R7 — Transparent Ranking
**User story:** As a student, I want results ordered by criteria I can understand.

1. The system SHALL rank listings using an explicit, documented scoring formula combining the two dimensions (interest-fit and qualification-fit, incl. required-skill coverage, interest/field alignment, location fit), with the weighting disclosed.
2. The system SHALL make the ranking criteria visible (a "how ranking works" explanation + per-listing contributing factors, showing both dimension scores).
3. The system SHALL allow the student to sort/filter (by interest-fit, by qualification-fit, by location, by source) so they are not locked into one ordering — e.g., "show roles I'm most qualified for" vs "show roles most aligned with my interests".

### R8 — Student Control
**User story:** As a student, I decide what to apply to.

1. The system SHALL require the student to click through to the original posting to apply; it SHALL NOT submit any application automatically.
2. The system SHALL present recommendations as suggestions and allow the student to dismiss/ignore any listing.
3. External application links SHALL open in a new tab with `rel="noopener noreferrer"` and point to the original source.
4. The student SHALL control their data: review/correct extracted resume data, consent (or not) to storage, and clear stored data at any time.

## 4. Non-Functional Requirements

### N1 — Data Integrity (highest priority)
- No fabricated internships, requirements, links, or qualifications anywhere in the UI.
- Any AI/LLM-derived text SHALL be grounded in the specific posting + confirmed profile and clearly attributable.

### N2 — Privacy & Security
- **API keys (USAJOBS, Adzuna, LLM) SHALL be server-side only**, never bundled into client code (Greenhouse/Lever need no key but are still proxied server-side). _(R-SEC)_
- **Uploaded files SHALL be validated** (type, MIME, size, integrity) before processing. _(R2.2)_
- **Resumes SHALL NOT be permanently stored without explicit consent**; default is transient in-memory processing then discard. _(R2.7)_
- Profile data SHALL be stored only in the browser (localStorage) in MVP; no server-side DB of personal data by default.
- If resume text is sent to a third-party LLM, the system SHALL disclose this and gate it behind consent. _(design §Security)_
- The app SHALL show a privacy notice: what is stored, where, how to clear it, and what (if anything) is sent to an AI provider.

### N3 — Usability & Personalization *(R-PERS)*
- Interface SHALL be simple enough for a first-time internship seeker: guided form, resume-review screen, clear empty/error/loading states, jargon-free explanations.
- The app SHALL work for **different majors, interests, experience levels, and career goals** — not just technology students. No tech-specific assumptions in vocabulary, examples, defaults, or matching.
- Responsive layout usable on laptop and phone.

### N4 — Cost & Rate Limits
- The system SHALL be designed to run within documented free/low-cost tiers, **with honest caveats** where a provider's free terms are restricted or uncertain (see design §Cost). The system SHALL cache results and debounce searches to respect monthly call limits.

### N5 — Maintainability (manageable for a solo student)
- Matching/ranking logic SHALL be isolated, unit-testable, and documented so a grader can read and verify the criteria.
- Architecture SHALL stay small enough for one student to run, understand, and deploy (one frontend, one backend proxy, no heavy infra).

### R-MOD — Provider Modularity (extensibility)
- Every data source SHALL implement a single shared `JobProvider` interface; `SearchService`, normalization, deduplication, matching, ranking, and UI SHALL depend only on the normalized `Listing` type, never on provider-specific shapes.
- Adding a new provider SHALL require only (a) a new adapter implementing `JobProvider` and (b) a registry entry — **with no changes to the matching system or UI**. _(user decision #4)_
- Providers SHALL be independently enable/disable-able via config/env (e.g., Adzuna disabled by default pending terms confirmation).

## 5. Acceptance Criteria (MVP "done") — mapped to tests (see tasks.md §Testing)
- [ ] **AT-1 Real data from ≥2 independent sources:** a search returns real listings from at least two independent providers (Greenhouse + Lever at minimum) with apply links that resolve to the original posting.
- [ ] **AT-2 Working links:** application links open the source posting in a new tab.
- [ ] **AT-1b Provider isolation:** with one provider forced to fail, the search still returns real results from the others and reports the unavailable source — with no fabricated listings.
- [ ] **AT-1c Normalize/dedup/links:** results from different providers share one structure; duplicate roles are merged; every original apply link is preserved on merge.
- [ ] **AT-1d Extensibility:** a new mock provider can be added via the `JobProvider` interface + registry with zero changes to matching/ranking/UI code (demonstrated by a test).
- [ ] **AT-3 Resume extraction:** a valid PDF and a valid DOCX each produce an editable review screen with extracted fields the student can correct before matching.
- [ ] **AT-4 Invalid files:** wrong type, oversized, empty, and corrupt files are rejected with clear messages and never crash the app.
- [ ] **AT-5 Explainable recs:** each listing shows an evidence-based explanation citing matched + missing qualifications, labeled required/preferred.
- [ ] **AT-6 Missing qualifications:** a profile missing required skills yields an honest "weak match" + skill-gap list, with no invented qualifications.
- [ ] **AT-7 API failure:** a simulated API outage/rate-limit shows an honest error (and labeled cache if available), not fabricated listings.
- [ ] **AT-8 Empty results:** a query with no matches shows an empty state, not placeholders.
- [ ] **AT-9 Discipline-agnostic:** non-tech profiles (e.g., nursing, accounting, communications) produce sensible matches and explanations.
- [ ] **AT-10 Security:** API keys never appear in the client bundle; resume not persisted without explicit consent.
- [ ] **AT-11 Deployed:** the app is reachable at a public URL.
- [ ] **AT-12 Proactive discovery:** a profile indicating interest in "technology consulting" (with no company named) surfaces **real** openings from relevant employers' connected boards (e.g., PwC/Deloitte/Accenture/IBM when they have open internships), each with a working apply link and a "shown because…" rationale.
- [ ] **AT-13 Grounding of discovery:** when an expanded query or mapped employer has **no** real openings, the system returns nothing for it — verified that no fabricated company/role/link is ever produced by the expansion layer.
- [ ] **AT-14 Two-dimensional fit:** each listing shows a **separate** career-interest fit and qualification fit; a high-interest role where required skills are missing is clearly labeled as strong interest / not-yet-qualified (never conflated).
- [ ] **AT-15 Private-sector coverage:** the enabled provider set includes private-sector sources (Greenhouse + Lever, plus the keyword aggregator); the system does not rely on USAJOBS alone.
- [ ] **AT-16 Open discovery beyond the map:** a search surfaces real relevant openings from at least one employer **not** present in the seed employer map (demonstrating the map is a starting point, not a ceiling).
- [ ] **AT-17 Per-employer source verification:** for each seeded employer, the documented source matches its real ATS (verified in Phase 0); no employer is queried via an assumed-but-wrong provider, and employers with no legitimately accessible source are handled indirectly or omitted — never fabricated.
- [ ] **AT-18 Gemini + fallback:** semantic ranking/explanations use Gemini when available; with Gemini disabled/failed, the system still returns complete deterministic results.
- [ ] **AT-19 Broad discovery is primary & map-independent:** with the employer map **empty**, a student profile still yields real internships from the broad-search provider at employers the app never enumerated (proves the map does not gate discovery). _(R10.1–R10.3)_
- [ ] **AT-20 Employer-agnostic breadth:** a single broad search returns listings from **many distinct companies** (not a fixed shortlist), across majors (tech and non-tech profiles both produce multi-employer results). _(R10.4, R-PERS)_
- [ ] **AT-21 No coverage overclaim:** the UI explicitly states results are real but partial ("from connected sources"), and never implies complete market coverage; no fabricated postings under any failure/empty condition. _(R10.5, N1)_
- [ ] **AT-22 Broad provider swappable:** the broad-search provider can be swapped (e.g., JSearch → mock/Jooble) with no change to matching/ranking/UI. _(R10.7, R-MOD)_
- [ ] **AT-23 Budget guard enforced:** with the broad provider's monthly/daily budget set low, once the cap is hit the backend stops calling it and serves free sources + cache — proven by a test that no further JSearch call is made past the cap. _(R11.4, R11.6)_
- [ ] **AT-24 No paid default / no overage path:** no paid plan is enabled by default; config review + test confirm the broad provider is the free tier and no code path upgrades or sends billing. _(R11.1–R11.3)_
- [ ] **AT-25 Caching cuts calls:** a repeated/similar search within the TTL serves from cache and makes zero new broad-provider calls (measured). _(R11.5)_
- [ ] **AT-26 Graceful quota exhaustion:** simulating a 429/at-budget state still returns real results from Greenhouse/Lever/USAJOBS + cache with an honest "broad discovery limited" notice — never fabricated listings. _(R11.6, N1)_

## 6. Resolved Decisions (from user review)
0. **$0 operating cost (R11):** JSearch **free tier** is the primary broad provider; **Adzuna's paid plan is rejected**. No paid plan enabled by default; **no credit card** on RapidAPI so overage is impossible; code-level budget guard + caching keep usage free; graceful fallback to free sources at quota. Never auto-upgrade; never charge.
0b. **Broad discovery is the PRIMARY approach (R10):** a broad, employer-agnostic job-search API (now **JSearch free tier**; Jooble/other free sources as swappable alternatives) drives discovery from the student's resume/skills/interests. Greenhouse/Lever and any employer map are **supplementary only** and never gate which employers appear. Never invent postings; never claim complete coverage.
1. **Data sources (modular multi-provider):** broad provider (JSearch free) primary; Greenhouse + Lever (keyless) + USAJOBS supplementary (and load-bearing). One `JobProvider` interface; aggregate + normalize + dedup; providers independently toggleable; app keeps working when one fails or hits quota. (see design §1, §3)
2. **Resume upload:** PDF + DOCX, in MVP, with review-and-correct before matching.
3. **Matching:** hybrid — deterministic rules authoritative; optional AI for transferable skills, interest interpretation, and explanations; AI may never invent data.
4. **Stack:** React + TypeScript + Vite + Tailwind + Node/Express — kept small.
5. **Hosting:** public deployment on a free/low-cost host (see design §Hosting for constraints/costs).
6. **Personalization:** must work for all majors (R-PERS threaded throughout).
7. **Testing:** acceptance tests AT-1…AT-18 above, plus unit tests.
8. **Security:** server-side keys, file validation, no resume storage without consent.
9. **Proactive discovery (R9):** interest-driven discovery via related-title expansion + interest→employer mapping + optional Gemini semantic ranking; every result is a real, verifiable posting from a connected source; expansion never fabricates companies/roles/links.
10. **Two-dimensional fit (R4):** career-interest fit and qualification fit are reported separately; strong interest never implies being qualified.
11. **Private-sector coverage required:** USAJOBS alone is insufficient; private-sector sources provide the bulk of openings.
12. **Seed map is a starting point, not a ceiling (R9.3–R9.4):** seeded with the author's interests/employers (PwC, Deloitte, Accenture, IBM, Capgemini, AWS, Microsoft, Google, Oracle) but the app also discovers employers outside the map; remains useful for other majors/interests.
13. **Per-employer source verification (R9.5):** each employer's real ATS is verified; only legitimately + reliably accessible sources are integrated directly; others reached via aggregator or omitted — never assumed, never fabricated.
14. **AI provider:** Gemini for semantic ranking + explanations, deterministic matching as fallback.
