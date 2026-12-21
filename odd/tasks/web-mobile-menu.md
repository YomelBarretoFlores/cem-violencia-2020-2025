# Feature: phone menu for the site header

Objective: give small screens a collapsible menu instead of the always-visible navigation row.
Branch: `feat/web-mobile-menu` (from `main` e284170) · Runner: `pnpm test:e2e` (web/)

## Specs

- S1 User: "Lo veo igual. debe de ser responsivo, al parecer eso falta, no hay sidebar colapsable ni menú para dispositivos pequeños." (screenshot: header with title, Línea 100 and the four sections in a fixed row on a phone).

## Tasks

- [x] T1 S1 — header single row on phones with menu button; right sheet (native modal dialog) with sections, icons, descriptions, current page and Línea 100; inline nav from md — inline — 48eda55

## Log

- L1 (2026-12-20) User: "[Image #11] Lo veo igual. debe de ser responsivo, al parecer eso falta, no hay sidebar colapsable ni menú para dispositivos pequeños."
- L2 (2026-12-20) Acknowledged: the previous review only measured overflow, not the header pattern. e2e mobile-menu.spec.ts written first (4 RED on phone viewport). Native `<dialog>` + showModal: focus trap, Escape, inert page, focus returns to the button; backdrop click and close button close it; closes if the viewport grows to md. Found and fixed a pre-existing bug: "Panel" was never marked as current (static path "/explorar/" vs "/explorar"); test RED then GREEN. Nav tests route through a `sections()` helper that opens the menu on phones.
- L3 (2026-12-20) Checks: vitest 369; astro check 0 errors; eslint clean; e2e 130 passed, 18 project skips.
- L4 (2026-12-20) User: "sí, hazlo". main fast-forwarded to d358c2c and pushed; Vercel auto-deploy. Production smoke at 390 px on /explorar: menu opens, "Panel" marked current, Escape closes, header 57 px tall, 0 page errors.
