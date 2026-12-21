# Bug: page wider than the phone after using the menu

Objective: the page must keep the phone width; no blank strip after opening and closing the menu.
Branch: `fix/web-mobile-overflow` (from `main` a4e860a) · Runner: `pnpm test`, `pnpm test:e2e` (web/)

## Specs

- S1 User: "hay un bug, cuando despliego el menú y salgo se muestra así, se sale del contenedor principal y deja ese espacio en blanco que ves" (screenshot: page shifted left with a blank strip on the right).

## Tasks

- [x] T1 S1 — reproduce on an emulated phone, fix the map callout, real-phone regression e2e — inline — ebd4eed

## Log

- L1 (2026-12-20) User: "[Image #12] hay un bug, cuando despliego el menú y salgo se muestra así, se sale del contenedor principal y deja ese espacio en blanco que ves"
- L2 (2026-12-20) Reproduced with Playwright Pixel 7 (isMobile) on production: innerWidth 459 instead of 412 on "/" even before opening the menu; the menu only made the browser settle on the wider layout. Cause: the story map callout ("Ayacucho 1,613.3") was centered on the department and positioned in SVG user units as CSS px; before hydration the drawing uses the 640px fallback width, so it stuck out 47px. Earlier audits used a plain narrow window, where the layout viewport does not widen, so scrollWidth looked fine.
- L3 (2026-12-20) Fix: callout positioned in percentages of the drawing and anchored toward the inside near the edges (data-anchor start/center/end). Tests: unit (east department anchors "end", RED then GREEN); e2e real-phone.spec.ts with the Pixel 7 device (innerWidth equals the phone width on 6 pages; open/close menu by button and Escape leaves width and scrollX 0) RED then GREEN.
- L4 (2026-12-20) Checks: vitest 370; astro check 0 errors; eslint clean; e2e 144 passed, 18 project skips.
- L5 (2026-12-20) User: "Sí, hazlo". main fast-forwarded to 4f4870d and pushed; Vercel auto-deploy. Production on emulated Pixel 7: "/" innerWidth 412 with no element past the edge; after opening and closing the menu width 412 and scrollX 0.
