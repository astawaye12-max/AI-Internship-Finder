/**
 * Shared domain types — AI Internship Finder.
 *
 * These are the ONLY shapes the matching engine, ranking, dedup, and UI depend
 * on. Providers map their raw responses into `Listing`; nothing downstream knows
 * which provider produced a listing. This is what makes the system modular (R-MOD).
 *
 * NOTE: Phase 0 scaffolding — types only, no behavior yet. Implementation of the
 * engine/providers comes AFTER Phase 0 results are reviewed.
 */

export type ProviderId =
  | 'jsearch' // PRIMARY broad discovery (RapidAPI free tier) — R10/R11
  | 'greenhouse' // supplementary (free, keyless)
  | 'lever' // supplementary (free, keyless)
  | 'usajobs' // supplementary (free key, federal)
  | 'adzuna' // DISABLED optional adapter only (paid risk) — not used by default
  | 'workday';
// Future drop-in adapters (same JobProvider interface): 'ashby' | 'smartrecruiters' | 'jooble'

/** How a seeded employer's real postings are legitimately accessed (design §1.5). */
export type EmployerSourceType =
  | 'greenhouse'
  | 'lever'
  | 'workday'
  | 'aggregator-only' // no reliable public API → reach via Adzuna
  | 'unsupported'; // none worked → omit (never fabricate)

/** A normalized internship listing. Every field traces to real provider data. */
export interface Listing {
  id: string; // stable hash of source + external id
  title: string;
  company: string;
  location: string;
  isRemote: boolean;
  description: string; // verbatim snippet from source — never edited
  applyUrl: string; // PRIMARY source link — never fabricated
  source: ProviderId;
  /** Preserved when dedup merges the same role from multiple providers (R3.10). */
  alternateLinks?: { source: ProviderId; url: string }[];
  postedAt?: string;
  salaryText?: string;
  category?: string;
}

export interface Requirement {
  text: string;
  kind: 'required' | 'preferred' | 'unknown';
  skillTokens: string[];
}

export interface ExperienceItem {
  title?: string;
  org?: string;
  summary: string;
}

export interface StudentProfile {
  fieldOfStudy: string; // discipline-agnostic (R-PERS)
  graduationYear?: number;
  skills: string[];
  experience: ExperienceItem[];
  interests: string[];
  preferredLocations: string[];
  remoteOk: boolean;
  source: 'manual' | 'resume' | 'mixed';
}

/** Why a listing was surfaced proactively (R9.8). Grounded, never fabricated. */
export interface DiscoveryProvenance {
  reason: 'interest-expansion' | 'employer-mapping' | 'direct-match';
  fromInterest?: string;
  viaTitle?: string;
  viaEmployer?: string;
}

/**
 * Two-dimensional match result (R4): interest-fit and qualification-fit are
 * SEPARATE and never collapsed into one ambiguous number.
 */
export interface MatchResult {
  listingId: string;

  // Dimension A — Qualification fit (do they MEET the requirements?)
  qualificationScore: number; // 0–100, deterministic formula ONLY
  qualificationStrength: 'strong' | 'partial' | 'weak';
  matched: string[];
  missingRequired: Requirement[];
  missingPreferred: Requirement[];
  transferable: { have: string; mayHelpWith: string; aiSuggested: boolean }[];

  // Dimension B — Career-interest fit (do they WANT this kind of role?)
  interestScore: number; // deterministic base + optional bounded semantic signal
  interestStrength: 'strong' | 'moderate' | 'weak';
  interestSignals: string[];

  locationFit: 'match' | 'remote-ok' | 'mismatch' | 'unknown';
  discovery?: DiscoveryProvenance;
  explanation: string; // covers BOTH dimensions; evidence-based
  aiAssisted: boolean;
}

/** A normalized search query handed to every provider. */
export interface SearchQuery {
  keywords: string[]; // expanded related titles (R9.2)
  locations: string[];
  remoteOk: boolean;
  /** Employers to target for per-company providers (from the seed map, R9.3). */
  targetEmployers?: { name: string; sourceType: EmployerSourceType; ref: string }[];
}
