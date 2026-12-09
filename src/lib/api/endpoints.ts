/**
 * API endpoint definitions
 */
export const API_ENDPOINTS = {
  // Auth
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    ME: '/me',
    ME_PASSWORD: '/me/password',
  },
  // Users
  USERS: {
    LIST: '/v1/users',
    GET: (id: string) => `/v1/users/${id}`,
    CREATE: '/v1/users',
    UPDATE: (id: string) => `/v1/users/${id}`,
    DELETE: (id: string) => `/v1/users/${id}`,
    BULK_DELETE: '/v1/users/bulk-delete',
    BULK_STATUS: '/v1/users/bulk-status',
    ROLES: '/v1/roles',
  },
  // Settings
  SETTINGS: {
    GET: '/settings',
    UPDATE: '/settings',
  },
  APPEARANCE: {
    REGISTRIES: '/appearance/registries',
    HOMEPAGE: '/appearance/homepage',
    HEADER: '/appearance/header',
    FOOTER: '/appearance/footer',
    HEADERS: '/appearance/headers',
    HEADER_GET: (id: string | number) => `/appearance/headers/${id}`,
    HEADER_SET_DEFAULT: (id: string | number) => `/appearance/headers/${id}/set-site-default`,
    FOOTERS: '/appearance/footers',
    FOOTER_GET: (id: string | number) => `/appearance/footers/${id}`,
    FOOTER_SET_DEFAULT: (id: string | number) => `/appearance/footers/${id}/set-site-default`,
    BODIES: '/appearance/bodies',
    BODY_GET: (id: string | number) => `/appearance/bodies/${id}`,
    THEME_TEMPLATES: '/appearance/theme-templates',
    THEME_TEMPLATE_GET: (id: string | number) => `/appearance/theme-templates/${id}`,
    CHROME_TYPE_DEFAULTS: '/appearance/chrome-type-defaults',
    SINGLES: '/appearance/singles',
    SINGLE_GET: (id: string | number) => `/appearance/singles/${id}`,
    ARCHIVES: '/appearance/archives',
    ARCHIVE_GET: (id: string | number) => `/appearance/archives/${id}`,
    LOOP_ITEMS: '/appearance/loop-items',
    LOOP_ITEM_GET: (id: string | number) => `/appearance/loop-items/${id}`,
    OVERLAYS: '/appearance/overlays',
    OVERLAY_GET: (id: string | number) => `/appearance/overlays/${id}`,
    GLOBALS: '/appearance/globals',
    GLOBAL_GET: (id: string | number) => `/appearance/globals/${id}`,
    TEMPLATES: '/appearance/templates',
    TEMPLATE_GET: (id: string | number) => `/appearance/templates/${id}`,
    TEMPLATES_BULK_DELETE: '/appearance/templates/bulk-delete',
    DESIGN_KIT: '/appearance/design-kit',
    PREVIEW_AS: (kind: string, id: string | number) => `/appearance/${kind}/${id}/preview-as`,
    REVISIONS: (kind: string, id: string | number) => `/appearance/${kind}/${id}/revisions`,
    REVISION_RESTORE: (kind: string, id: string | number, revisionId: string | number) =>
      `/appearance/${kind}/${id}/revisions/${revisionId}/restore`,
    LINK_SEARCH: (query: string) => `/appearance/link-search?q=${encodeURIComponent(query)}`,
    PREVIEW_RECORDS: (contentType: string) => `/appearance/preview-records/${encodeURIComponent(contentType)}`,
    THEME_TEMPLATE_MATCH: '/appearance/theme-templates/match',
  },
  // Fonts (self-hosted typography library)
  FONTS: {
    LIST: '/v1/fonts',
    GET: (id: string | number) => `/v1/fonts/${id}`,
    CREATE: '/v1/fonts',
    UPDATE: (id: string | number) => `/v1/fonts/${id}`,
    DELETE: (id: string | number) => `/v1/fonts/${id}`,
    UPLOAD: '/v1/fonts/upload',
  },
  DASHBOARD: {
    METRICS: '/v1/dashboard/metrics',
  },
  // Activity
  ACTIVITY: {
    LIST: '/v1/activity',
    EXPORT: '/v1/activity/export',
  },
  // Notifications
  NOTIFICATIONS: {
    LIST: '/v1/notifications',
    MARK_READ: (id: string) => `/v1/notifications/${id}/read`,
    MARK_UNREAD: (id: string) => `/v1/notifications/${id}/unread`,
    DELETE: (id: string) => `/v1/notifications/${id}`,
  },
  // System
  SYSTEM: {
    HEALTH: '/v1/system/health',
    BACKUPS: '/v1/system/backups',
    BACKUP_DOWNLOAD: (filename: string) =>
      `/v1/system/backups/${encodeURIComponent(filename)}/download`,
    BACKUP_DELETE: (filename: string) =>
      `/v1/system/backups/${encodeURIComponent(filename)}/file`,
    BACKUP_RESTORE: '/v1/system/backups/restore',
    SEARCH_REPLACE_TABLES: '/v1/system/search-replace/tables',
    SEARCH_REPLACE_PREVIEW: '/v1/system/search-replace/preview',
    SEARCH_REPLACE_APPLY: '/v1/system/search-replace/apply',
    STATS: '/system/stats',
  },
  CACHE: {
    CLEAR: '/v1/cache/clear',
  },
  /** Authenticated helpers (admin UI); server enforces uniqueness on the owning table. */
  CONTENT_SLUGS: {
    SUGGEST: '/v1/content-slugs/suggest',
  },
  // Projects
  PROJECTS: {
    LIST: '/v1/projects',
    GET: (id: string | number) => `/v1/projects/${id}`,
    CREATE: '/v1/projects',
    UPDATE: (id: string | number) => `/v1/projects/${id}`,
    DELETE: (id: string | number) => `/v1/projects/${id}`,
    BULK_DELETE: '/v1/projects/bulk-delete',
    EXPORT: '/v1/projects/export',
    IMPORT: '/v1/projects/import',
  },
  // Categories
  CATEGORIES: {
    LIST: '/v1/categories',
    GET: (id: string | number) => `/v1/categories/${id}`,
    CREATE: '/v1/categories',
    UPDATE: (id: string | number) => `/v1/categories/${id}`,
    DELETE: (id: string | number) => `/v1/categories/${id}`,
    BULK_DELETE: '/v1/categories/bulk-delete',
    EXPORT: '/v1/categories/export',
    IMPORT: '/v1/categories/import',
  },


  // Skills
  SKILLS: {
    LIST: '/v1/skills',
    GET: (id: string | number) => `/v1/skills/${id}`,
    CREATE: '/v1/skills',
    UPDATE: (id: string | number) => `/v1/skills/${id}`,
    DELETE: (id: string | number) => `/v1/skills/${id}`,
    BULK_DELETE: '/v1/skills/bulk-delete',
    EXPORT: '/v1/skills/export',
    IMPORT: '/v1/skills/import',
  },
  SERVICES: {
    LIST: '/v1/services',
    GET: (id: string | number) => `/v1/services/${id}`,
    CREATE: '/v1/services',
    UPDATE: (id: string | number) => `/v1/services/${id}`,
    DELETE: (id: string | number) => `/v1/services/${id}`,
    BULK_DELETE: '/v1/services/bulk-delete',
    EXPORT: '/v1/services/export',
    IMPORT: '/v1/services/import',
  },
  PAGES: {
    LIST: '/v1/pages',
    GET: (id: string | number) => `/v1/pages/${id}`,
    CREATE: '/v1/pages',
    UPDATE: (id: string | number) => `/v1/pages/${id}`,
    DELETE: (id: string | number) => `/v1/pages/${id}`,
    BULK_DELETE: '/v1/pages/bulk-delete',
    EXPORT: '/v1/pages/export',
    IMPORT: '/v1/pages/import',
    REVISIONS: (id: string | number) => `/v1/pages/${id}/revisions`,
    REVISION_RESTORE: (id: string | number, revisionId: string | number) =>
      `/v1/pages/${id}/revisions/${revisionId}/restore`,
  },
  PUBLIC_PAGES: {
    LIST: '/public/pages',
    GET: (slug: string) => `/public/pages/${encodeURIComponent(slug)}`,
  },
  FORMS: {
    LIST: '/v1/forms',
    GET: (id: string | number) => `/v1/forms/${id}`,
    CREATE: '/v1/forms',
    UPDATE: (id: string | number) => `/v1/forms/${id}`,
    DELETE: (id: string | number) => `/v1/forms/${id}`,
    BULK_DELETE: '/v1/forms/bulk-delete',
    SUBMISSIONS: (formId: string | number) => `/v1/forms/${formId}/submissions`,
    SUBMISSION: (formId: string | number, id: string | number) =>
      `/v1/forms/${formId}/submissions/${id}`,
    SUBMISSIONS_BULK: (formId: string | number) => `/v1/forms/${formId}/submissions/bulk-update`,
    SUBMISSIONS_EXPORT: (formId: string | number) => `/v1/forms/${formId}/submissions/export`,
  },
  PUBLIC_FORMS: {
    GET: (slug: string) => `/public/forms/${encodeURIComponent(slug)}`,
    SUBMIT: (slug: string) => `/public/forms/${encodeURIComponent(slug)}/submit`,
  },
  // Testimonials
  TESTIMONIALS: {
    LIST: '/v1/testimonials',
    GET: (id: string | number) => `/v1/testimonials/${id}`,
    CREATE: '/v1/testimonials',
    UPDATE: (id: string | number) => `/v1/testimonials/${id}`,
    DELETE: (id: string | number) => `/v1/testimonials/${id}`,
    BULK_DELETE: '/v1/testimonials/bulk-delete',
    BULK_APPROVAL: '/v1/testimonials/bulk-approval',
    EXPORT: '/v1/testimonials/export',
    IMPORT: '/v1/testimonials/import',
  },
  // Blog
  BLOG: {
    LIST: '/v1/blog-posts',
    GET: (id: string | number) => `/v1/blog-posts/${id}`,
    CREATE: '/v1/blog-posts',
    UPDATE: (id: string | number) => `/v1/blog-posts/${id}`,
    DELETE: (id: string | number) => `/v1/blog-posts/${id}`,
    BULK_DELETE: '/v1/blog-posts/bulk-delete',
    EXPORT: '/v1/blog-posts/export',
    IMPORT: '/v1/blog-posts/import',
    REVISIONS: (id: string | number) => `/v1/blog-posts/${id}/revisions`,
    REVISION_RESTORE: (id: string | number, revisionId: string | number) =>
      `/v1/blog-posts/${id}/revisions/${revisionId}/restore`,
  },
  PROMOTION: {
    AUDIT: '/v1/promotion/audit',
    SEO_APPLY: '/v1/promotion/seo/apply',
    DRAFTS: '/v1/promotion/drafts',
    PROPOSALS: '/v1/promotion/proposals',
    APPROVE: (id: string | number) => `/v1/promotion/proposals/${id}/approve`,
    APPLY: (id: string | number) => `/v1/promotion/proposals/${id}/apply`,
    INSIGHTS: '/v1/promotion/insights',
  },
  // Menus (WordPress-style nav)
  MENUS: {
    LIST: '/v1/menus',
    GET: (id: string | number) => `/v1/menus/${id}`,
    CREATE: '/v1/menus',
    UPDATE: (id: string | number) => `/v1/menus/${id}`,
    DELETE: (id: string | number) => `/v1/menus/${id}`,
    CREATE_ITEM: (menuId: string | number) => `/v1/menus/${menuId}/items`,
    REORDER_ITEMS: (menuId: string | number) => `/v1/menus/${menuId}/items/reorder`,
    UPDATE_ITEM: (itemId: string | number) => `/v1/menu-items/${itemId}`,
    DELETE_ITEM: (itemId: string | number) => `/v1/menu-items/${itemId}`,
  },
  // Media
  MEDIA: {
    LIST: '/v1/media',
    GET: (id: string | number) => `/v1/media/${id}`,
    /** `?ids=1,2,3` (max 200) → `[{ id, url, mime_type }]` */
    LOOKUP: '/v1/media/lookup',
    UPLOAD: '/v1/media/upload',
    UPDATE: (id: string | number) => `/v1/media/${id}`,
    FRAMING: (id: string | number) => `/v1/media/${id}/framing`,
    DELETE: (id: string | number) => `/v1/media/${id}`,
    BULK_DELETE: '/v1/media/bulk-delete',
    FOLDERS: {
      LIST: '/v1/media/folders/list',
      CREATE: '/v1/media/folders',
      UPDATE: (id: string | number) => `/v1/media/folders/${id}`,
      DELETE: (id: string | number) => `/v1/media/folders/${id}`,
    },
    TAGS: {
      LIST: '/v1/media/tags',
      CREATE: '/v1/media/tags',
    },
  },
} as const;
