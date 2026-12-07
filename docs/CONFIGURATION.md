# Configuration Reference

Complete reference for all configuration options in Qwik Dashboard.

**Backend Laravel env, API settings, feature flags, and ops:** see the repo root **[docs/CONFIGURATION.md](../../docs/CONFIGURATION.md)**.

## Table of Contents

1. [Environment Variables](#environment-variables)
2. [Configuration File](#configuration-file)
3. [Configuration Options](#configuration-options)
4. [Override Examples](#override-examples)

---

## Environment Variables

Vite loads env by **mode**:

| Command | Mode | Files (later wins) |
|---------|------|--------------------|
| `npm run dev` | `ssr` | `.env` → `.env.ssr` (local only; gitignored `.env`) |
| `npm run preview` | `preview` | `.env` → **`.env.preview`** (localhost API → `:8000`, site on `:4173`) |
| `npm run build` / `preview:prod` | `production` | `.env` → **`.env.production`** (committed live URLs) |

Use **local** API values in `.env` (copy from `.env.example`). Keep **live** split-domain URLs in `.env.production` so production builds do not accidentally bake in localhost. Hostinger panel `VITE_*` vars still override at deploy build time when set.

**Local preview (`http://localhost:4173`):** `npm run preview` builds and serves with `--mode preview` so the Vite proxy and SSR call `VITE_API_PROXY_TARGET` / `VITE_SSR_API_BASE_URL` (default `http://127.0.0.1:8000`). Run Laravel (`php artisan serve`) first. Use `npm run preview:prod` only when you intentionally want the baked production API host.

### API Configuration

```env
# .env (dev) — relative /api + proxy to artisan
VITE_API_BASE_URL=/api
VITE_API_PROXY_TARGET=http://127.0.0.1:8000
VITE_SSR_API_BASE_URL=http://127.0.0.1:8000/api
VITE_LARAVEL_SANCTUM=true
VITE_API_TIMEOUT=8000
```

**Split API + site domains (production):** committed in `.env.production` (and/or Hostinger):

```env
VITE_PUBLIC_SITE_URL=https://itq.gamesspoteg.com
VITE_API_BASE_URL=https://api.gamesspoteg.com/api
VITE_API_PROXY_TARGET=https://api.gamesspoteg.com
VITE_SSR_API_BASE_URL=https://api.gamesspoteg.com/api
```

`VITE_PUBLIC_SITE_URL` drives canonical URLs, Open Graph, and sitemap. `VITE_API_PROXY_TARGET` stays the API origin (media `/storage` rewrite, dev SSR).

### Route Configuration

```env
VITE_DASHBOARD_PREFIX=/admin
VITE_ADMIN_LOGIN=/admin/login
VITE_ADMIN_HOME=/admin
VITE_PUBLIC_PREFIX=
VITE_PUBLIC_LOGIN=/login
VITE_PUBLIC_HOME=/
```

### Authentication Configuration

```env
VITE_AUTH_PROVIDER=laravel
VITE_AUTH_COOKIE_NAME=laravel_session
VITE_AUTH_TOKEN_HEADER=Authorization
VITE_AUTH_REFRESH_TOKEN=false
VITE_AUTH_STORAGE=cookie
VITE_AUTH_REMEMBER_DAYS=30
VITE_AUTH_COOKIE_DOMAIN=
```

**Remember me:** the login form's **Remember me** checkbox decides how long the HttpOnly `auth_session` cookie lives. Checked: a persistent cookie for `VITE_AUTH_REMEMBER_DAYS` days (default 30, capped at 365); each `/me` refresh keeps the choice. Unchecked: a browser-session cookie (no `Max-Age`), so closing the browser signs the user out. The flag is also sent to `POST /api/auth/login` as `remember`.

**Cookie domain:** `VITE_AUTH_COOKIE_DOMAIN` (empty by default = host-only cookie) sets the `Domain` of `auth_session`. Set it to the parent domain (e.g. `.itqandev.com`) when the browser calls Laravel on a sibling subdomain through an absolute `VITE_API_BASE_URL` (e.g. `https://base.itqandev.com/api`); otherwise the cookie never reaches the API and browser-side calls get **401**. Opening the login page while signed out expires any older host-only `auth_session` so it cannot shadow the domain cookie. Rebuild after changing it (SSR reads the value baked at build time when the Node process env does not set it).

**Behavior:** the dashboard is aligned with the Laravel API’s **Bearer token** from `POST /api/auth/login`. `GET /api/me` must return `user.permissions` (Spatie) so the sidebar can show modules the user is allowed to manage. Cookie-only SPA mode remains documented in [LARAVEL_INTEGRATION.md](./LARAVEL_INTEGRATION.md) if you add Sanctum stateful middleware on the server.

**Marketing site — draft `/portfolio/{slug}` preview:** requests from `website/` to Laravel `GET /api/public/projects/{slug}` use **`credentials: 'include'`** in the browser and forward **`Cookie`** / **`Authorization`** from the document request during SSR loaders. SSR also sends **`Origin` / `Referer`** so Laravel Sanctum treats the hop as stateful. When the browser uses **one hostname** for both Qwik (e.g. `:5173`) and Laravel (default port), cookies are shared; **SSR can preview drafts** without the client retry path. Add **both** that hostname and **`hostname:5173`** (your Vite port) to **`SANCTUM_STATEFUL_DOMAINS`** — Sanctum compares the full `host:port` from `Origin` / `Referer` (e.g. `itqandev.com/*` does **not** match `itqandev.com:5173/...`).

If the HTML URL and API URL differ by **hostname or scheme** (**localhost** vs a vhost name counts even when both resolve to `127.0.0.1`), SSR cannot replay the Laravel session cookie; **`/portfolio/{slug}`** falls back to a **browser retry** with `credentials: 'include'`. Prefer one canonical hostname everywhere (hosts file → same name for site + API) or use **Bearer tokens** stored for the dashboard.

**Dev server:** Qwik **`vite.config.ts`** sets **`server.host: true`** so you can open **`http://your-vhost.example:5173`** (hosts-file name) instead of loopback-only.

**`www` vs apex:** if the hostname in the browser does not match an entry in **`SANCTUM_STATEFUL_DOMAINS`**, set **`VITE_API_PROXY_TARGET`** to an origin **that is** listed (hostname is used for canonical/OG and optional SSR **`Origin` / `Referer`** normalization while preserving the path from `request.url`), or add apex + **`www`** (or a pattern Laravel **`Str::is`** accepts, e.g. **`*.example.com`**) to **`SANCTUM_STATEFUL_DOMAINS`**.

**Node SSR behind HTTPS (Hostinger Passenger):** Apache terminates TLS, so Qwik sees `http://` while the browser `Origin` is `https://`. Strict CSRF then 403s login/admin form POSTs and the client throws `loaders is undefined`. `src/entry.node-server.tsx` uses `checkOrigin: 'lax-proto'` for that scheme mismatch. Also set runtime `ORIGIN=https://your-site.example` (Passenger `SetEnv`) so redirects stay on HTTPS.

**Marketing API behavior in dev:** use `VITE_API_PROXY_TARGET` as the single proxy origin for `/api` and `/sanctum`. The **browser** uses the page origin + `/api` (Vite proxy). **Node SSR** calls `VITE_API_PROXY_TARGET` + `/api` directly (not the Vite dev server — fetching `:5173/api` from SSR stalls). Optional `VITE_SSR_API_BASE_URL` overrides the SSR base. Diagnostics: `/{lang}/api-check` and `GET /api/public/ping` (`server_ms`). `VITE_API_PROXY_HOST` and `VITE_DEV_SSR_SKIP_MARKETING_API` are not used.

**Backend outage page:** every public page (and the root 404) loads `GET /api/public/shell` in an `onRequest` guard (`guardPublicShell` in `src/lib/marketing/backend-unavailable.ts`) before any loader runs. If the API is unreachable, times out (`VITE_API_TIMEOUT`), answers with an error status (for example a 500 while MySQL is down) or returns non-JSON, the site answers **HTTP 503** with a small translated "We'll be right back" page (`serviceUnavailable.*` in `src/i18n/*.json`, RTL for Arabic, a plain-link **Try again**) instead of rendering bundled placeholder content (`src/content/site.json`, default homepage sections, default header/footer). The response sends `Cache-Control: no-store`, `Retry-After: 60` and `X-Robots-Tag: noindex, nofollow`, so neither CDNs nor search engines keep the outage page. Client-side navigations get the same 503 for `q-data.json` and fall back to a full page load. The bundled local shell is used only when no API base is configured at all.

### Branding Configuration

```env
VITE_APP_NAME=Dashboard
VITE_APP_LOGO=/logo.png
VITE_APP_FAVICON=/favicon.ico
VITE_PRIMARY_COLOR=#0284c7
VITE_SECONDARY_COLOR=#64748b
```

### Features Configuration

```env
VITE_FEATURE_I18N=false
VITE_FEATURE_DARK_MODE=true
VITE_FEATURE_NOTIFICATIONS=true
VITE_FEATURE_ACTIVITY_LOGS=true
VITE_FEATURE_SYSTEM_HEALTH=true
```

### Adding a UI language (dynamic URLs, robots, admin noindex)

UI route prefixes (`/en/`, `/ar/`, `/fr/`, …), dashboard `robots.txt` disallow rules, and admin search blocking are driven by **`UI_LOCALE_DEFINITIONS`** in `website/src/lib/i18n/config.ts` (see `ui-locale-segments.ts`).

1. Add a row to `UI_LOCALE_DEFINITIONS` (e.g. `{ lang: 'fr', currency: '…', timeZone: '…', rtl: false }`).
2. Add `website/src/i18n/fr.json` for qwik-speak UI strings.
3. Redeploy — `GET /robots.txt` picks up the new `Disallow: /fr/admin/` automatically.

For **content** translations (API `X-Content-Locale`), also enable the language in admin **Settings → Languages** (`site_languages` in project settings). That is separate from the URL/UI list above.

---

## Configuration File

### Programmatic Configuration

```typescript
import { initConfig } from './lib/config';
import type { ConfigOverride } from './lib/config';

const customConfig: ConfigOverride = {
  api: {
    baseUrl: 'https://api.example.com/api',
    sanctum: true,
  },
  branding: {
    name: 'My App',
    logo: '/custom-logo.png',
  },
};

// Initialize with custom config
initConfig(customConfig, true); // true = use Laravel defaults
```

### Runtime Configuration Update

```typescript
import { updateConfig } from './lib/config';

updateConfig({
  branding: {
    name: 'Updated Name',
  },
});
```

---

## Configuration Options

### `api: ApiConfig`

```typescript
{
  baseUrl: string;           // API base URL
  sanctum?: boolean;         // Enable Laravel Sanctum
  csrfToken?: string;        // CSRF token (auto-fetched if not provided)
  timeout?: number;          // Request timeout in ms
  headers?: Record<string, string>; // Custom headers
}
```

### `routes: { admin: RouteConfig, public: RouteConfig }`

```typescript
{
  admin: {
    prefix: string;          // Admin route prefix (e.g., '/admin')
    login: string;           // Admin login route
    home: string;            // Admin home route
    [key: string]: string;   // Additional custom routes
  },
  public: {
    prefix: string;          // Public route prefix (usually '')
    login: string;           // Public login route
    home: string;            // Public home route
  }
}
```

### `auth: AuthConfig`

```typescript
{
  provider: 'laravel' | 'mock' | 'custom';
  cookieName: string;        // Cookie name for session
  tokenHeader: string;       // Header name for token auth
  refreshToken?: boolean;    // Enable token refresh
  sessionStorage?: 'cookie' | 'localStorage' | 'sessionStorage';
}
```

### `branding: BrandingConfig`

```typescript
{
  name: string;              // Application name
  logo?: string;             // Logo URL/path
  favicon?: string;          // Favicon URL/path
  primaryColor?: string;     // Primary color (hex)
  secondaryColor?: string;   // Secondary color (hex)
}
```

### `features: FeaturesConfig`

```typescript
{
  i18n: boolean;             // Enable internationalization
  darkMode: boolean;          // Enable dark mode
  notifications: boolean;     // Enable notifications
  activityLogs: boolean;      // Enable activity logs
  systemHealth: boolean;      // Enable system health page
}
```

---

## Override Examples

### Example 1: Laravel Integration

```typescript
import { initConfig } from './lib/config';

initConfig({
  api: {
    baseUrl: 'https://api.myapp.com/api',
    sanctum: true,
  },
  auth: {
    provider: 'laravel',
    cookieName: 'laravel_session',
  },
}, true); // Use Laravel defaults
```

### Example 2: Custom Branding

```typescript
initConfig({
  branding: {
    name: 'My Company Dashboard',
    logo: '/assets/logo.svg',
    favicon: '/assets/favicon.ico',
    primaryColor: '#ff6b6b',
    secondaryColor: '#4ecdc4',
  },
});
```

### Example 3: Custom Routes

```typescript
initConfig({
  routes: {
    admin: {
      prefix: '/dashboard',
      login: '/dashboard/login',
      home: '/dashboard',
      custom: '/dashboard/custom',
    },
    public: {
      prefix: '',
      login: '/login',
      home: '/',
    },
  },
});
```

### Example 4: Disable Features

```typescript
initConfig({
  features: {
    i18n: false,
    darkMode: true,
    notifications: false,
    activityLogs: false,
    systemHealth: false,
  },
});
```

---

## Configuration Priority

Configuration is merged in this order (highest to lowest priority):

1. **User Override** (via `initConfig()` or `updateConfig()`)
2. **Environment Variables** (from `.env`)
3. **Laravel Defaults** (if `useLaravelDefaults = true`)
4. **Default Config** (built-in defaults)

---

## Stylesheets (marketing vs admin)

Public pages link **`src/styles/site.css`** via `?url` from `src/routes/[lang]/(public)/layout.tsx` (and the static `404` / builder-preview routes). Admin links **`src/styles/admin.css`** the same way from the admin layout. Using `?url` keeps the two sheets as separate hashed assets.

Qwik still registers every CSS asset as a **global** SSR injection, and the SSR/preview build embeds a scoped temp copy (`vite-plugin-qwik-q-manifest-*.json` under the OS temp dir), not only `dist/q-manifest.json`. The Vite plugin **`credocode-strip-global-css-injections`** (and `scripts/strip-global-css-injections.mjs` in `build.client`) strips `*-admin.css`, `*-site.css`, and Pickr/`monolith` from both. Layouts keep linking site/admin through `DocumentHead`; Pickr loads its theme on first open. Component sheets such as `*-style.css` stay injected. `check-public-css-budget` fails if those layout/lazy sheets leak back into `dist/q-manifest.json` injections.

Tailwind **v4 ignores** a JS `content` array. Scan roots live in the CSS files:

- **`site.css`:** `@import 'tailwindcss' source(none)` plus `@source` for marketing components, `lib/marketing`, public routes (with `@source not` on `routes/**/admin`), common/perf/router-head, and `root.tsx`. No typography/forms plugins. Long-form content uses `.article-content` in `site.css`.
- **`admin.css`:** `@import 'tailwindcss' source(none)` with `@source` for admin/dashboard/common/marketing (builder canvas) paths, plus `@tailwindcss/forms` and typography. It `@import`s `foundation.css` as `reference` only (variants/tokens, no second reset).

Shared tokens and reset live in **`src/styles/foundation.css`**. Critical first paint CSS remains inline in `RouterHead` (`lib/perf/critical-css.ts`).

Theme only: `tailwind.site.config.js`, `tailwind.admin.config.js` (shared theme in `tailwind.shared.js`).

**Size budget:** after `npm run build.client`, run **`npm run check.css-budget`**. It fails if `dist/assets/*-site.css` exceeds **160_000** bytes (~15% above the post-scan-lock size). Raise the constant in `scripts/check-public-css-budget.mjs` only when a deliberate public CSS growth is measured.

**Browser baseline:** `browserslist` in `package.json` (Chrome/Edge 111+, Firefox 128+, Safari/iOS 16.4+) matches Tailwind v4's minimum and drives `autoprefixer`, so no prefixes are emitted for browsers the site cannot run on anyway. `-webkit-text-size-adjust: 100%` (stops iOS Safari enlarging text in landscape) stays on purpose; Firefox logs it as dropped, which is harmless. Use `-webkit-line-clamp` only (no unprefixed `line-clamp`) — every supported browser handles the prefixed form.

**Language flags:** switchers render `LanguageFlag` (`src/components/common/LanguageFlag.tsx`), which loads same-origin SVGs from `public/flags/{country}.svg` — not emoji, because Windows has no flag glyphs (Chrome/Edge show "GB" instead). The language → country map lives in `src/lib/i18n/language-flags.ts` (`en` → United Kingdom, `ar` → Egypt). After adding a row run **`npm run flags:sync`** to extract the matching 4:3 flag from the `@iconify-json/flag` dev dependency (flag-icons, MIT) and commit the new file.

### Static asset browser cache (Apache)

Production static deploys use **`public/.htaccess`** (copied into `dist/` on build). Fingerprinted `/build/*` and `/assets/*` get `Cache-Control: public, max-age=31536000, immutable`; root images (hero, icons) get 7-day cache with `stale-while-revalidate`. HTML document caching for SSR is set in `src/routes/layout.tsx` (`onGet` → `cacheControl()`). Full stack table: **[docs/CONFIGURATION.md](../../docs/CONFIGURATION.md)** (HTTP browser caching).

### Resource hints (`preconnect`)

`RouterHead` emits `<link rel="preconnect">` from **`src/lib/perf/resource-hints.ts`**: **Google Fonts** (`fonts.googleapis.com`, `fonts.gstatic.com`), absolute **`VITE_API_BASE_URL`**, and **`VITE_API_PROXY_TARGET`** (Laravel API + `/storage` media when the Qwik dev/preview origin differs). Font CSS still loads non-blocking via the inline bootstrap in `router-head.tsx` (`media=print` → `all`).

Set **`VITE_DISABLE_GOOGLE_FONTS=true`** to skip Google Fonts preconnect and stylesheet injection on **public marketing routes only** (`/`, `/services`, `/portfolio`, `/about`, `/pricing`, `/contact`, `/blog`) when typography mode is **system**. Admin/dashboard routes (`/…/admin/…`) always load fonts regardless of this flag.

**Typography settings** (Admin → Settings → Typography): **System** uses Inter (LTR) and Cairo (RTL) from Google Fonts; **Custom** uses self-hosted fonts from the **Fonts** library (`@font-face` + CSS variables from `GET /api/public/site-meta` → `typography`). Custom mode never requests Google Fonts.

---

## Accessing Configuration

```typescript
import { getConfig } from './lib/config';

const config = getConfig();
console.log(config.api.baseUrl);
console.log(config.branding.name);
```

---

## Resetting Configuration

```typescript
import { resetConfig } from './lib/config';

resetConfig(); // Resets to defaults
```
