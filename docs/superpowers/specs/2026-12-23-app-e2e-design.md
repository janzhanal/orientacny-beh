# End-to-end tests for the app (web build) — design

Date: 2026-12-23. Status: draft for approval (owner's answers to the review questions included).

## Intent

The app has no end-to-end tests: only three Jest unit tests (`src/utils/*.test.ts`, `src/i18n/i18n.test.ts`).
The tests should catch two kinds of breakage:

1. **App regressions**, typically after syncing the fork with upstream (sokolpezinok/orientacny-beh).
2. **API changes that break the app**: members_api (OMembers/members_api) changes response shapes, permissions or behaviour.

Because of (2), the tests run against the real members_api, not against mocks.

## Goals

- A Playwright suite in this repo that drives the **web build** of the app in a phone-sized Chromium window
  against the **members_api e2e Docker stack** with seeded test data.
- One command runs everything locally: start the stack (if needed), seed the data, build and serve the app, run the tests, clean up.
- Repeatable: every run reseeds its own data, so it can run any number of times on the same stack.
- Coverage of the main member flows and a few role-specific screens (see "Flows").
- The core flows run against **two API generations**: the newest schema (club `e2e`) and the older one that production `members.eob.cz` runs (club `e2elegacy`, date-only deadlines). A break against the older API is a break in production.
- **Gaps the tests find are fixed in this work** (owner's decision), not marked and left. When a fix needs the API, it goes to members_api as its own PR from the fork (janzhanal/members_api → OMembers/members_api), and the app fix must keep working against an API without it (production is older).

## Non-goals

- CI. Local only for now. The runner is a plain script, so a GitHub workflow can be added later without restructuring.
- Real push delivery (Firebase/FCM) and the native Android shell (Capacitor plugins). They are not testable in a browser against the local stack.
- Visual/screenshot comparison.
- Testing members_api itself: it has its own e2e suite (`members_api/tests/e2e`).

## Anti-goals

- Flaky tests. A test that sometimes fails will be ignored and defeats the purpose. Wait on visible UI state or network responses, never on fixed sleeps.
- Coupling to the members_api e2e suite's data. The app suite must not depend on, or break, the fixtures of `members_api/tests/e2e` (ids 9001–9499), and the API suite must still pass after an app run.
- Hitting production. Nothing in the suite may talk to `members.eob.cz`.

## Constraints and facts the design relies on

- **App → other API**: `src/utils/api.ts:15` reads `VITE_API_SERVER`; without it the app uses `https://members.eob.cz/api/…`. The suite always sets it to the stack (`http://localhost:10200/api/debug/3`) and also blocks any request to `members.eob.cz` in Playwright, so a missing variable fails loudly instead of hitting production.
- **CORS**: members_api sends `Access-Control-Allow-Origin: *` (`members_api/index/routes.php`), so the app on another port can call it.
- **Shared accounts**: all e2e clubs share one users table and one accounts table (`tst_users`, `tst_accounts`); only race/entry tables differ (`tst_zavod`/`tst_zavxus` for `e2e`, `lgc_zavod`/`lgc_zavxus` for `e2elegacy`). Every `app_*` login works in every club.
- **Stack**: `members_api/docker-compose.e2e.yml` (project `members-api-e2e`), started with `MEMBERS_DIR=../members docker compose -f docker-compose.e2e.yml up -d --build --wait`. It needs checkouts of `members_api` and `members` next to this repo (`../members_api`, `../members`). Port `E2E_API_PORT`, default 10200. Clubs: `e2e` (current schema, finances and claims on, `typ0`/`push_defaults` columns, `$g_push_defaults_enabled = true`), `e2elegacy`, `e2enoflag`, `e2enofin` (finances off). Tables of club `e2e` use the `tst_` prefix.
- **Login**: `POST /{club}/system/login`; passwords are stored as `password_hash(md5($password))`. The club list on the login screen comes from `GET /clubs`.
- **Docker** runs through Colima on the developer's Mac. The runner checks that Docker answers and stops with a hint (`colima start`) if not; it does not start or stop Colima itself.

## Approaches considered

- **A. Playwright in the app repo against the real members_api e2e stack — chosen.** Catches both app regressions and API changes. Costs Docker, sibling checkouts of members_api and members, and a few minutes per run.
- B. Playwright with a mocked API (recorded JSON). Fast and simple, but recordings go stale as the API changes, so it cannot catch goal 2.
- C. Response-shape checks in members_api plus mocked UI tests in the app. Covers both goals, but means two suites in two repos and duplicated types that drift.

## Design

### Layout (in this repo)

```
e2e/
  run.sh                 # one-command local runner
  fixtures/seed.php      # test data, executed inside the API container
  playwright.config.ts
  helpers/               # login, navigation, API helpers for assertions
  tests/*.spec.ts
```

### Runner (`e2e/run.sh`)

1. Check Docker answers (`docker info`); otherwise exit with "start Colima: colima start".
2. Locate the sibling checkouts (`MEMBERS_API_DIR`, default `../members_api`; `MEMBERS_DIR`, default `../members`). Use them **as checked out** (so an API branch can be tested against the app). Print the branch and commit of both, and warn (do not stop) when members_api's `HEAD` is not the latest `upstream/main` after a `git fetch upstream` (fetch failure → warn and continue).
3. If the stack is not running, start it (`up -d --build --wait`) and remember that this run started it.
4. Seed: `docker compose … exec -T api php < e2e/fixtures/seed.php`.
5. Build the app with `VITE_API_SERVER=http://localhost:${E2E_API_PORT:-10200}/api/debug/3` and `VITE_PWA=1` (as the Coolify image), without Firebase settings, and serve it with `vite preview` on a fixed port. Building (not `vite dev`) tests close to what is deployed. The nginx Content-Security-Policy of the Coolify image (`web/security-headers.conf`) is not tested: it only allows `members.eob.cz` and would block the local stack.
6. Run Playwright; pass extra arguments through (for example a single spec or `--headed`).
7. If the runner started the stack, stop it (`down -v`); if it was already running, leave it running. Exit with Playwright's exit code.

### Test data (`e2e/fixtures/seed.php`)

- Runs in the API container with the same DB environment as the API suite (`E2E_DB_HOST`, `E2E_DB_USER`, `E2E_DB_PASSWORD`, `E2E_DB_NAME`).
- Uses its own id ranges, disjoint from the API suite: users/accounts **9601–9619**, races **9701–9749**, payments **9801–9849**. It first deletes everything in those ranges (entries, mailinfo, tokens, claims, payments, races, accounts, users), then inserts fresh rows. Logins are prefixed `app_` with one shared password.
- Users (shared by all clubs, see constraints): `app_member` (plain member), `app_manager` (big manager), `app_fin` (finance), `app_other` (plain member without an account login, used as "another member" with payments).
- Club `e2e` (tables `tst_*`) and club `e2elegacy` (tables `lgc_*`) both get the race set below, with the legacy club's deadlines stored the legacy way (local midnight, as `members_api/tests/e2e/race.php` does for `lgc_zavod`). Club `e2enofin` uses the same `tst_*` races; only its config differs (finances off).
- Race dates and deadlines are relative to the time of seeding (Prague time), like the API suite, so tests never expire:
  - an open race with two categories and an open deadline,
  - a race whose deadline has expired,
  - a cancelled race,
  - a training (`typ0` T) and a camp (`typ0` S), so the event-type data is exercised.
- `app_member` gets one existing entry and a few payments (one with a note), so the lists and details have content.

### Flows (first set)

Each is one or more specs; all run as the phone-sized "Pixel" device profile in Chromium. Flows 1–4 run once per club `e2e` and `e2elegacy` (two Playwright projects); the rest run on `e2e` unless stated.

1. **Login / logout**: choose club `e2e` in the club list, log in as `app_member`, land on the race list; log out; a wrong password shows the error.
2. **Races**: the list shows the seeded races; the detail of the open race shows dates, deadline and categories; the expired race and the cancelled race are shown as such and do not offer sign-up.
3. **Sign-up**: sign up to the open race with a category, change the category, sign out. After each step the UI shows the new state, and the state is also confirmed through the API (a helper calls the stack directly with the member's token), so a UI that only pretends to save fails.
4. **Notification settings**: the page loads; on `e2e` the event-type section is present (the API sends `race_event_types`), on `e2elegacy` it is absent; change a few switches and checkboxes, save, reload, and the values persist (checked in the UI and via `GET /user/notify`). As `app_fin` the "member in minus" switch is shown and enabled; as `app_member` it is not shown. (The app has no other finance-only screens.)
5. **Finances**: as `app_member`, the list shows the seeded payments and a payment detail opens. On club `e2enofin` the finances tab is not shown. **This is a known gap today**: the tab is always rendered (`src/components/Tabs.tsx`) and the API does not tell the app that finances are off. It is fixed in this work: members_api reports whether finances are enabled in a response the app already loads after login (builder picks the response; `/user/policies` is the natural place), and the app hides the tab when the flag is explicitly false and shows it when the flag is missing (older API).
6. **Users (manager)**: as `app_manager`, the users list opens and another member's detail opens; the member's own profile page opens and an edit is saved and persists.
7. **Push toggle**: the web build has no Firebase settings in the test build, so turning on "receive on this device" shows the "not configured" message and the toggle goes back off. This is the only push behaviour tested.

### Assertions and selectors

- Prefer roles and visible texts (Czech UI, default locale). Where texts are ambiguous or change often, add `data-testid` attributes to the app; keep such additions minimal.
- Network: block `members.eob.cz`; fail the test on any uncaught page error.

### Dependencies

- `@playwright/test` as a dev dependency (pnpm), pinned to an exact version, plus its Chromium browser (`playwright install chromium`). Official package from Microsoft; to be confirmed with the owner before installing.
- No other new dependencies.

### Documentation

- A short "E2E tests" section in `README.md`: prerequisites (Docker/Colima, sibling checkouts), the one command, how to run one spec headed.

## Calls made by the designer (owner may override)

- `app_fin` checks only the finance-only switch in notification settings; the app has no other finance-only screens.
- The test build uses `VITE_PWA=1` like the deployed image; the nginx CSP is not tested.
- members_api checkout is used as is; a warning, not a stop, when it is not the latest `upstream/main`.
- Gaps found while writing the specs, beyond the finances tab, are fixed the same way (app fix here, API fix as its own members_api PR, app stays compatible with the older API). If a fix turns out large, stop and ask before doing it.

## Left to the builder

- Exact Playwright configuration (timeouts, retries = 0 locally, trace on failure).
- Port for `vite preview`, as long as it is fixed and overridable.
- Exact helper structure, spec file split and naming.
- Which `data-testid`s are needed, decided while writing the specs.
