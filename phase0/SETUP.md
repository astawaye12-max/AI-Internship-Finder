# Phase 0 — Secure Credential Setup (Kiro Web sandbox)

This guide shows how to configure **Adzuna** and **JSearch** credentials for the
comparison script **without exposing them in GitHub or frontend code**.

## 1. Where to get the credentials

| Provider | Register | Credential(s) |
|---|---|---|
| **Adzuna** | https://developer.adzuna.com/ → Sign Up → https://developer.adzuna.com/admin/access_details | `app_id` + `app_key` |
| **JSearch** | https://rapidapi.com/ (Sign Up) → https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch → **Subscribe → Basic (Free)** | `X-RapidAPI-Key` |

While on the Adzuna dashboard, note your **monthly call limit**. On the JSearch
page, note the **free plan's monthly request quota**. We record these in
`design.md §1.2a` as the authoritative (confirmed) figures.

## 2. Configure credentials in the sandbox (secure)

The script reads credentials from **environment variables only**. Two options:

### Option A — a git-ignored `.env` file (recommended)
1. In the workspace root (`/projects/sandbox/AI-Internship-Finder/`), copy the example:
   ```bash
   cp .env.example .env
   ```
2. Open `.env` and fill in these lines (leave the rest as-is):
   ```
   ENABLE_ADZUNA=true
   ADZUNA_APP_ID=your_app_id
   ADZUNA_APP_KEY=your_app_key
   ADZUNA_COUNTRY=us

   ENABLE_JSEARCH=true
   JSEARCH_RAPIDAPI_KEY=your_rapidapi_key
   ```
3. `.env` is already in `.gitignore`, so it is **never committed**. Verify:
   ```bash
   git check-ignore .env        # should print ".env"
   git status --short           # .env must NOT appear
   ```

### Option B — shell environment variables (nothing written to disk)
```bash
export ADZUNA_APP_ID=your_app_id
export ADZUNA_APP_KEY=your_app_key
export JSEARCH_RAPIDAPI_KEY=your_rapidapi_key
node phase0/compare-providers.mjs --run
```

> 🔒 **Do not paste keys into the chat.** Put them in `.env` or export them
> yourself. The script never prints key values — only whether each is "set".
> Keys stay server-side; the React frontend never reads them (acceptance test AT-10).

## 3. Network allowlist (Kiro Web sandbox)

The sandbox routes outbound traffic through an egress proxy. As of the last check:

| Host | Needed for | Status |
|---|---|---|
| `api.adzuna.com` | Adzuna | ✅ reachable |
| `jsearch.p.rapidapi.com` | JSearch calls | ❌ **blocked — please allowlist** |
| `rapidapi.com` | JSearch signup/playground | ❌ **blocked — please allowlist** |

To run the **JSearch** side of the comparison from the sandbox, allowlist
`jsearch.p.rapidapi.com` (and `rapidapi.com` if you sign up from here). Adzuna can
be tested immediately.

## 4. Run the comparison

```bash
# 1) Safe dry run first — shows the plan + credential presence, makes ZERO calls:
node phase0/compare-providers.mjs

# 2) Real run (uses a little free-tier quota: 4 calls per provider):
node phase0/compare-providers.mjs --run

# Only one provider (e.g., if JSearch isn't allowlisted yet):
node phase0/compare-providers.mjs --run --only=adzuna
```

## 5. Quota safety

- **Dry run by default** — you must add `--run` to spend any quota.
- **At most 8 calls per full run** (4 queries × 2 providers), 1 page each.
- No retries/loops that could burn quota; each query is a single request.
- Start with `--only=adzuna` if JSearch isn't allowlisted, so no call is wasted.
