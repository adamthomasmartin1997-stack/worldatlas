# CLAUDE.md — Worldwise (geography & history knowledge site)

This file briefs Claude Code on the project. Read it at the start of every session and follow it unless I say otherwise in the chat.

## What we're building

**Working name: Worldwise.** (Check trademarks and domains before launch.)

An interactive knowledge atlas: part modern world atlas, part learning app. People come to **explore** (countries, maps, history), **understand** (clear facts, charts, timelines) and **test themselves** (quizzes and map games).

Long term it will cover:
- Country and place profiles
- Geography maps and historical maps
- Historical timelines
- Charts, statistics and country comparisons
- Interactive quizzes and games
- Later on: economics, politics, culture and science
- Possibly free and paid subscription tiers. Don't build any paywall logic until I ask for it.

**What makes it different: connected content.** Every page should lead somewhere else. For example: France → population chart → a historical event → the territories involved on a map → a quiz on European history. When you build a page, always ask what it should link to.

## Main navigation

`Countries` · `History` · `Geography` · `Culture` · `Politics` · `Science` · `Sport` · `Games` · `Data`

Agreed in December 2026: each subject is its own top-level tab (Explore was split up; old `/explore` links redirect). A subject tab has a hub page (`src/pages/Subject.tsx`) and theme pages at `/<subject>/<theme>`, and is built out towards History's depth one subject at a time. The world region map lives on Countries. Don't add further top-level tabs unless I agree. The nine tabs need about 1,000px, so phones and tablets (up to 1024px) use the menu button.

## Design direction

**Audience: teenagers.** The look is an **exercise book**: squared paper, biro-blue ink, a yellow highlighter and a teacher's red pen. It is quirky and classroom-like while staying trustworthy (real data, a source on every number). It should feel like a challenge to take on, not a textbook and not a generic AI/SaaS site. The chosen direction is **"A · Exercise book"** in the design canvas (it replaced "Atlas Green" in December 2026). Tokens live in `src/styles/tokens.css`.

### Design tokens (define once and reuse everywhere; never hard-code values in components)

| Token | Value | Use |
|---|---|---|
| `--page` | `#FBFAF4` | Page background (off-white paper) |
| `--paper-grid` / `--margin-line` | `#E3EAF3` / `#E9A3A3` | The 24px squared grid on the page; the red margin rule (wide screens only, always in the gutter, never across text) |
| `--surface` | `#FFFFFF` | Cards, inputs |
| `--ink` | `#1E2A5A` | Biro blue: text, the 2px outlines, the one button shadow |
| `--ink-muted` | `#3B4670` | Secondary text, captions, source notes |
| `--ocean` | `#4DA8DA` | Map sea / map panels |
| `--land-1` … `--land-5` | `#4FAE73` `#5DBB6E` `#6CC58C` `#8ED081` `#A6D96A` | Map land, one shade per continent; also tag fills |
| `--sun` | `#F5C518` | Pencil yellow, the main accent: primary buttons, active nav item, highlighted country |
| `--pen` | `#D7263D` | Red pen: handwritten notes, crosses, the TODAY stamp. Text and strokes only, never a fill |
| `--tick` | `#1F8A4C` | Ticks and right-answer strokes |
| `--coral` | `#F28C7E` | Fill for wrong answers |
| `--green` | `#3FB378` | Fill for correct answers and found countries |

- **Text on colour:** always `--ink` on `--sun`, `--coral`, `--green` and the land greens (white text on them fails contrast). `--pen` is only used as text or strokes on white or paper (4.7:1 or better).
- **Whole site is light.** Maps sit in `--ocean` panels. No dark page backgrounds.
- **Typography:** **Archivo** at weight 900 and width 125% for headlines and card titles (`--font-display`); **Atkinson Hyperlegible Next** for UI, body and data (`--font-sans`); **Kalam** (`--font-pen`, the `.pen` class) for short red-pen notes only: wrong-guess hints, "Did you know?", results. Never handwriting for body text or buttons. No serif, no uppercase eyebrow labels. Body text at least 16px, line length about 65–75 characters.
- **Outlines and shadows:** cards, inputs and controls are flat paper with a `2px solid var(--ink)` border and **no shadow**. The only shadow is the primary button's hard `3px 3px 0` (no blur); on press it shrinks and the button moves into it. Hover on other things is a `--tint-sun` fill.
- **Corners:** small and square-ish: 4px tags, 6px buttons, inputs, cards and map panels. Round pills only for small chips.
- **Rotated items:** red-pen notes and the TODAY stamp may be rotated 2–7°. At most 3–4 per screen; body content and buttons are never rotated.
- **Spacing:** 4px base scale (4, 8, 12, 16, 24, 32, 48, 64, 96).
- **Buttons:** one primary action (`--sun` fill, the one shadow) per section. Secondary is white with an ink outline and no shadow, or a text link.
- **Icons:** one consistent line-icon set (Lucide), 2–2.5px stroke. **No emoji as icons.**
- **Motion:** small hover and press effects (150–250ms). Animate only where it explains something, such as a map zoom or a country turning green when found.

### Maps and charts
- Large and readable, with clear legends, labels and **a source note on every chart**.
- Use real data only. A chart that doesn't show real data shouldn't exist.
- On mobile, charts must stay legible. Simplify them or let them scroll horizontally inside their own container; never let the page overflow.

### Avoid
- Generic AI/SaaS dashboard styling
- Gradients, glassmorphism, blurred or stacked shadows (the one hard sticker shadow is the only shadow)
- Dense walls of text (break into sections, facts, visuals)
- Decorative charts with no real data
- Fake statistics, fake user activity, placeholder testimonials, buttons that don't work
- Rebuilding the app when an incremental change will do

## Responsive and accessibility requirements
- Breakpoints: mobile < 640px, tablet 640–1024px, desktop > 1024px. Design for mobile from the start, because an app-like experience is the goal.
- Mobile uses single-column layouts and touch targets of at least 44px.
- WCAG AA contrast. Use `--sun`, `--coral`, `--green` and the land greens as fills with `--ink` text, never as text colours on light backgrounds.
- Full keyboard navigation, with visible focus states on every interactive element.
- Interactive maps need a non-map alternative (a list or search) for keyboard and screen-reader users.

## How to work

### Rules
- **Inspect before you rebuild.** Understand the existing framework, routes, components and data before changing anything.
- Keep all existing data, routes, functionality and database connections working.
- Don't replace real content with hard-coded demo content.
- Don't change the database schema or authentication just to improve styling.
- Work in **small, testable increments**. Finish one screen properly before starting the next.
- Fix the shared components (nav, buttons, cards, page layout) first, then reuse them rather than restyling each page separately.

### First session: audit only
1. Inspect the codebase, framework, routes, components and current pages.
2. Run the app and assess how it currently looks.
3. List the **five most important interface improvements, ranked by impact**.
4. Propose how to implement the design tokens above in this codebase (CSS variables, Tailwind theme, etc.).
5. Say which existing components can be reused and which need work.
6. **Stop and wait for my go-ahead** before implementing.

### Build order (one at a time, with me reviewing in the browser in between)
1. **Shared foundations:** tokens, typography, the nav, buttons, cards and the page layout.
2. **Homepage:** makes the purpose clear straight away. Includes a hero with search and a map, entry points into Explore / Countries / History / Games / Data, a today's-challenge block, and featured connected content.
3. **Country profile template, built on France:** an overview, key-facts strip, map, geography, a history timeline, population and economy charts, related places, and links to relevant quizzes.
4. **Quiz screen:** one map quiz (e.g. "Name every country in Europe") with progress, a timer, clear right and wrong feedback, and a results screen that links back into country pages.
5. Then mobile polish across all three screens.

**Polish these three screens (homepage, country page, quiz) before building new features.**

### Before finishing any task
- Run linting, type checks and tests, and fix anything that fails.
- Check the desktop and mobile layouts.
- Check for broken navigation, inaccessible controls and horizontal overflow.
- Summarise: the files changed, the design decisions you made, and any remaining issues or follow-ups.

## Quizzes and games
- Multiple-choice games take a difficulty (`?level=easy|medium|hard`, see `src/lib/difficulty.ts`). Easy: better-known countries, wrong answers from far away. Medium: any country, wrong answers from the same region. Hard: lesser-known countries, wrong answers that are close neighbours, just as obscure, or (for flags) share colours. "Well known" is ranked by Wikidata sitelinks and is never shown as a fact.
- Flags come from flag-icons (MIT), copied to `public/data/flags/<cca3>.svg` by `npm run data:build`.

## Reference
- Visual mockups: the current style is **"A · Exercise book"** in the comparison canvas (https://claude.ai/artifact/66d9QxzB3J61tazYMZharb), which also holds unused colour and font variants. The older canvas (https://claude.ai/artifact/Xa6pwUKooFR7TjaivgKExi) shows the retired Atlas Green style. The homepage headline is "Know the world better than your friends." Match the direction, not pixel-perfect.
- Inspiration: newworldatlas.com (an atlas plus thematic information) and Gapminder (data storytelling).
