# Repository Guidelines

## Project Structure & Modules

This is a small Express application. `server.js` wires the API and serves the frontend; `routes/` contains product, order, customer, and report endpoints. Business logic lives in `lib/` (pricing, tax, inventory, orders, ledger, and reports). The browser UI is in `public/` (`index.html`, `js/`, and `css/`). `test/` contains Node.js built-in test suites for invoice, inventory, order history, and Khata behavior. `config.js` holds app defaults, `data/db.json` is the persistent JSON store, and `docs/architecture.svg` illustrates the design.

## Build, Run, and Test

- `npm install` installs the Express and body-parser dependencies.
- `npm start` runs the server at `http://localhost:3000` (or the port set by `PORT`).
- There is no build step. `npm test` runs the suite with Node's built-in test runner; run one file with `node --test test/invoice.test.js`.

For local changes, start the server and exercise the affected screen or API route in a browser or HTTP client. Keep any data changes in `data/db.json` intentional; the running app writes orders and other updates to this file.

## Coding Style & Naming

Use the existing CommonJS style (`require` and `module.exports`), `var` declarations, semicolons, and two-space indentation. Use lower camel case for functions and variables, and descriptive lowercase filenames such as `inventory.js` or `reports.js`. Keep route handlers focused on request validation and persistence, with reusable business rules in `lib/`. No formatter or linter is configured, so follow nearby code conventions.

## Testing Guidelines

Tests use Node's built-in `node:test` and live in `test/*.test.js`. Run all tests with `npm test` or a focused suite with `node --test test/inventory.test.js`. Use in-memory database objects for business logic tests; do not mutate `data/db.json` during automated tests. For endpoint or UI changes, also verify representative success and failure cases against a temporary data copy.

## Commits & Pull Requests

Recent commits use short, lowercase summaries (for example, `customer khata credit ledger and order cancellation`); no strict prefix convention is evident. Keep commit subjects concise and focused. PRs should explain the user-visible or business-logic change, list manual checks performed, link related issues when applicable, and include screenshots for UI changes. Call out any required data-file changes explicitly.

## Configuration & Data

Use `PORT` to select a local server port. Review `config.js` before changing shop, tax, inventory, or coupon defaults. Treat `data/db.json` as application data rather than a disposable fixture, and do not commit credentials or machine-specific settings.


Never push or pull provide the commands i will run
