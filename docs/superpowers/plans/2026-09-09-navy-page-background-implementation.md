# Navy Page Background & Cream Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the app's page background from a cool blue-white (`#f8fafc`) to navy (matching the header's own darkest tone), swap every white card to a warm cream fill, and fix every piece of text/badge/component that sits directly on the page (not inside a card) so it stays legible against the new dark background — across the entire authenticated app, the error page, and both public pages.

**Architecture:** A small set of new/changed design tokens (`globals.css`, `ui.ts`) automatically re-colors the overwhelming majority of the app (every card, every page-level `<h1>`). On top of that, this plan makes a verified, per-file list of every remaining piece of content that sits directly on the page background rather than inside a card — found by reading each route's actual JSX structure, not by guessing from class names alone (the audit for this plan discovered that visually-identical class strings like `text-lg font-bold text-slate-900` are sometimes card-internal and sometimes page-direct, depending on the file, so this was checked file-by-file rather than assumed).

**Tech Stack:** Next.js App Router (React Server Components), Tailwind CSS v4 (`@theme inline` token system), TypeScript.

## Global Constraints

- No page's actual layout, spacing, or content changes — this plan only changes colors (background fills and text colors) needed for legibility against the new navy page background.
- Every color change must reuse an existing token where one already fits the exact use case (e.g., `ON_NAVY_MUTED` from `leaderboardPalette.ts` for muted text on navy, rather than inventing a new muted-gray value) — new tokens are introduced only where no existing one fits.
- Anything already self-contained (its own explicit background regardless of page context — `AlertBanner`, pill badges with their own `bg-*`, `PlayerStatsCard`/`ChampionCard`/`ScheduleCard`'s own SVG backgrounds, `outlineButtonClass`, `playerCardClass`) is explicitly verified as needing NO change in this plan, not silently skipped — each such case is called out in its task with the reasoning already confirmed during planning.
- Must pass `npx tsc --noEmit` and the existing `npx vitest run` suite (437 tests) with no regressions throughout.
- Never `git add -A` or `git add .` — this repo has ~28 unrelated pre-existing untracked files that must never enter a commit. Stage only the exact files each task names.
- Verify presentational changes via a temporary `apps/organizer-web/app/dev-preview-<name>/page.tsx` route where the touched component/page doesn't require auth (most components in this plan take props directly and don't fetch data, so this is possible for nearly every task); where a route requires `requireOrganizer()` and can't be previewed this way (Tasks 9-14, the route pages themselves), verify via careful reading of the final diff against this plan's exact before/after code, and flag it in the task report the same way prior sessions have handled this exact constraint.

---

### Task 1: Global tokens — `globals.css`, `ui.ts`, and `layout.tsx`

**Files:**
- Modify: `apps/organizer-web/app/globals.css`
- Modify: `apps/organizer-web/app/components/ui.ts`
- Modify: `apps/organizer-web/app/layout.tsx`

**Interfaces:**
- Produces: new CSS custom properties `--color-card` (`#faf7f0`), `--color-page-ink` (`#f8fafc`), `--color-page-ink-muted` (`#8ea6c8`, matching `ON_NAVY_MUTED` in `leaderboardPalette.ts`) — usable as Tailwind utilities `bg-card`, `text-page-ink`, `text-page-ink-muted` via the existing `@theme inline` mechanism. `--background` becomes `#0c1830`; `--foreground` becomes `#f8fafc`.
- Consumed by: every later task in this plan.

**A foundational gap caught during this plan's own self-review, before any task executed:** `app/layout.tsx`'s root `<body>` tag carries its own explicit `bg-slate-50 text-slate-900` Tailwind classes. A class selector (`.bg-slate-50 { background-color: ... }`, specificity 0,1,0) beats a plain element selector (`body { background-color: var(--background) }` in `globals.css`, specificity 0,0,1) in the CSS cascade regardless of source order — so without removing this, `globals.css`'s `--background` change would be silently overridden everywhere, and this entire plan would produce no visible effect. Fixed as Step 3 below, before any other task builds on top of it.

- [ ] **Step 1: Update `globals.css`**

Find:
```css
:root {
  --background: #f8fafc;
  --foreground: #0f172a;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(--font-geist-sans);
  --font-heading: var(--font-oswald);
  --color-navy-deep: #0c1830;
  --color-navy-mid: #16294e;
  --color-navy-light: #1c3560;
  --color-navy-tint: #eef1f7;
  --color-gold: #a8874f;
  --color-brand-orange: #bf5919;
  --color-brand-orange-deep: #b6462a;
  --color-gold-bright: #d6af36;
  --color-gold-highlight: #fde68a;
  --color-silver: #a7a7ad;
  --color-silver-light: #d7d7d7;
  --color-bronze: #a77044;
  --color-bronze-dark: #824a02;
  --color-win: #0f766e;
  --color-loss: #9f1239;
  --color-ball: #d9e021;
  --color-muted: #64748b;
}

body {
  background-color: var(--background);
  background-image: radial-gradient(circle, rgba(15, 23, 42, 0.05) 1px, transparent 1px);
  background-size: 18px 18px;
  color: var(--foreground);
}
```
replace with:
```css
:root {
  /* Navy page background -- matches the header's own darkest gradient stop
     (rgba(12,24,48,0.9) over the skyline photo) so the header flows into the
     page with no visible seam. See docs/superpowers/specs/2026-09-09-navy-page-background-design.md */
  --background: #0c1830;
  --foreground: #f8fafc;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(--font-geist-sans);
  --font-heading: var(--font-oswald);
  --color-navy-deep: #0c1830;
  --color-navy-mid: #16294e;
  --color-navy-light: #1c3560;
  --color-navy-tint: #eef1f7;
  --color-gold: #a8874f;
  --color-brand-orange: #bf5919;
  --color-brand-orange-deep: #b6462a;
  --color-gold-bright: #d6af36;
  --color-gold-highlight: #fde68a;
  --color-silver: #a7a7ad;
  --color-silver-light: #d7d7d7;
  --color-bronze: #a77044;
  --color-bronze-dark: #824a02;
  --color-win: #0f766e;
  --color-loss: #9f1239;
  --color-ball: #d9e021;
  --color-muted: #64748b;
  /* Warm cream card fill -- replaces bg-white on cardClass/vibrantCardClass.
     Lighter than the existing #eee7db card border, same warm family. */
  --color-card: #faf7f0;
  /* Light text for content sitting directly on the page (not inside a cream
     card) -- headings, standalone badges, loose paragraphs. Matches the
     header wordmark's own established white text value. */
  --color-page-ink: #f8fafc;
  /* De-emphasized light text for the same page-direct contexts, where the
     original color was already a muted gray (text-muted, text-slate-500)
     rather than a strong heading color. Same value as ON_NAVY_MUTED in
     app/components/leaderboardPalette.ts -- reused, not reinvented, since
     that's this app's existing "muted text on navy" convention. */
  --color-page-ink-muted: #8ea6c8;
}

body {
  background-color: var(--background);
  background-image: radial-gradient(circle, rgba(248, 250, 252, 0.06) 1px, transparent 1px);
  background-size: 18px 18px;
  color: var(--foreground);
}
```
(The dot-grid texture flips from dark dots at 5% opacity — tuned for the old light background — to light dots at 6% opacity, so it stays a subtle texture on the new dark background instead of vanishing or reading as visible dark speckles.)

- [ ] **Step 2: Update `ui.ts`**

Find:
```ts
export const cardClass = 'bg-white rounded-2xl shadow-sm border border-[#eee7db] p-6';

// For cards whose entire purpose is a single action the organizer needs to take
// (generate/skip a round, add a match) — a warm gold-tinted card that stands apart
// from the plain white read-only cards (match lists, standings) around it.
export const actionCardClass =
  'bg-gradient-to-br from-[#fdf6e8] to-white rounded-2xl shadow-[0_4px_14px_rgba(168,135,79,0.18)] border-2 border-gold/50 p-6';

export const vibrantCardClass =
  'bg-white rounded-2xl p-4 border border-[#eee7db] shadow-[0_10px_25px_rgba(12,24,48,0.12)] relative overflow-hidden';
```
replace with:
```ts
export const cardClass = 'bg-card rounded-2xl shadow-sm border border-[#eee7db] p-6';

// For cards whose entire purpose is a single action the organizer needs to take
// (generate/skip a round, add a match) — a warm gold-tinted card that stands apart
// from the plain read-only cards (match lists, standings) around it.
export const actionCardClass =
  'bg-gradient-to-br from-[#fdf6e8] to-card rounded-2xl shadow-[0_4px_14px_rgba(168,135,79,0.18)] border-2 border-gold/50 p-6';

export const vibrantCardClass =
  'bg-card rounded-2xl p-4 border border-[#eee7db] shadow-[0_10px_25px_rgba(12,24,48,0.12)] relative overflow-hidden';
```

Find:
```ts
export const headingClass = 'font-heading font-bold text-navy-deep';
```
replace with:
```ts
// Page-level h1 color -- every usage of this class sits directly on the page
// background (verified during planning: all 11 usages across the app), not
// inside a card, so it needs the light page-ink color, not a dark one.
export const headingClass = 'font-heading font-bold text-page-ink';
```

- [ ] **Step 3: Update `layout.tsx` — remove the `<body>` classes that override the new background**

Find:
```tsx
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
```
replace with:
```tsx
      <body className="min-h-full flex flex-col">
```
(`globals.css`'s `body { background-color: var(--background); color: var(--foreground); }` rule already sets both, via the tokens Step 1 just updated. The `bg-slate-50 text-slate-900` classes were duplicating and — because a class selector beats a plain element selector in CSS specificity — silently overriding that rule. Removing them lets the token-driven rule apply everywhere, which is the entire point of this task.)

- [ ] **Step 4: Run tsc and the test suite**

```bash
cd apps/organizer-web && npx tsc --noEmit && npx vitest run
```
Expected: no type errors, 437/437 tests passing.

- [ ] **Step 5: Visual verification**

Create `apps/organizer-web/app/dev-preview-tokens/page.tsx`:
```tsx
import { cardClass, actionCardClass, vibrantCardClass, headingClass, primaryButtonClass } from '@/app/components/ui';

export default function DevPreviewTokens() {
  return (
    <div className="max-w-xl mx-auto p-8 space-y-6">
      <h1 className={`text-2xl ${headingClass}`}>Player Profiles</h1>
      <div className={cardClass}>
        <h2 className="text-lg font-bold text-slate-900 mb-2">Card-internal heading</h2>
        <p className="text-sm text-slate-600">Card-internal text stays dark, unchanged.</p>
        <button className={primaryButtonClass}>Save</button>
      </div>
      <div className={actionCardClass}>
        <p className="text-slate-600">Action card message.</p>
      </div>
      <div className={vibrantCardClass}>
        <p className="text-slate-600">Vibrant card content.</p>
      </div>
    </div>
  );
}
```
Use `preview_start` (`{name: "organizer-web"}`), navigate to `/dev-preview-tokens`, screenshot. Confirm: page background is navy, the "Player Profiles" h1 is light and legible, all three cards are a warm cream (not white, not navy), card-internal text stays dark and legible against the cream. Delete the temp route and confirm no trace:
```bash
rm -rf apps/organizer-web/app/dev-preview-tokens
git status --short apps/organizer-web/app/dev-preview-tokens
```

- [ ] **Step 6: Commit**

```bash
git add apps/organizer-web/app/globals.css apps/organizer-web/app/components/ui.ts apps/organizer-web/app/layout.tsx
git commit -m "feat: navy page background and cream card tokens"
```

---

### Task 2: Shared page-direct components — `EmptyState`, `TournamentNav`, `ShareHint`, `ThreatBadge`, `OrganizerShell`'s context strip

**Files:**
- Modify: `apps/organizer-web/app/components/EmptyState.tsx`
- Modify: `apps/organizer-web/app/components/TournamentNav.tsx`
- Modify: `apps/organizer-web/app/components/ShareHint.tsx`
- Modify: `apps/organizer-web/app/components/ThreatBadge.tsx`
- Modify: `apps/organizer-web/app/components/OrganizerShell.tsx` (the header context strip's text colors)
- Modify: `apps/organizer-web/app/locations/page.tsx` (one `EmptyState` call site needs the new `tone` prop)

**Interfaces:**
- Produces: `EmptyState` gains an optional prop `tone?: 'light' | 'dark'` (default `'light'` — the existing dark-text behavior, correct for its two card-wrapped usages in `people/page.tsx` and `tournaments/page.tsx`). `tone="dark"` is for `locations/page.tsx`'s per-venue leaderboard card, which has its own explicit `background: NAVY_DEEP` style — this usage already needed light text before this plan (a pre-existing, unrelated-to-this-plan minor bug, fixed here since it's now a one-line addition once the prop exists).
- Consumes (Task 1): `text-page-ink`, `text-page-ink-muted`.

**A gap caught during this plan's own self-review:** `OrganizerShell.tsx`'s header context strip (added in the immediately preceding "Consistency Cleanup" batch, before this plan existed) deliberately used dark navy text — `text-navy-deep`/`text-muted` — specifically because it sits in normal document flow directly on the page background, which was light at the time it was built. This plan's Task 1 changes that same page background to navy, which would make that text invisible the moment Task 1 lands, undoing legibility work from days earlier. This is fixed here in Task 2 alongside the other page-direct shared chrome, not left for someone to discover later.

**Depends on:** Task 1 (uses `text-page-ink`/`text-page-ink-muted`).

- [ ] **Step 1: `EmptyState.tsx`**

Find:
```tsx
export default function EmptyState({
  icon,
  cta,
  children,
}: {
  icon: React.ReactNode;
  cta?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center gap-3 py-4">
      <div className="w-12 h-12 rounded-full bg-[#f4f1ea] text-navy-mid/50 flex items-center justify-center">
        {icon}
      </div>
      <p className="text-slate-500 text-sm max-w-xs">{children}</p>
      {cta}
    </div>
  );
}
```
replace with:
```tsx
export default function EmptyState({
  icon,
  cta,
  tone = 'light',
  children,
}: {
  icon: React.ReactNode;
  cta?: React.ReactNode;
  // 'light' = this EmptyState sits inside a cream/white card (the default,
  // correct for every usage except locations/page.tsx's per-venue leaderboard
  // card, which has its own explicit navy background).
  tone?: 'light' | 'dark';
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center gap-3 py-4">
      <div className="w-12 h-12 rounded-full bg-[#f4f1ea] text-navy-mid/50 flex items-center justify-center">
        {icon}
      </div>
      <p className={`text-sm max-w-xs ${tone === 'dark' ? 'text-page-ink-muted' : 'text-slate-500'}`}>{children}</p>
      {cta}
    </div>
  );
}
```

- [ ] **Step 2: `locations/page.tsx` — pass `tone="dark"` at the on-navy usage**

Find (the per-venue leaderboard card's empty state — confirmed during planning to have its own explicit `background: NAVY_DEEP` on its wrapping div):
```tsx
            <EmptyState icon={<PaddleIcon />}>
```
replace with:
```tsx
            <EmptyState icon={<PaddleIcon />} tone="dark">
```

- [ ] **Step 3: `TournamentNav.tsx`**

Find:
```tsx
    <nav className="flex border-b border-slate-200 mb-6">
      {steps.map((step) => {
        const isActive = step.key === current;
        return (
          <Link
            key={step.key}
            href={`/tournaments/${tournamentId}/${step.key}`}
            aria-current={isActive ? 'page' : undefined}
            className={
              isActive
                ? 'flex-1 text-center pb-2.5 text-sm font-bold text-navy-deep border-b-2 border-brand-orange -mb-px'
                : 'flex-1 text-center pb-2.5 text-sm font-semibold text-muted hover:text-navy-mid border-b-2 border-transparent -mb-px transition-colors'
            }
          >
            {step.label}
          </Link>
        );
      })}
    </nav>
```
replace with:
```tsx
    <nav className="flex border-b border-navy-light mb-6">
      {steps.map((step) => {
        const isActive = step.key === current;
        return (
          <Link
            key={step.key}
            href={`/tournaments/${tournamentId}/${step.key}`}
            aria-current={isActive ? 'page' : undefined}
            className={
              isActive
                ? 'flex-1 text-center pb-2.5 text-sm font-bold text-page-ink border-b-2 border-brand-orange -mb-px'
                : 'flex-1 text-center pb-2.5 text-sm font-semibold text-page-ink-muted hover:text-gold-bright border-b-2 border-transparent -mb-px transition-colors'
            }
          >
            {step.label}
          </Link>
        );
      })}
    </nav>
```
(The nav's own bottom border also flips — `border-slate-200`, a light gray, would be nearly invisible against the new navy page — to `border-navy-light`, a subtle but visible divider against navy. The inactive tab's hover state changes from `hover:text-navy-mid` — which darkened toward the old light background — to `hover:text-gold-bright`, a lightening/brightening hover cue appropriate for a dark background, matching the app's existing gold-as-interactive-accent convention.)

- [ ] **Step 4: `ShareHint.tsx`**

Find:
```tsx
export default function ShareHint() {
  return (
    <p className="text-xs text-muted mt-1.5">
      Opens your share sheet on mobile — downloads the file on desktop.
    </p>
  );
}
```
replace with:
```tsx
export default function ShareHint() {
  return (
    <p className="text-xs text-page-ink-muted mt-1.5">
      Opens your share sheet on mobile — downloads the file on desktop.
    </p>
  );
}
```
(Verified during planning: every usage of `ShareHint` — `roster/page.tsx`, `bracket/page.tsx`, `results/page.tsx`, `people/[id]/page.tsx` — sits in a plain `<div className="mb-6">`, not inside a card, directly on the page.)

- [ ] **Step 5: `ThreatBadge.tsx`**

Find (both occurrences of the background):
```tsx
        className="inline-flex items-center gap-3 rounded-lg border border-[#3f3f46] bg-[#0c1830] px-3 py-2"
```
replace with:
```tsx
        className="inline-flex items-center gap-3 rounded-lg border border-[#3f3f46] bg-[#16294e] px-3 py-2"
```
Find:
```tsx
      className="inline-flex items-center gap-1.5 rounded-full bg-[#0c1830] py-1 pl-1 pr-2"
```
replace with:
```tsx
      className="inline-flex items-center gap-1.5 rounded-full bg-[#16294e] py-1 pl-1 pr-2"
```
(`#0c1830` — navy-deep — is now the exact page background color, so `ThreatBadge`'s one page-direct usage, on the People profile page header, would be invisible against it. `#16294e` — navy-mid — is lighter and clearly distinguishable from the page while still reading as "navy," and is a no-op visually everywhere else `ThreatBadge` appears, since those usages are already inside cream cards where either navy tone reads identically well.)

- [ ] **Step 6: `OrganizerShell.tsx` — fix the header context strip's text colors**

Find:
```tsx
      {/* Sits in normal document flow, directly below the header+logo block -- NOT
          absolutely positioned over the header. An earlier version centered this on
          the logo's own `top-[196px] -translate-y-1/2` seam-straddling anchor, which
          is correct for a circular photo (half "inside" the header, half over the
          page) but wrong for text: half the box landed below the header, painting
          light `text-[#dbe4f5]` on the light page background (~1.2:1 contrast,
          effectively invisible). Placing it here keeps it entirely on the page's own
          light ground, using dark navy text, in the same dead-space band the logo
          only partially fills (the logo's right edge sits at left-[30px]+140px =
          170px, so `ml-[170px]` clears it with a small gap -- margin, not padding,
          so it doesn't eat into the `max-w-[190px]` budget meant for the text).
          `lg:ml-10`: past the `lg` breakpoint this wrapper's own `mx-auto` centering
          has already inset its left edge by more than 170px minus the margin (at
          least 128px at exactly 1024px wide, growing from there), so the full
          170px margin is no longer needed to clear the logo (which stays pinned near
          the true viewport edge regardless of this wrapper's width) -- a smaller
          fixed margin keeps the text closer to the logo on wide screens instead of
          drifting further right as the centered column grows. */}
      {contextStrip && (
        <div className={`w-full mx-auto px-4 pt-2 ${containerMaxWidthClass}`}>
          <div className="ml-[170px] lg:ml-10 max-w-[190px] sm:max-w-sm">
            <div className="font-heading font-bold text-sm sm:text-base text-navy-deep truncate">
              {contextStrip.title}
            </div>
            <div className="text-xs text-muted truncate">
              {contextStrip.dateLabel} · 📍 {contextStrip.venueName}
            </div>
          </div>
        </div>
      )}
```
replace with:
```tsx
      {/* Sits in normal document flow, directly below the header+logo block -- NOT
          absolutely positioned over the header. An earlier version centered this on
          the logo's own `top-[196px] -translate-y-1/2` seam-straddling anchor, which
          is correct for a circular photo (half "inside" the header, half over the
          page) but wrong for text: half the box landed below the header. Placing it
          here keeps it entirely below the header, in the same dead-space band the
          logo only partially fills (the logo's right edge sits at left-[30px]+140px =
          170px, so `ml-[170px]` clears it with a small gap -- margin, not padding,
          so it doesn't eat into the `max-w-[190px]` budget meant for the text). Text
          uses the light page-ink tokens, matching the page background -- this used
          to be dark navy text for a light page background; both were flipped together
          when the page itself became navy (see globals.css/ui.ts's --color-page-ink).
          `lg:ml-10`: past the `lg` breakpoint this wrapper's own `mx-auto` centering
          has already inset its left edge by more than 170px minus the margin (at
          least 128px at exactly 1024px wide, growing from there), so the full
          170px margin is no longer needed to clear the logo (which stays pinned near
          the true viewport edge regardless of this wrapper's width) -- a smaller
          fixed margin keeps the text closer to the logo on wide screens instead of
          drifting further right as the centered column grows. */}
      {contextStrip && (
        <div className={`w-full mx-auto px-4 pt-2 ${containerMaxWidthClass}`}>
          <div className="ml-[170px] lg:ml-10 max-w-[190px] sm:max-w-sm">
            <div className="font-heading font-bold text-sm sm:text-base text-page-ink truncate">
              {contextStrip.title}
            </div>
            <div className="text-xs text-page-ink-muted truncate">
              {contextStrip.dateLabel} · 📍 {contextStrip.venueName}
            </div>
          </div>
        </div>
      )}
```

- [ ] **Step 7: Run tsc and the test suite**

```bash
cd apps/organizer-web && npx tsc --noEmit && npx vitest run
```
Expected: no type errors, 437/437 tests passing.

- [ ] **Step 8: Visual verification**

Create `apps/organizer-web/app/dev-preview-shared/page.tsx`:
```tsx
import OrganizerShell from '@/app/components/OrganizerShell';
import EmptyState from '@/app/components/EmptyState';
import TournamentNav from '@/app/components/TournamentNav';
import ShareHint from '@/app/components/ShareHint';
import ThreatBadge from '@/app/components/ThreatBadge';
import { cardClass } from '@/app/components/ui';

function PaddleIcon() {
  return <span>🏓</span>;
}

export default function DevPreviewShared() {
  return (
    <OrganizerShell
      organizerName="Ankit"
      role="owner"
      contextStrip={{ title: 'Friday Night Doubles', dateLabel: '2026-09-12', venueName: 'Pickleturf' }}
    >
      <div className="space-y-6">
        <TournamentNav tournamentId="abc" current="bracket" />
        <div className="flex items-center gap-3">
          <span className="text-page-ink">Player Name</span>
          <ThreatBadge winPercentage={62} size="default" />
        </div>
        <ShareHint />
        <div className={cardClass}>
          <EmptyState icon={<PaddleIcon />}>No leagues yet — create your first one.</EmptyState>
        </div>
        <div style={{ background: '#0c1830', border: '1px solid #2c4a7d', borderRadius: 16, padding: 16 }}>
          <EmptyState icon={<PaddleIcon />} tone="dark">No matches yet at this venue.</EmptyState>
        </div>
      </div>
    </OrganizerShell>
  );
}
```
Use `preview_start`, navigate to `/dev-preview-shared`, screenshot. Confirm: the header's context strip ("Friday Night Doubles" / date+venue) is legible against the header photo/page seam, `TournamentNav`'s active tab and inactive tabs are both legible against navy, `ThreatBadge` is clearly visible (not blending into the page), `ShareHint` text is legible, the card-wrapped `EmptyState` still shows dark text on its cream card, and the `tone="dark"` `EmptyState` on the navy-styled box shows light text. Delete the temp route and confirm no trace:
```bash
rm -rf apps/organizer-web/app/dev-preview-shared
git status --short apps/organizer-web/app/dev-preview-shared
```

- [ ] **Step 9: Commit**

```bash
git add apps/organizer-web/app/components/EmptyState.tsx apps/organizer-web/app/components/TournamentNav.tsx apps/organizer-web/app/components/ShareHint.tsx apps/organizer-web/app/components/ThreatBadge.tsx apps/organizer-web/app/components/OrganizerShell.tsx apps/organizer-web/app/locations/page.tsx
git commit -m "fix: shared page-direct components and header context strip legible on navy background"
```

---

### Task 3: `error.tsx`

**Files:**
- Modify: `apps/organizer-web/app/error.tsx`

**Depends on:** Task 1 (uses `bg-background`, `text-page-ink`, `text-page-ink-muted`).

- [ ] **Step 1: Update the error page**

Find:
```tsx
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center">
      <h1 className="text-xl font-bold text-slate-900">Something went wrong</h1>
      <p className="text-sm text-slate-600 max-w-sm">{error.message || 'An unexpected error occurred.'}</p>
      <button type="button" onClick={reset} className={primaryButtonClass}>
        Try again
      </button>
    </div>
```
replace with:
```tsx
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <h1 className="text-xl font-bold text-page-ink">Something went wrong</h1>
      <p className="text-sm text-page-ink-muted max-w-sm">{error.message || 'An unexpected error occurred.'}</p>
      <button type="button" onClick={reset} className={primaryButtonClass}>
        Try again
      </button>
    </div>
```

- [ ] **Step 2: Run tsc and the test suite**

```bash
cd apps/organizer-web && npx tsc --noEmit && npx vitest run
```
Expected: no type errors, 437/437 tests passing.

- [ ] **Step 3: Visual verification**

`error.tsx` is a Next.js error boundary, not reachable by direct navigation. Create `apps/organizer-web/app/dev-preview-error/page.tsx` that throws, to trigger the boundary:
```tsx
export default function DevPreviewError(): never {
  throw new Error('Preview of the error boundary styling.');
}
```
Use `preview_start`, navigate to `/dev-preview-error`, screenshot — Next.js renders the nearest `error.tsx` boundary. Confirm the page is navy with light, legible heading/message text. Delete the temp route and confirm no trace:
```bash
rm -rf apps/organizer-web/app/dev-preview-error
git status --short apps/organizer-web/app/dev-preview-error
```

- [ ] **Step 4: Commit**

```bash
git add apps/organizer-web/app/error.tsx
git commit -m "fix: error page background and text on navy"
```

---

### Task 4: Public pages — `/t/[id]` and `/p/[id]`

**Files:**
- Modify: `apps/organizer-web/app/t/[id]/page.tsx`
- Modify: `apps/organizer-web/app/p/[id]/page.tsx`

**Depends on:** Task 1 (uses `bg-background`, `text-page-ink-muted`).

Verified during planning: every content section on both pages (Who's Playing/Join, Players, Standings, stage/schedule cards, This Month, Achievements, By Location, Win Rate Trend, Head-to-Head, Match History) is already wrapped in `cardClass` — no page-specific text-color changes are needed beyond the 2 explicit `bg-slate-50` occurrences on each page (an early-return "not found" state and the main page wrapper) and their accompanying "not found" text. The header on both pages is already a navy gradient with light text (`text-[#dbe4f5]`) — no change needed there.

- [ ] **Step 1: `/t/[id]/page.tsx` — early return**

Find:
```tsx
  if (!tournament) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-500">League not found.</p>
      </main>
    );
  }
```
replace with:
```tsx
  if (!tournament) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-page-ink-muted">League not found.</p>
      </main>
    );
  }
```

- [ ] **Step 2: `/t/[id]/page.tsx` — main wrapper**

Find:
```tsx
    <div className="min-h-screen bg-slate-50">
      <header className="relative overflow-hidden bg-gradient-to-br from-navy-deep via-navy-mid to-navy-light text-white">
```
replace with:
```tsx
    <div className="min-h-screen bg-background">
      <header className="relative overflow-hidden bg-gradient-to-br from-navy-deep via-navy-mid to-navy-light text-white">
```

- [ ] **Step 3: `/p/[id]/page.tsx` — early return**

Find:
```tsx
  if (!person) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-500">Player not found.</p>
      </main>
    );
  }
```
replace with:
```tsx
  if (!person) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-page-ink-muted">Player not found.</p>
      </main>
    );
  }
```

- [ ] **Step 4: `/p/[id]/page.tsx` — main wrapper**

Find:
```tsx
    <div className="min-h-screen bg-slate-50">
      <header className="relative overflow-hidden bg-gradient-to-br from-navy-deep via-navy-mid to-navy-light text-white">
```
replace with:
```tsx
    <div className="min-h-screen bg-background">
      <header className="relative overflow-hidden bg-gradient-to-br from-navy-deep via-navy-mid to-navy-light text-white">
```

- [ ] **Step 5: Run tsc and the test suite**

```bash
cd apps/organizer-web && npx tsc --noEmit && npx vitest run
```
Expected: no type errors, 437/437 tests passing.

- [ ] **Step 6: Visual verification**

Both routes require real tournament/person IDs from the database and don't require auth (public pages) — `preview_start`, navigate to `/t/<a real tournament id>` and `/p/<a real person id>` (use IDs from any tournament/person already in the dev database), screenshot both. Confirm: no visible seam between the header and the page background (both navy), all cards remain cream and legible, no white gap anywhere. If no real IDs are available in the dev database, verify via the not-found path instead (navigate to `/t/00000000-0000-0000-0000-000000000000`) and confirm that page is navy with legible text, noting in the report that the full-content path needs a spot-check with real data next.

- [ ] **Step 7: Commit**

```bash
git add "apps/organizer-web/app/t/[id]/page.tsx" "apps/organizer-web/app/p/[id]/page.tsx"
git commit -m "fix: public pages background matches the new navy page"
```

---

### Task 5: `locations/page.tsx`

**Files:**
- Modify: `apps/organizer-web/app/locations/page.tsx`

**Depends on:** Task 1 (`text-page-ink-muted`). Task 2 already added the `tone="dark"` prop to this file's `EmptyState` call — this task's changes are independent of that one and don't conflict (different line ranges).

- [ ] **Step 1: Fix the page-direct explainer paragraph**

Find:
```tsx
      <h1 className={`text-2xl ${headingClass} mb-1`}>Leaderboard</h1>
      <p className="text-xs text-muted mb-3">
        10 pts per match win · 5 pts for a loss reaching 10–10 · +25 for a league win
        (+10 more for an undefeated one) · +10 for league runner-up · +10 for an 11-0
        win · Custom League &amp; League + Playoffs only, starting September 2026
      </p>
```
replace with:
```tsx
      <h1 className={`text-2xl ${headingClass} mb-1`}>Leaderboard</h1>
      <p className="text-xs text-page-ink-muted mb-3">
        10 pts per match win · 5 pts for a loss reaching 10–10 · +25 for a league win
        (+10 more for an undefeated one) · +10 for league runner-up · +10 for an 11-0
        win · Custom League &amp; League + Playoffs only, starting September 2026
      </p>
```
(This paragraph sits directly between the page's `<h1>` and the month-selector pills — confirmed during planning to not be inside any card.)

**Note:** the month-selector pills just below this (`bg-navy-deep text-white` for the selected month, `bg-navy-tint text-navy-deep` for others) were checked during planning and correctly left unchanged for the *unselected* state (`bg-navy-tint` is a light, self-contained pill background, fine regardless of page color) — but the *selected* state's `bg-navy-deep` is fixed in Step 2 below, since it now exactly matches the new page background and would make the pill invisible.

- [ ] **Step 2: Fix the selected month-pill background**

Find (both occurrences — the "Month to date" link and the per-month `.map()` link):
```tsx
              ? 'bg-navy-deep text-white'
```
replace with:
```tsx
              ? 'bg-navy-mid text-white'
```
(Two occurrences in this file, both inside the same ternary pattern for the selected-state pill. `bg-navy-mid` is lighter than the new `#0c1830` page background, so the selected pill stays visibly distinct instead of blending into the page.)

- [ ] **Step 3: Run tsc and the test suite**

```bash
cd apps/organizer-web && npx tsc --noEmit && npx vitest run
```
Expected: no type errors, 437/437 tests passing.

- [ ] **Step 4: Verify against the diff**

This route requires `requireOrganizer()` and can't be previewed via a synthetic dev-preview route without significant mock data (a full leaderboard render needs real tournament/match data). Verify by reading the final file against Steps 1-2's exact before/after text, confirming both replacements landed correctly and nothing else in the file changed.

- [ ] **Step 5: Commit**

```bash
git add apps/organizer-web/app/locations/page.tsx
git commit -m "fix: locations page-direct text and selected-pill contrast on navy"
```

---

### Task 6: `player-of-the-month/page.tsx`

**Files:**
- Modify: `apps/organizer-web/app/player-of-the-month/page.tsx`

**Depends on:** Task 1 (`text-page-ink`).

- [ ] **Step 1: Fix the per-venue section heading**

Find:
```tsx
      {venueSections.map(({ venue, lastMonthRow, winnerPerson, winnerMatches, winnerWins, winnerLosses, winnerRating, race }) => (
        <div key={venue.id} className="mb-8">
          <h2 className="text-lg font-bold text-slate-900 mb-3">{venue.name}</h2>
```
replace with:
```tsx
      {venueSections.map(({ venue, lastMonthRow, winnerPerson, winnerMatches, winnerWins, winnerLosses, winnerRating, race }) => (
        <div key={venue.id} className="mb-8">
          <h2 className="text-lg font-bold text-page-ink mb-3">{venue.name}</h2>
```
(Confirmed during planning: this `<h2>` is a sibling of, and precedes, the `cardClass` div below it — not nested inside it — so it sits directly on the page. Every other `text-slate-900`/`text-slate-500` instance in this file, and the `sectionKickerClass` gold labels, were checked during planning and confirmed either card-internal already or self-contained gold text that reads fine on both light and dark grounds — no other change needed in this file.)

- [ ] **Step 2: Run tsc and the test suite**

```bash
cd apps/organizer-web && npx tsc --noEmit && npx vitest run
```
Expected: no type errors, 437/437 tests passing.

- [ ] **Step 3: Verify against the diff**

Requires `requireOrganizer()` and real Player of the Month data to render meaningfully — verify by reading the final file against Step 1's exact before/after text.

- [ ] **Step 4: Commit**

```bash
git add apps/organizer-web/app/player-of-the-month/page.tsx
git commit -m "fix: player-of-the-month venue heading legible on navy"
```

---

### Task 7: `settings/page.tsx`

**Files:**
- Modify: `apps/organizer-web/app/settings/page.tsx`

**Depends on:** Task 1 (`bg-card`, `text-page-ink-muted`).

- [ ] **Step 1: Fix the page-direct explainer paragraph**

Find:
```tsx
      <h1 className={`text-2xl ${headingClass} mb-2`}>Guests</h1>
      <p className="text-sm text-muted mb-4">
        A guest can create tournaments and leagues, generate rounds, and enter scores —
        they can never delete or edit anything.
      </p>
```
replace with:
```tsx
      <h1 className={`text-2xl ${headingClass} mb-2`}>Guests</h1>
      <p className="text-sm text-page-ink-muted mb-4">
        A guest can create tournaments and leagues, generate rounds, and enter scores —
        they can never delete or edit anything.
      </p>
```

- [ ] **Step 2: Fix the guest/invite list rows**

This page's guest and pending-invite list is a set of ad-hoc bordered rows (not using `cardClass`) sitting directly on the page. Find:
```tsx
      <div className="space-y-2">
        {(guests ?? []).map((g) => {
          const removeGuestMemberWithId = removeGuestMember.bind(null, g.id);
          return (
            <div key={g.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
              <span className="text-sm">{g.email}</span>
              <form action={removeGuestMemberWithId}>
                <SaveButton className="text-sm text-red-600 font-semibold" pendingLabel="Removing…">
                  Remove
                </SaveButton>
              </form>
            </div>
          );
        })}
        {(invites ?? []).map((i) => {
          const removeGuestInviteWithId = removeGuestInvite.bind(null, i.id);
          return (
            <div key={i.id} className="flex items-center justify-between rounded-lg border border-dashed border-slate-300 px-3 py-2">
              <span className="text-sm text-slate-500">{i.email} (pending)</span>
              <form action={removeGuestInviteWithId}>
                <SaveButton className="text-sm text-red-600 font-semibold" pendingLabel="Removing…">
                  Cancel invite
                </SaveButton>
              </form>
            </div>
          );
        })}
        {(guests ?? []).length === 0 && (invites ?? []).length === 0 && (
          <p className="text-sm text-slate-500">No guests yet.</p>
        )}
      </div>
```
replace with:
```tsx
      <div className="space-y-2">
        {(guests ?? []).map((g) => {
          const removeGuestMemberWithId = removeGuestMember.bind(null, g.id);
          return (
            <div key={g.id} className="flex items-center justify-between rounded-lg bg-card border border-[#eee7db] px-3 py-2">
              <span className="text-sm">{g.email}</span>
              <form action={removeGuestMemberWithId}>
                <SaveButton className="text-sm text-red-600 font-semibold" pendingLabel="Removing…">
                  Remove
                </SaveButton>
              </form>
            </div>
          );
        })}
        {(invites ?? []).map((i) => {
          const removeGuestInviteWithId = removeGuestInvite.bind(null, i.id);
          return (
            <div key={i.id} className="flex items-center justify-between rounded-lg bg-card border border-dashed border-[#d8cfb8] px-3 py-2">
              <span className="text-sm text-slate-500">{i.email} (pending)</span>
              <form action={removeGuestInviteWithId}>
                <SaveButton className="text-sm text-red-600 font-semibold" pendingLabel="Removing…">
                  Cancel invite
                </SaveButton>
              </form>
            </div>
          );
        })}
        {(guests ?? []).length === 0 && (invites ?? []).length === 0 && (
          <p className="text-sm text-page-ink-muted">No guests yet.</p>
        )}
      </div>
```
(These rows are styled like small cards — bordered, padded, rounded — but weren't using `cardClass`. Rather than flip their internal text to light [which would look inconsistent with every other list-row treatment in the app], they get the same cream fill as every other card, so their existing dark text stays correct unchanged. The dashed border keeps its own warm-cream-family color instead of `slate-300`, preserving the "pending state carried by border style, not color" idea from the original design audit. The `span className="text-sm"` guest-email text has no explicit color today [inherits the page default] — it stays that way, since it's now inside a cream row, and card-internal text was never changed by this plan. Only the page-direct "No guests yet" fallback message, sitting outside these rows entirely when both lists are empty, needs `text-page-ink-muted`.)

- [ ] **Step 3: Run tsc and the test suite**

```bash
cd apps/organizer-web && npx tsc --noEmit && npx vitest run
```
Expected: no type errors, 437/437 tests passing.

- [ ] **Step 4: Verify against the diff**

Requires `requireOrganizer()` and owner role — verify by reading the final file against Steps 1-2's exact before/after text.

- [ ] **Step 5: Commit**

```bash
git add apps/organizer-web/app/settings/page.tsx
git commit -m "fix: settings page-direct text and guest-list rows on navy"
```

---

### Task 8: `roster/page.tsx`

**Files:**
- Modify: `apps/organizer-web/app/tournaments/[id]/roster/page.tsx`

**Depends on:** Task 1 (`text-page-ink-muted`).

- [ ] **Step 1: Fix the guest-role venue/time line**

Find:
```tsx
      {role !== 'owner' && (
        <p className="text-sm text-muted mb-6">
          📍 {venueName} · 🕐 {timeslotLabel(tournament?.timeslot ?? '')}
        </p>
      )}
```
replace with:
```tsx
      {role !== 'owner' && (
        <p className="text-sm text-page-ink-muted mb-6">
          📍 {venueName} · 🕐 {timeslotLabel(tournament?.timeslot ?? '')}
        </p>
      )}
```
(Confirmed during planning: this paragraph sits directly on the page — a sibling of the surrounding card divs, not nested in one. Every `<h2>` in this file's cards, and every list row inside them, was checked and confirmed already card-internal — no other change needed in this file. The "Review Roster Additions" early-return branch of this page was also checked and is fully wrapped in a single `cardClass` div — no page-direct text there either. That branch's own two `linkClass` usages [lines 164, 174] are both inside that same `cardClass` div, so they're unaffected — but a third `linkClass` usage in the main return, checked below, is not.)

- [ ] **Step 2: Fix the page-direct "Next: pair teams" link**

Find:
```tsx
      <p className="mt-6">
        <Link href={`/tournaments/${id}/teams`} className={linkClass}>
          Next: pair teams →
        </Link>
```
replace with:
```tsx
      <p className="mt-6">
        <Link href={`/tournaments/${id}/teams`} className="text-page-ink font-semibold hover:text-gold-bright hover:underline">
          Next: pair teams →
        </Link>
```
(This link sits directly on the page — a sibling immediately after the Players `cardClass` div closes, not nested inside it. `linkClass` itself [`text-navy-mid ... hover:text-navy-deep`] stays unchanged, since its other two usages in this same file are card-internal and still need their original dark styling; this one page-direct usage gets an inline override instead, following the same pattern `TournamentNav` and `EditableTournamentName` use for page-direct interactive text: light base color, gold hover.)

- [ ] **Step 3: Run tsc and the test suite**

```bash
cd apps/organizer-web && npx tsc --noEmit && npx vitest run
```
Expected: no type errors, 437/437 tests passing.

- [ ] **Step 4: Verify against the diff**

Requires `requireOrganizer()` and a real tournament — verify by reading the final file against Steps 1-2's exact before/after text.

- [ ] **Step 5: Commit**

```bash
git add "apps/organizer-web/app/tournaments/[id]/roster/page.tsx"
git commit -m "fix: roster guest-role text and next-step link legible on navy"
```

---

### Task 9: `results/page.tsx` and `EditableTournamentName.tsx`

**Files:**
- Modify: `apps/organizer-web/app/tournaments/[id]/results/page.tsx`
- Modify: `apps/organizer-web/app/tournaments/[id]/results/EditableTournamentName.tsx`

**Depends on:** Task 1 (`text-page-ink`, `text-page-ink-muted`, `bg-background`).

- [ ] **Step 1: `EditableTournamentName.tsx` — fix all 3 `text-slate-900` occurrences**

Find:
```tsx
    if (!canRename) {
      return <h1 className="mb-1 text-2xl font-bold text-slate-900">{name}</h1>;
    }
```
replace with:
```tsx
    if (!canRename) {
      return <h1 className="mb-1 text-2xl font-bold text-page-ink">{name}</h1>;
    }
```

Find:
```tsx
          className="text-2xl font-bold text-slate-900 text-left hover:text-navy-mid transition-colors"
```
replace with:
```tsx
          className="text-2xl font-bold text-page-ink text-left hover:text-gold-bright transition-colors"
```

Find:
```tsx
          className="text-2xl font-bold text-slate-900 border-b-2 border-navy-mid focus:outline-none bg-transparent w-full"
```
replace with:
```tsx
          className="text-2xl font-bold text-page-ink border-b-2 border-gold-bright focus:outline-none bg-transparent w-full"
```
(This component is the app's league-name `<h1>` — this whole file was already flagged by an earlier audit as "the only h1 in the app not using `headingClass`," so it never picked up Task 1's `headingClass` fix and needs its own. Its hover/focus-border accent changes from `navy-mid` — a darkening cue meant for the old light page — to `gold-bright`, matching the same lightening/brightening hover convention `TournamentNav` now uses.)

- [ ] **Step 2: `results/page.tsx` — fix the not-found state and the date/venue line**

Find:
```tsx
  if (!tournament) {
    return (
      <OrganizerShell organizerName={organizer.name} role={role}>
        <p className="text-slate-500">League not found.</p>
      </OrganizerShell>
    );
  }
```
replace with:
```tsx
  if (!tournament) {
    return (
      <OrganizerShell organizerName={organizer.name} role={role}>
        <p className="text-page-ink-muted">League not found.</p>
      </OrganizerShell>
    );
  }
```

Find:
```tsx
      <p className="text-sm text-slate-500 mb-6">
        {tournament.date} · 📍 {venueName} · 🕐 {timeslotLabel(tournament.timeslot)} · {formatLabel(tournament.format)}
        {tournament.completed_at && (
          <> · Completed {new Date(tournament.completed_at).toLocaleDateString()}</>
        )}
      </p>
```
replace with:
```tsx
      <p className="text-sm text-page-ink-muted mb-6">
        {tournament.date} · 📍 {venueName} · 🕐 {timeslotLabel(tournament.timeslot)} · {formatLabel(tournament.format)}
        {tournament.completed_at && (
          <> · Completed {new Date(tournament.completed_at).toLocaleDateString()}</>
        )}
      </p>
```
(Confirmed during planning: every `<h2 className="text-lg font-bold text-slate-900 mb-3">` in this file's remaining sections — Players, Standings, each stage's match list, All Matches — is the first child immediately inside its own `cardClass` div, so those stay unchanged. `ChampionCard`, rendered just below this date line, has its own self-contained SVG background [`fill="url(#ccBg)"`] and needs no change.)

- [ ] **Step 3: Run tsc and the test suite**

```bash
cd apps/organizer-web && npx tsc --noEmit && npx vitest run
```
Expected: no type errors, 437/437 tests passing.

- [ ] **Step 4: Verify against the diff**

`EditableTournamentName` takes props directly and can be previewed without auth. Create `apps/organizer-web/app/dev-preview-editable-name/page.tsx`:
```tsx
import EditableTournamentName from '@/app/tournaments/[id]/results/EditableTournamentName';

async function noopRename(tournamentId: string, formData: FormData) {
  'use server';
  return { name: String(formData.get('name') ?? '') };
}

export default function DevPreviewEditableName() {
  return (
    <div className="max-w-md mx-auto p-8 space-y-6">
      <EditableTournamentName
        tournamentId="preview"
        initialName="Sept'26 Tuesday Clash"
        renameAction={noopRename}
        canRename={false}
      />
      <EditableTournamentName
        tournamentId="preview"
        initialName="Sept'26 Tuesday Clash (owner view)"
        renameAction={noopRename}
        canRename
      />
    </div>
  );
}
```
Use `preview_start`, navigate to `/dev-preview-editable-name`, screenshot. Confirm both the guest (plain `<h1>`) and owner (clickable button) variants render legible light text on the navy page. Delete the temp route and confirm no trace:
```bash
rm -rf apps/organizer-web/app/dev-preview-editable-name
git status --short apps/organizer-web/app/dev-preview-editable-name
```
`results/page.tsx` itself requires `requireOrganizer()` and a real tournament — verify Step 2's changes by reading the final file against the exact before/after text.

- [ ] **Step 5: Commit**

```bash
git add "apps/organizer-web/app/tournaments/[id]/results/EditableTournamentName.tsx" "apps/organizer-web/app/tournaments/[id]/results/page.tsx"
git commit -m "fix: results page league-name heading and date line legible on navy"
```

---

### Task 10: `people/[id]/page.tsx`

**Files:**
- Modify: `apps/organizer-web/app/people/[id]/page.tsx`

**Depends on:** Task 1 (`text-page-ink`, `text-page-ink-muted`), Task 2 (`ThreatBadge`'s recolor already covers this page's one page-direct usage — no additional change needed here for that).

This is the largest page-direct surface in the app — the profile header block (avatar, name, ThreatBadge, summary lines, Threat Tiers toggle, Player Stats Card label, Edit Profile toggle) sits directly on the page, above the first `cardClass` section. Every section from "This Month" onward (This Month, Achievements, By Location, Win Rate Trend, Head-to-Head, Match History, and the Edit Profile form fields themselves once expanded, and the red Danger Zone box) was verified during planning to already be fully `cardClass`-wrapped — none of those need any change.

- [ ] **Step 1: Fix the not-found state**

Find:
```tsx
  if (!person) {
    return (
      <OrganizerShell organizerName={organizer.name} role={role}>
        <p className="text-slate-500">Person not found.</p>
      </OrganizerShell>
    );
  }
```
replace with:
```tsx
  if (!person) {
    return (
      <OrganizerShell organizerName={organizer.name} role={role}>
        <p className="text-page-ink-muted">Person not found.</p>
      </OrganizerShell>
    );
  }
```

- [ ] **Step 2: Fix the last-played and win-rate summary lines**

Find:
```tsx
      <p className="text-sm text-slate-500">
        {stats.lastPlayedDate ? `Last played: ${stats.lastPlayedDate}` : 'No matches played yet'}
      </p>
      <p className="text-sm text-slate-500">
        {stats.winPercentage !== null ? (
          <>
            Win rate: {stats.winPercentage}%{' '}
            <span className="text-gold-bright">
              {renderStars(starRating(stats.winPercentage))}
            </span>
          </>
        ) : (
          'No matches played yet'
        )}
      </p>
```
replace with:
```tsx
      <p className="text-sm text-page-ink-muted">
        {stats.lastPlayedDate ? `Last played: ${stats.lastPlayedDate}` : 'No matches played yet'}
      </p>
      <p className="text-sm text-page-ink-muted">
        {stats.winPercentage !== null ? (
          <>
            Win rate: {stats.winPercentage}%{' '}
            <span className="text-gold-bright">
              {renderStars(starRating(stats.winPercentage))}
            </span>
          </>
        ) : (
          'No matches played yet'
        )}
      </p>
```

- [ ] **Step 3: Fix the Threat Tiers toggle**

Find:
```tsx
          <summary className="text-sm font-semibold text-navy-mid cursor-pointer w-fit">
            What are Threat Tiers?
          </summary>
```
replace with:
```tsx
          <summary className="text-sm font-semibold text-page-ink cursor-pointer w-fit">
            What are Threat Tiers?
          </summary>
```

- [ ] **Step 4: Fix the profile summary line**

Find:
```tsx
      {profileSummary && <p className="text-sm text-slate-500">{profileSummary}</p>}
```
replace with:
```tsx
      {profileSummary && <p className="text-sm text-page-ink-muted">{profileSummary}</p>}
```

- [ ] **Step 5: Fix the "Player Stats Card" label**

Find:
```tsx
        <h2 className="text-sm font-bold text-slate-700 mb-2">Player Stats Card</h2>
```
replace with:
```tsx
        <h2 className="text-sm font-bold text-page-ink mb-2">Player Stats Card</h2>
```

- [ ] **Step 6: Fix the Edit Profile toggle**

Find:
```tsx
            <summary className="cursor-pointer text-sm font-bold text-navy-mid hover:text-navy-deep list-none mb-3">
              ✏️ Edit Profile
            </summary>
```
replace with:
```tsx
            <summary className="cursor-pointer text-sm font-bold text-page-ink hover:text-gold-bright list-none mb-3">
              ✏️ Edit Profile
            </summary>
```

- [ ] **Step 7: Run tsc and the test suite**

```bash
cd apps/organizer-web && npx tsc --noEmit && npx vitest run
```
Expected: no type errors, 437/437 tests passing.

- [ ] **Step 8: Verify against the diff**

Requires `requireOrganizer()` and a real person — verify by reading the final file against Steps 1-6's exact before/after text, confirming each of the 6 sites landed correctly and that nothing inside any `cardClass`-wrapped section (This Month onward) was touched.

- [ ] **Step 9: Commit**

```bash
git add "apps/organizer-web/app/people/[id]/page.tsx"
git commit -m "fix: profile page header block legible on navy"
```

---

### Task 11: `bracket/page.tsx`'s page-direct link, plus a final spot-check of `tournaments/page.tsx`, `people/page.tsx`, `tournaments/new/page.tsx`, `teams/page.tsx`, `standings/page.tsx`

**Files:**
- Modify: `apps/organizer-web/app/tournaments/[id]/bracket/page.tsx`

**Depends on:** Task 1 (`text-page-ink`).

`bracket/page.tsx` was read in full during planning and every `renderMatchList()` call site, every round/semifinal/final section, and the "Add Match" card were confirmed `cardClass`- or `actionCardClass`-wrapped (via `RoundActionCard`); `AlertBanner` instances are self-contained. One page-direct spot was missed on the first pass and caught during the plan's own self-review: a trailing "View standings" link at the very end of the file, a sibling immediately after the League Standings `cardClass` div closes.

The other 5 files in this task's title (`tournaments/page.tsx`, `people/page.tsx`, `tournaments/new/page.tsx`, `teams/page.tsx`, `standings/page.tsx`) were each also read in full during planning and confirmed to need **no page-specific changes**:

- `tournaments/page.tsx`: its only page-direct heading text (`text-white`, inside the already-dark navy-gridded panel) is already correct; its `EmptyState` usage is `cardClass`-wrapped.
- `people/page.tsx`: its `EmptyState` usage is `cardClass`-wrapped; `playerCardClass` avatar tiles are already a navy gradient with a gold border, confirmed distinguishable from the new page background without changes.
- `tournaments/new/page.tsx`: its entire form is inside one `cardClass` div; nothing else sits directly on the page besides the `headingClass` h1.
- `teams/page.tsx`: every `<h2>`, list row, and `AlertBanner` in this file is either `cardClass`-wrapped or (for `AlertBanner` and the self-contained pills) already carries its own explicit background regardless of page color.
- `standings/page.tsx`: the `Podium` component and the `<StandingsTable>` are both inside the page's `cardClass` div.

- [ ] **Step 1: Fix the page-direct "View standings" link**

Find:
```tsx
      {hasLeagueMatches && (
        <p className="mt-6 flex gap-4">
          <Link href={`/tournaments/${id}/standings`} className={linkClass}>
            View standings →
          </Link>
```
replace with:
```tsx
      {hasLeagueMatches && (
        <p className="mt-6 flex gap-4">
          <Link href={`/tournaments/${id}/standings`} className="text-page-ink font-semibold hover:text-gold-bright hover:underline">
            View standings →
          </Link>
```
(Same fix as Task 8's roster page-direct link: `linkClass` itself stays unchanged since this file doesn't use it anywhere else, only this one page-direct site does, so no shared-usage conflict — but the override is written inline rather than changing `linkClass`'s own definition, for consistency with how Task 8 handled the identical situation.)

- [ ] **Step 2: Run tsc and the test suite**

```bash
cd apps/organizer-web && npx tsc --noEmit && npx vitest run
```
Expected: no type errors, 437/437 tests passing.

- [ ] **Step 3: Spot-check all 6 files in this task for anything else missed**

Do a final `grep` pass across all 6 files this task covers, to catch anything the file-by-file reading during planning might still have missed (this exact search already caught one real gap in `bracket/page.tsx` — the "View standings" link above — when re-run during the plan's own self-review, so treat it as a real check, not a formality):

```bash
cd apps/organizer-web
grep -n "text-slate-500\|text-slate-900\|text-navy-deep\b\|text-navy-mid\b\|text-muted\b\|linkClass" app/tournaments/page.tsx app/people/page.tsx app/tournaments/new/page.tsx "app/tournaments/[id]/teams/page.tsx" "app/tournaments/[id]/bracket/page.tsx" "app/tournaments/[id]/standings/page.tsx"
```

For each match this prints, confirm (by reading a few lines of surrounding context in that file) that it's inside a `cardClass`/`actionCardClass`/`vibrantCardClass` div, or is part of a self-contained colored element (`AlertBanner`, a pill with its own `bg-*`). If any match is found to be page-direct (not inside such a wrapper) — a genuine further gap — treat it as a failed step: fix it directly using the same `text-page-ink`/`text-page-ink-muted` pattern as every other task in this plan (an inline override, not a change to a shared class, if that class has other still-correct card-internal usages elsewhere in the same file — the same judgment call Step 1 above and Task 8's Step 2 both made), then re-run `npx tsc --noEmit && npx vitest run`, then continue.

- [ ] **Step 4: Commit**

```bash
git add "apps/organizer-web/app/tournaments/[id]/bracket/page.tsx"
git commit -m "fix: bracket page-direct standings link legible on navy"
```
If Step 3 found and fixed additional gaps in any of the other 5 files, add those files to this same commit (`git add <file>`) before committing, since they're part of the same "final spot-check" task.

---

### Task 12: Final verification and push

- [ ] **Step 1: Full verification**

```bash
cd apps/organizer-web
npx tsc --noEmit
npx vitest run
npx next build
```
Expected: all three succeed with no errors, 437/437 tests passing.

- [ ] **Step 2: Confirm no unrelated files were swept in**

```bash
cd "C:\Users\ANKS\pickleball project"
git log --oneline ee9f500..HEAD
git diff --stat ee9f500..HEAD
```
Confirm the file list matches exactly what this plan's tasks named — no `.gitignore`, no untracked `docs/superpowers/plans/*.md` files from before this session.

- [ ] **Step 3: Push**

```bash
git push origin main
```

- [ ] **Step 4: Poll GitHub Actions for the final pushed commit's conclusion before reporting done.**
