# Laravel API Integration Reference

Reference guide for Laravel API endpoints expected by Qwik Dashboard.

## Table of Contents

1. [Authentication Endpoints](#authentication-endpoints)
2. [User Management Endpoints](#user-management-endpoints)
3. [Response Formats](#response-formats)
4. [Error Handling](#error-handling)
5. [Request/Response Examples](#requestresponse-examples)

---

## Authentication Endpoints

### POST `/api/auth/login`

**Request:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "remember": true
}
```

`remember` is optional (boolean, default `false`; validated by `LoginRequest`). When true, Laravel's web guard also issues its remember-me cookie. The Qwik client uses the same flag for the `auth_session` cookie lifetime (see `VITE_AUTH_REMEMBER_DAYS` in [CONFIGURATION.md](./CONFIGURATION.md)).

**Success Response (200):**
```json
{
  "token": "1|...",
  "user": {
    "id": 1,
    "name": "John Doe",
    "display_name": "Jane Author",
    "email": "user@example.com",
    "role": "admin",
    "roles": [{ "id": 1, "name": "admin" }],
    "permissions": ["manage projects", "manage users"],
    "created_at": "...",
    "updated_at": "..."
  }
}
```

The `token` is a Sanctum personal access token. The Qwik client stores it and sends `Authorization: Bearer {token}`. The `user.permissions` array lists effective Spatie permission names (for dashboard navigation and UI checks).

**Error Response (422):**
```json
{
  "message": "The provided credentials are incorrect.",
  "errors": {
    "email": ["The provided credentials are incorrect."]
  }
}
```

### GET `/api/me`

**Headers:**

- `Authorization: Bearer {token}` (primary)
- `Cookie: laravel_session=...` (only if you use Sanctum SPA / cookie mode)

**Success Response (200):**
```json
{
  "user": {
    "id": 1,
    "name": "John Doe",
    "display_name": "Jane Author",
    "email": "user@example.com",
    "role": "admin",
    "roles": [{ "id": 1, "name": "admin" }],
    "permissions": ["manage projects", "manage system"],
    "created_at": "...",
    "updated_at": "..."
  }
}
```

`display_name` is the public author name. `PATCH /api/me` accepts `name`, `email`, and optional `display_name` (empty clears it). Blog posts and the `blog_post.author.name` tag publish that value. Changing it bumps the public blog cache.

### GET `/api/v1/system/health`

Requires `Authorization` as above. Responds **403** if the user cannot run system diagnostics (`manage system` permission or `admin` / `super_admin` role). Returns app, PHP, Laravel versions, database ping status, default cache store, and queue connection name.

### Database backups (`/api/v1/system/backups`)

Requires the same ability as system health (`manageSystemCache`). SQL dumps are stored under `storage/app/private/backups` (configurable via `DB_BACKUP_*` — see `docs/CONFIGURATION.md`). Supports **MySQL/MariaDB** and **SQLite**.

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/v1/system/backups` | List stored backups + `meta.confirm_phrase` + `meta.schedule` |
| `POST` | `/api/v1/system/backups` | Create a new `.sql` dump |
| `GET` | `/api/v1/system/backups/{filename}` | Download a dump (`filename` must end in `.sql`) |
| `DELETE` | `/api/v1/system/backups/{filename}` | Delete a stored dump |
| `POST` | `/api/v1/system/backups/restore` | Restore from `filename` **or** uploaded `file`; body must include `confirmation` equal to `meta.confirm_phrase` (default `CONFIRM`) |

Restore is destructive (overwrites the live DB). Media files on disk are **not** included.

### Search & Replace (`/api/v1/system/search-replace`)

Requires the same ability as system health (`manageSystemCache`). See `docs/CONFIGURATION.md` for `SEARCH_REPLACE_*` env keys.

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/v1/system/search-replace/tables` | List tables + `meta.confirm_phrase` |
| `POST` | `/api/v1/system/search-replace/preview` | Dry-run search (`find`, `tables[]`, `case_sensitive`, `ignore_slugs`) |
| `POST` | `/api/v1/system/search-replace/apply` | Apply replace (`find`, `replace`, `tables[]`, toggles, `confirmation`) |

**Error Response (401):**
```json
{
  "message": "Unauthenticated."
}
```

### POST `/api/auth/logout`

**Success Response (200):**
```json
{
  "message": "Logged out successfully"
}
```

### POST `/api/v1/content-slugs/suggest`

**Auth:** Required (Sanctum). Authorizes with `viewAny` on the chosen content model, or `manageSettings` for `chrome_headers` / `chrome_footers` / `chrome_bodies`.

**Body (JSON):**

| Field | Type | Description |
|-------|------|-------------|
| `entity` | string | One of: `projects`, `blog_posts`, `services`, `categories`, `skills`, `pages`, `forms`, `chrome_headers`, `chrome_footers`, `chrome_bodies` |
| `source` | string | Title or provisional slug text (max 255); server runs `Str::slug()` then uniquifies |
| `ignore_id` | int (optional) | When editing, current record id so its own slug is not treated as a collision |

**Success (200):**
```json
{
  "slug": "my-post-2",
  "base": "my-post"
}
```

**Error (422):** Empty slug after normalization (e.g. only punctuation).

Admin **create/update** for pages, projects, blog posts, services, categories, skills, and forms also runs the same sanitize + unique pipeline (`Str::slug` then `-2`, `-3`, …) before validation, so saves stay consistent even if the client never blurred the slug field. Pass `ignore_id` semantics via the current record on update.

---

## User Management Endpoints

### GET `/api/users`

**Query Parameters:**
- `page` (number): Page number (default: 1)
- `perPage` (number): Items per page (default: 10)
- `search` (string): Search query

**Success Response (200):**
```json
{
  "data": [
    {
      "id": "1",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "admin",
      "status": "active",
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "meta": {
    "currentPage": 1,
    "perPage": 10,
    "total": 100,
    "totalPages": 10
  }
}
```

### GET `/api/users/{id}`

**Success Response (200):**
```json
{
  "data": {
    "id": "1",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "admin",
    "status": "active"
  }
}
```

### POST `/api/users`

**Request:**
```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "password123",
  "role": "user"
}
```

**Success Response (201):**
```json
{
  "data": {
    "id": "2",
    "name": "Jane Doe",
    "email": "jane@example.com",
    "role": "user",
    "status": "active"
  }
}
```

### PUT `/api/users/{id}`

**Request:**
```json
{
  "name": "Jane Smith",
  "email": "jane.smith@example.com"
}
```

**Success Response (200):**
```json
{
  "data": {
    "id": "2",
    "name": "Jane Smith",
    "email": "jane.smith@example.com",
    "role": "user"
  }
}
```

### DELETE `/api/users/{id}`

**Success Response (200):**
```json
{
  "message": "User deleted successfully"
}
```

Deleting your own account returns **403**.

### Account status (`active` / `inactive`)

The Laravel routes live under `/api/v1/users` (same `feature.module:users` gate). Every user has `status`, which is `active` (the default) or `inactive`. `POST` and `PUT` accept an optional `status`.

- An **inactive** user cannot log in. `POST /api/login` returns 422 with an error on `email`.
- Setting a user inactive deletes all of their Sanctum tokens. Any request that still arrives with an old token gets **403** `{ "message": "This account is inactive." }` (`active.user` middleware on the `auth:sanctum` group).
- You cannot deactivate your own account (`PUT` returns 422).

### POST `/api/v1/users/bulk-status`

Throttled with `throttle:bulk`. Requires the `bulkUpdate` ability on users.

```json
{ "ids": [2, 3], "status": "inactive" }
```

**Success (200):** `{ "updated": 2, "status": "inactive", "message": "..." }`. When deactivating, the acting user's own id is skipped.

### POST `/api/v1/users/bulk-delete`

Throttled with `throttle:bulk`. Requires the `bulkDelete` ability on users.

```json
{ "ids": [2, 3] }
```

**Success (200):** `{ "deleted": 2, "message": "..." }`. The acting user's own id is always skipped, and role assignments are detached.

`ids` must contain 1–500 distinct, existing user ids. Anything else returns 422.

---

## Response Formats

### Standard API Resource Format

Laravel API Resources should return:

```json
{
  "data": {
    // Resource data
  }
}
```

### Paginated Response Format

```json
{
  "data": [
    // Array of resources
  ],
  "meta": {
    "currentPage": 1,
    "perPage": 10,
    "total": 100,
    "totalPages": 10
  }
}
```

### Error Response Format

**Validation Errors (422):**
```json
{
  "message": "The given data was invalid.",
  "errors": {
    "email": ["The email field is required."],
    "password": ["The password must be at least 8 characters."]
  }
}
```

**Generic Errors:**
```json
{
  "message": "Error message here",
  "error": "Optional error code"
}
```

---

## Error Handling

### HTTP Status Codes

- **200**: Success
- **201**: Created
- **204**: No Content
- **401**: Unauthorized
- **403**: Forbidden
- **404**: Not Found
- **422**: Validation Error
- **500**: Server Error

### Laravel Validation Errors

The Qwik dashboard automatically handles Laravel's validation error format:

```json
{
  "message": "The given data was invalid.",
  "errors": {
    "field_name": ["Error message 1", "Error message 2"]
  }
}
```

These are automatically mapped to form field errors in Qwik components.

---

## Request/Response Examples

### Complete Login Flow

**1. Get CSRF Cookie:**
```http
GET /sanctum/csrf-cookie
```

**2. Login:**
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "admin@example.com",
  "password": "password123"
}
```

**3. Get User:**
```http
GET /api/auth/me
Cookie: laravel_session=...
```

### Complete User Management Flow

**1. List Users:**
```http
GET /api/users?page=1&perPage=10&search=john
Cookie: laravel_session=...
```

**2. Create User:**
```http
POST /api/users
Content-Type: application/json
Cookie: laravel_session=...

{
  "name": "New User",
  "email": "newuser@example.com",
  "password": "password123",
  "role": "user"
}
```

**3. Update User:**
```http
PUT /api/users/1
Content-Type: application/json
Cookie: laravel_session=...

{
  "name": "Updated Name"
}
```

**4. Delete User:**
```http
DELETE /api/users/1
Cookie: laravel_session=...
```

---

## Laravel Implementation Examples

### User Model

```php
<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens;

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'status',
    ];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];
}
```

### User Resource

```php
<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray($request)
    {
        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'status' => $this->status ?? 'active',
            'createdAt' => $this->created_at->toISOString(),
            'updatedAt' => $this->updated_at->toISOString(),
        ];
    }
}
```

### Paginated Response

```php
$users = User::paginate(10);

return response()->json([
    'data' => UserResource::collection($users->items()),
    'meta' => [
        'currentPage' => $users->currentPage(),
        'perPage' => $users->perPage(),
        'total' => $users->total(),
        'totalPages' => $users->lastPage(),
    ],
]);
```

---

## Public marketing (no auth)

### GET `/api/public/ping`

Unauthenticated server check for local dev, Vite proxy, and deployment smoke tests. Returns Laravel/PHP versions and database connectivity (no secrets).

**Success (200):**

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "message": "Laravel API is reachable",
    "timestamp": "2026-05-24T12:00:00+00:00",
    "server_ms": 12,
    "app_env": "local",
    "app_url": "http://localhost",
    "laravel_version": "11.x",
    "php_version": "8.3.x",
    "database": {
      "status": "ok",
      "connection": "sqlite",
      "error": null
    }
  }
}
```

When the database is unreachable, `data.status` is `degraded` and `database.status` is `error` (error message only when `APP_DEBUG=true`).

`data.server_ms` is Laravel processing time in milliseconds (DB ping included). Compare with browser round-trip time on **`/{lang}/api-check`** (e.g. `/en/api-check`) to tell slow PHP/DB from slow proxy or WAMP.

Also available: `GET /api/health` (minimal `{ "status": "ok" }`) and Laravel’s `GET /up`.

### GET `/api/public/site-meta`

Returns **locale-resolved** branding, `site_languages`, resolved **`typography`**, **`search_engine_indexing`** (boolean, default `true`), and **`default_theme`** (`system` | `light` | `dark`, default `system`; set via `PUT /api/settings`) for the marketing shell (see `SettingsController::publicMeta`, `SiteSettingsPresenter`, and `TypographyResolver`).

It also returns **`seo_defaults`** (`{ title_template, meta_description, og_image, twitter_card, facebook_app_id, types: { page, blog_post, project, service } }`, localized; `og_image` absolute or `null`; `facebook_app_id` is a digit string or `''`, same for every locale). The marketing head applies it as the fallback cascade described in `docs/CONFIGURATION.md` → *SEO defaults*.

It also returns **`favicon`** (Settings → Branding favicon URL, or `null`). Public and dashboard layouts add it as `<link rel="icon">`; the bundled `/favicon.svg` is used only when it is empty.

When `search_engine_indexing` is `false`, the public sitefront must not advertise URLs to crawlers (`robots.txt` `Disallow: /`, empty sitemap, `noindex` on public HTML). Admin dashboard stays noindex in all cases.

**Locale:** optional `locale` query and/or `X-Content-Locale` header. When set to a non-default site language, `site_name`, `site_description`, and `site_address` are overlaid from `settings_translations` (fallback to primary when a field is missing). Raw `settings_translations` is never returned on public endpoints.

**`data.typography` shape:**

```json
{
  "mode": "system",
  "ltr": {
    "css_family": "Inter",
    "fallback_stack": "Inter, system-ui, …",
    "google_css_href": "https://fonts.googleapis.com/css2?family=Inter…",
    "sources": {}
  },
  "rtl": {
    "css_family": "Cairo",
    "fallback_stack": "Cairo, …",
    "google_css_href": "https://fonts.googleapis.com/css2?family=Cairo…",
    "sources": {}
  }
}
```

When `mode` is `custom`, `google_css_href` is omitted and `sources` maps format keys (`woff2`, `woff`, …) to public URLs.

### GET `/api/public/shell`

**Preferred for marketing SSR** — one response for layout chrome instead of separate `site-meta`, `menus/primary`, and `services` calls.

**Query:** `locale` — UI locale (e.g. `en`, `ar`). Optional `path` (or header `X-Document-Path`) for route-aware chrome. Optional `theme_context` (or `X-Theme-Context`) to force Theme Builder context (`not_found`, `homepage`, …). Sends `X-Content-Locale` when the Qwik client passes a presentation locale.

**Success (200):**

```json
{
  "success": true,
  "data": {
    "site_meta": {
      "name": "…",
      "site_languages": [],
      "default_locale": "en",
      "features": { "projects": true, "services": true },
      "show_on_front": "builder",
      "page_on_front": null,
      "front_page_slug": null
    },
    "menu": {
      "slug": "primary",
      "locale": "en",
      "items": []
    },
    "services": [],
    "homepage_sections": [
      {
        "id": "sec_hero",
        "type": "hero",
        "layout_width": "full",
        "settings": {}
      }
    ],
    "header": {
      "sections": []
    },
    "footer": {
      "sections": []
    },
    "theme_body": null,
    "theme_body_mode": null,
    "theme_context": "homepage",
    "theme_template_id": null
  }
}
```

- `site_meta` — same shape as `GET /api/public/site-meta` `data` (localized for the shell’s presentation locale).
- `menu` — same shape as `GET /api/public/menus/primary` `data`.
- `services` — published services array (empty when the `services` feature module is disabled). Same records as `GET /api/public/services`.
- `homepage_sections` — enabled Appearance builder sections (defaults to the seven marketing homepage types when unset). Flat list; when a Theme Builder body matches homepage, the Qwik homepage prefers `theme_body` instead.
- `header` / `footer` — page-layout documents `{ "sections": [ … ] }`. Menu kits include resolved `settings.items`.
- `theme_body` — optional band layout from a matching Theme Builder template (homepage, 404, CMS pages, single records and module index pages).
- `theme_body_mode` — `replace` (archive template renders the whole index page) or `wrap` (template frames the CMS page content); `null` without a body.
- `theme_context` / `theme_template_id` — resolved route context and winning published template id.

Cached server-side (~300s) per `locale` + presentation locale + canonical path (lowercase, locale prefix stripped) + `theme_context`. Unknown `theme_context` values are ignored. A `path` that names no published document (unknown route or missing slug) gets the shared `not_found` shell, whatever `theme_context` says. The payload also follows content, menu and global versions, so edits show on the next request. Legacy endpoints remain available for tools and gradual migration.

### Addons

See [docs/ADDONS.md](../../docs/ADDONS.md). All endpoints only cover **enabled** addon modules.

**GET `/api/public/content/{prefix}/{slug}`** (guest) — one published record of an addon content type, used by `/{lang}/{prefix}/{slug}/`. Sends `X-Content-Locale` for localized values. `404` for unknown prefixes, disabled modules or unpublished records.

```json
{ "success": true, "data": { "type": "product", "id": 12, "title": "Blue mug", "excerpt": "…", "image": "https://…", "path": "/products/blue-mug/",
  "seo": { "title": "Blue mug – 20% off", "description": "…", "image": "https://…", "json_ld": { "@context": "https://schema.org", "@type": "Product", "name": "Blue mug" } } } }
```

`seo` comes from the content type's `seo()` hook, already in the requested locale. Every field may be `null`. `title` and `description` are plain text (tags stripped, capped at 190 and 320 characters). `image` is either an `http(s)` URL or a same-site path. `json_ld` is data only: the website escapes `<` before printing it in `<script type="application/ld+json">`.

**GET `/api/public/content-sitemap`** (guest) — `{ "success": true, "data": ["/products/blue-mug/", …] }`: locale-less paths of published addon records (max 5000 per type). The Qwik `/sitemap.xml` route expands each path (and built-in marketing/blog/portfolio URLs) into one trailing-slash `<loc>` per enabled UI locale.

**GET `/api/me/addon-nav`** (authenticated) — dashboard links for the current user: `[{ "key": "shop.0", "module": "shop", "label": { "en": "Orders", "ar": "الطلبات" }, "href": "/admin/addons/shop/orders/", "permission": "manage orders" }]`. Admins get every item; other users only items whose `permission` is null or granted. `GET /api/settings` returns the unfiltered list as `addons`.

Addon packages mount their own routes under `/api` (gated by `feature.module:{key}`); document them in the addon repo.

### Appearance builders (authenticated)

Require `Authorization: Bearer` and the `manageSettings` gate (`admin` / `super_admin`).

| Method | Path | Body / notes |
|--------|------|----------------|
| `GET` | `/api/appearance/registries` | Catalogs: `widgets`, `kits`, `homepage_sections`, `form_fields`, `form_actions`, `dynamic_tags`, `dynamic_tag_groups`, `content_types` (shapes below). |
| `GET` | `/api/appearance/homepage` | Full `homepage_builder` document (band tree) |
| `PUT` | `/api/appearance/homepage` | `{ "sections": [ … ] }` |
| `GET` | `/api/appearance/header` | Site-default header document (compat) |
| `PUT` | `/api/appearance/header` | `{ "sections": [ … ] }` updates site-default header |
| `GET` | `/api/appearance/footer` | Site-default footer document (compat) |
| `PUT` | `/api/appearance/footer` | `{ "sections": [ … ] }` updates site-default footer |
| `GET` | `/api/appearance/headers` | Paginated header layouts (meta; `?include=document` for sections) |
| `POST` | `/api/appearance/headers` | Create (`name`, optional `slug`, `status`, `sections`) |
| `GET/PUT/DELETE` | `/api/appearance/headers/{id}` | Show / update / delete |
| `POST` | `/api/appearance/headers/{id}/set-site-default` | Published only |
| `GET/POST/…` | `/api/appearance/footers…` | Same for footers |
| `GET/POST/…` | `/api/appearance/bodies…` | Same for body layouts (`kind=body`; no set-site-default) |
| `GET/POST/…` | `/api/appearance/singles…` `/archives…` `/loop-items…` `/overlays…` | Theme document kinds on `chrome_layouts` |
| `GET` | `/api/appearance/{kind}/export` | `{kind}` = `headers\|footers\|bodies\|singles\|archives\|loop-items\|overlays`. Optional `?ids[]=…`. Returns `{format: "credocode.chrome-layouts-export", version: 1, kind, exported_at, items: [{name, slug, status, document}]}` |
| `POST` | `/api/appearance/{kind}/import` | Body = export envelope (same `kind`, ≤ 200 items). Upserts by `slug`; existing layouts keep their `status`. Returns `{created, updated, skipped, errors: [{slug, message}]}` |
| `POST` | `/api/appearance/{kind}/bulk-delete` | `{ids: int[]}` (1–500, same kind). Site-default / in-use layouts are skipped. Returns `{deleted, skipped, errors: [{id, name, message}]}` |
| `POST` | `/api/appearance/{kind}/bulk-status` | `{ids, status: "draft"\|"published"}`. In-use layouts are not unpublished. Returns `{updated, skipped, errors, status}` |
| `GET/POST` | `/api/appearance/globals` | Global widgets (`manageSettings`) |
| `GET/PUT/DELETE` | `/api/appearance/globals/{id}` | Show / update / delete a global leaf |
| `GET/POST` | `/api/appearance/templates` | Builder templates (admin/super_admin). `GET` takes optional `?kind=band\|row\|column\|block` and returns rows without `document`. `POST {name, kind, document}` returns 201 with `document` |
| `GET/PUT/DELETE` | `/api/appearance/templates/{id}` | Show (with `document`) / update `{name?, document?}` / soft delete (204) |
| `POST` | `/api/appearance/templates/bulk-delete` | `{ids: int[]}` (1–500) returns `{deleted, message}` |
| `GET/PUT` | `/api/appearance/design-kit` | Branding tokens: `colors`, optional `colors_dark`, `type_roles` (shape below) |
| `GET` | `/api/appearance/{kind}/{id}/revisions` | Last-N JSON snapshots (`kind` = headers\|footers\|bodies\|singles\|archives\|loop-items\|overlays) |
| `POST` | `/api/appearance/{kind}/{id}/revisions/{revisionId}/restore` | Restore chrome layout document (persists immediately) |
| `GET` | `/api/v1/pages/{page}/revisions` | Page layout section snapshots (requires page `update`) |
| `POST` | `/api/v1/pages/{page}/revisions/{revisionId}/restore` | Restore page `sections` (snapshots current first; returns `{sections}`) |
| `GET` | `/api/v1/blog-posts/{blogPost}/revisions` | Blog post layout section snapshots (requires post `update`) |
| `POST` | `/api/v1/blog-posts/{blogPost}/revisions/{revisionId}/restore` | Restore blog `sections` (same shape as pages) |
| `GET` | `/api/appearance/theme-templates` | Paginated Theme Builder page templates |
| `POST` | `/api/appearance/theme-templates` | Create (`name`, `status`, `document_type`, `conditions`, slot ids) |
| `GET` | `/api/appearance/theme-templates/match` | Best match + `conflicts` for a context query (`context`, `content_type`, `record_id`) |
| `GET/PUT/DELETE` | `/api/appearance/theme-templates/{id}` | Show / update / delete |
| `GET/PUT` | `/api/appearance/chrome-type-defaults` | Per content-type header/footer ids |
| `GET` | `/api/appearance/link-search?q=&type=` | Builder URL fields' **Link to page or content** picker. Searches title/slug of **published** records of every enabled content type (or one `type` registry key), up to 8 per type: `{success, data: [{type, type_label, id, title, path}]}`. `path` is the canonical public path without the UI locale (`/`, `/about/`, `/pages/parent/child/`, `/portfolio/{slug}/`, `/blog/{slug}/`). 422 for `q` over 100 chars or an unknown/disabled `type`; `manageSettings` |
| `GET` | `/api/appearance/preview-records/{contentType}` | Latest 50 records of an enabled content type for **Preview as**: `{success, data: [{id, title}]}`. 404 for an unknown or disabled type; `manageSettings` |
| `GET` | `/api/appearance/{kind}/{id}/preview-as` | Resolve dynamic tags as a published record (`content_type`, `record_id`) |
| `POST` | `/api/appearance/{kind}/{id}/preview-as` | Resolve dynamic tags in **unsaved** builder sections. Body `{content_type, record_id, sections, locale?}` (locale falls back to `X-Content-Locale`); returns the presented layout `{success, data: {sections, ...}}`. Nothing is saved. 422 invalid body, 404 layout of another kind or unknown record, 403 without `manageSettings` |
| `GET` | `/api/public/overlays/{id}` | Published overlay document (`overlays` module) |

**Dynamic tag and content type catalogs** (`GET /api/appearance/registries`; registered in `backend/config/content-types.php`, see `docs/CONFIGURATION.md` → *Content types and dynamic tags*):

```json
{
  "dynamic_tags": [
    { "id": "post.title", "group": "record", "label": "Title", "kind": "text" },
    { "id": "project.categories.first.url", "group": "project.categories", "label": "First: URL", "kind": "url" }
  ],
  "dynamic_tag_groups": [
    { "id": "record", "label": "Current item", "parent": null, "scope": "record", "content_type": null },
    { "id": "project", "label": "Project", "parent": null, "scope": "record", "content_type": "project" },
    { "id": "project.categories", "label": "Categories", "parent": "project", "scope": "record", "content_type": "project" }
  ],
  "content_types": [
    {
      "key": "project", "label": "Project", "plural_label": "Projects", "loop_source": "projects",
      "archive": { "context": "portfolio_index", "page_slug": "portfolio", "label": "Portfolio" }
    }
  ]
}
```

`kind` is one of `text`, `url`, `image`, `html`, `date`, `number`; `scope` is `site`, `record` or `archive`. Only enabled modules are listed. The `loop_grid` widget's `source` options come from the configured types' `loop_source`, and its `loop_item_id` setting (field type `loop_item`) picks a loop item layout: public `loop_grid` items then carry `layout: { sections }` presented for that record (node ids suffixed `-r{id}`). The `list` widget's `items_source` options (`{type}.{relation}:{field}`, for example `project.categories:name`) list the enabled types' many-relation text fields; its `items` repeater has `hide_if: "dynamic_items"` (hidden while that boolean is on, the inverse of `show_if`). When `dynamic_items` is on, presented `list` settings carry `items: [{text, url}]` resolved from the current record (`url` is empty when `link_items` is off or the relation has no URL) and `items_resolved: true`; without a record context `items` is `[]`. The `list` widget also has a `marker_icon` setting (icon control, sanitised by `IconValueNormalizer`, `''` when unset). The `gallery` widget has `dynamic_images` (boolean) and `images_source` (`{type}.{gallery}`, for example `project.gallery`; options come from the enabled types' `galleries()`; empty means the first option); its `images` repeater has `hide_if: "dynamic_images"`. When `dynamic_images` is on, presented `gallery` settings carry `images: [{image, alt}]` (absolute URLs, project order) and `images_resolved: true`; without a record context `images` is `[]`.

### Project gallery (authenticated)

`POST /api/v1/projects` and `PUT /api/v1/projects/{id}` accept `gallery_media_ids`: an ordered array (max 100) of distinct media ids that must be images, or `null` / `[]` to clear. 422 on non-image, unknown or duplicate ids. Responses include `gallery_media_ids`; `GET /api/v1/projects/{id}` and the update response also include `gallery_items: [{ id, url, name, alt_text }]` in the same order (missing media are skipped).

**Design kit shape** (`GET`/`PUT /api/appearance/design-kit`, also `design_kit` in `GET /api/public/site-meta`):

```json
{
  "colors": {
    "primary": "#0389a1", "secondary": "#0ea5e9", "text": "#0f172a", "accent": "#0ea5e9", "muted": "#64748b",
    "custom": [{ "id": "brand_blue", "name": "Brand blue", "value": "#1d4ed8" }]
  },
  "colors_dark": { "text": "#f1f5f9", "brand_blue": "#60a5fa" },
  "type_roles": { "heading": { "weight": "700", "size": "2rem", "line_height": "1.2" } }
}
```

Colours are `#rgb` / `#rrggbb` (422 otherwise). `colors_dark` keys are base or custom colour ids; unknown ids are dropped and a missing id means "same as light". `design_kit_css` in site-meta emits `:root,.light{--kit-color-*}` plus `.dark{…}` for the dark values. Builder style and background colours may reference a token as `var(--kit-color-{id})`.

Named layouts live in `chrome_layouts`. Theme templates live in `theme_templates` (conditions + Header/Body/Footer slot FKs). Homepage remains `homepage_builder` in project settings (`project_settings.payload`). See `docs/CONFIGURATION.md` (Appearance builders).

Public shell resolves header/footer via **record FK → theme template slot → type default → site default** (published only). Pass `path` for route-aware chrome; unknown paths use `not_found` context.

### Media library meta (authenticated)

`PUT /api/v1/media/{id}`: `alt_text`, `description`, optional `locale`, optional `translations` map for secondary locales (`media_translations` table). Primary locale writes columns on `media`. Response includes overlaid `alt_text` / `description` and, when loaded, a `translations` bag.

`GET /api/v1/media/lookup?ids=54,37,44`: bulk id → URL lookup used by the page builder canvas to preview widgets that store media ids. `ids` is a comma-separated list (or array) of 1–200 positive integers; requires media `viewAny`. Returns `{ data: [{ id, url, mime_type }] }`; unknown ids are omitted. 422 on invalid/too many ids, 403 without permission.

### GET `/api/public/site-content`

Returns localized marketing blocks from `marketing_site_content` in project settings: `pricingTiers`, `faq`, `contact`, `about`, `techStack`.

**Locale:** `locale` query and/or `X-Content-Locale`. Merges `settings_translations.{locale}.marketing_site_content` onto primary content with primary fallback for missing fields. A `locale` that is not an enabled site language falls back to the default. Cached per locale (~300s).

### GET `/api/public/projects`

Published portfolio cards for `/{lang}/portfolio/`. Requires `features.modules.projects`.

**Query:** `page` (default `1`), `per_page` (1–48, default `12`), `featured` (boolean), `category_slug`, `skill_slug`.

**Locale:** `X-Content-Locale` (strict listing — no primary fallback for missing translations).

**Success (200):** Laravel paginator envelope `{ data: PublicProjectCard[], links, meta }`.

### GET `/api/public/categories`

Categories that have at least one published project — used as portfolio side filters. Requires `features.modules.categories`.

**Locale:** `X-Content-Locale` (strict; Arabic overlays from `category_translations`).

**Success (200):** `{ "data": [ { "id", "name", "slug", "projects_count" } ] }`.

### Locale behavior for public listings

When a locale is provided (for example via `X-Content-Locale` header or the menus `locale` query), listing responses are strict by locale:

- Records are included only if they have content in the selected locale.
- Primary-language fallback is not used for missing translations in listings.
- For default locale, records with default primary content (including `content_locale = null` where applicable) are still valid.

### GET `/api/public/menus/{slug}`

**Query:** `locale` — UI locale code (e.g. `en`, `ar`); must be an enabled site language or the default is used.

**Success (200):**

```json
{
  "success": true,
  "data": {
    "slug": "primary",
    "locale": "en",
    "items": [
      {
        "label": "Services",
        "href": "/en/services/",
        "open_in_new_tab": false,
        "children": []
      }
    ]
  }
}
```

When the menu is missing or has no resolvable items, `items` is an empty array (the Qwik header falls back to built-in links).

## Authenticated fonts (Qwik admin / Sanctum token)

Requires `Authorization: Bearer` and the **`manage fonts`** permission.

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/v1/fonts` | Paginated list (`search`, `per_page`) |
| POST | `/api/v1/fonts` | Create (`name`, `css_family`, at least one `file_*` URL) |
| GET | `/api/v1/fonts/{id}` | Show font |
| PUT | `/api/v1/fonts/{id}` | Update font |
| DELETE | `/api/v1/fonts/{id}` | Delete (422 if assigned in typography settings) |
| POST | `/api/v1/fonts/upload` | Multipart `file` + `format` (`woff2`, `woff`, `ttf`, `eot`, `svg`) → `{ url }` |

**Settings typography** (`PUT /api/settings`): `font_mode` (`system` \| `custom`), `font_ltr_id`, `font_rtl_id`. When `font_mode` is `custom`, both font IDs are required.

**Settings authorization:** `GET` and `PUT /api/settings` require the `manageSettings` gate (`admin` or `super_admin` roles). Other authenticated roles receive `403`.

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/v1/dashboard/metrics` | Aggregate dashboard stat cards (projects, categories, skills, testimonials, blog, services, media) respecting `features.*` module toggles |

## Authenticated menus (Vue admin / Sanctum token)

Requires `Authorization: Bearer` and the **`manage menus`** permission (or a role that includes it).

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/v1/menus` | List menus |
| POST | `/api/v1/menus` | Create menu (`name`, `slug`) |
| GET | `/api/v1/menus/{id}` | Menu with nested `items` tree |
| PUT | `/api/v1/menus/{id}` | Update `name` / `slug` |
| DELETE | `/api/v1/menus/{id}` | Delete menu (cascades items) |
| POST | `/api/v1/menus/{id}/items` | Create item (`item_type`, optional `label`, type-specific fields) |
| PUT | `/api/v1/menus/{id}/items/reorder` | Body `{ "items": [{ "id", "parent_id", "sort_order" }] }` |
| PUT | `/api/v1/menu-items/{id}` | Update item |
| DELETE | `/api/v1/menu-items/{id}` | Delete item |

**`item_type` values:** `custom_link` (requires `url`), `project`, `blog_post`, `service`, `category`, `skill`, `page` (each content type requires `reference_id`). Published `page` items resolve via `CmsPublicPaths`: top-level known slugs stay pretty (`about` → `/{locale}/about/`, …); nested pages use `/{locale}/pages/{parent}/{child}/`. Legacy `static_route` items are migrated to CMS pages / custom links and are no longer accepted by the API.

## Authenticated + public CMS pages (`feature.module:pages`)

Requires permission **`manage pages`** for admin routes. Public routes are guest-readable for **published** pages only.

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/v1/pages` | List pages (`X-Content-Locale` filters; tree order with `parent_id`, `path`, `depth`) |
| POST | `/api/v1/pages` | Create page (`title`, `slug`, `excerpt`, `status`, `parent_id`, `exclude_from_search`, `content_locale`, `sections`, `translations`) |
| GET | `/api/v1/pages/{id}` | Show page with translations + sections |
| PUT | `/api/v1/pages/{id}` | Update page |
| DELETE | `/api/v1/pages/{id}` | Delete page |
| POST | `/api/v1/pages/bulk-delete` | Bulk delete `{ "ids": [...] }` |
| GET | `/api/public/pages` | Published pages for marketing (**omits** `exclude_from_search`); includes `path` / `public_path`. Paths are built from **published** ancestors only: under a draft parent, `path` is the page's own slug and `parent_id` is `null` |
| GET | `/api/public/pages/{slug}` | Published page detail by unique slug (nested URLs still resolve by leaf slug). Includes `exclude_from_search` and the optional `subtitle` (also on the list). `canonical_query` (sorted string list, usually `[]`) holds the query keys that widgets on the page declare as listing filters (e.g. a product catalog's `category`). The page canonical keeps only those. `{{post.*}}` tags in `sections` resolve against the page in the requested locale; `{{page.parent.*}}` is empty when the parent is a draft. `path` / `public_path` / `parent_id` follow the same published-ancestor rule as the list. Direct URL works even when excluded from the list. |

Seeded slug **`contact`** (`ContactPageSeeder`) is the page-builder layout for the marketing contact experience. Public `/{lang}/contact/` loads that CMS page when the pages module is enabled; otherwise it uses the legacy hard-coded form + office card.

Seeded slug **`about`** (`AboutPageSeeder`) is the page-builder layout for the marketing about experience (intro, stats, vertical journey timeline since 2014, values, process, CTA). Public `/{lang}/about/` loads that CMS page when the pages module is enabled; otherwise it uses the legacy `site.json` about block. Importable template: `website/src/lib/admin/page-templates/about-page.builder.json`.

Seeded slug **`portfolio`** (`PortfolioPageSeeder`) is the page-builder layout for the marketing portfolio. Public `/{lang}/portfolio/` loads that CMS page when the pages module is enabled (`page_header` + `projects_list` + CTA); otherwise it uses the legacy hard-coded listing. The **`projects_list`** kit renders live projects with category side filters and pagination (`category_slug`, `page`). Importable template: `website/src/lib/admin/page-templates/portfolio-page.builder.json`. Legacy `/{lang}/work/` redirects to portfolio.

Seeded slug **`articles`** (`ArticlesPageSeeder`) is the page-builder layout for the marketing blog listing. Public `/{lang}/blog/` loads that CMS page when the pages module is enabled (`page_header` + `blog_posts_list` + CTA); otherwise it uses the legacy hard-coded listing. The **`blog_posts_list`** kit renders live posts with pagination (`page`). Importable template: `website/src/lib/admin/page-templates/articles-page.builder.json`.
| GET | `/api/public/forms/{slug}` | Published form definition (layout, settings, captcha site key); `feature.module:forms`; `X-Content-Locale` |
| POST | `/api/public/forms/{slug}/submit` | Submit form field values (+ optional `captcha_token`); runs enabled actions in order; `throttle:form-submit` |

Public marketing URLs: `/{lang}/pages/{slug}/` (nested: `/{lang}/pages/{parent}/{child}/`). Admin visual builder (fullscreen): `/{lang}/admin/pages/{id}/builder/` — classic metadata editor remains at `/{lang}/admin/pages/{id}/`. Set **Parent page** and **Exclude from search** on create/edit. Excluded pages stay reachable by URL, send `noindex`, and are omitted from `GET /api/public/pages` and `sitemap.xml`. Site-wide crawl blocking is **`search_engine_indexing`** on `PUT /api/settings` (Settings → General); per-page exclude still applies when that flag is on.

### PUT `/api/v1/seo/{type}/{id}` (`feature.module:seo`)

Upserts the per-locale SEO row of one item. `type`: `project`, `category`, `skill`, `service`, `blog-post`, `page`. Requires auth plus edit rights on the item (401 / 403 otherwise).

```json
{ "locale": "en", "meta_title": "…", "meta_description": "…", "canonical_url": "https://…", "og_title": "…", "og_description": "…", "og_image": "/storage/…", "twitter_card": "summary_large_image", "schema": { "@type": "WebPage" } }
```

`locale` must be an enabled site language (case-insensitive). `canonical_url` and `og_image` accept only `http(s)://` or same-site `/…` (422 for `javascript:`, `//host`, …). `twitter_card` is `summary` | `summary_large_image` or empty. Saving bumps the public cache so the head updates on the next request. Public detail endpoints (`/api/public/pages/{slug}`, `/api/public/blog-posts/{slug}`, `/api/public/projects/{slug}`, `/api/public/services/{slug}`) return `seo_meta` for the requested locale only, or `null`.

The admin create screens (pages, blog, projects) send the SEO card after the item is created; when that second call fails the item stays saved and the edit screen shows a warning.

### Pages `sections` document (layout tree)

CMS Pages use a **layout tree** (homepage Appearance stays a flat section list):

- **Band** (`type: "layout"`): `layout_width` (`boxed` | `full`), `enabled`, `settings`, `hide_on`, `rows[]`
- **Row**: `stack_below` (`none` | `tablet` | `desktop`), `gap`, `hide_on`, `columns[]`
- **Column**: `span: { mobile, tablet, desktop }` (1–12 each; breakpoints align with Tailwind `default` / `md` / `lg`), `hide_on`, `blocks[]`
- **Block**: leaf widget/kit (`type`, `kind`, `settings`, optional `hide_on`, optional `styles`)

`styles` is a **sibling of `settings`** (not translatable; not stored under `settings.translations`). Sparse desktop-first bags:

```json
"styles": {
  "desktop": { "width": { "value": 400, "unit": "px" }, "object_fit": "cover" },
  "tablet": {},
  "mobile": { "width": { "value": 100, "unit": "%" } }
}
```

Empty breakpoint objects inherit the larger breakpoint (desktop → tablet → mobile). Image and **Image + text** (`image_text`) share the same Style groups (layout, spacing, image, border, hover, caption, custom CSS). Image **Content** keeps media / alt / caption / link only. Image + text **Content** keeps copy, media, image position, and button fields. Visual options live in **Style**; image chrome (object-fit, radius, opacity, hover) applies to the `<img>` (`.b-styled-media`), not the text column. Caption typography on Image + text maps to the body column; “Spacing from image” is the column gap. Older Image widgets may still have `settings.object_fit` / `settings.radius`; public render falls back to those keys when `styles` is empty.

`stack_below: tablet` forces full-width columns on mobile; `desktop` stacks below the desktop breakpoint.

Legacy flat sections (`{ type: "cta", settings, … }`) sent to create/update are **auto-wrapped** into a one-column layout band on normalize. Public `GET /api/public/pages/{slug}` returns presented layout bands (locale + media resolved on leaf blocks only).

## Testing API Integration

### Using Laravel Tinker

```bash
php artisan tinker

# Create test user
User::create([
    'name' => 'Test User',
    'email' => 'test@example.com',
    'password' => bcrypt('password123'),
    'role' => 'admin',
]);
```

### Using Postman/Insomnia

1. First, get CSRF cookie: `GET /sanctum/csrf-cookie`
2. Then make authenticated requests with cookies enabled
3. Include `X-Requested-With: XMLHttpRequest` header

---

## Bulk actions (authenticated)

Admin list pages act on selected rows. All endpoints take `ids: int[]` (1–500, must exist), use the `throttle:bulk` limiter, and are gated by the module's `feature.module:*` flag.

| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/api/v1/testimonials/bulk-delete` | `{ ids }` | `{ deleted, message }` |
| POST | `/api/v1/testimonials/bulk-approval` | `{ ids, approved: boolean }` | `{ updated, approved, message }` — policy `bulkUpdate` (same rights as editing a testimonial); only approved testimonials appear in public listings and the Testimonials widget/kit |

Other content types expose `POST /api/v1/<type>/bulk-delete` with the same `{ ids }` body.

---

## Translatable content export / import (authenticated)

Locale-aware JSON export/import is available for admin translatable types. Each module is gated by its `feature.module:*` flag. All endpoints require Sanctum auth and a valid **`X-Content-Locale`** header (enabled site language).

| Entity key (`entity` in JSON) | Export | Import | Module |
|------------------------------|--------|--------|--------|
| `categories` | `GET /api/v1/categories/export` | `POST /api/v1/categories/import` | categories |
| `skills` | `GET /api/v1/skills/export` | `POST /api/v1/skills/import` | skills |
| `projects` | `GET /api/v1/projects/export` | `POST /api/v1/projects/import` | projects |
| `services` | `GET /api/v1/services/export` | `POST /api/v1/services/import` | services |
| `blog_posts` | `GET /api/v1/blog-posts/export` | `POST /api/v1/blog-posts/import` | blog |
| `testimonials` | `GET /api/v1/testimonials/export` | `POST /api/v1/testimonials/import` | testimonials |
| `pages` | `GET /api/v1/pages/export` | `POST /api/v1/pages/import` | pages |

**Taxonomies** (`categories`, `skills`): localized `name`, `description`, plus `slug` and `id`. Categories include `is_featured`; skills include `icon_hint`.

**Content types:**

- **projects:** `title`, `summary`, `description`, `featured`, `slug`, `id`
- **services:** `name`, `short_description`, `description`, `process[]`, `deliverables[]`, `slug`, `id`
- **blog_posts:** `title`, `excerpt`, `content`, `featured`, `slug`, `id`, **`sections`** (full post-builder layout tree, same shape as pages, including each block's `settings.translations.<locale>`). Upsert applies `sections` when the key is present; translation-only on a secondary locale updates title/excerpt/content only and leaves the layout alone. Admin create/update accept `sections`; classic metadata saves should omit the key so they do not wipe builder layout. Public `GET /api/public/blog-posts/{slug}` returns presented `sections` + `canonical_query`; the list endpoint does not.
- **testimonials:** `client_name`, `content`, `client_role`, `company`, `project_id`, `id` — no `slug`; match by **`id`** on import. `client_name` is translatable (`translations[].client_name`); an empty translated name falls back to the primary one, and a translated name alone does not make the testimonial count as having content in that locale
- **pages:** `title`, `subtitle`, `excerpt`, `slug`, `id`, `status`, `parent_id`, `parent_slug`, `exclude_from_search`, **`sections`** (full page-builder layout tree, including each block's `settings.translations.<locale>`). Optional `translations: [{ locale, title, subtitle, excerpt }]` applies extra locales in one import (a row with all three empty deletes that locale's translation). Operator workflow: `docs/PAGE_EXPORT_IMPORT.md`. Nested pages export parents before children when possible; import resolves `parent_slug` if `parent_id` is missing. **New** pages get a unique `slug` (`privacy-policy`, then `privacy-policy-2`, …) via `UniqueContentSlug`; matching `id` or existing `slug` updates in `upsert` mode.

Export uses the same locale visibility rules as each type’s admin list (`scopeQueryForPresentationLocale` + presenter overlay). Import modes: `upsert` (default) or `translation_only` (query/body `mode`).

### GET `/api/v1/categories/export` (example)

**Query (optional):**

| Param | Type | Description |
|-------|------|-------------|
| `ids[]` | int[] | Export only these category IDs (still filtered by locale content rules) |

**Success (200):** JSON file download (`Content-Type: application/json`) with envelope:

```json
{
  "format": "credocode.content-export",
  "version": 1,
  "entity": "categories",
  "locale": "ar",
  "exported_at": "2026-05-28T12:00:00+00:00",
  "items": [
    {
      "id": 12,
      "slug": "web-development",
      "name": "Localized name",
      "description": "Localized description",
      "is_featured": false
    }
  ]
}
```

Each item includes **`id`** (database primary key) so imports can target the exact record on this server. `slug` remains the stable key for creates and slug-based matching.

**Error (422):** Missing or invalid `X-Content-Locale`.

### POST `/api/v1/categories/import`

**Query or body:**

| Field | Type | Description |
|-------|------|-------------|
| `mode` | string | `upsert` (default) or `translation_only` |

**Body:** Full export envelope JSON (must match `entity`, `version`, and `locale` with the request header).

**Item matching (per row):**

1. If **`id`** is set, load that category first. When **`slug`** is also present, it must match that record or the row is rejected.
2. Otherwise match by **`slug`** (required for new creates in `upsert` mode).
3. In **`translation_only`** mode, each row must resolve via **`id`** or **`slug`**; unknown records are skipped with an error.

**Import modes:**

- **`upsert`:** Update primary columns when import locale is the record’s primary language, otherwise upsert a `category_translations` row; create a new category when neither `id` nor `slug` matches an existing row (create requires `slug`).
- **`translation_only`:** Update existing records only (`id` or `slug`); never create; unknown rows go to `errors`.

**Success (200):**

```json
{
  "mode": "upsert",
  "locale": "ar",
  "created": 1,
  "updated": 4,
  "skipped": 0,
  "errors": [{ "slug": "unknown", "message": "Category not found (translation_only mode)." }]
}
```

**Error (422):** Invalid envelope (`format`, `entity`, `version`, or `locale` mismatch).

Throttle: `throttle:bulk` on import.

---

## Common Issues

### Issue: 419 CSRF Token Mismatch

**Solution:** Ensure you call `/sanctum/csrf-cookie` before login and include the token in `X-CSRF-TOKEN` header.

### Issue: CORS Errors

**Solution:** Configure CORS in `config/cors.php` to allow your Qwik frontend domain with credentials.

### Issue: Session Not Persisting

**Solution:** Check cookie domain, secure flag, and sameSite settings in Laravel session config.

---

---

## Promotion automation (`feature.module:promotion`)

Requires `features.modules.promotion` enabled in `backend/config/features.php`. Authenticated Bearer tokens; ability-scoped agent tokens use `promotion:read` | `promotion:apply` | `promotion:publish`.

| Method | Path | Ability |
|--------|------|---------|
| GET | `/api/v1/promotion/audit` | read |
| POST | `/api/v1/promotion/seo/apply` | apply |
| POST | `/api/v1/promotion/drafts` | apply |
| GET/POST | `/api/v1/promotion/proposals` | read / apply |
| POST | `/api/v1/promotion/proposals/{id}/approve` | publish (+ `manage promotion`) |
| POST | `/api/v1/promotion/proposals/{id}/apply` | publish |
| GET | `/api/v1/promotion/insights` | read |

Empty-only SEO apply returns `409` with `data.status: approval_required` when fields are already filled or when `schema` / `canonical_url` is requested. Pass either `locale` + `fields`, or `locales` as `{ "en": { … }, "ar": { … } }` / `[{ locale, fields }]` for the same content `id`. Drafts accept optional `translations[]` (secondary locales on one row; do not create a second draft per language). See `docs/CONFIGURATION.md` and `mcp/credocode-promotion/README.md`.

---

For more details, see [LARAVEL_INTEGRATION.md](./LARAVEL_INTEGRATION.md)
