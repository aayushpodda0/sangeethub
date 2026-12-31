# SangeetHub Status

Single source of truth for completion. **Evidence levels:** *Automated* = covered by tests that pass;
*Manual* = verified by the owner running the app; *Unverified* = implemented but not yet checked.
Don't move something to Completed without evidence.

## Phase 2 — Signed-in home

Starting point: `79327e6`. The new dashboard uses the existing recommendation service,
MusicProvider, library endpoints and persistent queue. Recently played reuses the
recommendation history read. New releases include ordered tracks and use one batched
saved-album lookup. Mixes are computed on page load. The dashboard adds no tables,
migrations, dependencies or background jobs.

The home design pairs original landscape artwork with light and dark theme tokens,
responsive shelves, a grouped sidebar, accessible track dialogs, and route-specific
loading and error states. The mobile navigation remains available alongside the player.

**Verification** — Production build, typecheck, lint, 247 Vitest tests and 14 Chromium
journeys passed on Windows with isolated PostgreSQL. Dashboard coverage includes
empty listening history, matching favorites across duplicate cards, mix and album
playback, keyboard save, dialog dismissal, horizontal scrolling and search navigation
with the persistent player. At 320px the ranked list initially forced horizontal overflow.
The layout now constrains its grid column. Checks cover 320, 390, 768, 1024 and 1440px.
Physical devices, other browser engines and third-party media availability remain unverified.

## Previous milestone (1 January 2027)

**Phase 0** began on `main` at `2d9158d`. The checkout lacked 42 tracked files, including
the API routes, auth forms, detail pages and all four migrations. Restored those paths from Git
with the owner's approval. Kept the existing Socket.IO loopback change and landing gradient.
The supplied landing page's TypeScript suppression failed lint and was removed. The owner
authorized a checkpoint on `wip/phase-1-reliability`. The local preview uses a separate
temporary database. The original database is unchanged.

At baseline, none of the eight previous updates was integrated. Spectrum, the preview MP3 and the public
Playwright spec were missing entirely. The other five files still lacked those changes.
The rebuilt landing page uses a **new** 32-second Sound instrumental called Afterglow.
The historical ZIP and its audio were unavailable. The main application still uses the existing
fictional catalog and its development preview URLs.

**Baseline evidence.** Initially all five scripts failed because the installed tools were
incomplete. Reinstalled from the lockfile and regenerated Prisma and Next route types.
The recovered baseline in a separate Git copy passed 235 tests in 23 files. The earlier build
stopped on a Next.js warning after compilation. Applied Next.js and eslint-config-next 16.4.6.
Three cloud-backed Playwright files appeared as links to Node and were skipped. Rewriting their
contents as regular files restored discovery. Historical results below are retained for context.

### Phase 1 decisions and verification

| Area | Behavior and evidence |
|---|---|
| Guest playback | Real local MP3, Web Audio frequency analysis and projected canvas geometry. Orbit, Waves and Globe stop animating while paused, hidden, offscreen or in reduced motion. No history writes. |
| Catalog player | One active media element per play. Queue entries retain occurrence identity even for equal IDs. Manual Next advances in repeat-one. Natural endings start a new play for repeat-one or a wrapped queue. Source errors stop for an explicit retry. |
| History and insights | The media clock counts positive deltas while playing. Seeking discards the previous anchor. Cumulative samples share a UUID. A unique user/session index, insert-once semantics and conditional updates prevent duplicates and backwards updates. Older plays count toward activity, with unknown time omitted. The latest 1,000 plays form an explicit UTC window. |
| Playlists | PostgreSQL row lock on the parent serializes writes. Check permissions and duplicates inside the transaction. Append at maximum position plus one. Leave gaps after removals and reorder via temporary negative positions. Smart and disabled collaboration permissions apply to removals too. |
| Discovery | Rules surface actual genre, mood, activity, favorite artist, recent album, language or catalog popularity signals. Language contributes eight points once. Candidate ordering and tie breaks are deterministic. |
| Data access | Home reuses a preferences read and selects only display names for playlist owners. Library hydrates liked and recent tracks together. Party queue broadcasts hydrate once, with votes projected per recipient. Playlist writes avoid fetching the full detail view. |
| Social playback | Socket.IO passes parsed request cookies to NextAuth. The Next request adapter loads after the custom server initializes. Clients rejoin on reconnect, pause on disconnect and expose retry and resync controls. Heartbeats skip paused audio and cannot restart paused rooms. |

**Database change.** `20261231120400_playback_sessions` adds nullable UUID and millisecond
columns and a unique index to RecentlyPlayed. No backfill. Prisma migrate dev refused a
noninteractive unique-index prompt, so Prisma migrate diff generated the SQL against an isolated
four-migration database. Reviewed the SQL, applied it there with migrate deploy and verified zero
schema diff. All 33 historical plays retained their original field values, with both new
columns null. Also applied all five migrations to fresh temporary PostgreSQL 19 databases.
Always migrate before seeding or using the new client. An early seed against the old test schema
failed on the missing column. New test databases were migrated before seeding.

**Current test evidence.** Typecheck, lint, production build and 247 Vitest tests across 24
files passed. The API suite mocks Prisma and the Socket.IO tests use real clients with a fake
database and authentication. Chromium uses the real custom Node server, credentials sessions
and isolated PostgreSQL. Test interception supplies the local preview to exercise audio decoding
without relying on remote catalog clips. Blocked autoplay and failed media are simulated.
All 12 Chromium tests passed on a fresh migrated and seeded database. Two independent
browser contexts exercised party synchronization and reconnection. The Socket.IO voting
test now awaits each add broadcast before voting, fixing an intermittent stale event read.
See the [desktop](docs/screenshots/preview-1280.png), [mobile](docs/screenshots/preview-375.png)
and [light](docs/screenshots/preview-light.png) screenshots. The preview was checked at
320, 375, 390, 768, 1024, 1280 and 1440 CSS pixels.

Verification used `npm run db:generate`, `npm run db:deploy`, `npm run db:seed` on isolated
databases, `npm run test -- --maxWorkers=3`, `npm run lint`, `npm run typecheck`,
`npm run build` and `npm run test:e2e -- --workers=1` with `E2E_PRODUCTION=1`.
The local preview uses `npm start` with a loopback bind address. Visit `/` and choose
**Play preview**. Use a fresh test account for signed-in features.

### Historical feature inventory

The evidence in this table includes earlier owner walkthroughs. Only the results above and the
current browser run are from this work session.

| Area | Evidence |
|---|---|
| Auth: credentials login/signup, bcrypt hashing, JWT sessions, protected routes, signup + login rate limiting | Automated (signup API, schemas, limiter); login flow Manual |
| Search / discover filters (input validated → 400) | Automated (validation); UI Manual |
| Player: queue, shuffle, repeat, reorder, keyboard shortcuts | Automated (store logic, 14 tests); audio engine + UI Manual |
| Library: likes, saved albums, follows, history | Automated (401s, 404-on-unknown-id, user scoping); UI Manual |
| Playlists: CRUD, reorder, folders, public/private | Automated (authorization + validation); UI Manual |
| Collaboration: invites (accept/decline), contributor/moderator permissions, collaborator management, activity feed | Automated (≈40 API tests: every mutating route rejects anonymous; owner/moderator/contributor/stranger matrix; invalid/expired/duplicate/owner tokens) |
| Recommendations (rule-based + explanations) | Automated (scoring/explanations); DB query layer Manual |
| Party rooms: join, shared votable queue, host-only controls, synced playback | Handler/API coverage exists; the 11 real Socket.IO integration tests are currently blocked by sandbox loopback `EACCES`; **real multi-browser sync Unverified** |
| Like / follow / save-album / add-to-queue / add-to-playlist actions on track, album, artist pages and track lists | Automated (15 component tests: optimistic update, rollback on failure, double-click guard, 409 handling, outside-click/Escape dismissal; plus API tests) |
| Demo catalog: 19 fictional artists, 19 albums, 57 tracks across all 9 languages, generated cover art, seeded demo-listener history/likes/follows | Automated (10 integrity tests: unique slugs, valid enums, references resolve, every language covered, durations match audio) ; reseed itself Manual |
| Similar tracks (explainable weighted scoring) | Automated |
| **Global navigation**: desktop sidebar + mobile bottom tab bar (+ More menu), active-page state, user card, sign-out; hidden for signed-out visitors and on landing/login/signup | Automated (21 tests: visibility rules, links, `aria-current`, sign-out, More menu, Escape, player offset); **visual layout Unverified in a browser** |
| Insights, profiles, sharing | Manual |
| Security hardening (see below), health endpoint, prod env validation | Automated where marked |
| Onboarding music preferences: persisted languages, genres, moods, skip/update flow, personalized recommendation context | Automated (preference schema/API); database migration applied; onboarding UI Manual |
| Feature 2 player polish: shared audio engine, responsive mini-player trigger, full-screen Now Playing dialog, seek/queue/action controls | Automated (31 focused player tests; full suite 224 tests); browser playback and viewport behavior Manual |
| Feature 3 smart playlists: typed AND rules, owner-scoped liked/recently-played filters, refresh-on-open, rule editor, and mutation authorization | Automated (smart-rule unit tests, playlist authorization tests, typecheck, lint, build); browser workflow Manual |
| Feature 4 share previews: generated Open Graph/Twitter cards for catalog pages, public playlists, and profiles; private playlist/party metadata protection | Automated (metadata tests, typecheck, lint, build); social-client rendering Manual |
| Final V1 polish: collaborative playlist add permissions, dedicated Now Playing track sharing, centralized Discover taxonomy, playlist and party artwork | Automated (typecheck, lint, build, focused component/realtime tests); browser visual review Manual |
| Stage 1/2 UI consistency pass: default Discover results/reset/error state, artwork-led recommendation and playlist cards, queue artwork, actionable library empties, insights hierarchy, player loading announcement, short demo-preview labeling | Automated (typecheck, lint, affected component/player tests); browser responsive review Unverified |

## Current phase
Phase 2 covers the design system, navigation and authenticated dashboard.

## In progress
- UI polish: shared tokens, focus states, artwork fallback treatment, search, library, playlists, home,
  party, queue, and player surfaces have been refined. Discover, insights, profile, and auth pages
  still need the same page-header treatment.

## Remaining
- Browser verification of the full-screen player on desktop, tablet, and mobile, including real audio playback, navigation persistence, queue dismissal, and touch targets.
- Artwork now renders on track/album/artist pages, track lists, search, library, discover, playlist rows,
  home sidebar, player bar, playlist detail, and party current-track surfaces.
- Verify loading, empty and error states on remaining pages.

## Known limits
- The guest preview is separate from catalog playback. Party playback and guest previews do not feed private history.
- A browser crash, a lost final request or the short interval before a seek can undercount playback.
  Client timing is self-reported. It is suitable for personal insights, not billing or royalties.
- Large libraries still need pagination. Profile larger data before changing substring search indexes,
  candidate limits or the recommendation algorithm. No representative load benchmark has been run.

## Technical Debt
- The sidebar stops above the player bar using a constant (`PLAYER_BAR_HEIGHT` in `components/shell/app-shell.tsx`); if the player bar's height changes, update it.
- The guest preview and dashboard have light theme checks. Other pages still need a full light theme review.
- Demo audio clips are only 3, 6 and 9 seconds long, so demo tracks are listed with those true durations. Longer clips remain deferred until a legally verified source and attribution are documented.
- Playlist authorization still loads playlist track relations alongside permission data; separate catalog
  hydration is now separated through `MusicService`; persistence entries remain available for authorization.
- API tests mock Prisma: they prove handler/authorization logic, not SQL, constraints, or cascades. A real-Postgres integration suite (CI service container) would close this gap.
- Rate limiting and Socket.IO rooms are in-process → single instance only.
- `authorize()` skips the bcrypt comparison when the email doesn't exist (minor timing side-channel for account enumeration).
- Party rooms are never expired/cleaned up; if the host disconnects, host controls stay unavailable until they return.
- Discover UI now imports the filter constants from `lib/music/taxonomy.ts`.
- Private playlists return 403 rather than 404 (reveals that an unguessable id exists).
- UI has not yet had a full desktop/tablet/mobile browser review after the latest refinement pass.
- New-user onboarding and Profile taste editing have not yet had a manual browser walkthrough.
- Feature 2 Now Playing currently initializes its like control from `/api/library`; the brief initial unliked state before that request resolves is functional but could be refined with a dedicated favorite-state endpoint.
- Now Playing shares the dedicated `/tracks/:id` URL; other share controls retain current-page behavior.
- Smart playlist rules accept artist IDs or slugs; the editor does not yet provide artist autocomplete.
- Social preview cards have not yet been inspected in Slack, Discord, WhatsApp, or Twitter/X link composers; production previews require a public HTTPS `NEXTAUTH_URL`.

## Deployment Blockers
1. The source local database still reports `0_init` as unapplied. A verified backup and isolated
   clone were created; the documented baseline resolution and `db:deploy` procedure passed on the
   clone. The source database was not modified.
2. Browser verification still needs real devices, other browser engines, public social previews,
   and actual deployment transport. Keep the demo catalog private until licensing is verified.
3. Needs a host with a long-running Node process + WebSocket support + Postgres (not Vercel/serverless). See `docs/DEPLOYMENT.md`.
4. Staging secrets: real `NEXTAUTH_SECRET` (server refuses to start otherwise), `NEXTAUTH_URL`, and managed Postgres.
5. Recheck production dependency advisories at release. The earlier audit below is historical.

## Historical release gate evidence (2026-11-01, commit `49298ba` plus local changes at that time)

- Dependency upgrades: Next.js and `eslint-config-next` 16.4.3; Zod 4.6.7; Socket.IO 4.8.4;
  Engine.IO 6.6.11; source-map-js 1.2.2; Prisma client/CLI remain 6.19.3.
- `npm audit --omit=dev --json`: 0 critical, 0 high, 0 moderate, 0 low after the
  `deepmerge-ts@8.0.2` override. Prisma and `@prisma/client` remain 6.19.3.
- `npm run typecheck` and `npm run lint` passed. `npm audit --omit=dev --json` reports
  0 critical, 0 high, 0 moderate, and 0 low vulnerabilities. The non-party Vitest suite passed
  224 tests across 22 files; the 11 Socket.IO tests are blocked by sandbox loopback `EACCES`.
  The production build remains unverified because of the Windows/OneDrive `.next` directory lock.
- Fresh isolated PostgreSQL deployment passed all four migrations, including the forward-only
  collaborator enum compatibility migration.
- Existing-database clone: binary backup verified (87,231 bytes), restored to a separate database;
  `migrate resolve --applied 0_init`, `db:deploy`, and final `migrate status` passed. The first
  schema comparison exposed missing collaborator enum values; after applying the compatibility
  migration, `prisma migrate diff` reported no difference. The source database was not changed.
- Playwright: 7 passed, 0 failed, 0 skipped, using isolated `sangeethub_e2e` PostgreSQL and
  out-of-band credentials. Playwright was aligned to `localhost` and given a 15-second assertion
  timeout because Next.js development compilation/authentication exceeds the default timeout.
- Production server startup and health endpoint were previously verified with HTTP 200. A cloned
  production server started successfully. Desktop and mobile login pages showed no horizontal
  overflow; authenticated playback, queue, party-room synchronization, reconnection, and full
  responsive player checks remain manual/unverified.
- Current `HEAD` is `49298ba`; dependency, migration, documentation, and polish changes remain
  uncommitted in the working tree and must be reviewed/committed before deployment.

## Future Features (intentionally deferred)
Next comes Phase 3, the expanded player. Later milestones cover
cross-language discovery and feedback, social listening, private reports and profiles, and
production verification. Keep the existing player, MusicProvider and single-server architecture.

Smarter/ML recommendations, natural-language search, AI playlist generation, richer party features (host handoff, room expiry), PWA/offline,
nonce-based Content-Security-Policy, shared rate-limit/socket store for multi-instance, followers/social graph, real licensed music provider.

## Last Audit
- **Date / baseline:** 2026-10-12, commit `f1819db`.
- **Test suite:** 12 files, 146 tests passing (was 61). Lint clean.
- **Found & fixed:**
  - *Crash:* any logged-in user could take down the whole server by emitting a malformed party socket event (payload destructuring threw inside async handlers → unhandled rejection). All payloads now Zod-validated; regression-tested against the old code.
  - *Bug:* party "add to queue" silently failed after any earlier item was removed/skipped (`position = count` collided with `@@unique([roomId, position])`). Now max+1 with retry; regression-tested.
  - *Deploy:* `tsx`/`cross-env` (needed by `npm start`) were devDependencies; `HOSTNAME` env var collides with container hostnames.
  - *Security:* signup/login brute-force protection, `javascript:` playlist cover URLs rejected, discover filters validated (400 not 500), FK errors → 404, signup race → 409, security headers, production env validation, seed refuses known admin password in production, queue size cap.
  - *Lint:* 1 error (unescaped apostrophe).
- **New:** `GET /api/health`, `docs/DEPLOYMENT.md`, API-layer + realtime test suites.
