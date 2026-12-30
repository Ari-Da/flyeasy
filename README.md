# Flyeasy

Mobile app that connects people on the same flight, so flying solo feels less alone. Match with fellow passengers on your exact flight, send connect requests, and chat once you're both connected.

## Tech Stack

A breakdown of every layer of the app — what each piece does and where it lives in the codebase.

### Language & runtime

- **TypeScript 5.9** in strict mode. Every file under `app/`, `components/`, `lib/`, `auth/`, and `theme/` is `.ts`/`.tsx`. Public types are exported from the layer that owns them (e.g. `DbFlight` from [lib/flights.ts](lib/flights.ts), `AirportSuggestion` from [lib/suggestions.ts](lib/suggestions.ts)).
- **React Native 0.81** running on **Hermes** (the default JS engine for RN). Hermes ships with Intl, so `Intl.DateTimeFormat({ timeZone: ... })` works without a polyfill — important for rendering airport-local times.
- **React 19.1**. Uses hooks-only components throughout.

### Frontend framework — Expo SDK 54

- **[`expo`](https://expo.dev/) `~54.0`** is the meta-framework. Provides the Metro bundler config, dev client, native module wrappers, and OTA-update plumbing.
- **`expo-router` `~6.0`** — **file-based navigation**. Every file under `app/` is a route; folders define stacks/tabs. `(auth)/` and `(app)/` are route groups that don't appear in URLs. Layout files (`_layout.tsx`) wrap their subtree (e.g. [app/(app)/_layout.tsx](app/(app)/_layout.tsx) defines the bottom tab bar).
- **`expo-font` + `@expo-google-fonts/{fraunces,inter,jetbrains-mono}`** — fonts loaded at startup in [app/_layout.tsx](app/_layout.tsx). Fraunces (display serif), Inter (UI sans), JetBrains Mono (mono labels and codes).
- **`expo-splash-screen`, `expo-status-bar`, `expo-system-ui`** — splash and status-bar control.
- **`expo-haptics`** — tap feedback (used sparingly).
- **`expo-image`, `expo-symbols`, `expo-linking`, `expo-web-browser`, `expo-constants`** — standard Expo helpers.

Run targets: iOS, Android, and Web (`react-native-web ~0.21`) — same codebase, three platforms.

### Navigation & gestures

- **`expo-router`** (above) sits on top of **`@react-navigation/{native,bottom-tabs,elements} ^7`**.
- **`react-native-gesture-handler ~2.28`** — gesture recognizers that the navigation libraries depend on.
- **`react-native-reanimated ~4.1`** + **`react-native-worklets`** — animation runtime.
- **`react-native-safe-area-context`** — notch/Dynamic-Island-aware insets, applied via the [Screen](components/ui/Screen.tsx) primitive.
- **`react-native-screens ~4.16`** — native-backed screen primitives for performance.

### UI & design system

- **Custom primitives** in [components/ui/](components/ui/): `Avatar`, `Badge`, `Button`, `Card`, `Checkbox`, `Chip`, `EmptyState`, `Input`, `Logo`, `RouteDisplay`, `Screen`, `Segmented`, `SplashIllo`, `Text`, `Toggle`, `TopBar`, `Verified`, `VerifyBanner`. Every primitive consumes the theme via `useTheme()` — no hardcoded colors anywhere.
- **Composite components** in [components/](components/): `ChatBubble`, `ConnectionRow`, `FlightRow`, `PersonCard`, `RequestRow` — domain-shaped wrappers around the primitives.
- **`@expo/vector-icons` ^15** — Ionicons used throughout (tab bar, suggestion category badges, action buttons).
- **`react-native-svg ^15.12`** — used for the [Logo](components/ui/Logo.tsx) and [SplashIllo](components/ui/SplashIllo.tsx).
- **Theming system** in [theme/](theme/) — see the [Theming](#theming) section below. Two independent axes: accent palette (Blue / Green / Orange / Pink / Purple / Slate) and background palette (Warm / White), composed at runtime in [theme/ThemeProvider.tsx](theme/ThemeProvider.tsx).

### State & persistence

- **React state** is the only client-side store — no Redux, no Zustand. Each screen owns its own data via `useState` / `useEffect` / `useFocusEffect`.
- **`@react-native-async-storage/async-storage` 2.2** — persistent key/value store on device. Used by the Supabase client to persist auth sessions across app restarts.
- **`react-native-url-polyfill`** — required by `@supabase/supabase-js` for URL parsing under Hermes. Imported once at the top of [lib/supabase.ts](lib/supabase.ts).

### Auth — Supabase Auth

- **`@supabase/supabase-js` ^2.104** — the JS SDK.
- **[auth/AuthContext.tsx](auth/AuthContext.tsx)** wraps `supabase.auth.signInWithPassword` / `signUp` / `signOut` and exposes `{ session, signIn, signUp, signOut, loading }` to the app.
- **Email confirmation is enabled** in Supabase — users must click the link before signing in.
- **Sessions persist via AsyncStorage** (configured in [lib/supabase.ts](lib/supabase.ts)) so users stay signed in across app restarts.
- **Route guard**: [app/(app)/_layout.tsx](app/(app)/_layout.tsx) redirects to `/` when `session` is null, locking the authenticated tab group.

### Database — Supabase Postgres

- **Supabase project `fbqmslwacsihckbblcqy.supabase.co`**. Postgres + Auth + RLS in one managed service.
- **Schema**: a single `public.flights` table (full DDL in [NOTES.local.md](NOTES.local.md)). Denormalized — origin/destination airport details and times are stored on the row, with a `raw_response jsonb` column for forward-compat. `verified boolean` distinguishes API-sourced flights from any future manual entries.
- **Row-Level Security** is enabled on every user-scoped table. Policies use `auth.uid() = user_id`, so the client never has to filter — `SELECT *` returns only the signed-in user's rows automatically.
- **Unique index** on `(user_id, flight_number, scheduled_departure_utc)` prevents duplicate flight saves; the duplicate-detection error is caught in [app/flight/add.tsx](app/flight/add.tsx) and surfaced as a friendly message.
- **Data access layer** in [lib/flights.ts](lib/flights.ts): `fetchUserFlights()`, `fetchFlight(id)`, `fetchDbFlight(id)`, `fetchNextUpcomingFlight()`, `deleteFlight(id)`, plus the `dbFlightToFlight` mapper that converts a `DbFlight` row into the UI-shaped `Flight` type.

### External APIs

#### AeroDataBox (RapidAPI) — flight schedule lookup

- **[AeroDataBox](https://aerodatabox.com/)** via RapidAPI. Generous free tier; provides flight number → route, times (UTC + IANA timezones), aircraft, terminal, and live status.
- **Auth**: API key held as the `AERODATABOX_KEY` secret of the `flight-lookup` Edge Function ([supabase/functions/flight-lookup](supabase/functions/flight-lookup)); the app never sees it. RapidAPI host header `aerodatabox.p.rapidapi.com`.
- **Wrapper** at [lib/aerodatabox.ts](lib/aerodatabox.ts) — `lookupFlight(flightNumber, date)` calls the Edge Function (which hits `GET /flights/number/{n}/{d}`) via [lib/edgeFunctions.ts](lib/edgeFunctions.ts), normalizes the response (parses `"2026-04-28 02:30Z"` → ISO 8601, flattens nested airport blobs, strips spaces in flight numbers), and returns `FlightLookupResult[]`. Typed errors for network / 401 / 404 / 429.
- **Used by**: the 3-step add-flight wizard in [app/flight/add.tsx](app/flight/add.tsx) — *Search → Pick → Confirm → INSERT into Supabase*.
- **Server-side proxy**: the Edge Function requires a signed-in user (rejects the anon key), validates input, and returns the raw AeroDataBox list.

#### Anthropic Claude API — airport suggestions

- **Model**: `claude-haiku-4-5`. Called server-side by the `airport-suggestions` Edge Function ([supabase/functions/airport-suggestions](supabase/functions/airport-suggestions)) via HTTPS POST to `https://api.anthropic.com/v1/messages`.
- **Auth**: `ANTHROPIC_API_KEY` secret on the Edge Function; never in the app bundle. The function also owns the system prompt and model, and requires a signed-in user.
- **Wrapper** at [lib/suggestions.ts](lib/suggestions.ts) — `fetchAirportSuggestions(ctx)` sends the airport/terminal/time-to-flight context to the Edge Function, parses Claude's JSON response, and returns a typed `AirportSuggestion[]`.
- **Why fetch (not the SDK)**: `@anthropic-ai/sdk` has known runtime quirks under Hermes/Metro. One HTTP call doesn't need the SDK.
- **Used by**: the *Things to do* section in [app/flight/[id].tsx](app/flight/[id].tsx). Origin/Destination toggle picks which airport to query; results render as cards with category icons.
- **Next win**: caching `(airport, terminal, layover_bucket) → suggestions` in a Supabase table is the obvious next win, since most users at JFK T4 get the same answer.

### Edge Functions — keeping API keys out of the app

Third-party keys (AeroDataBox, Anthropic) never ship in the app bundle. `EXPO_PUBLIC_*` values are inlined into the JS, so anything secret lives in Supabase Edge Function secrets instead, and the app calls the functions through [lib/edgeFunctions.ts](lib/edgeFunctions.ts).

- **Auth**: functions deploy with JWT verification on, and additionally reject the anon key (it carries no user). Only signed-in users can call them.
- **Least privilege**: each function validates and length-limits its input, pins its own model / prompt / `max_tokens`, and never forwards upstream 401/403s to the client. None use the `service_role` key.
- **The only keys in the app** are `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. The anon key is public by design; Row-Level Security is what protects data. Never put the `service_role` key in the app or in EAS env vars.
- **Deploy** (one-time link, then per change):

  ```
  npx supabase login
  npx supabase link --project-ref <ref>
  npx supabase secrets set AERODATABOX_KEY=... ANTHROPIC_API_KEY=...
  npx supabase functions deploy flight-lookup airport-suggestions
  ```

- **Not yet built**: per-user rate limiting / quotas. Set a spend limit on the Anthropic key in the meantime.

### Build, dev, and tooling

- **Metro** (Expo's React Native bundler) — kicked off via `npx expo start`. `npm run ios | android | web` targets a specific platform.
- **TypeScript** strict mode, configured in [tsconfig.json](tsconfig.json). Paths alias `@/*` → repo root for clean imports.
- **ESLint 9** with `eslint-config-expo`, configured in [eslint.config.js](eslint.config.js). Run via `npm run lint` (which is `expo lint`).
- **Dev feature flags** in [lib/featureFlags.ts](lib/featureFlags.ts) — two booleans (`useMockFlights`, `useMockPeople`) that swap any data source between live and bundled mocks. See [Mock data & dev flags](#mock-data--dev-flags) below.
- **Personal architecture log** in [NOTES.local.md](NOTES.local.md) (gitignored) — design decisions, schema, in-flight TODOs, and the Phase 2 / Phase 3 roadmap.

### Original short-form summary

- [Expo](https://expo.dev/) (SDK 54) + React Native 0.81
- TypeScript, strict mode
- [`expo-router`](https://docs.expo.dev/router/introduction/) — file-based navigation
- [Supabase](https://supabase.com/) — Postgres + Auth, with Row-Level Security
- [AeroDataBox](https://aerodatabox.com/) (via RapidAPI) — real-time flight schedule lookup
- [Anthropic Claude API](https://www.anthropic.com/) (`claude-haiku-4-5`) — terminal-aware airport suggestions
- `@expo/vector-icons` (Ionicons)
- `expo-font` + `@expo-google-fonts/*` (Bricolage Grotesque, JetBrains Mono)
- `@react-native-async-storage/async-storage` (session persistence)
- `react-native-svg` (in-app logo / mark)

## Run it

```bash
npm install
npx expo start
```

Then press `i` for iOS simulator, `a` for Android, `w` for web, or scan the QR with the Expo Go app.

Required env in `.env.local`:

```
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
```

Third-party keys are Supabase Edge Function secrets, not app env vars. Set them once with:

```
npx supabase secrets set AERODATABOX_KEY=... ANTHROPIC_API_KEY=... --project-ref <ref>
npx supabase functions deploy flight-lookup airport-suggestions --project-ref <ref>
```

The Anthropic key powers the "Things to do" suggestions. Get one at <https://console.anthropic.com/settings/keys>.

## Project layout

```
app/                      expo-router screens — file = route
├── _layout.tsx           providers (theme, auth, fonts) + root stack
├── index.tsx             splash / unauth landing
├── (auth)/               sign-up, log-in
├── (app)/                5 tabs: find / flights / connections / chat / me
├── user/[id].tsx         passenger profile
├── flight/[id].tsx       flight detail
├── flight/add.tsx        add-flight lookup wizard (modal)
└── chat/[id].tsx         chat thread

components/
├── ui/                   primitives — Button, Input, Avatar, Card, Badge,
│                         Chip, Toggle, Checkbox, Segmented, TopBar, Screen,
│                         Text, Verified, VerifyBanner, EmptyState,
│                         RouteDisplay, Logo, Mark
├── PersonCard.tsx        person on your flight (Find tab)
├── FlightRow.tsx         flight list row (Flights tab)
├── RequestRow.tsx        incoming connect request
├── ConnectionRow.tsx     accepted connection / chat list row
└── ChatBubble.tsx        chat message bubble

lib/                      data + service layer
├── supabase.ts           Supabase client
├── edgeFunctions.ts      callEdgeFunction() — invokes Supabase Edge Functions as the signed-in user
├── aerodatabox.ts        AeroDataBox lookup service + types (via the flight-lookup function)
├── suggestions.ts        airport suggestions client (via the airport-suggestions function)
├── flights.ts            flights domain — fetchers, mappers, FLIGHT_STATUS
└── featureFlags.ts       dev toggles: useMockFlights, useMockPeople

theme/
├── palettes.ts           accent palettes + background palettes
├── tokens.ts             spacing, radius, font sizes/families
├── ThemeProvider.tsx     context + useTheme() / useThemeControls()
└── index.ts              public exports

supabase/functions/       Edge Functions (Deno) that hold third-party API keys
├── _shared/http.ts       CORS + signed-in-user check shared by every function
├── flight-lookup/        AeroDataBox proxy
└── airport-suggestions/  Anthropic proxy

auth/AuthContext.tsx      Supabase Auth wrapper (signIn / signUp / signOut)
data/mock.ts              bundled fixtures for dev mode
_design/                  reference assets — original wireframe HTML/JSX/PDFs
```

## Theming

Every color, font, and spacing value is a token, with two independent theming axes:

- **Accent palette** — Blue, Green, Orange, Pink, Purple, Slate (drives buttons, links, badges, active tab)
- **Background palette** — Warm or White (drives surfaces and ink shades)

Both swap live in **Profile → Theme / Background**. The default at startup comes from `DEFAULT_PALETTE` and `DEFAULT_BACKGROUND` in `theme/palettes.ts`. Adding a new accent palette is a one-line append to `PALETTES`; TypeScript narrows it everywhere automatically.

## Brand & app icons

The app name, logo, and brand colors are single-sourced so a rebrand touches one place.

- **`brand/brand.js`** — the source of truth for app name, bundle ids, and brand colors. `app.config.ts`, the UI components, and the asset generator all import from it. Nothing is hardcoded elsewhere.
- **`brand_designs/`** — the design handoff: the SVG masters (`brand_designs/icons/*.svg`) plus `brand.json`. **This folder is gitignored and not pushed** — you need it locally only to *regenerate* the images. The generated PNGs themselves are committed, so a fresh clone builds fine without it.
- **`assets/*.png`** — the icon / splash / favicon PNGs the OS needs. These are **generated**, not hand-edited; `app.config.ts` points at them (iOS light/dark/tinted, Android adaptive layers, light/dark splash).

### Changing the brand

The app icon and native splash must be PNG (the OS renders them before the app starts, so they can't be SVG). One command rebuilds every PNG from the SVG masters:

```bash
npm run brand:icons     # rasterizes brand_designs/icons/*.svg -> assets/*.png
```

So to change the logo: edit the SVGs in `brand_designs/icons/`, run the command, then rebuild the app. To change the name/colors, edit `brand/brand.js`. (Generation uses `@resvg/resvg-js`, a dev-only dependency — see `scripts/generate-brand-assets.mjs`.)

The **in-app** logo is a live vector, not a PNG: `components/ui/Mark.tsx` (the two-plane mark) and `components/ui/Logo.tsx` (mark + wordmark). The mark's green plane defaults to the selected accent, so it recolors with **Profile → Theme**; pass `planeColor` to pin it.

## Auth

`auth/AuthContext.tsx` wraps Supabase Auth with `signIn`, `signUp`, `signOut`. Sessions persist via AsyncStorage and survive app restarts. Row-Level Security on every user-scoped table uses `auth.uid()`, so the client never has to filter by user.

```ts
type Session = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
};
```

### Google and Microsoft sign-in

`signInWithProvider` opens the provider's page in the system browser
([lib/socialAuth.ts](lib/socialAuth.ts)) and comes back through
`flyeasy://auth-callback`. A first sign-in fills in the name on the `profiles`
row. It needs a development build: Expo Go can't use the `flyeasy://` scheme.

Setup, in the Supabase dashboard:

1. _Authentication → URL Configuration → Redirect URLs_: add `flyeasy://auth-callback`.
2. _Authentication → Sign In / Providers_: turn on Google and Azure, each with its client ID and secret.
3. At Google and Microsoft, the redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`.

If the redirect URL is missing from that list, Supabase sends the browser to the
Site URL instead, and the user never returns to the app.

### Email confirmation redirect

New signups get a Supabase confirmation email. Clicking the link hits Supabase's
`/auth/v1/verify` endpoint, which **confirms the email server-side**, then
redirects the browser to a landing URL. The email is confirmed regardless of
where the redirect lands — the page is purely informational (the user still logs
in inside the app; the web page does not sign them in).

**Where the redirect is configured — Supabase Dashboard only.** The redirect
target is the **Site URL** under _Authentication → URL Configuration_, set to
`https://flyeasytogether.com/confirmed.html`, which serves the static
confirmation page in [`web/confirmed.html`](web/confirmed.html) (kept on a path
rather than the root so the root stays free for a future marketing site).
`signUp` in `auth/AuthContext.tsx` does **not** pass `emailRedirectTo`, so
Supabase falls back to this Site URL. There is nothing in the app code that
controls this redirect — if the confirmation link ever lands somewhere wrong
(e.g. back on `localhost`), fix it in the dashboard, not the repo.

> Password reset is unaffected: it uses an OTP code flow (`verifyOtp`,
> `type: 'recovery'`), not a link redirect, so it never reads the Site URL.

**Alternative (not currently used): set it in code.** Passing
`options.emailRedirectTo` on the `supabase.auth.signUp(...)` call overrides the
Site URL per-call and makes the target version-controlled and visible in the
repo. It also lets different flows land on different pages. If you adopt it,
remember any such URL must also be added to the dashboard **Redirect allow-list**
or Supabase rejects it:

```ts
await supabase.auth.signUp({
  email,
  password,
  options: {
    data: { firstName, lastName },
    emailRedirectTo: 'https://flyeasytogether.com/confirmed.html', // overrides the Site URL
  },
});
```

## Chat delivery — interim polling (temporary)

Chat has **no realtime/push yet**. Until it does, new messages are picked up by
**timer-based polling** while the app is foregrounded:

- **Open thread** (`app/chat/[id].tsx`) — refetches messages every `POLL_MS` (5s).
- **Chats list** (`app/(app)/chat.tsx`) — refetches threads/unread every `LIST_POLL_MS` (10s).
- **Connections → Connected tab** (`app/(app)/connections.tsx`) — refetches chat
  threads for unread badges every `UNREAD_POLL_MS` (10s).

Both pause when the app backgrounds (via `AppState`) and stop on screen blur, so
they only run when actually visible. A message therefore appears within the poll
interval, but **only while the recipient has the app open** — nothing reaches a
closed/backgrounded app (that needs push notifications).

**⚠️ This is a stopgap.** Every polling site is tagged `INTERIM-POLLING` in the
code — `grep -rn INTERIM-POLLING` to find them all. When we build the real
delivery:

- **Supabase Realtime** replaces both polls — delete the `INTERIM-POLLING`
  blocks and subscribe to `messages` inserts (+ `connections` updates for live
  pause state). Realtime is purely additive to the schema; no DB change needed.
- **Push notifications** (reaching a closed app) is a separate feature —
  `expo-notifications` + device-token storage + a DB trigger/edge function on
  message insert. Not covered by removing the polls.

## Mock data & dev flags

The flights flow is end-to-end live: enter a flight number + date, AeroDataBox returns the route / times / aircraft, the flight is saved to Supabase scoped to the signed-in user.

For development, two flags in `lib/featureFlags.ts` swap any data source between live and bundled fixtures from `data/mock.ts`:

```ts
export const FEATURE_FLAGS = {
  useMockFlights: false,  // false = Supabase, true = bundled FLIGHTS array
  useMockPeople:  false,  // false = empty states, true = bundled people / connections / chats
} as const;
```

Flip a flag, save the file, and Fast Refresh applies it instantly. Useful for previewing the UI with a populated layout, demoing without an internet connection, or exercising empty-state UX.

## Screens shipped

- **Auth**: splash, sign-up, log-in (Supabase Auth, email confirmation)
- **Find**: people on your next upcoming flight, with same-flight / nearby filters
- **Flights**: searchable list with status filters, 3-step add-flight lookup wizard, flight detail
- **Connections**: pending requests + accepted connections (segmented)
- **Chat**: thread list + chat thread (composer disables when flight has landed)
- **Profile**: avatar, availability toggle, about, flights link, theme + background switcher, sign out
