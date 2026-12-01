# Project Grogu: my notes

My own notes on the Grogu frontend. I read them when I come back to the project
or before I talk about it in an interview. They explain **what** it is, **how**
the frontend is built, and **why** it was built that way.

> Grogu is a team project (git history shows two main contributors). In an
> interview, say "we" for the product and be specific about which parts I built.

**How to use these notes**

- 5 minutes before an interview: read §1 (pitch), §19 (numbers) and skim §18 (Q&A).
- When revisiting the code: read §4–§7, then use the §20 cheat sheet to find files.
- When asked "what would you change?": go to §16 (decisions) and §17 (next steps).

---

## Contents

1. [The pitch](#1-the-pitch)
2. [The product in one page](#2-the-product-in-one-page)
3. [Tech stack and why](#3-tech-stack-and-why)
4. [Architecture: the big picture](#4-architecture-the-big-picture)
5. [Data flow](#5-data-flow)
6. [Routing and rendering](#6-routing-and-rendering)
7. [Auth and sessions](#7-auth-and-sessions)
8. [State management in detail](#8-state-management-in-detail)
9. [Error handling](#9-error-handling)
10. [Forms](#10-forms)
11. [How the main features work](#11-how-the-main-features-work)
12. [Frontend security](#12-frontend-security)
13. [Design system, accessibility and motion](#13-design-system-accessibility-and-motion)
14. [Testing and CI](#14-testing-and-ci)
15. [Folder structure](#15-folder-structure)
16. [Decision log and trade-offs](#16-decision-log-and-trade-offs)
17. [Limitations and what I would do next](#17-limitations-and-what-i-would-do-next)
18. [Interview Q&A](#18-interview-qa)
19. [Numbers to remember](#19-numbers-to-remember)
20. [Where is X? (cheat sheet)](#20-where-is-x-cheat-sheet)
21. [Glossary](#21-glossary)
22. [Docs in this repo that are out of date](#22-docs-in-this-repo-that-are-out-of-date)

---

## 1. The pitch

**30 seconds.**
Grogu is a two-sided playtesting platform. Indie game studios publish a
playtest, recruit real players, and get structured, comparable feedback. Testers
discover unreleased games, apply, play, submit feedback, and earn reputation,
game keys or cash. I worked on the Next.js frontend: a TypeScript App Router
app with four role-based areas. It talks to a .NET + PostgreSQL API, and its
data layer is built around a single "seam" so that moving from mock data to the
real API didn't touch any page or component.

**2 minutes (add these).**
- **Architecture:** components read through selector hooks and write through a
  service layer. A Zustand store caches one server snapshot
  (`GET /api/v1/bootstrap`) that is scoped to the logged-in user. Selector
  hooks join collections locally (a playtest row with its game, studio,
  applicants and feedback).
- **Rendering:** public pages are server-rendered from a cached anonymous
  snapshot for fast first paint and SEO, then hand over to live client state
  once it loads. Authenticated areas are client-rendered behind a role guard.
- **Interesting parts:** a playtest lifecycle state machine mirrored on client
  and server; a gated tester workspace (download → tasks → feedback); AI
  feedback summaries and tester matching that degrade gracefully when the AI is
  off; Razorpay checkout to fund reward pools; a safe Markdown renderer that
  never injects HTML.
- **Quality:** strict TypeScript, Zod-validated multi-step forms, 106 unit
  tests on pure domain logic, and CI that runs lint, typecheck, tests and build
  on every push.

---

## 2. The product in one page

**Problem.** Small game studios struggle to find the right players (platform,
genre, experience) to test their games. Feedback from friends arrives late, is
unstructured, and is hard to compare or act on.

**Users.**

| Role | Wants | Area of the app |
| --- | --- | --- |
| Developer / studio | Relevant testers, comparable feedback, what to fix next | `/developer/*` |
| Tester | Interesting games, a visible track record, rewards | `/dashboard`, `/tests`, `/profile`, ... |
| Visitor (signed out) | Browse before signing up | `/`, `/discover`, `/testers`, `/studios`, `/games/{slug}` |

**Core loop.**

```mermaid
flowchart LR
    A[Studio creates game + playtest] --> B[Publishes: recruiting]
    B --> C[Tester applies with a message]
    C --> D{Studio decides}
    D -->|accept| E[Tester workspace: download build]
    E --> F[Complete tasks]
    F --> G[Submit structured feedback]
    G --> H{Studio reviews}
    H -->|approve| I[Rewards: reputation + key + cash]
    H -->|reject| J[Reason shown to tester]
    G --> K[Analytics + AI summary]
```

**Features I should be able to list.**
- Public: landing, Discover (search, sort, filters), playtest detail, tester and
  studio directories, public game page with reviews and a **Report a bug** form.
- Accounts: signup by role, login, forgot/reset password, demo accounts.
- Developer: dashboard, games (with reward-key inventory and a share badge), bug
  inbox, reviews, a 5-step playtest wizard, manage-playtest tabs (Overview,
  Applicants, Testers, Feedback, Analytics), cross-playtest analytics, reward
  pool funded through Razorpay, suggested testers with invites.
- Tester: dashboard with "Recommended for you", applications, my tests, a gated
  workspace, a 3-step feedback form with media, a rewards page, a profile, a UPI
  id, notifications.
- Reputation: points for real activity, 8 levels (Newcomer 0 → Legend 600).
  Levels are computed on the server only.

---

## 3. Tech stack and why

| Concern | Choice | Why (what to say) |
| --- | --- | --- |
| Framework | **Next.js 16, App Router** | Server Components for SEO and fast public pages; nested layouts per role; file-based routing |
| UI library | **React 19** | Comes with Next 16; `useSyncExternalStore` used for safe hydration |
| Language | **TypeScript (strict)** | `lib/types.ts` is the API contract; no `any` |
| Styling | **Tailwind CSS v4** | CSS-first `@theme` tokens in one file (`app/globals.css`); dark mode via a class |
| Primitives | **Radix UI** + shadcn-style components | Accessible dialogs, menus, tabs and selects without writing focus handling myself |
| Forms | **React Hook Form + Zod** | Uncontrolled inputs (fewer re-renders); one schema gives both validation and types |
| Client state | **Zustand** (+ `persist`) | Tiny, no provider, selector-based subscriptions; persists only the session |
| Charts | **Recharts** | Declarative React charts; themed from design tokens |
| Icons / motion | lucide-react, Motion, CSS keyframes | Motion respects `prefers-reduced-motion` |
| Tests | **Vitest** | Fast, ESM-native, same `@/` alias |
| CI | GitHub Actions | lint → typecheck → test → build on every push and PR |
| Backend (not mine to explain in depth) | ASP.NET Core (.NET 5), PostgreSQL (Neon), JWT | Controllers call PostgreSQL functions that return the JSON shape the frontend expects |
| Third-party | Razorpay Checkout, Cloudflare Turnstile, Gemini (server-side only), Resend (server-side email) | Loaded on demand, or kept on the server |

What we deliberately did **not** add: TanStack Query, an auth library, a
Markdown library, an ORM, or any client-side AI SDK. AGENTS.md has a rule
against adding dependencies just because they're convenient.

---

## 4. Architecture: the big picture

### The system

```mermaid
flowchart LR
    Browser -->|"HTML (SSR/streamed)"| Next[Next.js server]
    Next -->|"anonymous GET /bootstrap (cached 60s)"| API
    Browser -->|"JSON + Bearer token"| API[ASP.NET Core API /api/v1]
    API --> PG[(PostgreSQL / Neon\ngrogu_* functions)]
    API -.->|server-side only| Gemini & Razorpay & Resend
    Browser -.->|checkout.js| RZP[Razorpay Checkout]
    Browser -.->|widget| CF[Turnstile]
```

The browser calls the API **directly** (CORS). The Next server only calls the
API for the anonymous public data it renders. There is no BFF (backend-for-
frontend) layer, which is why `NEXT_PUBLIC_API_BASE_URL` is public.

### The frontend layers (the most important diagram)

```
┌──────────────────────────────────────────────────────────────────┐
│ app/**            Routes. Thin server page.tsx → client feature  │
├──────────────────────────────────────────────────────────────────┤
│ components/**     UI. READS via hooks, WRITES via services.      │
│                   Never touches the store directly.*             │
├───────────────────────────────┬──────────────────────────────────┤
│ lib/hooks/**  (reads)         │ lib/services/**  (writes + API)  │
│ selector hooks over the cache │ THE SEAM. Only place that fetch()│
│ useRemote / useAiResource     │ http.ts: base URL, token, errors │
├───────────────────────────────┴──────────────────────────────────┤
│ lib/store/grogu-store.ts   Zustand: cache of GET /bootstrap      │
│                            + session. Only session is persisted. │
├──────────────────────────────────────────────────────────────────┤
│ lib/domain.ts   Pure joins, filters, aggregates, state machine   │
│ lib/types.ts    Domain types = the API contract                  │
│ data/index.ts   Server-Component accessors (public snapshot)     │
└──────────────────────────────────────────────────────────────────┘
```

\* A few components read raw store fields with `useGroguStore` (for example
`manage-playtest.tsx` reads `users`). All writes still go through services.

**The rule:** *components call hooks to read and services to write. Nothing
else fetches; nothing outside services mutates the store.*

**Why it matters (the story to tell).** The app was first built against mock
data in a local store, behind service functions that were already `async` and
returned domain types. When the real API arrived, only the service bodies and
the store's source changed (`setTimeout` → `fetch`). Pages, components and
selector hooks stayed the same. `lib/mock-auth.ts` still exists only as a
re-export, because components import from that path. It's a leftover from
that migration.

---

## 5. Data flow

### 5.1 Read path (client)

```mermaid
sequenceDiagram
    participant L as Root layout
    participant P as GroguProvider
    participant S as Zustand store
    participant A as API
    participant H as Selector hook
    participant C as Component
    L->>P: mounts on every route
    P->>S: wait for persist rehydration (session)
    P->>S: refresh()
    S->>A: GET /api/v1/bootstrap (Bearer token if any)
    A-->>S: snapshot scoped to this user
    S->>S: applySnapshot() → status "ready"
    C->>H: usePlaytest(id)
    H->>S: select raw arrays (playtests, games, users)
    H-->>C: useMemo(joinPlaytest(...)) → PlaytestWithRelations
```

- **One snapshot, not an endpoint per view.** `GET /api/v1/bootstrap` returns
  every collection (users, games, playtests, applications, feedback, progress,
  notifications, keys, ledger, reputation, ...), **scoped by the token**: an
  anonymous caller gets public rows only; a user also gets their private rows
  and the rows for playtests they own.
- **Selector hooks** (`lib/hooks/use-grogu.ts`, ~37 hooks) select *stable raw
  arrays* from the store and derive with `useMemo`. Because the selected values
  are store references, no `useShallow` is needed, and they only re-render
  when those arrays change.
- **Joins live in `lib/domain.ts`** (pure functions), so the same logic runs in
  client hooks and server accessors, and is unit-tested.
- **Freshness:** `GroguProvider` re-fetches whenever the tab becomes visible
  again (`visibilitychange`), so a developer who accepted someone in another
  tab sees the updated roster.

### 5.2 Write path

```
click → lib/services/<x>.verb()
          → apiFetch(POST/PATCH ...)            server validates + writes
          → store.applyEntity(collection, entity)  instant UI update (upsert by id)
          → void store.refresh()                 re-read snapshot for side effects
```

Why both? A single write often changes **more than the returned entity**:
accepting an applicant also creates a progress row, bumps counters and adds a
notification. `applyEntity` gives instant feedback; `refresh` picks up the
derived state the server computed. Counts like `applicantCount` are **never
computed on the client**, so client and server can't disagree.

This is **not optimistic UI**. We wait for the server response before updating,
so there is no rollback logic to write. The trade-off is a short wait per
action, shown with loading states on buttons.

### 5.3 Server path (public pages)

`data/index.ts` is what Server Components call. It:
- fetches the **anonymous** bootstrap with `cache: "force-cache", revalidate: 60`,
  so all visitors share one cached document for a minute;
- **degrades to an empty snapshot** if the API is down (marketing pages still
  render; an error page helps nobody);
- reuses the same `lib/domain.ts` joins as the client.

Why the 60s cache: the API is on a free host that cold-starts (it can take up to
a minute after being idle). Discover also streams its list behind `<Suspense>`
so the heading paints immediately while the server waits.

`app/layout.tsx` sets `dynamic = "force-dynamic"` so pages render per request
and the cached snapshot refreshes on schedule instead of being frozen into the
build.

### 5.4 The server → client handoff (no hydration mismatch)

Public detail pages get server data as a prop and switch to the live store once
it's ready:

```tsx
// components/playtests/playtest-detail.tsx
const hydrated = useHydrated();
const fromStore = usePlaytest(playtestId);
const playtest = hydrated ? fromStore : (initialPlaytest ?? undefined);
```

`useHydrated()` (`lib/hooks/use-hydrated.ts`) is true only when **both**:
1. Zustand's `persist` has rehydrated the session from localStorage (read via
   `useSyncExternalStore` with a **server snapshot of `false`**, so the server
   render and the first client render agree), and
2. the first bootstrap has settled (`ready` **or** `error`, so a failure never
   leaves a spinner forever).

Result: content on first paint, no SSR/CSR mismatch, and no flash of an empty
state while the API responds.

### 5.5 Data that is not in the bootstrap

| Kind | Hook | Used for |
| --- | --- | --- |
| Per-screen remote data | `useRemote(key, load)` (`lib/hooks/use-remote.ts`) | Bug inbox, public game page refresh, reward-pool history |
| AI-backed, refreshable | `useAiResource` → `useInsight`, `useMatching` | Feedback summary, suggested testers, recommendations |

`useRemote` is a small hand-written "query hook". It keys on a string (`null`
means "don't load yet"), handles cancellation on key change, keeps old data
visible during a reload, and derives `loading` instead of storing it.
(TanStack Query would replace it.)

`useAiResource` loads the resource into the store. If the server says it's
`stale` **and** `aiEnabled`, it asks for a fresh AI version **once per key per
mount**, so a failing AI can never become a retry loop. The server also applies
its own cooldown and quota.

`lib/services/dedupe.ts`: overlapping calls with the same key share one
in-flight promise. It's used for AI resources and the payments config, so a
double-fired effect (React Strict Mode) or a click during an auto-refresh
doesn't send two requests where the slower, staler one wins.

---

## 6. Routing and rendering

**Route groups** (folders in parentheses) share a layout without adding a URL
segment:

| Group | Layout | Examples |
| --- | --- | --- |
| `(marketing)` | `SiteHeader` + `SiteFooter`, session-aware | `/`, `/discover`, `/playtests/[id]`, `/testers`, `/studios/[id]`, `/games/[slug]`, `/games/[slug]/report` |
| `(auth)` | Split screen: form + game art | `/login`, `/signup`, `/forgot-password`, `/reset-password` |
| `(tester)` | `AppShell role="tester"` | `/dashboard`, `/applications`, `/tests/[id]`, `/tests/[id]/feedback`, `/rewards`, `/profile` |
| `(developer)` | `AppShell role="developer"` | `/developer/dashboard`, `/developer/games/[id]/bugs`, `/developer/playtests/[id]`, `/developer/analytics` |

37 `page.tsx` routes in total.

**Page pattern.** `page.tsx` is a thin **Server Component**: it exports
`metadata`/`generateMetadata`, `await`s `params` (a Promise in Next 15+), and
renders a **client feature component** from `components/`. About 94 of ~137
component files are `"use client"`, mostly forms, dashboards and anything that
reads the store.

**Other rendering details worth mentioning.**
- `generateStaticParams` on `/playtests/[id]`; new playtests render on demand.
- `generateMetadata` builds titles/descriptions from data
  (`markdownToPlainText(summary, 160)`).
- `notFound()` only for a real 404: `getPublicGamePage` returns `null` for
  *unknown slug* but `undefined` for *API unreachable* (then the client retries).
  This avoids showing a 404 just because the API was cold.
- `/games/[slug]/report?v=1.2.0&src=badge`: studios embed a badge in their game;
  `v` pre-fills the build version (trimmed to 64 chars), `src=badge` records the
  source, and the page is `noindex`.
- `?tab=` deep-links manage-playtest tabs (validated against a `TABS` const).
- `useSearchParams` consumers are wrapped in `<Suspense>` (a Next requirement).
- SEO: `app/sitemap.ts`, `app/robots.ts` (disallows private areas), Open Graph
  and Twitter metadata, JSON-LD `Organization` in the root layout.

---

## 7. Auth and sessions

**Flow.**

```mermaid
sequenceDiagram
    participant F as Login form
    participant S as authService
    participant A as API
    participant Z as Store
    F->>S: login({email, password})
    S->>A: POST /api/v1/auth/login (no token)
    A-->>S: { token, expiresAt, user, role }
    S->>S: setAuthToken(token) → memory + localStorage
    S->>Z: setSession(session) then await refresh()
    Z->>A: GET /bootstrap with Bearer token
    A-->>Z: scoped snapshot (confirms session)
    S-->>F: session → redirect to role home (or ?next=)
```

Key points:
- **Token storage:** `lib/services/http.ts` keeps it in a module variable (fast,
  works before the first render) mirrored to `localStorage["grogu.auth.token"]`
  so it survives reloads. Errors from storage (private mode) are caught; the
  token still works for that tab.
- **The server is the authority on who you are.** Every snapshot re-confirms the
  session; if the token has expired the snapshot has no session and the stale
  one is dropped. A **401** on refresh clears the token and the cache, and the
  user carries on anonymously instead of being stuck in a broken signed-in
  shell.
- **Logout** calls the API, but tokens are stateless JWTs, so it clears the
  client copy either way (no server revocation). Docs mention 12-hour expiry.
- **Login returns only after the data is loaded** (`await refresh()`), so the
  dashboard has data the moment we redirect.
- **Role guard:** `useRequireRole(role)` in `AppShell`. Signed out → `/login?next=...`,
  wrong role → the other role's home. While loading it renders a skeleton, so
  protected UI never flashes.
- **Client guards are UX, not security.** The API enforces ownership and roles
  (for example only the owning studio can decide applications; only accepted
  testers get build links). The client also checks ownership
  (`playtest.developerId !== user.id` → "not found") so it doesn't render a
  screen that would fail anyway.
- **Password reset:** the request endpoint answers the same way whether the
  email exists or not (no account enumeration); a reset signs out all other
  sessions. A 404 is translated into "server doesn't support reset yet",
  because that endpoint never returns 404 for an unknown email.
- **Signup extras:** a dependency-free password strength meter
  (`lib/password-strength.ts`: length, variety, common passwords, sequences,
  keyboard rows, the user's own name or email). It's advice only; the API
  enforces the rule. "Detect my city" uses browser geolocation plus a
  reverse-geocode call, and keeps only the place name.

---

## 8. State management in detail

`lib/store/grogu-store.ts`, one Zustand store:

| Field | What |
| --- | --- |
| collections | `users, testerProfiles, developerProfiles, games, playtests, applications, feedback, notifications, testProgress, gameKeys, ledgerEntries, reputationEvents, reputationRules, reputationLevels, gameActivity` (from bootstrap) |
| on-demand | `insights`, `testerSuggestions`, `playtestRecommendations` (not touched by a snapshot refresh) |
| `session`, `wallet` | who is signed in; the tester's balance + UPI id |
| `status` | `idle → loading → ready \| error` |
| `loadError` | message for a retry UI |

**Actions (the whole API):** `applySnapshot`, `refresh`, `setSession`, `applyEntity`.
No business logic lives in the store anymore. Cross-entity effects are the
server's job.

**Persistence:** only `session` (key `grogu-store-v2`, version 3, `partialize`).
Why not the collections?
1. They're per-user; on a shared computer the next person could read the
   previous account's data from localStorage.
2. They go stale anyway; we re-fetch on every load.

The `migrate` step **drops** old persisted state instead of converting it,
because older versions stored mock ids that don't exist in the real API.

**Refresh semantics:** if already `ready`, a refresh keeps status `ready`
(no skeleton flash on background refreshes); only the first load shows
`loading`. Abort errors are ignored.

**Why Zustand, not Context or Redux:** Context re-renders every consumer on any
change; Redux is heavier than this needs. Zustand gives selector subscriptions,
works outside React (services call `useGroguStore.getState()`), and has
`persist` built in.

---

## 9. Error handling

One error type: `ServiceError(message, code, status)` with codes
`not-found | invalid-credentials | conflict | forbidden | validation | network | server-error`.

- The API returns `{ message, code }`; `http.ts` passes the code through, and
  falls back to a code derived from the status (400→validation, 401, 403, 404,
  409, 5xx) when the response didn't come from the API (for example a proxy error page).
- **Network failure** gives a message that names the API URL and the env var.
  That's the most common dev mistake: the backend not running or on the wrong port.
- **Context-aware rewrites:** a 404 on `/bootstrap` means "this API build
  predates `/api/v1`", not "not found". Same idea for password reset.
- **Degrade, don't crash:** server accessors return empty data; AI failures are
  never errors (the server falls back to a rule-based result and sends a
  `notice`); only "couldn't load at all" is shown as an error.
- **Defensive normalisation:** `normalizeGame`/`normalizePlaytest` fill fields
  that newer API versions add (`slug`, `links`, `rating`, `cashFunded`), so a
  frontend deployed ahead of the backend doesn't crash.
- UI states everywhere: `EmptyState`, `ErrorState`, `LoadingState`,
  `SuccessState`, and skeleton shapes in `components/ui/states.tsx`.

---

## 10. Forms

React Hook Form + Zod via `@hookform/resolvers`.

- **Playtest wizard** (`components/playtests/playtest-form.tsx`, the largest
  file at ~1,100 lines): 5 steps (Game → Test information → Requirements →
  Tasks & reward → Review). Each step has its own field list (`STEP_FIELDS`);
  **Next** calls `trigger(STEP_FIELDS[step])` so only that step is validated
  before moving on. Tasks use `useFieldArray` (add/remove). Save as
  draft or publish is a `publish: boolean` in the same schema. `z.coerce.number()`
  handles number inputs. Types come from `z.input<typeof schema>`.
- **Feedback form**: 3 steps (Ratings → Your report → Wrap up), same per-step
  `trigger` pattern, `Controller` for the custom star-rating radio inputs, and
  media attachments that upload as soon as they're chosen.
- **Field component** (`components/ui/field.tsx`) wires label, hint, error and
  `aria-describedby` in one place.
- Client validation is for UX; **the server re-validates everything**.

---

## 11. How the main features work

### Playtest lifecycle: a state machine on both sides
`lib/domain.ts`:

```
draft → recruiting → in-progress → review → completed → archived
             └──────────→ closed ←────┘─────────┘      closed → archived
```

Plus "reopen" moves to undo a mistake (for example `review → recruiting`), but
reopening applications requires the closing date to be in the future.
`playtestStatusOptions()` gives the dropdown only the legal next states. The
**same table is enforced in the database** (`grogu_playtest_set_status`), so a
crafted request can't skip it. Only drafts are editable; published playtests
are locked (but access settings like build link and key can still change).

### Tester workspace (gated steps)
`components/tests/workspace.tsx`: three steps, where each unlocks the next.
Download build → required tasks (checklist; toggling calls the API) → feedback.
Locked steps explain *why* they're locked. The stage comes from the server's
`TestProgress` row. Build link, key and install notes are **blank in the API
response** unless the viewer is the owning studio or an accepted tester, so
they are never in the anonymous SSR HTML.

### Feedback review and rewards
The studio approves or rejects each submission once (approval is final).
Approval can grant reputation (+15, plus an optional bonus up to 50), a game key
from the game's inventory, and cash from the playtest's reward pool. The client
only shows what the server returns (`Feedback.rewards`, `wallet.balance` as the
sum of a ledger). **Levels are never computed on the client.**
`levelProgress()` only turns the server's numbers into a progress bar.

### AI feedback summary and matching (graceful degradation)
- The server calls Gemini (the key never reaches the browser). With no key, or
  when rate-limited or down, it returns a **rule-based** result with the same
  shape: `source: "ai" | "rules"`, plus `stale`, `aiEnabled` and `notice`.
- The UI labels it "AI summary" / "Automatic summary" or "AI-ranked" / "Rule-based order",
  and shows the `notice` as an explanation, not an error.
- Matching: the server decides eligibility and a 0–100 score with up to 3
  reasons; the AI may only **re-order** the list, never add people. The client
  never re-scores (`lib/matching.ts` only maps a score to "Strong / Good /
  Possible match").
- Studios can **Invite** a suggested tester (which sends a notification; the
  playtest shows "Invited" and ranks higher for that tester).

### Razorpay reward-pool payments
`lib/services/payments.ts`:
1. `createOrder` → API creates the Razorpay order (secret stays server-side).
2. `openCheckout` lazy-loads `checkout.js` once (a cached promise; on failure
   it resets so retry works), then opens the modal.
3. On success → `verifyPayment` sends the signed result; the API checks the
   signature and credits the pool.
4. If the browser closes between steps 2 and 3, a **Razorpay webhook** credits
   the pool, so a paid order is never lost.
The outcome is a discriminated union `paid | dismissed | failed`. A failed
attempt can be retried inside the same modal, so "failed" is only reported when
the user closes it.

### Uploads
`lib/services/uploads.ts`: per-kind rules (poster 5 MB, avatar 2 MB, review
image 10 MB / video 50 MB, bug image 10 MB) are checked on the client for a
**fast, specific message**. The server re-checks from the file's real bytes.
`FormData` is sent without setting `Content-Type` so the browser adds the
multipart boundary. Files are stored as `/uploads/<name>` paths and turned into
URLs by `assetUrl()`.

### Public game page, bug reports, reviews
`/games/{slug}` works signed in or anonymously. Anonymous posts are rate-limited
on the server and may require **Cloudflare Turnstile** (enabled only if
`NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set; the script is loaded on demand). The
bug form pre-fills the device from the user agent (`lib/device.ts`, for example
"Chrome 130 on Windows"), and the reporter can edit it. Studios triage in a bug
inbox with statuses (new, confirmed, in progress, fixed, won't fix, duplicate).

### Markdown rendering (custom and safe)
`lib/markdown.ts` parses studio-written text into a **typed AST**
(`Block`/`Inline` unions); `components/ui/markdown.tsx` renders it as React
elements. No `dangerouslySetInnerHTML`, raw HTML stays literal text, links
only for `http(s)`/`mailto`, and images become links. It's small, tested, and
has no dependency or sanitiser to keep up to date.

### Procedural game covers
`components/games/game-cover.tsx`: when a game has no poster, the cover is
generated as SVG from the genre (motif), `accentHue` (colour) and title (seed),
so it's deterministic. `GameArt` makes every game image crop the same way.

---

## 12. Frontend security

What I can say I paid attention to:

- **No secrets in the bundle.** Only `NEXT_PUBLIC_API_BASE_URL` and an optional
  Turnstile *site* key. Gemini, JWT, DB and Razorpay secrets stay on the server.
  `apiBaseUrl()` throws in production if the variable is missing, rather than
  silently pointing at `localhost`.
- **XSS:** no user content goes through `dangerouslySetInnerHTML` (only the
  static theme script and JSON-LD). Markdown is parsed to an AST.
  `safeHttpUrl()` blocks `javascript:`/`data:` links (for example a studio's
  website); `assetUrl()` only allows `https://` or `/uploads/<safe-name>`
  (no `..`).
- **Data exposure:** only the session is persisted; other users' emails come
  back as `""`; build access fields are blank for anyone not entitled to them.
- **Authorisation is server-side;** client guards are UX.
- **Known trade-off:** the JWT lives in localStorage, so it is readable by any
  XSS. The mitigations above lower that risk. The stronger design is an
  httpOnly, `SameSite` cookie set through a Next.js route handler/BFF, plus
  middleware-based route protection. (Good "what would you improve" answer.)

---

## 13. Design system, accessibility and motion

- **Look:** "playful arcade". Flat brand colours (grape `#5b3ff0`, gold
  `#ffc933`, coral, mint, azure, lilac, ink `#17142b`), 2px ink outlines, hard
  offset shadows with no blur, a pixel font for HUD labels. Designed in Figma
  and ported onto the existing components (the "UI rework" PR #4).
- **Tokens in one file:** `app/globals.css` (Tailwind v4 `@theme`). Components
  only use semantic utilities (`bg-surface`, `text-muted-foreground`,
  `border-line`). No raw hex values in components.
- **Themes:** light by default; dark is a `.dark` class. An inline script in
  `<head>` applies the saved theme **before first paint**, so there's no flash
  (hence `suppressHydrationWarning` on `<html>`).
- **Fonts:** `next/font/google` (Bricolage Grotesque, Figtree, Silkscreen) as
  CSS variables with `display: swap`. Self-hosted by Next, no layout shift.
- **Accessibility:** Radix for focus management; semantic elements (no
  clickable divs); labelled inputs via `Field`; `aria-label` on icon buttons;
  visible focus rings; `aria-current` on active nav; state is never shown by
  colour alone (icon + text); skeletons use `role="status"`.
- **Motion:** CSS keyframes (`g-*`), `<Reveal>` uses IntersectionObserver and
  only hides content that is below the fold after mount, so SSR content is
  never invisible. `prefers-reduced-motion` turns it all off. Motion never
  carries information that isn't also shown statically.
- **Responsive:** mobile-first; top nav from `lg` and a Radix `Sheet` drawer
  below it; filter rails become drawers on mobile; tables and charts scroll
  inside their container.
- **Navigation choice:** a top bar instead of a sidebar. A sidebar reads as an
  admin console; this is meant to feel like a game launcher, and the top bar
  leaves full width for game art.

---

## 14. Testing and CI

- **Unit tests:** Vitest, `lib/**/*.test.ts`, **10 files / 106 tests** (passing
  as of 2026-12-02). They cover the **pure** logic: domain joins and filters,
  the lifecycle state machine, directory filters/sorting, reputation levels,
  insights, matching, markdown parsing, password strength, safe URLs, asset
  URLs, device detection. Factories are in `lib/testing/factories.ts`.
- **Why test the pure layer:** that's where the rules live, and it has no React
  or network, so tests are fast and stable. Components are thin over it.
- **CI** (`.github/workflows/ci.yml`): Node 22, `npm ci`, then
  lint → typecheck → test → build, on every push and PR, with
  `concurrency: cancel-in-progress` and read-only `permissions`.
- **Manual/E2E checks** (from `docs/status.md`): headless-browser walkthroughs
  of the reward screens, the AI panels and mobile at 390px. There's **no
  automated component or E2E test suite in the repo.** That's an honest gap
  to mention (I'd add Playwright for the core loop).
- The backend has its own SQL and HTTP test suites.

---

## 15. Folder structure

```
app/                      routes (route groups: (marketing) (auth) (tester) (developer))
  layout.tsx              fonts, theme script, JSON-LD, GroguProvider, ToastProvider
  globals.css             ALL design tokens + keyframes
  sitemap.ts robots.ts not-found.tsx
components/
  ui/                     primitives (button, dialog, field, states, markdown, turnstile...)
  layout/ navigation/     AppShell, headers, nav, user + notification menus
  marketing/              landing sections (server)
  playtests/ tests/ feedback/ games/ directory/ uploads/ charts/ dashboard/
  tester/ developer/      page-level feature components (one per route)
  providers/              GroguProvider (loads + refreshes the snapshot)
lib/
  types.ts                THE contract (~900 lines)
  services/               API client: http, bootstrap, auth, games, playtests,
                          applications, tests, feedback, insights, matching,
                          payments, uploads, profile, notifications,
                          public-games, game-feedback, dedupe
  store/grogu-store.ts    Zustand cache
  hooks/                  use-grogu (selectors), use-session, use-hydrated,
                          use-remote, use-ai-resource, use-insight, use-matching
  domain.ts               pure joins / filters / state machine
  markdown.ts password-strength.ts safe-url.ts assets.ts device.ts
  insights.ts matching.ts constants.ts utils.ts config.ts
  *.test.ts               unit tests
data/index.ts             server-side accessors (anonymous cached snapshot)
docs/                     architecture, data, routes, components, design, status, these notes
```

---

## 16. Decision log and trade-offs

| Decision | Why | Cost / what I'd revisit |
| --- | --- | --- |
| **One bootstrap snapshot** instead of per-view endpoints | Views need several joined collections; kept every selector hook unchanged during the mock → API move | Every refresh re-downloads everything; won't scale. Move to per-view endpoints + pagination |
| **Zustand as a server-state cache** instead of TanStack Query | Fit the snapshot model; tiny; usable outside React | No per-query invalidation, retries or dedup by default. `useRemote`/`dedupe` are home-made versions of what TanStack Query offers. AGENTS.md planned it |
| **Merge entity + full refresh** after writes, not optimistic UI | Server computes side effects; no rollback code; can't drift | Short wait per action; a full re-fetch per write; overlapping refreshes aren't cancelled (last response wins) |
| **Persist only the session** | Privacy on shared machines; data is stale anyway | Every load waits for the API (skeletons) |
| **Thin server page + client feature component** | SEO + fast first paint where it matters; interactivity where needed | Many client components; authenticated pages are client-rendered |
| **SSR from a cached anonymous snapshot (60s)** | Free-tier API cold starts; same doc for every visitor | Public pages may be up to a minute stale until the client refresh replaces them |
| **Client-side role guard** (`AppShell`) | Simple; the token lives in localStorage so middleware can't see it | Brief skeleton before redirect; real security is on the API |
| **JWT in localStorage** | Simple cross-origin setup (browser → API directly) | XSS-readable; prefer an httpOnly cookie through a BFF |
| **Custom Markdown parser** | Safety (no HTML), no dependency, small subset needed | Limited syntax; maintenance is on us |
| **Client lifecycle table mirrors the DB** | UI only offers legal moves; server still enforces | Two copies to keep in sync |
| **Server owns scores, levels, counts, AI** | Client can never disagree; keys stay secret | More round-trips for on-demand data |
| **Procedural covers** | Every game looks good with no uploads | Not real art |
| **Top nav, not sidebar** | Game-launcher feel, full-width art | Fewer slots for nav items (studio profile is menu-only) |

---

## 17. Limitations and what I would do next

**Current limitations (product).** Tester payouts are manual (UPI handled
outside the app); email is only used for password reset; notifications are
in-app only with no realtime; no messaging; no admin; uploads are on the API's
local disk; matching weights are set by hand.

**Frontend improvements I'd make, in order.**
1. **TanStack Query** for server state: per-resource caching, invalidation after
   mutations instead of a full refresh, request dedup and cancellation, retries,
   and background refetch. Replaces `useRemote`, `dedupe` and most of the store.
2. **Per-view, paginated endpoints** instead of one bootstrap (with cursor
   pagination and virtualised long lists).
3. **httpOnly cookie auth through a Next route handler**, plus **middleware**
   route protection, so guarded pages can be server-rendered and the token is
   not readable by scripts.
4. **Server-render authenticated pages** once the cookie exists (RSC fetch with
   the user's cookie), which reduces client JS.
5. **Playwright E2E** for the core loop (apply → accept → test → feedback →
   approve) and component tests for the wizard and workspace.
6. **Optimistic updates** for cheap toggles (task checkboxes, mark-read).
7. **Realtime** (SSE/WebSocket) for notifications and roster changes instead of
   refetch-on-focus.
8. Split the largest components (`playtest-form.tsx` ~1,100 lines,
   `signup-form.tsx` ~700, `profile-form.tsx` ~700) into per-step files.
9. Observability: error tracking (e.g. Sentry) and Web Vitals reporting.

---

## 18. Interview Q&A

**Q: Walk me through the frontend architecture.**
Four layers. Routes are thin Server Components that render client feature
components. Components read through selector hooks and write through a service
layer. Services are the only code that calls `fetch`. They merge the server's
response into a Zustand store, which caches a single user-scoped snapshot from
`/api/v1/bootstrap`. Pure join and filter logic lives in `lib/domain.ts`, shared
by client hooks and server accessors, and `lib/types.ts` is the contract with
the API.

**Q: Why a single bootstrap endpoint? Isn't that inefficient?**
At this scale it's one request. It was also the cheapest way to swap mock data
for real data without touching ~37 selector hooks that join several
collections. It is inefficient as data grows, because every refresh re-downloads
everything. The next step is per-view, paginated endpoints behind TanStack Query.

**Q: Why Zustand and not Redux or Context?**
Context re-renders every consumer on any change; Redux is more ceremony than a
read-mostly cache needs. Zustand has selector subscriptions, works outside React
(the services call `getState()`), and has `persist` built in. In hindsight, for
server state specifically, TanStack Query is the better tool.

**Q: How do you avoid hydration mismatches?**
`useHydrated()` uses `useSyncExternalStore` with a server snapshot of `false`,
so the server and the first client render agree. Public pages render server
data passed as `initialData` until the store is ready, then switch to live
state. The theme is applied by an inline script before paint, with
`suppressHydrationWarning` on `<html>`.

**Q: How does auth work? Is it secure?**
Login returns a JWT. We keep it in memory and localStorage and send it as a
Bearer header. Every snapshot re-confirms the session, and a 401 clears it.
Route guards are client-side and only for UX; the API enforces roles and
ownership. The weakness is that localStorage is readable by XSS, which we reduce
by never injecting user HTML and by validating URLs. I'd move to an httpOnly
cookie through a BFF.

**Q: How do you handle a mutation that has side effects elsewhere?**
The service merges the returned entity for instant feedback, then re-fetches the
snapshot so server-computed effects (counters, notifications, progress rows)
appear. The client never computes those, so it can't drift from the server.

**Q: Did you do optimistic updates?**
No, deliberately. We wait for the server, so there's no rollback logic and no
inconsistent state. For cheap, reversible actions like task toggles and
mark-as-read, optimistic updates would be a good addition.

**Q: How do the AI features avoid breaking the UI?**
The AI runs on the server. When it's unavailable, the server returns a
rule-based result with the same shape and a `source` flag plus a `notice`. The
client treats an AI failure as information, not an error. It auto-refreshes a
stale result once per visit, and dedupes in-flight requests so a double-fired
effect can't race.

**Q: How did you deal with a slow, cold-starting backend?**
Server accessors use a 60-second shared cache of the anonymous snapshot and
fall back to empty data if the API is down. Discover streams its list behind
Suspense so the page shell paints immediately. The fallback text tells users
the first load can take up to a minute. Signed-in views show skeletons until the
first snapshot settles.

**Q: How are complex forms built?**
React Hook Form + Zod. The wizard validates only the current step's fields with
`trigger(STEP_FIELDS[step])`, uses `useFieldArray` for tasks, and one schema
gives both validation and TypeScript types. The server validates again.

**Q: How did you prevent XSS from user-written descriptions?**
Our own Markdown parser turns text into a typed AST that React renders as
elements, so there's no `dangerouslySetInnerHTML` and raw HTML stays text. Links
are restricted to http(s)/mailto. Other user links go through `safeHttpUrl`, and
asset URLs through `assetUrl`, which only allows https or `/uploads/<name>`.

**Q: How does the payment flow work?**
The server creates the Razorpay order and holds the secret. The client
lazy-loads Checkout, opens it, and sends the signed result back for server-side
verification. A webhook covers the case where the browser closes after paying.
The client models the result as `paid | dismissed | failed`.

**Q: How do you keep business rules consistent between client and server?**
The server is the source of truth for scores, levels, counters and permissions.
Where the client needs a rule to drive the UI (the playtest lifecycle), it's a
pure, unit-tested table in `lib/domain.ts` that mirrors the database function,
and the database still enforces it.

**Q: What would you do differently / what's the biggest tech debt?**
Single-snapshot reads, a home-made query layer instead of TanStack Query, a
JWT in localStorage with client-side guards, no E2E tests, and a few very large
form components. (See §17 for the order I'd fix them in.)

**Q: What was the hardest part?**
Moving from mock data to the real API without rewriting the UI. The answer was
the service seam: every service was already async and typed, so only the
bodies changed. The tricky parts were hydration (session from localStorage plus
the first network load) and making sure counters and side effects came from the
server instead of being recomputed on the client.

**Q: How do you test it?**
Vitest on the pure domain layer (106 tests: state machine, filters, levels,
markdown, password strength, URL safety), and CI that runs lint, typecheck, tests
and a production build on every push. The gap is component and E2E tests;
Playwright for the core loop would be next.

**Q: Accessibility?**
Radix primitives for dialogs, menus and tabs; semantic HTML; labelled fields
with error descriptions; visible focus; status never shown by colour alone;
reduced-motion support; responsive down to 390px.

---

## 19. Numbers to remember

| Thing | Number |
| --- | --- |
| Routes (`page.tsx`) | 37 |
| Component files | ~137 (≈94 `"use client"`) |
| Selector hooks in `use-grogu.ts` | ~37 |
| Service modules | 14 + `http`, `bootstrap`, `dedupe` |
| `lib/types.ts` | ~900 lines |
| Unit tests | 106 in 10 files |
| Playtest wizard / feedback form steps | 5 / 3 |
| Playtest statuses | 7 (draft, recruiting, in-progress, review, completed, closed, archived) |
| Reputation levels | 8 (Newcomer 0 → Legend 600) |
| Review approval reputation | +15, bonus up to +50 |
| SSR snapshot cache | 60 s (public game page 30 s) |
| Upload limits | poster 5 MB, avatar 2 MB, review image 10 MB / video 50 MB, max 6 attachments |
| Stack versions | Next 16, React 19, Tailwind 4, Zod 4, Zustand 5 |

---

## 20. Where is X? (cheat sheet)

| I want to see... | File |
| --- | --- |
| How every request is made, tokens, errors | [lib/services/http.ts](../lib/services/http.ts) |
| The cache and what persists | [lib/store/grogu-store.ts](../lib/store/grogu-store.ts) |
| Where the data load starts | [components/providers/grogu-provider.tsx](../components/providers/grogu-provider.tsx) |
| Bootstrap shape + normalisation | [lib/services/bootstrap.ts](../lib/services/bootstrap.ts) |
| Selector hooks | [lib/hooks/use-grogu.ts](../lib/hooks/use-grogu.ts) |
| Hydration gate | [lib/hooks/use-hydrated.ts](../lib/hooks/use-hydrated.ts) |
| Route guard | [lib/hooks/use-session.ts](../lib/hooks/use-session.ts), [components/layout/app-shell.tsx](../components/layout/app-shell.tsx) |
| Login / signup / reset | [lib/services/auth.ts](../lib/services/auth.ts) |
| SSR data + caching | [data/index.ts](../data/index.ts) |
| Joins, filters, lifecycle state machine | [lib/domain.ts](../lib/domain.ts) |
| API contract | [lib/types.ts](../lib/types.ts) |
| Per-screen fetch hook | [lib/hooks/use-remote.ts](../lib/hooks/use-remote.ts) |
| AI resource hook | [lib/hooks/use-ai-resource.ts](../lib/hooks/use-ai-resource.ts) |
| Request de-duplication | [lib/services/dedupe.ts](../lib/services/dedupe.ts) |
| Razorpay | [lib/services/payments.ts](../lib/services/payments.ts), [components/developer/reward-pool-panel.tsx](../components/developer/reward-pool-panel.tsx) |
| Uploads | [lib/services/uploads.ts](../lib/services/uploads.ts), [components/uploads/](../components/uploads/) |
| Markdown | [lib/markdown.ts](../lib/markdown.ts), [components/ui/markdown.tsx](../components/ui/markdown.tsx) |
| URL safety | [lib/safe-url.ts](../lib/safe-url.ts), [lib/assets.ts](../lib/assets.ts) |
| Playtest wizard | [components/playtests/playtest-form.tsx](../components/playtests/playtest-form.tsx) |
| Manage playtest (tabs) | [components/developer/manage-playtest.tsx](../components/developer/manage-playtest.tsx) |
| Tester workspace | [components/tests/workspace.tsx](../components/tests/workspace.tsx) |
| Feedback form | [components/feedback/feedback-form.tsx](../components/feedback/feedback-form.tsx) |
| Public game page / bug report | [components/games/public/](../components/games/public/) |
| Design tokens + motion | [app/globals.css](../app/globals.css) |
| Root layout (fonts, theme, providers) | [app/layout.tsx](../app/layout.tsx) |
| CI | [.github/workflows/ci.yml](../.github/workflows/ci.yml) |

**Run it locally:** start the backend (see README §Getting Started), set
`NEXT_PUBLIC_API_BASE_URL` in `.env.local`, then `npm install && npm run dev`.
Demo logins are on the login screen. Before pushing:
`npm run lint && npm run typecheck && npm test && npm run build`.

---

## 21. Glossary

| Term | Meaning |
| --- | --- |
| **Bootstrap / snapshot** | `GET /api/v1/bootstrap`: all collections in one document, scoped to the caller |
| **The seam** | `lib/services/*`, the single boundary between UI and API |
| **Selector hook** | A hook that selects raw arrays from the store and derives a view model with `useMemo` |
| **Hydrated** | Session restored from storage **and** first snapshot settled |
| **Route group** | `app/(name)/` folder: shares a layout, not in the URL |
| **Recruiting** | The published, open-for-applications playtest status |
| **Test progress / stage** | A tester's position in the workspace (not-started → ... → completed) |
| **Insight** | The per-playtest feedback summary (`source: ai | rules`) |
| **Stale** | Newer data exists than the shown AI result covers |
| **Reward pool** | Cash a studio pre-funds (Razorpay) for a playtest's approved reviews |
| **Ledger** | Append-only money entries; balance = sum (no stored balance) |
| **Turnstile** | Cloudflare's CAPTCHA alternative for anonymous posts |

---

## 22. Docs in this repo that are out of date

Worth knowing so I don't repeat a stale claim. The **code** and `CLAUDE.md` are
current.

- `docs/state-management.md`: the "Writes & auth" and "Mock authentication"
  sections still describe simulated latency and a fake session. Both are
  gone; auth is a real JWT.
- `docs/architecture.md`: the "Data flow (write)" and "Future API integration"
  sections describe the mock era (`persist middleware writes localStorage`,
  "swap the body for fetch").
- `docs/development.md`: mentions "Reset demo data" and a seed folder in
  `data/`. It's "Refresh data" now, and `data/` only holds the server accessors.
- `docs/routes.md` and `CLAUDE.md` say the create-playtest flow has 4 steps;
  the code has **5** (Game, Test information, Requirements, Tasks & reward,
  Review). `docs/components.md` is correct.
- `README.md` says "no payment provider" and "no payment" in places; Razorpay
  reward-pool funding exists now (payouts are still manual). The README's demo
  setup path (`/d/Vibe Code Startups/...`) is from another machine.
- `docs/status.md` says 61 tests; it's 106 now.
