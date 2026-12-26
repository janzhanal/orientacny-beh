# Orientačný beh

Aplikácia na zjednodušenie prihlasovania na preteky zo stránky:
https://members.eob.cz/

## Gallery

<img src="./images/1_list.png" width="30%"></img> <img src="./images/2_detail.png" width="30%"></img> <img src="./images/3_notify.png" width="30%"></img>

## Installation

```sh
git clone https://github.com/sokolpezinok/orientacny-beh
cd orientacny-beh
pnpm i
```

## Build

No need, we have CI/CD now!

```sh
# run tests
pnpm tsc --noEmit
pnpm run lint
pnpm run jest

# set env variables
export ANDROID_VERSION_CODE=123
export VITE_APP_VERSION="1.2.3"

# build the app
pnpm run android:build-release

# sign AAB and APK with apksigner and jarsigner
```

## Dependencies not imported in the code

They look unused, but do not remove them:

- `@capacitor/app` passes the Android back button to Ionic
- `@capacitor/android` is the native project's library (see `android/capacitor.settings.gradle`)
- `react-router` is a peer dependency of `@ionic/react-router`

## PNPM Commands

**Starts the Vite development server.**

```sh
pnpm run dev
```

Run this in separate terminal for live android preview:

```sh
pnpm run android:live
```

**Builds the production version using Vite.**

```sh
pnpm run build
```

**Previews the production build locally.**

```sh
pnpm run preview
```

**Builds the project and outputs in `dist/`**

```sh
pnpm run build
```

**Builds APK and AAB files in `dist/`**

```sh
pnpm run android:build-release
```

**Syncs Capacitor and opens the Android project in Android Studio.**

```sh
pnpm run android:open
```

**Cleans android cache**

```sh
pnpm run android:clean
```

## Tests & Linting

**Runs tests**

```sh
pnpm run test
```

**Runs eslint**

```sh
pnpm run lint
```

## E2E tests

Playwright tests run the production build of the app (Pixel 7 emulation) against a local
[members_api](https://github.com/OMembers/members_api) e2e stack. Nothing runs on the host except
Docker: install, build and tests happen in the Playwright container. The build goes to `e2e/dist`
(your `dist/` is untouched). Production cannot be reached: the container resolves `members.eob.cz`
to 127.0.0.1 (`--add-host`, covers the page and Node), service workers are blocked in the tests, and
the suite additionally aborts and fails on any page request to that host.

Two projects run: `e2e` (current club data and API) and `e2elegacy` (legacy club data plus an older
API response shape, simulated: the real responses without `entry_deadlines` and `finances_enabled`).

**Prerequisites**

- Docker running (e.g. `colima start`; the script never starts or stops it)
- checkouts `../members_api` and `../members` next to this repo (override with `MEMBERS_API_DIR` and `MEMBERS_DIR`)

**Run everything**

```sh
bash e2e/run.sh
```

**Run one spec** (extra arguments go to `playwright test`)

```sh
bash e2e/run.sh e2e/tests/login.spec.ts
bash e2e/run.sh e2e/tests/races.spec.ts --project=e2e
```

**Stack lifecycle.** If the members_api stack (compose project `members-api-e2e`) is not running,
`run.sh` starts it and removes it (`down -v`) on exit, also on failure. If it is already running,
it is reused and left running; fixtures are re-seeded on every run, so repeated runs are fine.
`E2E_API_PORT` (default 10200) is only members_api's compose setting for the API's host port; the app tests reach the API over the Docker network and ignore it.

**Failed tests.** Traces are kept in `e2e/test-results/` (HTML report in `e2e/playwright-report/`).
The host has no Node, so there is no local viewer: open `e2e/test-results/<test>/trace.zip` at
[trace.playwright.dev](https://trace.playwright.dev).

**Good to know**

- `run.sh` prints the branch and commit of `../members_api` and `../members`. It warns (does not stop)
  when members_api `HEAD` differs from `upstream/main`, or when the fetch fails: the suite tests
  against whatever is checked out, so check which members_api branch and commit the run printed.
- The finances-off test is skipped against an API without `finances_enabled` in `/user/policies`
  (the app keeps working there, only the tab cannot be hidden); `e2elegacy` checks that the tab stays
  when the field is missing.
- Type-check the e2e code in the container: `pnpm exec tsc -p e2e/tsconfig.json --noEmit`.
- `E2E_NO_API_SERVER=1 bash e2e/run.sh` builds without `VITE_API_SERVER`; it must fail on the
  production guard. Debug switch only.

## Extensions & Environment

We use [VS Code](https://code.visualstudio.com/) with following extensions:

- [Prettier - Code formatter](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)
- [Tailwind CSS IntelliSense](https://marketplace.visualstudio.com/items?itemName=bradlc.vscode-tailwindcss)
- [Code Spell Checker](https://marketplace.visualstudio.com/items?itemName=streetsidesoftware.code-spell-checker)
  - [Slovak - Code Spell Checker](https://marketplace.visualstudio.com/items?itemName=streetsidesoftware.code-spell-checker-slovak)
  - [Czech - Code Spell Checker](https://marketplace.visualstudio.com/items?itemName=streetsidesoftware.code-spell-checker-czech)

## Licencia

This project is licensed under the MIT License - see the [LICENSE](./LICENSE) file for details.
