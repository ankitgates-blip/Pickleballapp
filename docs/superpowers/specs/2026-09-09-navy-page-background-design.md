# Navy Page Background & Cream Cards

## Problem

The app's page background (`--background: #f8fafc`, a cool blue-white) never matched the rest of the visual identity — warm cream card borders (`#eee7db`), gold accents, and the header's warm-dusk skyline photo. The result: every page outside the header reads as a plain white/light document, disconnected from the navy-and-gold brand the header, bottom nav, and Tournaments list panel already establish. The organizer wants the page background synced to the app's own navy identity, across both the authenticated app and the public pages people reach via shared links.

## Decisions made during brainstorming

Explored 3 directions with mockups (full navy app-wide, a smaller warm-cream-only fix, and navy scoped to just the two browsing pages). Chose **full navy background, app-wide, including the public pages** (`/t/[id]`, `/p/[id]`) — the boldest option, deliberately.

For existing white cards (`cardClass`, `vibrantCardClass`, Settings' cards, `EmptyState`, etc.), chose **warm cream** over pure white or full navy panels — cream matches the app's own existing border tone (`#eee7db`) and gold accents, is nearly as cheap to build as pure white (only the card's own fill value changes, no input/text contrast rework), and avoids the harsh white-block-on-navy glare pure white would produce on long pages (the People profile page is ~850 lines). Matching every card to `TournamentCard`'s own navy panel treatment (the boldest, most unified option) was rejected as too large a lift: it would require a real contrast pass on every input, muted label, and focus state across all ~14 routes, not just a background swap.

**Scope discovered during brainstorming that changes the size of this work:** this is not a single CSS variable change. `headingClass` (`text-navy-deep`, used by all 11 of the app's page-level `<h1>` elements) and other page-direct content (not inside a card) currently assume a light page background. Once the page itself turns navy, anything using `text-navy-deep` (or similar dark tones) directly on the page — not inside a cream card — needs to flip to a light color, the same way `TournamentCard` already proves a navy element needs a visible border or a lighter tone to read against a navy ground rather than relying on background contrast alone. `ThreatBadge`, recently recolored to `#0c1830` for an unrelated fix, is a concrete case: it sits directly on the page (not inside a card) on the People profile header, so it would blend into the new navy page invisibly unless changed.

The public pages (`/t/[id]`, `/p/[id]`) get the same background/card color treatment, but this pass does **not** rebuild their separate header structure (a generic navy gradient today, not the branded photo header) — that's a distinct, larger audit item.

## Design

### New tokens (`app/globals.css`)

```css
--background: #0c1830;       /* was #f8fafc -- reuses navy-deep, the header's own
                                 darkest gradient stop, so the header flows into the
                                 page with no visible seam */
--color-card: #faf7f0;       /* new -- warm cream card fill, replacing bg-white on
                                 cardClass/vibrantCardClass and similar. Lighter than
                                 the existing #eee7db border, in the same warm family. */
--color-page-ink: #f8fafc;   /* new -- light text color for content sitting directly
                                 on the page (headings, standalone badges, loose text),
                                 as opposed to text inside a cream card, which keeps its
                                 existing dark colors unchanged. Matches the header
                                 wordmark's own established white text value. */
```

`--foreground` (default body text, currently `#0f172a`) is reassigned to the same value as `--color-page-ink` (`#f8fafc`) — anything that doesn't specify its own color now defaults to light, matching the new dark page. The dot-grid texture overlay on `body` (currently dark dots at 5% opacity, tuned for a light background) gets inverted to a light dot at a similar low opacity, so it stays a subtle texture instead of disappearing or turning into visible dark speckles.

### Card treatment (`app/components/ui.ts`)

- `cardClass`, `vibrantCardClass`: `bg-white` → `bg-card` (new token). Border stays `#eee7db` (already warm, no change needed).
- `actionCardClass`: already a warm cream-to-white gradient (`from-[#fdf6e8] to-white`) — the `to-white` end becomes `to-card` for full consistency; otherwise unchanged.
- `playerCardClass` (People list avatar tiles): already a navy gradient with a gold border — no change. Its gold border already makes it read clearly against a navy page, the same pattern `TournamentCard` uses.
- `outlineButtonClass` (white pill button): no change — a white button with a navy border/text reads as a normal light control against a dark page, a common and legible pattern (this is not "page chrome," it's an interactive control with its own explicit colors).
- `headingClass`: `text-navy-deep` → `text-page-ink`. All 11 usages are page-level `<h1>` elements sitting directly on the page (confirmed — none are inside a card), so this is a safe, complete flip with no split-context handling needed.
- `linkClass`, and any other page-direct text/badges/pills found during implementation: each gets checked for its actual context (on bare page vs. inside a cream card) and given `text-page-ink` (or another light-appropriate color) only where it sits directly on the page. Text inside a cream card keeps its current dark styling unchanged — cards are still light.

### Methodology for finding every affected spot

Given the scope (potentially touching most of the app's ~14 routes), the implementation plan will:
1. Apply the token/class changes above first (they're few, well-defined, and everything else builds on them).
2. Then go route by route, rendering each page mentally against the new tokens (or via a real screenshot where the route doesn't require auth) and searching for any text/badge/icon that (a) sits directly on the page background (not inside `cardClass`/`vibrantCardClass`/`actionCardClass`/`playerCardClass`) and (b) was relying on a dark color for contrast against the old light background. Each such spot gets an explicit before/after fix in the plan — no page is left unaudited, and no task defers a "TBD, fix during implementation" item.

## Testing

This is entirely presentational — no new unit tests. Verified via a temporary dev-preview route plus screenshots at each stage (matching this app's established convention for presentational changes), checked specifically for: heading legibility on every route, `ThreatBadge` legibility on the profile page, `EmptyState` legibility on every route that can render one, and that cream cards keep their existing internal text/input contrast unchanged (since cards themselves aren't getting a dark-mode pass, only the page around them is).

## Out of scope for this pass

- Rebuilding the public pages' header structure onto the branded photo header (separate audit item).
- Any change to card-internal colors, inputs, or button styles beyond the two explicitly listed above (`cardClass`/`vibrantCardClass`'s fill, `actionCardClass`'s gradient endpoint) — cards stay visually the same as today except for the fill-color swap.
- The earlier "how far should this go" exploration also touched on the `AlertBanner` info tone and other design-audit follow-ups; none of that is affected by this change.
