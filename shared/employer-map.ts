/**
 * Interest → employer seed map — SUPPLEMENTARY ONLY (R10.2).
 *
 * IMPORTANT: Broad, employer-agnostic discovery (the BroadSearchProvider, e.g.
 * Adzuna) is the PRIMARY engine. This map only ADDS optional direct-board
 * enrichment; it must NEVER gate or restrict which employers can be recommended.
 * Removing this map entirely must not stop discovery (see test AT-19).
 * The example employers below are illustrative, not a focus of the product.
 *
 * `sourceType` values are PROVISIONAL based on Oct-2026 research and MUST be
 * confirmed by `phase0/verify-employers.mjs` in a networked env, then finalized
 * in design.md §1.5. We never query an employer via an assumed-wrong provider,
 * and we never fabricate postings for employers we cannot legitimately read.
 */

import type { EmployerSourceType } from './types';

export interface SeedEmployer {
  name: string;
  /** Verified real source type. 'aggregator-only' = reach via Adzuna, don't assume an ATS. */
  sourceType: EmployerSourceType;
  /** Reference for the direct adapter (board token / slug / {host,tenant,site}); null if aggregator-only. */
  ref: string | null;
  /** Provisional until confirmed in Phase 0. */
  verified: boolean;
  note?: string;
}

/** Keyed by interest area (discipline-agnostic; extend freely). */
export const EMPLOYER_SEED_MAP: Record<string, SeedEmployer[]> = {
  // ── Author's interests: tech/AI consulting, cloud, cyber, business tech, digital transformation ──
  'technology consulting': [
    { name: 'PwC', sourceType: 'workday', ref: 'pwc.wd3.myworkdayjobs.com', verified: false, note: 'Workday CXS — confirm tenant/site' },
    { name: 'Accenture', sourceType: 'workday', ref: 'accenture.wd103.myworkdayjobs.com', verified: false, note: 'Workday CXS' },
    { name: 'Deloitte', sourceType: 'aggregator-only', ref: null, verified: false, note: 'Avature — no reliable public API' },
    { name: 'IBM', sourceType: 'aggregator-only', ref: null, verified: false, note: 'custom platform' },
    { name: 'Capgemini', sourceType: 'aggregator-only', ref: null, verified: false, note: 'verify SmartRecruiters vs custom' },
  ],
  'ai consulting': [
    { name: 'Accenture', sourceType: 'workday', ref: 'accenture.wd103.myworkdayjobs.com', verified: false },
    { name: 'IBM', sourceType: 'aggregator-only', ref: null, verified: false },
    { name: 'Deloitte', sourceType: 'aggregator-only', ref: null, verified: false },
  ],
  'cloud engineering': [
    { name: 'AWS / Amazon', sourceType: 'aggregator-only', ref: null, verified: false, note: 'amazon.jobs — verify terms, else aggregator' },
    { name: 'Microsoft', sourceType: 'aggregator-only', ref: null, verified: false },
    { name: 'Google', sourceType: 'aggregator-only', ref: null, verified: false },
    { name: 'Oracle', sourceType: 'aggregator-only', ref: null, verified: false, note: 'Oracle Recruiting Cloud — no public retrieval API' },
  ],
  cybersecurity: [
    { name: 'Accenture', sourceType: 'workday', ref: 'accenture.wd103.myworkdayjobs.com', verified: false },
    { name: 'PwC', sourceType: 'workday', ref: 'pwc.wd3.myworkdayjobs.com', verified: false },
    { name: 'Microsoft', sourceType: 'aggregator-only', ref: null, verified: false },
  ],
  'business technology': [
    { name: 'Capgemini', sourceType: 'aggregator-only', ref: null, verified: false },
    { name: 'Accenture', sourceType: 'workday', ref: 'accenture.wd103.myworkdayjobs.com', verified: false },
  ],
  'digital transformation': [
    { name: 'PwC', sourceType: 'workday', ref: 'pwc.wd3.myworkdayjobs.com', verified: false },
    { name: 'Deloitte', sourceType: 'aggregator-only', ref: null, verified: false },
    { name: 'Capgemini', sourceType: 'aggregator-only', ref: null, verified: false },
  ],

  // ── Examples showing the map is discipline-agnostic (extend as needed) ──
  // 'nursing':    [{ name: '<hospital system>', sourceType: 'aggregator-only', ref: null, verified: false }],
  // 'accounting': [{ name: '<firm>',            sourceType: 'aggregator-only', ref: null, verified: false }],
};

/**
 * Open discovery (R9.4): even for an interest NOT in this map, the system still
 * discovers real roles by running expanded-title queries against the keyword
 * aggregator (Adzuna) and USAJOBS — so students in any field get results.
 */
export const OPEN_DISCOVERY_ALWAYS_USES_KEYWORD_PROVIDERS = true;
