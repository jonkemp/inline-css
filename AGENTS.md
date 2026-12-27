# Working on inline-css

Work from the npm workspace root. The async API in `index.js` validates options before calling `lib/inlineContent.js`. Check the relevant package under `packages/` when changing stylesheet discovery, loading or parsing.

Edit shared helpers in `internal/`. The build script copies them into each consumer's `lib/internal/`. Check `scripts/build-internals.js` for the consumer list. Keep resource policy checks consistent across consumers.

## Verification

Use Node 24 and `npm ci`. Install the browser with `npx playwright install chromium --only-shell` before running the suite.

- Run `npm run lint` and `npm test`. The pretest hook rebuilds the internal helpers.
- Run `npm run build` first if invoking Mocha directly. Include browser coverage when changing CSS precedence or media rules.
- Review `CONTRIBUTING.md` and the release checks in `.github/workflows/main.yml` for package changes.

## Coverage

Run `npm run coverage:gate` on Node 24 to collect the suite once and check
both line thresholds. Run `npm run test:coverage-gate` after policy edits.
Review missed lines in `coverage/gate.json`. See [Coverage](README.md#coverage)
for the measured floor and source inventory.
