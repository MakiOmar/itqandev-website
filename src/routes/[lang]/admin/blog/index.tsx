import { component$, useSignal, $ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { routeLoader$, Link } from '@builder.io/qwik-city';
import { LoadingSpinner } from '../../../../components/common/LoadingSpinner';
import { useTranslate, translateApp } from '../../../../lib/i18n/useTranslate';
import { useSwal } from '../../../../lib/hooks/useSwal';
import { getApiClient } from '../../../../lib/api/client';
import { adminApiClient } from '../../../../lib/admin/admin-api-client';
import { API_ENDPOINTS } from '../../../../lib/api/endpoints';
import type { BlogPost } from '../../../../types/blog';
import type { ContentSeoMetaRow } from '../../../../types/content-seo';
import { usePublicSiteMeta } from '../layout';
import { primaryLocaleForContent } from '../../../../lib/content-display-locale';
import { useLocaleAwareList } from '../../../../lib/hooks/useLocaleAwareList';
import { AdminContentImportExportButtons } from '../../../../components/admin/AdminContentImportExportButtons';
import {
  AdminRowActionsMenu,
  ADMIN_ROW_ACTION_DANGER_CLASS,
  ADMIN_ROW_ACTION_ITEM_CLASS,
} from '../../../../components/admin/AdminRowActionsMenu';
import { adminBlogBuilderHref, adminBlogEditHref, useAppRoutes } from '../../../../lib/constants/routes';
import { adminPublicAbsoluteUrl, adminPublicDetailPath } from '../../../../lib/admin/public-content-url';

function blogSeoRowHasData(row: ContentSeoMetaRow | Record<string, unknown>): boolean {
  const nonempty = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
  return (
    nonempty(row.meta_title) ||
    nonempty(row.meta_description) ||
    nonempty(row.canonical_url) ||
    nonempty(row.og_title) ||
    nonempty(row.og_description) ||
    nonempty(row.og_image) ||
    nonempty(row.twitter_card) ||
    (row.schema != null &&
      row.schema !== '' &&
      !(typeof row.schema === 'object' &&
        row.schema !== null &&
        !Array.isArray(row.schema) &&
        Object.keys(row.schema).length === 0) &&
      !(Array.isArray(row.schema) && row.schema.length === 0))
  );
}

/** Count locales with any non-empty SEO morph field (for list badge). */
function countBlogLocalesWithSeoData(post: BlogPost): number {
  const raw = post.seoMetas ?? ((post as unknown as { seo_metas?: unknown[] }).seo_metas ?? []);
  if (!Array.isArray(raw)) return 0;
  return raw.filter((r) => r && typeof r === 'object' && blogSeoRowHasData(r as ContentSeoMetaRow)).length;
}

function apiErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error && typeof (error as { message: unknown }).message === 'string') {
    return (error as { message: string }).message;
  }
  return fallback;
}

/**
 * Load blog posts
 */
export const useBlogPosts = routeLoader$(async ({ cookie, request, params }) => {
  try {
    const apiClient = adminApiClient(cookie, request, params.lang);
    const response = await apiClient.get<BlogPost[]>(API_ENDPOINTS.BLOG.LIST);

    if (response && 'data' in response && response.data) {
      const data = response.data as any;
      if (Array.isArray(data)) {
        return data as BlogPost[];
      } else if (data && typeof data === 'object' && 'data' in data && Array.isArray(data.data)) {
        return data.data as BlogPost[];
      }
    }

    return [];
  } catch (error: any) {
    console.error('Failed to load blog posts:', error);
    return [];
  }
});

/**
 * Blog list page
 */
export default component$(() => {
  const { lang } = useTranslate();
  const routes = useAppRoutes();
  const { confirm, success, error: showError } = useSwal();
  const postsLoader = useBlogPosts();
  const langConfig = usePublicSiteMeta();

  const translations = {
    success: translateApp(lang, 'common.success'),
    deleted: translateApp(lang, 'common.deleted'),
    deleteConfirm: translateApp(lang, 'blog.deleteConfirm'),
  };

  const { items: posts, loading, error: listError, refetch } = useLocaleAwareList<BlogPost>(
    postsLoader,
    $((loc) => {
      const apiClient = getApiClient(undefined, loc);
      return apiClient.get<any>(API_ENDPOINTS.BLOG.LIST).then((response) => {
        if (response && 'data' in response && (response as any).data) {
          const data = (response as any).data;
          if (Array.isArray(data)) {
            return data as BlogPost[];
          }
          if (data && typeof data === 'object' && 'data' in data && Array.isArray((data as any).data)) {
            return (data as any).data as BlogPost[];
          }
        }
        return [];
      });
    }),
  );
  const exportImportBusy = useSignal(false);
  const blogSelectionForExport = useSignal<string[]>([]);

  const languageLabelByCode = new Map(
    langConfig.value.site_languages.map((l) => [String(l.code).toLowerCase(), l.native_label || l.label || l.code]),
  );

  const mainLocaleLabel = (post: BlogPost): string => {
    const main = primaryLocaleForContent(
      langConfig.value.site_languages,
      langConfig.value.default_locale,
      (post as any).content_locale ?? null,
    );
    return `${languageLabelByCode.get(main) || main} (${main})`;
  };

  const translationsLabel = (post: BlogPost): string => {
    const rows = (post as any).translations as Array<{ locale?: string | null }> | undefined;
    const locales = Array.isArray(rows)
      ? Array.from(
          new Set(
            rows
              .map((r) => String(r?.locale ?? '').trim().toLowerCase())
              .filter((x) => x.length > 0),
          ),
        )
      : [];
    if (locales.length === 0) {
      return translateApp(lang, 'contentTranslations.noSecondaryLanguages') || '—';
    }
    const labels = locales.map((code) => `${languageLabelByCode.get(code) || code} (${code})`);
    return `${locales.length}: ${labels.join(', ')}`;
  };

  const refetchList = $((locale: string) => refetch(locale));

  const deletePost = $(async (id: string | number) => {
    const result = await confirm(translations.deleteConfirm);
    if (!result.isConfirmed) return;

    try {
      // Browser client sends the login cookie. A server action without that cookie is Unauthenticated.
      await getApiClient(null).delete(API_ENDPOINTS.BLOG.DELETE(id));
      posts.value = posts.value.filter((p) => String(p.id) !== String(id));
      await success(translations.success, { text: translations.deleted });
    } catch (error: unknown) {
      await showError(apiErrorMessage(error, 'Failed to delete post'));
    }
  });

  return (
    <>
      <div>
        <div class="mb-6 flex items-center justify-between">
          <div>
            <h1 class="text-2xl font-bold text-gray-900 dark:text-gray-100">{translateApp(lang, 'blog.title')}</h1>
            <p class="text-gray-600 dark:text-gray-400">{translateApp(lang, 'blog.subtitle')}</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <AdminContentImportExportButtons
              lang={lang}
              exportEndpoint={API_ENDPOINTS.BLOG.EXPORT}
              importEndpoint={API_ENDPOINTS.BLOG.IMPORT}
              filePrefix="blog-posts"
              selectedIds={blogSelectionForExport}
              busy={exportImportBusy}
              onRefetch$={refetchList}
            />
            <Link
              href={routes.ADMIN.BLOG_NEW}
              class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-primary-700"
            >
              {translateApp(lang, 'blog.addNew')}
            </Link>
          </div>
        </div>

        <div class="rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-800">
          <div class="border-b border-gray-200 p-4 dark:border-gray-700">
            <h2 class="text-lg font-semibold">{translateApp(lang, 'blog.list')}</h2>
          </div>
          {loading.value ? (
            <div class="py-8 text-center text-gray-500 dark:text-gray-400">
              <LoadingSpinner />
            </div>
          ) : listError.value ? (
            <div class="py-8 text-center text-red-600 dark:text-red-400">
              {translateApp(lang, 'blog.loadFailed')}
            </div>
          ) : posts.value.length === 0 ? (
            <div class="py-8 text-center text-gray-500 dark:text-gray-400">{translateApp(lang, 'blog.noPosts')}</div>
          ) : (
            <div class="divide-y divide-gray-200 dark:divide-gray-700">
              {posts.value.map((post) => {
                const seoLocaleCount = countBlogLocalesWithSeoData(post);
                const publicPath = adminPublicDetailPath(lang, 'blog', post.slug);
                const publicHref = publicPath ? adminPublicAbsoluteUrl(publicPath) : null;
                return (
                <div
                  key={post.id}
                  class="p-4 transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/50"
                >
                  <div class="flex items-start gap-3">
                    <div class="min-w-0 flex-1">
                      <h3 class="text-lg font-semibold text-gray-900 dark:text-gray-100">{post.title}</h3>
                      <p class="text-sm text-gray-500 dark:text-gray-400">{translateApp(lang, 'blog.slug')}: {post.slug}</p>
                      <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                        <span class="rounded bg-gray-100 px-2 py-0.5 dark:bg-gray-900/40">
                          <span class="font-semibold">{translateApp(lang, 'contentTranslations.contentPrimaryLanguage') || 'Main'}:</span>{' '}
                          {mainLocaleLabel(post)}
                        </span>
                        <span class="rounded bg-gray-100 px-2 py-0.5 dark:bg-gray-900/40">
                          <span class="font-semibold">{translateApp(lang, 'contentTranslations.sectionTitle') || 'Translations'}:</span>{' '}
                          {translationsLabel(post)}
                        </span>
                      </div>
                      {post.excerpt && (
                        <p class="mt-2 text-sm text-gray-600 dark:text-gray-300">{post.excerpt}</p>
                      )}
                      <div class="mt-2 flex flex-wrap gap-2">
                        <span
                          class={`rounded-full px-2 py-1 text-xs font-medium ${
                            post.status === 'published'
                              ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400'
                              : post.status === 'draft'
                                ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400'
                                : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                          }`}
                        >
                          {post.status === 'published'
                            ? translateApp(lang, 'blog.statusPublished')
                            : post.status === 'draft'
                              ? translateApp(lang, 'blog.statusDraft')
                              : translateApp(lang, 'blog.statusArchived')}
                        </span>
                        {post.featured && (
                          <span class="rounded-full bg-primary-100 px-2 py-1 text-xs font-medium text-primary-800 dark:bg-primary-900/20 dark:text-primary-400">
                            {translateApp(lang, 'blog.featured')}
                          </span>
                        )}
                        <span
                          class={
                            seoLocaleCount > 0
                              ? 'rounded-full bg-sky-100 px-2 py-1 text-xs font-medium text-sky-800 dark:bg-sky-900/30 dark:text-sky-300'
                              : 'rounded-full bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-400'
                          }
                          title={translateApp(lang, 'blog.seoLocalesHint')}
                        >
                          {seoLocaleCount > 0
                            ? translateApp(lang, 'blog.seoLocalesCount', {
                                count: String(seoLocaleCount),
                              })
                            : translateApp(lang, 'blog.seoLocalesNone')}
                        </span>
                        {post.author?.display_name ? (
                          <span class="text-xs text-gray-500 dark:text-gray-400">
                            {translateApp(lang, 'blog.author', { name: post.author.display_name })}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div class="shrink-0">
                      <AdminRowActionsMenu label={`${translateApp(lang, 'common.actions')}: ${post.title}`}>
                        <Link
                          role="menuitem"
                          href={adminBlogEditHref(lang, post.id)}
                          class={ADMIN_ROW_ACTION_ITEM_CLASS}
                        >
                          {translateApp(lang, 'common.edit')}
                        </Link>
                        <Link
                          role="menuitem"
                          href={adminBlogBuilderHref(lang, post.id)}
                          class={ADMIN_ROW_ACTION_ITEM_CLASS}
                        >
                          {translateApp(lang, 'blog.editWithBuilder')}
                        </Link>
                        {publicHref ? (
                          <a
                            role="menuitem"
                            href={publicHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            class={ADMIN_ROW_ACTION_ITEM_CLASS}
                          >
                            {translateApp(lang, 'common.view')}
                          </a>
                        ) : null}
                        <div class="my-1 border-t border-gray-100 dark:border-gray-700" role="separator" />
                        <button
                          type="button"
                          role="menuitem"
                          class={ADMIN_ROW_ACTION_DANGER_CLASS}
                          onClick$={() => deletePost(post.id)}
                        >
                          {translateApp(lang, 'common.delete')}
                        </button>
                      </AdminRowActionsMenu>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
});

export const head: DocumentHead = {
  title: 'Blog - Dashboard',
  meta: [
    {
      name: 'description',
      content: 'Manage blog posts',
    },
  ],
};
