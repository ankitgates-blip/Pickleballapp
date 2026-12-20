# Night Court redesign

Date: 2026-12-20. Direction "A · Night Court", picked by the organizer from three mocked-up directions.

## Look
- Near-black court background `#0b0f14`, raised cards `#151b23`, hairlines `#232c38`.
- One accent: lime ball `#d4ff3a` (text on it `#0b0f14`). Used for primary actions, live state, links, wins.
- Losses `#fb7185`. Medal gold, silver and bronze stay for podiums and achievements.
- Type: Barlow Condensed for headings and scoreboard numerals (`.score-num`), Inter for body. Page titles (h1) are uppercase.

## Tokens
New: `surface`, `surface-2`, `line`, `ink`, `ink-muted`, `accent`, `accent-hover`, `on-accent` (globals.css).
Legacy names (`navy-*`, `gold`, `brand-orange`, `card`, `page-ink*`, `win`, `loss`) are re-pointed at the new palette so older call sites render in the new look.

## Changed surfaces
- Header: compact sticky bar with logo and wordmark replaces the skyline photo banner.
- Bottom nav: flat dark bar with lime active state and lime "New" button.
- Bracket: each match is a scoreboard row (court, status, both teams, big score numerals, winner in lime).
- Tournament cards, login, public league and player pages, player profile head-to-head (best partner / toughest rival cards).

## Not changed
Share images and PDF exports (ChampionCard, ScheduleCard, the leaderboard share cards, PlayerStatsCard, lib/pdf) keep their existing artwork, apart from the leaderboard palette constants which now use the Night Court surfaces.
