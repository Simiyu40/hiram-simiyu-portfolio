# Design Tokens

Canonical design decisions for the Hiram Simiyu portfolio. Implementation in
Phase 2/3 consumes these tokens rather than introducing one-off color,
type, motion, or radius values. Tokens are intentionally conservative: calm,
editorial, high-contrast, and readable before decorative.

## Visual direction

- Default theme: **system-first** (`prefers-color-scheme`), with persisted manual
  override. **Obsidian / off-white** dark theme is the cinematic showcase
  (dark ink surfaces, warm off-white copy, restrained amber accent); light
  theme is equally verified and must never be presented as second-class.
- Light theme: **warm paper** — paper-toned background, dark ink copy, deep
  ochre accent.
- Expressive surfaces (frosted glass, gradients, 3D) are overlay-only and
  never carry essential copy without a solid, high-contrast fallback. Over the
  scene, all copy sits on an opaque token surface or a defined scrim token
  (`--color-scrim`, at least 88% `--color-bg` over the luminance-clamped
  scene), with worst-case contrast verified against the composite.
- Reading measure is capped at **`44rem`** for long-form prose.
- Numbers that change or are compared (counters, prices, dates, metrics) use
  `font-variant-numeric: tabular-nums`.

## Color tokens

Both themes must pass WCAG 2.2 AA for their intended role. Ratios below were
computed against the stated background at token creation time. The Phase 4
contrast pass (2026-12-19) raised foreground, accent, border, and focus
contrast while keeping both page backgrounds unchanged; the floors are
asserted in `tests/accessibility.spec.ts`.

### Dark theme (default)

| Token | Value | Intended role | Verified contrast |
| --- | --- | --- | --- |
| `--color-bg` | `#07090D` | Page background | — |
| `--color-surface` | `#0F131A` | Cards, panels | — |
| `--color-surface-elevated` | `#171C26` | Raised panel / overlay | — |
| `--color-text` | `#FFFDF7` | Primary copy | 19.59:1 on `--color-bg`; 18.30:1 on `--color-surface`; 16.78:1 on `--color-surface-elevated` |
| `--color-text-secondary` | `#E8E2D6` | Secondary copy | 15.45:1 on `--color-bg`; 14.43:1 on `--color-surface` |
| `--color-text-muted` | `#D6CFC1` | Meta / helper copy | 12.86:1 on `--color-bg`; 12.01:1 on `--color-surface`; 11.02:1 on `--color-surface-elevated` |
| `--color-accent` | `#F4CB7E` | Links, active emphasis | 12.99:1 on `--color-bg`; 12.13:1 on `--color-surface` |
| `--color-accent-ink` | `#07090D` | Text on accent fill | 12.99:1 on `--color-accent` |
| `--color-border` | `#9AA6BC` | Control boundaries, dividers requiring 3:1 | 8.12:1 on `--color-bg`; 7.58:1 on `--color-surface`; 6.95:1 on `--color-surface-elevated` |
| `--color-focus` | `#F4CB7E` | Focus ring | ≥11:1 on all dark surfaces (12.99 bg / 12.13 surface / 11.13 elevated) |
| `--color-action` | `#F4CB7E` | Primary button fill | — |
| `--color-action-ink` | `#07090D` | Text on primary button | 12.99:1 |

Decorative dividers may use lower-contrast translucent ink only when they are
not required to identify a control, state, or boundary.

### Light theme (warm paper)

| Token | Value | Intended role | Verified contrast |
| --- | --- | --- | --- |
| `--color-bg` | `#F4EEE2` | Page background | — |
| `--color-surface` | `#FBF8F1` | Cards, panels | — |
| `--color-surface-elevated` | `#FFFFFF` | Raised panel / overlay | — |
| `--color-text` | `#0F0C08` | Primary copy | 16.88:1 on `--color-bg`; 18.39:1 on `--color-surface`; 19.51:1 on `--color-surface-elevated` |
| `--color-text-secondary` | `#3A342B` | Secondary copy | 10.65:1 on `--color-bg`; 11.61:1 on `--color-surface` |
| `--color-text-muted` | `#453E33` | Meta / helper copy | 9.13:1 on `--color-bg`; 9.95:1 on `--color-surface`; 10.55:1 on `--color-surface-elevated` |
| `--color-accent` | `#5E3907` | Links, active emphasis | 8.80:1 on `--color-bg`; 9.59:1 on `--color-surface` |
| `--color-accent-ink` | `#FFF9EE` | Text on accent fill | 9.71:1 on `--color-accent` |
| `--color-border` | `#5F5546` | Control boundaries, dividers requiring 3:1 | 6.32:1 on `--color-bg`; 6.89:1 on `--color-surface`; 7.31:1 on `#FFFFFF` |
| `--color-focus` | `#5E3907` | Focus ring | ≥8:1 on all light surfaces (8.80 bg / 9.59 surface / 10.17 elevated) |
| `--color-action` | `#0F0C08` | Primary button fill | — |
| `--color-action-ink` | `#FBF8F1` | Text on primary button | 18.39:1 |

Status colors (success, warning, danger) must be defined with text labels or
icons in addition to hue and verified paired against both surface colors
before use. Do not add status colors in Phase 1.

### Theme selection

- Default to `prefers-color-scheme` for system preference.
- Any manual theme switch must persist a `data-theme="light" | "dark"`
  attribute on `<html>` and expose an accessible control name with current
  state; it must not rely on animation to communicate state.
- Every interactive surface must be checked in both themes before merge.

## Typography tokens

No external font request is required for the critical SSR shell. Use local
system stacks initially; any later self-hosted font must be subsetted,
preloaded only if it is the LCP element, and measured against the budgets in
`docs/perf-budgets.md`.

| Token | Stack | Intended role |
| --- | --- | --- |
| `--font-display` | `ui-serif, Georgia, "Times New Roman", serif` | Editorial headlines |
| `--font-sans` | `ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif` | Body, UI, navigation |
| `--font-mono` | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | Technical labels, code, metrics |

Type roles:

- `body`: `1rem` / `1.6`, sans, max inline measure `44rem`.
- `small`: `0.875rem` / `1.45`, sans, never below `0.75rem` for readable copy.
- `eyebrow`: `0.75rem` / `1.3`, mono or uppercase sans, tracking `0.08em`.
- `h3`: `clamp(1.25rem, 1.5vw + 1rem, 1.625rem)` / `1.25`.
- `h2`: `clamp(1.75rem, 2.5vw + 1rem, 2.5rem)` / `1.15`.
- `h1`: `clamp(2.25rem, 5vw + 0.5rem, 4.5rem)` / `1.05`.
- hero display: `clamp(3.25rem, 9vw, 8.5rem)`; chapter display:
  `clamp(2.5rem, 6vw, 5rem)`; masked/translated reveal blocks use
  `line-height ≥1.1` plus padding so descenders and focus rings never clip;
  headings use `overflow-wrap: anywhere` at narrow widths.
- display: reserved for the isolated spatial hero, must remain semantic
  text in the SSR document.
- Self-hosted OFL fonts (`src/app/fonts/`): Instrument Serif 400 for display
  and Space Grotesk 300–700 for sans via `next/font/local` with
  `display: "swap"`; system monospace remains. A font is preloaded only when
  it paints the LCP text element, and its bytes count against the critical
  shell. Fallback remains the system stacks above if font sourcing or the
  shell cap fails.

Minimum readable body size is `1rem` on mobile. Maintain one logical `h1` per
route and never skip heading levels to achieve a visual size.

## Spacing, layout, and shape

- Base spacing unit: `4px`; scale in `4px` increments (`4, 8, 12, 16, 24, 32,
  48, 64, 96`).
- Content gutters: `1rem` mobile minimum, `1.5rem` tablet, `2rem` desktop.
- Reading measure: `44rem`; wide grids may span viewport but align text blocks
  to the measure.
- Touch targets: **minimum `44px × 44px`** in both dimensions for every
  interactive control, including icon-only buttons, links in lists, and form
  controls.
- Focus indicator: `2px solid var(--color-focus)` with `2px` offset; never
  remove outline without an equivalent visible indicator. Focus must remain
  visible in forced-colors mode.
- Radii: `--radius-sm: 6px`, `--radius-md: 12px`, `--radius-lg: 20px`,
  `--radius-pill: 999px`. Use one radius family per component type.
- Elevation: prefer borders and contrast over heavy shadows. Frosted glass is
  limited to overlays (dialog, command palette, sticky header backdrop) with
  an opaque surface fallback and contrast-checked text.

## Motion tokens

- Micro-interaction durations: `150ms` (state), `240ms` (reveal). Narrative
  durations: `480ms` (below-fold chapter cue) and `900ms` (canvas fade-in /
  non-essential decorative only). No entrance animation or JS-hidden state on
  the SSR `h1`, hero copy, or CTAs (LCP protection).
- Easing: `cubic-bezier(0.22, 1, 0.36, 1)` for entrance/exit; avoid elastic or
  attention-seeking motion around reading content.
- Under `prefers-reduced-motion: reduce`: disable smooth scrolling, non-essential
  transforms, parallax, auto-advancing carousels, and 3D camera motion; live
  toggling disposes the scene and motion layer to the static poster without
  reload. State changes must remain instant and complete.
- An in-page keyboard-operable "Pause visual effects" / "Resume visual effects"
  control (44 px target, state announced) is shown when motion is active on the
  approved experience routes (`/` and the Phase 4 `/welcome` portrait); it
  cancels scene/portrait rAF, reverts GSAP transforms, switches Lenis to native
  scrolling, and resets on navigation. GSAP and Lenis are isolated home-only
  progressive enhancements only. Non-experience routes use static CSS art
  direction (the layered backdrop has no ambient loop).
- Native scrolling remains authoritative. Never hijack scroll position, pin
  document height, or require pointer velocity for content access.
- Animation frame loops must pause when hidden, off-screen, on the private
  chapter, or paused; clean up GSAP contexts, Lenis instances, observers, and
  listeners on unmount.
- Header remains non-sticky and opaque; any future sticky header requires
  updating `scroll-margin-top` to header height plus gap so focus is never
  obscured after an in-page navigation.

## Content and component usage rules

- Canonical identity and contact values come only from `src/data/contact.ts`.
- Counters and metrics render only when backed by an accurate SSR value from
  `src/data/` evidence; never show placeholder `0+`, `0★`, `0m` values.
- Simulated/live distinctions use explicit text labels, not color alone.
- External links distinguish third-party destinations and use
  `rel="noopener noreferrer"` when opening a new tab; do not open new tabs
  without need.
- All essential identity, project, case-study, and contact copy is semantic
  HTML rendered on the server.

## Verification requirements for Phase 2+

1. Contrast pairs checked for both themes, including hover/focus/active and
   disabled states.
2. Keyboard-only path through skip link, navigation, primary CTA, secondary
   contact action, and any modal/dialog.
3. Screen-reader pass verifying labels, heading order, and text-node separation
   in grid/flex labels.
4. `prefers-reduced-motion` pass verifying all content remains usable.
5. Playwright visual/accessibility checks plus manual review; automated axe
   results alone do not close the check.
