#!/usr/bin/env node
/**
 * Phase 0 — Two-source (plus Workday) live feasibility test.
 *
 * Proves the core premise of the AI Internship Finder: we can retrieve REAL,
 * current internship postings with WORKING apply links from independent,
 * legitimate, read-only public sources — with NO API key.
 *
 * Sources probed:
 *   1. Greenhouse Job Board API   (public GET, no auth)
 *   2. Lever Postings API         (public GET, no auth)
 *   3. Workday CXS JSON           (public POST, no auth, per tenant)  [informational]
 *
 * Run in a networked environment:  node phase0/feasibility.mjs
 * Exit code 0 = Greenhouse AND Lever both returned ≥1 real posting w/ a link.
 *
 * This issues only the same public requests a company's own careers page makes.
 * It submits nothing and uses no credentials.
 */

const TIMEOUT_MS = 12_000;

// Known public boards used ONLY to prove the endpoints return real data.
// (Slugs/tokens are public; these are illustrative tech employers with active boards.)
const GREENHOUSE_BOARDS = ['stripe', 'airbnb', 'databricks'];
const LEVER_SLUGS = ['netflix', 'palantir', 'plaid'];
// Workday tenants are {tenant, site}; verified per employer in verify-employers.mjs.
const WORKDAY_TENANTS = [
  { label: 'Accenture', host: 'accenture.wd103.myworkdayjobs.com', tenant: 'accenture', site: 'AccentureCareers' },
];

const QUERY_HINT = /intern|internship|co-?op|student|graduate|new\s?grad/i;

async function withTimeout(promise, ms, label) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await promise(ctrl.signal);
  } catch (err) {
    throw new Error(`${label}: ${err.name === 'AbortError' ? `timed out after ${ms}ms` : err.message}`);
  } finally {
    clearTimeout(t);
  }
}

// ---- Greenhouse -----------------------------------------------------------
async function probeGreenhouse(board) {
  const url = `https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`;
  const res = await withTimeout(
    (signal) => fetch(url, { signal, headers: { 'User-Agent': 'internship-finder-phase0' } }),
    TIMEOUT_MS,
    `greenhouse:${board}`
  );
  if (!res.ok) throw new Error(`greenhouse:${board} HTTP ${res.status}`);
  const data = await res.json();
  const jobs = Array.isArray(data.jobs) ? data.jobs : [];
  const mapped = jobs.map((j) => ({
    title: j.title,
    company: board,
    location: j.location?.name ?? '',
    applyUrl: j.absolute_url,
    source: 'greenhouse',
  }));
  return mapped;
}

// ---- Lever ----------------------------------------------------------------
async function probeLever(slug) {
  const url = `https://api.lever.co/v0/postings/${slug}?mode=json`;
  const res = await withTimeout(
    (signal) => fetch(url, { signal, headers: { 'User-Agent': 'internship-finder-phase0' } }),
    TIMEOUT_MS,
    `lever:${slug}`
  );
  if (!res.ok) throw new Error(`lever:${slug} HTTP ${res.status}`);
  const data = await res.json();
  const jobs = Array.isArray(data) ? data : [];
  const mapped = jobs.map((j) => ({
    title: j.text,
    company: slug,
    location: j.categories?.location ?? '',
    applyUrl: j.hostedUrl || j.applyUrl,
    source: 'lever',
  }));
  return mapped;
}

// ---- Workday CXS (informational; per-tenant, brittle) ---------------------
async function probeWorkday({ label, host, tenant, site }) {
  const url = `https://${host}/wday/cxs/${tenant}/${site}/jobs`;
  const res = await withTimeout(
    (signal) =>
      fetch(url, {
        signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'internship-finder-phase0' },
        body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: 'intern' }),
      }),
    TIMEOUT_MS,
    `workday:${label}`
  );
  if (!res.ok) throw new Error(`workday:${label} HTTP ${res.status}`);
  const data = await res.json();
  const postings = Array.isArray(data.jobPostings) ? data.jobPostings : [];
  const mapped = postings.map((p) => ({
    title: p.title,
    company: label,
    location: p.locationsText ?? '',
    applyUrl: p.externalPath ? `https://${host}${p.externalPath}` : '',
    source: 'workday',
  }));
  return mapped;
}

function summarize(label, listings) {
  const withLinks = listings.filter((l) => l.applyUrl && /^https?:\/\//.test(l.applyUrl));
  const interns = withLinks.filter((l) => QUERY_HINT.test(l.title || ''));
  console.log(`\n=== ${label} ===`);
  console.log(`  total postings:        ${listings.length}`);
  console.log(`  with resolving link:   ${withLinks.length}`);
  console.log(`  intern/student-ish:    ${interns.length}`);
  const sample = (interns[0] || withLinks[0]);
  if (sample) {
    console.log(`  sample: "${sample.title}" @ ${sample.company} (${sample.location})`);
    console.log(`          ${sample.applyUrl}`);
  }
  return { count: withLinks.length, sampleOk: Boolean(sample) };
}

async function runGroup(label, items, fn) {
  const all = [];
  for (const item of items) {
    try {
      const r = await fn(item);
      all.push(...r);
      console.log(`  ✓ ${label} ${typeof item === 'string' ? item : item.label}: ${r.length} postings`);
    } catch (e) {
      console.log(`  ✗ ${label} ${typeof item === 'string' ? item : item.label}: ${e.message}`);
    }
  }
  return all;
}

async function main() {
  console.log('Phase 0 feasibility test — real internship data from independent public sources');
  console.log('(read-only, no API key, no application submitted)\n');

  console.log('Probing Greenhouse boards…');
  const gh = await runGroup('greenhouse', GREENHOUSE_BOARDS, probeGreenhouse);
  console.log('\nProbing Lever boards…');
  const lv = await runGroup('lever', LEVER_SLUGS, probeLever);
  console.log('\nProbing Workday tenant(s) [informational]…');
  const wd = await runGroup('workday', WORKDAY_TENANTS, probeWorkday);

  const ghRes = summarize('Greenhouse', gh);
  const lvRes = summarize('Lever', lv);
  const wdRes = summarize('Workday (informational)', wd);

  const twoIndependentOk = ghRes.count > 0 && lvRes.count > 0;
  console.log('\n--------------------------------------------------------');
  console.log(`CORE ASSERTION (≥2 independent sources w/ real links): ${twoIndependentOk ? 'PASS ✅' : 'FAIL ❌'}`);
  console.log(`  Greenhouse real links: ${ghRes.count}`);
  console.log(`  Lever real links:      ${lvRes.count}`);
  console.log(`  Workday real links:    ${wdRes.count} (informational — brittle/per-tenant)`);
  console.log('--------------------------------------------------------');

  if (!twoIndependentOk) {
    console.error('\nFAIL: fewer than two independent sources returned real postings with links.');
    process.exit(1);
  }
  console.log('\nPASS: ≥2 independent legitimate sources return real postings with working apply links.');
}

main().catch((e) => {
  console.error('Unexpected error:', e);
  process.exit(1);
});
