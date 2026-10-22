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

/**
 * A BroadSearchProvider is the PRIMARY, employer-agnostic discovery engine (R10).
 * It performs a global keyword search spanning many employers (not per-company).
 * JSearch (free tier) is the default implementation; it is swappable (R-MOD).
 * Being quota-limited, it is governed by a BudgetGuard (R11).
 */
export interface BroadSearchProvider extends JobProvider {
  readonly isBroad: true;
  /** Quota-limited providers declare a budget so the guard can cap usage. */
  readonly quotaLimited: boolean;
}

/**
 * Hard cost-control guard (R11): enforces monthly/daily call budgets for a
 * quota-limited provider so the app NEVER exceeds a free tier or incurs charges.
 * When `canSpend()` is false, SearchService skips the broad provider and serves
 * free/keyless providers + cache instead — never erroring, never charging.
 */
export interface BudgetGuard {
  canSpend(providerId: ProviderId): boolean;
  record(providerId: ProviderId): void; // called after a real (non-cached) call
  usage(providerId: ProviderId): { monthUsed: number; dayUsed: number; monthlyCap: number; dailyCap: number };
}

/** Registry of available providers; SearchService fans out over enabled ones. */
export interface ProviderRegistry {
  register(provider: JobProvider): void;
  enabled(): JobProvider[];
  byId(id: ProviderId): JobProvider | undefined;
}
