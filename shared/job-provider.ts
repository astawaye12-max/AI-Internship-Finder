/**
 * JobProvider — the single extension point of the modular architecture (R-MOD).
 *
 * Adding a new data source = implement this interface + register it. The
 * SearchService, normalization, dedup, matching, ranking, and UI never change.
 *
 * Phase 0 scaffolding: interface + registry contract only. Concrete adapters
 * (Greenhouse, Lever, Workday, USAJOBS, Adzuna) are implemented AFTER Phase 0
 * results are reviewed.
 */

import type { Listing, ProviderId, SearchQuery } from './types';

export interface JobProvider {
  readonly id: ProviderId;
  /** Whether this provider needs a credential (keyless providers return false). */
  readonly requiresKey: boolean;
  /** Config + key presence + (for conditional providers) terms-confirmed flag. */
  isEnabled(): boolean;
  /**
   * Fetch and normalize real listings. MUST map raw responses into `Listing`,
   * copy the original apply URL verbatim, and THROW on failure (the
   * SearchService isolates failures so other providers still return — R3.8).
   * MUST NEVER fabricate a listing to represent a failure (R3.9).
   */
  search(query: SearchQuery): Promise<Listing[]>;
}

/** Outcome of one provider within an aggregated search (for honest UI states). */
export interface ProviderResult {
  providerId: ProviderId;
  ok: boolean;
  listings: Listing[];
  error?: string; // present when ok=false; surfaced as "source unavailable"
  fromCache?: boolean;
  cachedAt?: string;
}

/** Registry of available providers; SearchService fans out over enabled ones. */
export interface ProviderRegistry {
  register(provider: JobProvider): void;
  enabled(): JobProvider[];
  byId(id: ProviderId): JobProvider | undefined;
}
