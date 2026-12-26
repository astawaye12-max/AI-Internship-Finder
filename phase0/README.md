# Phase 0 — Feasibility & Verification Harness

This folder contains **standalone, dependency-light scripts** that prove we can
retrieve **real internship data from independent, legitimate sources** before any
application code is written. It also verifies each seeded employer's **actual**
job-posting source (per spec design §1.5).

> ⚠️ **Run these in a networked environment.** The Kiro build sandbox used to author
> this project is network-isolated (`INTEGRATIONS_ONLY`), so the live calls below
> cannot run there. Run them on your laptop or any machine with internet access.

## What the scripts check

| Script | Proves |
|---|---|
| `feasibility.mjs` | ≥2 **independent** sources (Greenhouse + Lever, plus a Workday tenant) return real postings with resolving apply links — the core Phase-0 proof (AT-1, AT-2). |
| `verify-employers.mjs` | Each seeded employer's **real** source type (greenhouse / lever / workday / aggregator-only / unsupported), so we never assume Greenhouse/Lever (AT-17). |

## How to run

No install needed — these use only Node's built-in `fetch` (Node 18+).

```bash
node phase0/feasibility.mjs
node phase0/verify-employers.mjs
```

Each script prints a human-readable report and exits non-zero if the core
assertions fail, so it can also gate CI later.

## What it does NOT do
- It does **not** submit applications, store data, or use any API key.
- It only issues public, read-only GET/POST requests that the companies' own
  careers pages already make from every visitor's browser.
- Results are a **snapshot**; counts vary with real hiring activity.
