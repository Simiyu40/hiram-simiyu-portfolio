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
computed against the stated background at token creation time.

### Dark theme (default)

| Token | Value | Intended role | Verified contrast |
| --- | --- | --- | --- |
| `--color-bg` | `#07090D` | Page background | — |
| `--color-surface` | `#0F131A` | Cards, panels | — |
| `--color-surface-elevated` | `#171C26` | Raised panel / overlay | — |
| `--color-text` | `#F4EFE4` | Primary copy | 17.38:1 on `--color-bg`; 16.23:1 on `--color-surface` |
| `--color-text-secondary` | `#C7C0B2` | Secondary copy | 11.02:1 on `--color-bg` |
| `--color-text-muted` | `#B7B0A1` | Meta / helper copy | 8.63:1 on `--color-surface` |
| `--color-accent` | `#E6B45C` | Links, active emphasis | 10.48:1 on `--color-bg`; 9.79:1 on `--color-surface` |
| `--color-accent-ink` | `#07090D` | Text on accent fill | 10.48:1 on `--color-accent` |
| `--color-border` | `#606C82` | Control boundaries, dividers requiring 3:1 | 3.76:1 on `--color-bg`; 3.51:1 on `--color-surface`; 3.22:1 on `--color-surface-elevated` |
| `--color-focus` | `#E6B45C` | Focus ring | Non-text UI ≥3:1 on all dark surfaces |

Decorative dividers may use lower-contrast translucent ink only when they are
not required to identify a control, state, or boundary.

### Light theme (warm paper)

| Token | Value | Intended role | Verified contrast |
| --- | --- | --- | --- |
| `--color-bg` | `#F4EEE2` | Page background | — |
| `--color-surface` | `#FBF8F1` | Cards, panels | — |
| `--color-surface-elevated` | `#FFFFFF` | Raised panel / overlay | — |
| `--color-text` | `#1B1813` | Primary copy | 15.32:1 on `--color-bg`; 16.68:1 on `--color-surface` |
| `--color-text-secondary` | `#5B5448` | Secondary / muted copy | 7.05:1 on `--color-surface` |
| `--color-accent` | `#7A4A0C` | Links, active emphasis | 6.46:1 on `--color-bg`; 7.04:1 on `--color-surface` |
| `--color-accent-ink` | `#FFF9EE` | Text on accent fill | 7.12:1 on `--color-accent` |
| `--color-border` | `#756B5A` | Control boundaries, dividers requiring 3:1 | 4.54:1 on `--color-bg`; 4.94:1 on `--color-surface`; 5.24:1 on `#FFFFFF` |
| `--color-focus` | `#7A4A0C` | Focus ring | Non-text UI ≥3:1 on all light surfaces |
| `--color-action` | `#1B1813` | Primary button fill | — |
| `--color-action-ink` | `#FBF8F1` | Text on primary button | 16.68:1 |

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
  control (44 px target, state announced) is shown on `/` only when motion is
  active; it cancels scene rAF, reverts GSAP transforms, switches Lenis to
  native scrolling, and resets on navigation. GSAP and Lenis are isolated
  home-only progressive enhancements only.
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
