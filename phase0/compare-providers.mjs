#!/usr/bin/env node
/**
 * Phase 0 — Adzuna vs JSearch broad-discovery comparison (like-for-like).
 *
 * Runs the SAME internship queries across technology, business, healthcare, and
 * communications against both providers and scores them on identical metrics:
 *   - relevant internship results    - unique employers
 *   - description completeness        - valid application links
 *   - duplicate rate                  - API errors / limits
 *
 * SAFETY / QUOTA (important):
 *   • DRY-RUN BY DEFAULT — prints the exact call plan and makes ZERO API calls.
 *     Add `--run` to actually hit the APIs.
 *   • Minimal usage: 4 queries × up to 2 providers = at most 8 calls per run,
 *     1 page each, small page size. Designed to stay far under free tiers.
 *   • Credentials are read from environment variables ONLY and are NEVER printed,
 *     logged, or written anywhere. The script reports only presence (yes/no).
 *   • Never commit real keys — put them in a git-ignored .env (see SETUP.md).
 *
 * USAGE:
 *   node phase0/compare-providers.mjs            # dry run (no calls)
 *   node phase0/compare-providers.mjs --run      # real calls (uses quota)
 *   node phase0/compare-providers.mjs --run --only=adzuna   # one provider
 *
 * Env (see phase0/SETUP.md):
 *   ADZUNA_APP_ID, ADZUNA_APP_KEY, ADZUNA_COUNTRY (default: us)
 *   JSEARCH_RAPIDAPI_KEY
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// ----- tiny .env loader (no dependency); does not override real env ----------
function loadDotEnv() {
  try {
    const here = dirname(fileURLToPath(import.meta.url));
    const envPath = join(here, '..', '.env');
    const text = readFileSync(envPath, 'utf8');
    for (const line of text.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      const key = m[1];
      let val = m[2].replace(/^["']|["']$/g, '');
      if (process.env[key] === undefined) process.env[key] = val;
    }
  } catch {
    /* no .env file — rely on real environment variables */
  }
}
loadDotEnv();

const RUN = process.argv.includes('--run');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').split('=')[1] || null;
const TIMEOUT_MS = 15_000;
const PAGE_SIZE = 10; // keep small to conserve quota

// Identical queries across four career fields (employer-agnostic terms).
const QUERIES = [
  { field: 'technology', what: 'software engineering intern' },
  { field: 'business', what: 'business analyst intern' },
  { field: 'healthcare', what: 'healthcare intern' },
  { field: 'communications', what: 'communications intern' },
];

const INTERN_RE = /intern|internship|co-?op|trainee|placement|student/i;

// ---------- helpers ----------
function present(name) {
  return typeof process.env[name] === 'string' && process.env[name].trim().length > 0;
}
async function withTimeout(fn, ms, label) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try { return await fn(ctrl.signal); }
  catch (e) { throw new Error(`${label}: ${e.name === 'AbortError' ? `timeout ${ms}ms` : e.message}`); }
  finally { clearTimeout(t); }
}
const validLink = (u) => typeof u === 'string' && /^https?:\/\/\S+$/.test(u);
const hasDescription = (d) => typeof d === 'string' && d.trim().length >= 80;

// Normalized listing shape used for BOTH providers (fair comparison).
// { title, company, location, applyUrl, description }

// ---------- Adzuna ----------
async function adzunaSearch(q) {
  const country = (process.env.ADZUNA_COUNTRY || 'us').toLowerCase();
  const params = new URLSearchParams({
    app_id: process.env.ADZUNA_APP_ID,
    app_key: process.env.ADZUNA_APP_KEY,
    results_per_page: String(PAGE_SIZE),
    what: q.what,
    'content-type': 'application/json',
  });
  const url = `https://api.adzuna.com/v1/api/jobs/${country}/search/1?${params}`;
  const res = await withTimeout(
    (signal) => fetch(url, { signal, headers: { Accept: 'application/json' } }),
    TIMEOUT_MS, `adzuna:${q.field}`
  );
  if (!res.ok) throw new Error(`adzuna:${q.field} HTTP ${res.status}`);
  const data = await res.json();
  const results = Array.isArray(data.results) ? data.results : [];
  return {
    totalReported: typeof data.count === 'number' ? data.count : null,
    listings: results.map((r) => ({
      title: r.title ?? '',
      company: r.company?.display_name ?? '',
      location: r.location?.display_name ?? '',
      applyUrl: r.redirect_url ?? '',
      description: r.description ?? '',
    })),
  };
}

// ---------- JSearch (RapidAPI) ----------
async function jsearchSearch(q) {
  const params = new URLSearchParams({ query: `${q.what} in us`, page: '1', num_pages: '1' });
  const url = `https://jsearch.p.rapidapi.com/search?${params}`;
  const res = await withTimeout(
    (signal) => fetch(url, {
      signal,
      headers: {
        'X-RapidAPI-Key': process.env.JSEARCH_RAPIDAPI_KEY,
        'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
        Accept: 'application/json',
      },
    }),
    TIMEOUT_MS, `jsearch:${q.field}`
  );
  if (!res.ok) throw new Error(`jsearch:${q.field} HTTP ${res.status}`);
  const data = await res.json();
  const results = Array.isArray(data.data) ? data.data : [];
  return {
    totalReported: null, // JSearch does not return a reliable global total
    listings: results.slice(0, PAGE_SIZE).map((r) => ({
      title: r.job_title ?? '',
      company: r.employer_name ?? '',
      location: [r.job_city, r.job_state, r.job_country].filter(Boolean).join(', '),
      applyUrl: r.job_apply_link ?? '',
      description: r.job_description ?? '',
    })),
  };
}

// ---------- metrics ----------
function normCompany(c) { return (c || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function dupKey(l) { return `${normCompany(l.company)}|${(l.title || '').toLowerCase().trim()}`; }

function scoreProvider(perQuery) {
  const all = [];
  let intern = 0, withLink = 0, withDesc = 0, apiErrors = 0;
  const companies = new Set();
  const seen = new Map();
  let duplicates = 0;

  for (const r of perQuery) {
    if (r.error) { apiErrors++; continue; }
    for (const l of r.listings) {
      all.push(l);
      if (INTERN_RE.test(l.title)) intern++;
      if (validLink(l.applyUrl)) withLink++;
      if (hasDescription(l.description)) withDesc++;
      if (l.company) companies.add(normCompany(l.company));
      const k = dupKey(l);
      if (seen.has(k)) duplicates++; else seen.set(k, true);
    }
  }
  const n = all.length || 1;
  return {
    totalListings: all.length,
    internLevel: intern,
    uniqueEmployers: companies.size,
    descCompletePct: Math.round((withDesc / n) * 100),
    validLinkPct: Math.round((withLink / n) * 100),
    duplicatePct: Math.round((duplicates / n) * 100),
    apiErrors,
  };
}

// ---------- runners ----------
async function runProvider(name, fn) {
  const perQuery = [];
  for (const q of QUERIES) {
    try {
      const r = await fn(q);
      perQuery.push({ field: q.field, ...r });
      const interns = r.listings.filter((l) => INTERN_RE.test(l.title)).length;
      console.log(`  ✓ ${name}/${q.field}: ${r.listings.length} listings (${interns} intern-level)`);
    } catch (e) {
      perQuery.push({ field: q.field, error: e.message, listings: [] });
      console.log(`  ✗ ${name}/${q.field}: ${e.message}`);
    }
  }
  return perQuery;
}

function printPlan() {
  console.log('DRY RUN — no API calls made. Planned requests:');
  for (const q of QUERIES) {
    console.log(`  • ${q.field.padEnd(14)} query="${q.what}"  (1 page, ${PAGE_SIZE} results)`);
  }
  const providers = ['adzuna', 'jsearch'].filter((p) => !ONLY || p === ONLY);
  const total = QUERIES.length * providers.length;
  console.log(`\nProviders: ${providers.join(', ')}`);
  console.log(`Total API calls if run with --run: ${total} (${QUERIES.length} per provider)`);
  console.log('\nCredential presence (values never shown):');
  console.log(`  ADZUNA_APP_ID:        ${present('ADZUNA_APP_ID') ? 'set' : 'MISSING'}`);
  console.log(`  ADZUNA_APP_KEY:       ${present('ADZUNA_APP_KEY') ? 'set' : 'MISSING'}`);
  console.log(`  JSEARCH_RAPIDAPI_KEY: ${present('JSEARCH_RAPIDAPI_KEY') ? 'set' : 'MISSING'}`);
  console.log('\nRe-run with --run to execute real calls (uses a little free-tier quota).');
}

async function main() {
  console.log('Phase 0 — Adzuna vs JSearch broad-discovery comparison');
  console.log('(same queries; identical metrics; credentials read from env, never printed)\n');

  if (!RUN) { printPlan(); return; }

  const doAdz = !ONLY || ONLY === 'adzuna';
  const doJs = !ONLY || ONLY === 'jsearch';
  const results = {};

  if (doAdz) {
    if (!present('ADZUNA_APP_ID') || !present('ADZUNA_APP_KEY')) {
      console.log('  ⚠ Skipping Adzuna: ADZUNA_APP_ID / ADZUNA_APP_KEY not set.');
    } else {
      console.log('Adzuna…');
      results.adzuna = scoreProvider(await runProvider('adzuna', adzunaSearch));
    }
  }
  if (doJs) {
    if (!present('JSEARCH_RAPIDAPI_KEY')) {
      console.log('  ⚠ Skipping JSearch: JSEARCH_RAPIDAPI_KEY not set.');
    } else {
      console.log('\nJSearch…');
      results.jsearch = scoreProvider(await runProvider('jsearch', jsearchSearch));
    }
  }

  const rows = Object.entries(results).map(([provider, m]) => ({
    provider,
    listings: m.totalListings,
    internLevel: m.internLevel,
    uniqueEmployers: m.uniqueEmployers,
    'desc%': m.descCompletePct,
    'validLink%': m.validLinkPct,
    'dup%': m.duplicatePct,
    apiErrors: m.apiErrors,
  }));

  console.log('\n=== COMPARISON (confirmed from real calls) ===');
  if (rows.length === 0) console.log('No providers ran — set credentials and retry with --run.');
  else console.table(rows);

  console.log('\nNotes:');
  console.log(' • Figures above are CONFIRMED from live calls this run.');
  console.log(' • Free-tier caps, costs, and permitted-use are from each provider dashboard/ToS');
  console.log('   (ASSUMPTIONS until you confirm on the dashboard) — recorded separately in design.md §1.2a.');
}

main().catch((e) => { console.error('Unexpected error:', e.message); process.exit(1); });
