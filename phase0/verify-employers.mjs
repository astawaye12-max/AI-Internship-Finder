#!/usr/bin/env node
/**
 * Phase 0 — Per-employer source verification (spec R9.5 / AT-17).
 *
 * We MUST NOT assume every employer uses Greenhouse/Lever. This script detects
 * each seeded employer's ACTUAL job-posting source by probing the known public
 * endpoints and classifying the result:
 *
 *   greenhouse       — clean public API (integrate directly)
 *   lever            — clean public API (integrate directly)
 *   workday          — keyless CXS endpoint (integrate conservatively, per tenant)
 *   aggregator-only  — no reliable public API → reach via Adzuna aggregator
 *   unsupported      — none of the above worked → aggregator or omit
 *
 * Run in a networked environment:  node phase0/verify-employers.mjs
 *
 * NOTE: This is best-effort detection. The authoritative record lives in
 * design.md §1.5; update it with whatever this script confirms in your env.
 * Research (Oct 2026) already indicates: PwC/Accenture=Workday, Deloitte=Avature,
 * Oracle=Oracle Recruiting Cloud (no public API) — so expect several non-GH/Lever.
 */

const TIMEOUT_MS = 10_000;

// Seeded employers from the approved spec (author's interests).
// `candidates` lists what to try, in order; first success wins.
const EMPLOYERS = [
  { name: 'PwC',        candidates: [{ type: 'workday', host: 'pwc.wd3.myworkdayjobs.com', tenant: 'pwc', site: 'Global_Experienced_Careers' }] },
  { name: 'Accenture',  candidates: [{ type: 'workday', host: 'accenture.wd103.myworkdayjobs.com', tenant: 'accenture', site: 'AccentureCareers' }] },
  { name: 'Deloitte',   candidates: [] }, // Avature — no reliable public API (expect aggregator-only)
  { name: 'IBM',        candidates: [] }, // custom platform
  { name: 'Capgemini',  candidates: [{ type: 'smartrecruiters', company: 'Capgemini' }] },
  { name: 'Amazon/AWS', candidates: [] }, // amazon.jobs custom
  { name: 'Microsoft',  candidates: [] }, // custom
  { name: 'Google',     candidates: [] }, // custom
  { name: 'Oracle',     candidates: [] }, // Oracle Recruiting Cloud — no public retrieval API
];

async function withTimeout(fn, ms, label) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try { return await fn(ctrl.signal); }
  catch (e) { throw new Error(`${label}: ${e.name === 'AbortError' ? 'timeout' : e.message}`); }
  finally { clearTimeout(t); }
}

async function tryWorkday(c) {
  const url = `https://${c.host}/wday/cxs/${c.tenant}/${c.site}/jobs`;
  const res = await withTimeout((signal) => fetch(url, {
    signal, method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'internship-finder-phase0' },
    body: JSON.stringify({ appliedFacets: {}, limit: 1, offset: 0, searchText: 'intern' }),
  }), TIMEOUT_MS, 'workday');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const total = data.total ?? (Array.isArray(data.jobPostings) ? data.jobPostings.length : 0);
  return { ok: true, note: `CXS reachable, total≈${total}` };
}

async function trySmartRecruiters(c) {
  const url = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(c.company)}/postings?limit=1`;
  const res = await withTimeout((signal) => fetch(url, { signal, headers: { 'User-Agent': 'internship-finder-phase0' } }), TIMEOUT_MS, 'smartrecruiters');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return { ok: true, note: `SmartRecruiters reachable, totalFound≈${data.totalFound ?? '?'}` };
}

async function detect(emp) {
  for (const c of emp.candidates) {
    try {
      let r;
      if (c.type === 'workday') r = await tryWorkday(c);
      else if (c.type === 'smartrecruiters') r = await trySmartRecruiters(c);
      else continue;
      if (r.ok) return { sourceType: c.type, note: r.note };
    } catch (e) {
      // fall through to next candidate
      emp._lastErr = e.message;
    }
  }
  // No direct public source confirmed → reach via aggregator.
  return { sourceType: 'aggregator-only', note: emp._lastErr ? `no direct API (${emp._lastErr})` : 'no direct public API → use aggregator' };
}

async function main() {
  console.log('Phase 0 — per-employer source verification (do NOT assume Greenhouse/Lever)\n');
  const rows = [];
  for (const emp of EMPLOYERS) {
    const r = await detect(emp);
    rows.push({ employer: emp.name, ...r });
    console.log(`  ${emp.name.padEnd(12)} → ${r.sourceType.padEnd(16)} ${r.note}`);
  }

  console.log('\nSummary (copy verified values into design.md §1.5):');
  console.table(rows.map((r) => ({ employer: r.employer, sourceType: r.sourceType })));

  const direct = rows.filter((r) => r.sourceType !== 'aggregator-only' && r.sourceType !== 'unsupported');
  console.log(`\nDirectly integrable employers: ${direct.length}/${rows.length}.`);
  console.log('Employers without a reliable public API are reached via the Adzuna aggregator or omitted — never fabricated.');
}

main().catch((e) => { console.error('Unexpected error:', e); process.exit(1); });
