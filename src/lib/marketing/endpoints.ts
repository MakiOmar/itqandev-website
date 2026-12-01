/**
 * Public API endpoints for marketing content.
 * Used when VITE_MARKETING_CONTENT_SOURCE=api and Laravel exposes these routes.
 */

/**
 * Paths are appended to VITE_MARKETING_API_URL / VITE_API_BASE_URL (usually ends with `/api`).
 */
export const MARKETING_ENDPOINTS = {
  /** GET Laravel reachability + DB status (no auth; use to verify API / Vite proxy) */
  ping: '/public/ping',
  /** GET list of published projects (public; supports ?featured=1&per_page=&page=&category_slug=) */
  caseStudies: '/public/projects',
  /** GET single case study by id or slug */
  caseStudy: (idOrSlug: string | number) => `/public/projects/${idOrSlug}`,
  /** GET project categories for portfolio filters (localized via X-Content-Locale) */
  categories: '/public/categories',
  /** GET list of blog posts (public) */
  blogPosts: '/public/blog-posts',
  /** GET single blog post by id or slug */
  blogPost: (idOrSlug: string | number) => `/public/blog-posts/${idOrSlug}`,
  /** GET list of testimonials (public) */
  testimonials: '/public/testimonials',
  /** POST contact form submission */
  contact: '/contact',
  /** GET site content (services, pricing, FAQ, etc.) - optional */
  siteContent: '/public/site-content',
  /** GET published services (localized via X-Content-Locale) */
  services: '/public/services',
  /** GET branding + enabled UI locales for public header (no auth) */
  siteMeta: '/public/site-meta',
  /** GET layout shell: site-meta + primary menu + services (preferred for SSR) */
  shell: '/public/shell',
  /** GET resolved menu tree for header/footer (`?locale=` matches UI locale) */
  menuBySlug: (slug: string) => `/public/menus/${encodeURIComponent(slug)}`,
  /** GET published CMS pages (excludes exclude_from_search) */
  pages: '/public/pages',
  /** GET one published CMS page by slug (still returns exclude_from_search pages) */
  page: (slug: string) => `/public/pages/${encodeURIComponent(slug)}`,
  /** GET head data for a content-type single without its own route (addon types); 404 when missing */
  contentSingle: (prefix: string, slug: string) =>
    `/public/content/${encodeURIComponent(prefix)}/${encodeURIComponent(slug)}`,
  /** GET published paths of enabled addon content types (JSON; still used by addons/tests) */
  contentSitemap: '/public/content-sitemap',
  /** GET one overlay by id */
  overlay: (id: string | number) => `/public/overlays/${id}`,
} as const;

/** Full XML sitemap is on the Laravel web root (`/sitemap.xml`), proxied by `src/routes/sitemap.xml`. */
