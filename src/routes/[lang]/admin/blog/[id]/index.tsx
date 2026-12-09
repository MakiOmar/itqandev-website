import { component$, useSignal, $, useVisibleTask$, useTask$, untrack } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { routeLoader$, routeAction$, Form, zod$, z, useLocation } from '@builder.io/qwik-city';
import { Link } from '@builder.io/qwik-city';
import { PageHeader } from '../../../../../components/common/PageHeader';
import { LoadingSpinner } from '../../../../../components/common/LoadingSpinner';
import { ImageFramingEditor } from '../../../../../components/media/ImageFramingEditor';
import { useTranslate, translateApp } from '../../../../../lib/i18n/useTranslate';
import { useSwal } from '../../../../../lib/hooks/useSwal';
import {
  EditingLocaleFieldsShell,
  FieldTranslationGlobe,
  TranslationsFormRoot,
} from '../../../../../components/admin/PerFieldContentTranslations';
import {
  AdminContentLanguageFields,
  ADMIN_CONTENT_FIELDS_GRID_CLASS,
} from '../../../../../components/admin/AdminContentLanguageFields';
import { initialTranslationsJson, parseTranslationsJson, secondaryLocalesForContent } from '../../../../../lib/content-translations';
import {
  mergeBlogPostFieldsForUiLocale,
  mergeSecondaryBlogTranslations,
  normalizeEditingLocale,
  primaryLocaleForContent,
  shouldWritePrimaryColumns,
} from '../../../../../lib/content-display-locale';
import { usePublicSiteMeta } from '../../layout';
import { getApiClient, extractCookieHeader } from '../../../../../lib/api/client';
import { formatApiError } from '../../../../../lib/api/format-api-error';
import { showError as showErrorToast } from '../../../../../lib/utils/toast';
import { API_ENDPOINTS } from '../../../../../lib/api/endpoints';
import { adminBlogBuilderHref, routesFromPreferredCookie, useAppRoutes } from '../../../../../lib/constants/routes';
import type { BlogPost, BlogPostUpdateInput } from '../../../../../types';
import { useContentSlugAutosuggestTitleSlugSignals } from '../../../../../lib/slug/content-slug-auto';
import { AdminPublicPageLink } from '../../../../../components/admin/AdminPublicPageLink';
import { ContentSeoFields } from '../../../../../components/admin/ContentSeoFields';
import { buildSeoMorphPutBody } from '../../../../../lib/admin/content-seo-put';
import {
  contentSeoDraftFromRow,
  emptyContentSeoDraft,
  mergeContentSeoDraftFromContent,
  parseContentSeoDraftFromJson,
  type ContentSeoDraft,
  type ContentSeoMetaRow,
} from '../../../../../types/content-seo';
import { useSeoSaveFailedNotice } from '../../../../../lib/admin/seo-save-notice';
import {
  ADMIN_BACK_BUTTON_CLASS,
  ADMIN_FORM_CARD_CLASS,
  ADMIN_FORM_INPUT_CLASS,
  ADMIN_FORM_LABEL_CLASS,
  ADMIN_FORM_SIDEBAR_CARD_CLASS,
  ADMIN_FORM_TEXTAREA_CLASS,
  ADMIN_NATIVE_OPTION_CLASS,
  ADMIN_NATIVE_SELECT_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
} from '../../../../../lib/admin/native-select-classes';

/**
 * Blog post update schema
 */
const blogPostSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  slug: z.string().optional(),
  excerpt: z.string().optional(),
  content: z.string().optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  featured: z.union([z.boolean(), z.string()]).optional(),
  published_at: z.string().optional(),
});

/**
 * Load blog post data
 */
export const useBlogPost = routeLoader$(async ({ params, fail, cookie, request }) => {
  try {
    const cookieHeader = extractCookieHeader(cookie, request);
    const apiClient = getApiClient(cookieHeader, false);
    const response = await apiClient.get<BlogPost>(API_ENDPOINTS.BLOG.GET(params.id));
    return (response?.data ?? response) as BlogPost;
  } catch (error: any) {
    return fail(404, { message: error.message || 'Blog post not found' });
  }
});

/**
 * Update blog post action
 */
export const useUpdateBlogPost = routeAction$(
  async (data, { params, cookie, request, redirect: redirectFn, fail }) => {
    const R = routesFromPreferredCookie(cookie);
    try {
      const cookieHeader = extractCookieHeader(cookie, request);
      const apiClient = getApiClient(cookieHeader, false);
      const ui = String((data as { editing_locale?: string }).editing_locale || 'en').toLowerCase();
      const siteDef = String((data as { form_site_default_locale?: string }).form_site_default_locale || 'en').toLowerCase();
      const effectivePrimary = String((data as { effective_primary_locale?: string }).effective_primary_locale || siteDef).toLowerCase();
      const title = String(data.title || '');
      const excerpt = String(data.excerpt ?? '');
      const content = String(data.content ?? '');
      const canonicalTitle = String((data as { canonical_title?: string }).canonical_title ?? '');
      const canonicalExcerpt = String((data as { canonical_excerpt?: string }).canonical_excerpt ?? '');
      const canonicalContent = String((data as { canonical_content?: string }).canonical_content ?? '');

      const payload: BlogPostUpdateInput = {
        id: Number(params.id),
        title: ui === effectivePrimary ? title : canonicalTitle,
        slug: data.slug || undefined,
        excerpt: ui === effectivePrimary ? excerpt : canonicalExcerpt,
        content: ui === effectivePrimary ? content : canonicalContent,
        status: (data.status as any) || 'draft',
        featured: data.featured === true || data.featured === '1' || data.featured === 'on',
        publishedAt: data.published_at || undefined,
      };

      const rawContentLocale = (data as { content_locale?: string }).content_locale?.trim();
      (payload as BlogPostUpdateInput & { content_locale?: string | null }).content_locale =
        rawContentLocale && rawContentLocale.length > 0 ? rawContentLocale : null;

      const parsedTranslations = parseTranslationsJson((data as { translations_json?: string }).translations_json);
      if (shouldWritePrimaryColumns(ui, effectivePrimary)) {
        if (parsedTranslations) {
          (payload as unknown as { translations?: unknown[] }).translations = parsedTranslations;
        }
      } else {
        (payload as unknown as { translations?: unknown[] }).translations = mergeSecondaryBlogTranslations(
          (data as { translations_json?: string }).translations_json,
          ui,
          { title, excerpt, content },
        );
      }

      await apiClient.put(API_ENDPOINTS.BLOG.UPDATE(params.id), payload);

      const seoLocale = String((data as { seo_locale?: string }).seo_locale || '').trim().toLowerCase();
      const seoDraftRaw = String((data as { seo_draft_json?: string }).seo_draft_json ?? '');
      if (seoLocale !== '' && seoDraftRaw !== '') {
        const seoDraftParsed = parseContentSeoDraftFromJson(seoDraftRaw);
        if (!seoDraftParsed) {
          return fail(400, { error: 'Invalid SEO draft data' });
        }
        try {
          await apiClient.put(`/v1/seo/blog-post/${params.id}`, buildSeoMorphPutBody(seoLocale, seoDraftParsed));
        } catch (seoErr: unknown) {
          return fail(400, { error: formatApiError(seoErr, 'Failed to save SEO') });
        }
      }

    } catch (error: unknown) {
      return fail(400, { error: formatApiError(error, 'Failed to update blog post') });
    }
    // Outside the try: Qwik's RedirectMessage carries no status to tell it apart from API errors.
    throw redirectFn(302, R.ADMIN.BLOG);
  },
  zod$(
    blogPostSchema.extend({
      translations_json: z.string().optional(),
      content_locale: z.string().optional(),
      editing_locale: z.string().optional(),
      form_site_default_locale: z.string().optional(),
      effective_primary_locale: z.string().optional(),
      canonical_title: z.string().optional(),
      canonical_excerpt: z.string().optional(),
      canonical_content: z.string().optional(),
      seo_locale: z.string().optional(),
      seo_draft_json: z.string().optional(),
    }),
  )
);

/**
 * Upload featured image action
 */
export const useUploadFeaturedImage = routeAction$(async (data, { fail }) => {
  try {
    const apiClient = getApiClient();
    const formData = new FormData();
    if (data.file instanceof File) {
      formData.append('file', data.file);
    }
    await apiClient.post(`/v1/media/blog-post/${data.postId}/featured_image`, formData);
    return { success: true };
  } catch (error: any) {
    return fail(500, { message: error.message || 'Failed to upload featured image' });
  }
}, zod$({ postId: z.string(), file: z.any() }));

/**
 * Blog post edit page
 */
export default component$(() => {
  const { lang } = useTranslate();
  const R = useAppRoutes();
  const { success, error: showError } = useSwal();
  useSeoSaveFailedNotice(translateApp(lang, 'seo.saveAfterCreateFailed'));
  const location = useLocation();
  const post = useBlogPost();
  const langConfig = usePublicSiteMeta();
  const updateAction = useUpdateBlogPost();
  const uploadImageAction = useUploadFeaturedImage();
  // Pre-compute translation strings to avoid serialization issues
  const successTitle = translateApp(lang, 'common.success');

  const featuredImage = useSignal<any>((post.value as any)?.featured_image || null);
  const featuredImageFile = useSignal<File | null>(null);
  const showFeaturedImageSelector = useSignal(false);
  const contentLocaleDraft = useSignal('');
  const editingLocaleDraft = useSignal(langConfig.value.content_editing_locale);
  const titleField = useSignal('');
  const slugField = useSignal('');
  const excerptField = useSignal('');
  const contentField = useSignal('');
  const seoDraft = useSignal<ContentSeoDraft>(emptyContentSeoDraft());
  const seoMetasDraft = useSignal<ContentSeoMetaRow[]>([]);
  const blogSlugAuto = useContentSlugAutosuggestTitleSlugSignals({
    entity: 'blog_posts',
    title: titleField,
    slug: slugField,
    ignoreRecordId: Number(location.params.id),
  });

  // Handle postMessage from media iframe
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const handleMessage = $((event: MessageEvent) => {
      if (event.data?.type === 'media-selected') {
        const media = event.data.media;
        const callback = event.data.callback;
        
        if (callback === 'featured_image') {
          featuredImage.value = media;
          showFeaturedImageSelector.value = false;
        }
      }
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('message', handleMessage);
      cleanup(() => {
        window.removeEventListener('message', handleMessage);
      });
    }
  });

  // Load featured image when post loads
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    track(() => post.value);
    if (post.value && (post.value as any).featured_image) {
      featuredImage.value = (post.value as any).featured_image;
    }
    if (post.value && typeof post.value === 'object') {
      const cl = (post.value as BlogPost).content_locale;
      contentLocaleDraft.value =
        cl != null && String(cl).trim() !== '' ? String(cl).trim() : '';
    }
  });

  useTask$(({ track }) => {
    track(() => post.value?.id);
    if (post.value?.id != null) {
      slugField.value = post.value.slug || '';
      blogSlugAuto.slugLocked.value = false;
    }
  });

  // Main fields follow dashboard language (and draft primary locale), without mutating stored primary columns on save
  useTask$(({ track }) => {
    track(() => post.value);
    track(() => editingLocaleDraft.value);
    track(() => langConfig.value.default_locale);
    track(() => langConfig.value.site_languages);
    track(() => contentLocaleDraft.value);
    if (!post.value || typeof post.value !== 'object') {
      return;
    }
    const m = mergeBlogPostFieldsForUiLocale(
      post.value as BlogPost,
      editingLocaleDraft.value,
      langConfig.value.site_languages,
      langConfig.value.default_locale,
      contentLocaleDraft.value.trim() !== '' ? contentLocaleDraft.value.trim() : null,
    );
    titleField.value = m.title;
    excerptField.value = m.excerpt;
    contentField.value = m.content;
  });

  useTask$(({ track }) => {
    track(() => post.value?.id);
    const p = post.value as unknown as BlogPost & { seo_metas?: ContentSeoMetaRow[] };
    const rows = Array.isArray(p?.seoMetas)
      ? p.seoMetas
      : Array.isArray(p?.seo_metas)
        ? p.seo_metas
        : [];
    seoMetasDraft.value = rows.map((r) => ({
      id: typeof r.id === 'number' ? r.id : undefined,
      locale: String(r.locale ?? '').toLowerCase().trim(),
      meta_title: r.meta_title ?? '',
      meta_description: r.meta_description ?? '',
      canonical_url: r.canonical_url,
      og_title: r.og_title,
      og_description: r.og_description,
      og_image: r.og_image,
      twitter_card: r.twitter_card,
      schema: r.schema,
    }));
  });

  useTask$(({ track }) => {
    track(() => editingLocaleDraft.value);
    track(() => contentLocaleDraft.value);
    track(() => langConfig.value.default_locale);
    track(() => langConfig.value.site_languages);
    track(() => seoMetasDraft.value);
    const loc = normalizeEditingLocale(
      editingLocaleDraft.value,
      langConfig.value.site_languages,
      langConfig.value.default_locale,
      contentLocaleDraft.value.trim() !== '' ? contentLocaleDraft.value.trim() : null,
    ).toLowerCase();
    const row = seoMetasDraft.value.find((r) => String(r.locale).toLowerCase() === loc);
    seoDraft.value = contentSeoDraftFromRow(row);
  });

  useTask$(({ track }) => {
    track(() => editingLocaleDraft.value);
    track(() => contentLocaleDraft.value);
    track(() => titleField.value);
    track(() => excerptField.value);
    track(() => contentField.value);
    track(() => featuredImage.value);
    const fi = featuredImage.value as Record<string, unknown> | null;
    const imageUrl =
      fi && typeof fi === 'object'
        ? String((fi.url as string) || (fi.thumbnailUrl as string) || (fi.thumbnail_url as string) || '').trim()
        : '';
    const prev = untrack(() => seoDraft.value);
    seoDraft.value = mergeContentSeoDraftFromContent(prev, {
      title: titleField.value,
      descriptionCandidates: [excerptField.value, contentField.value],
      imageUrl: imageUrl || undefined,
    });
  });

  const uploadFeaturedImage = $(async () => {
    if (!featuredImageFile.value) return;

    const formData = new FormData();
    formData.append('file', featuredImageFile.value);
    formData.append('postId', location.params.id);

    const response = await uploadImageAction.submit(formData);
    if (response.value?.failed) {
      const errorMsg = (response.value as any).message || 'Failed to upload image';
      await showError(errorMsg);
    } else {
      await success(successTitle, { text: 'Featured image uploaded' });
      featuredImageFile.value = null;
      // Reload post to get updated featured image
      window.location.reload();
    }
  });

  if (!post.value) {
    return (
      <div class="flex items-center justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const translationSecondaries = secondaryLocalesForContent(
    langConfig.value.site_languages,
    langConfig.value.default_locale,
    contentLocaleDraft.value.trim() !== '' ? contentLocaleDraft.value.trim() : null,
  );
  const blogTranslationsJson = initialTranslationsJson(
    'blog',
    translationSecondaries,
    post.value.translations,
  );

  return (
    <>
      <PageHeader
        title={`${translateApp(lang, 'blog.edit')} #${location.params.id}`}
        description={translateApp(lang, 'blog.subtitle')}
      >
        <div class="flex flex-wrap gap-2">
          <Link href={adminBlogBuilderHref(lang, location.params.id)} class={ADMIN_PRIMARY_BUTTON_CLASS}>
            {translateApp(lang, 'blog.openBuilder')}
          </Link>
          <Link href={R.ADMIN.BLOG} class={ADMIN_BACK_BUTTON_CLASS}>
            {translateApp(lang, 'common.back')}
          </Link>
        </div>
      </PageHeader>
      <p class="mb-4 text-sm text-gray-600 dark:text-gray-400">
        {translateApp(lang, 'blog.classicSectionsHint')}
      </p>

      <Form
        action={updateAction}
        onSubmitCompleted$={(ev) => {
          const result = ev.detail.value;
          if (result?.failed && result.error) showErrorToast(result.error);
        }}
      >
        <input
          type="hidden"
          name="editing_locale"
          value={normalizeEditingLocale(
            editingLocaleDraft.value,
            langConfig.value.site_languages,
            langConfig.value.default_locale,
            contentLocaleDraft.value.trim() !== '' ? contentLocaleDraft.value.trim() : null,
          )}
        />
        <input type="hidden" name="form_site_default_locale" value={langConfig.value.default_locale} />
        <input
          type="hidden"
          name="effective_primary_locale"
          value={primaryLocaleForContent(
            langConfig.value.site_languages,
            langConfig.value.default_locale,
            contentLocaleDraft.value.trim() !== '' ? contentLocaleDraft.value.trim() : null,
          )}
        />
        <input type="hidden" name="canonical_title" value={(post.value as BlogPost).title ?? ''} />
        <input type="hidden" name="canonical_excerpt" value={(post.value as BlogPost).excerpt ?? ''} />
        <input type="hidden" name="canonical_content" value={(post.value as BlogPost).content ?? ''} />
        <input
          type="hidden"
          name="seo_locale"
          value={normalizeEditingLocale(
            editingLocaleDraft.value,
            langConfig.value.site_languages,
            langConfig.value.default_locale,
            contentLocaleDraft.value.trim() !== '' ? contentLocaleDraft.value.trim() : null,
          )}
        />
        <input type="hidden" name="seo_draft_json" value={JSON.stringify(seoDraft.value)} />

        <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:items-start">
          <div class="space-y-6">
            <div class={ADMIN_FORM_CARD_CLASS}>
              <div class={ADMIN_CONTENT_FIELDS_GRID_CLASS}>
                <TranslationsFormRoot
                  kind="blog"
                  locales={translationSecondaries}
                  initialJson={blogTranslationsJson}
                  rtlBadge={translateApp(lang, 'contentTranslations.rtlBadge')}
                  fallbackHintShort={translateApp(lang, 'contentTranslations.fallbackPlaceholderHint')}
                >
                  <AdminContentLanguageFields
                    lang={lang}
                    siteLanguages={langConfig.value.site_languages}
                    defaultLocale={langConfig.value.default_locale}
                    contentLocale={contentLocaleDraft}
                    editingLocale={editingLocaleDraft}
                  />

                  <EditingLocaleFieldsShell
                    variant="gridContents"
                    siteLanguages={langConfig.value.site_languages}
                    editingLocale={editingLocaleDraft}
                  >
                    {!translationSecondaries.length ? (
                      <p class="md:col-span-2 text-sm text-gray-600 dark:text-gray-400">
                        {translateApp(lang, 'contentTranslations.noSecondaryLanguages')}
                      </p>
                    ) : null}

                    <FieldTranslationGlobe
                      fieldKey="title"
                      gridSpan="one"
                      globeAriaLabel={translateApp(lang, 'contentTranslations.globeTitle')}
                      fallbackText={post.value.title ?? ''}
                    >
                      <div>
                        <label for="title" class={ADMIN_FORM_LABEL_CLASS}>
                          {translateApp(lang, 'blog.name')} *
                        </label>
                        <input
                          id="title"
                          name="title"
                          type="text"
                          value={titleField.value}
                          onInput$={(e) => {
                            titleField.value = (e.target as HTMLInputElement).value;
                          }}
                          onBlur$={blogSlugAuto.onTitleBlurSuggestSlug$}
                          required
                          class={ADMIN_FORM_INPUT_CLASS}
                        />
                        {updateAction.value?.failed && updateAction.value.fieldErrors?.title && (
                          <p class="mt-1 text-sm text-red-600 dark:text-red-400">
                            {updateAction.value.fieldErrors.title}
                          </p>
                        )}
                      </div>
                    </FieldTranslationGlobe>

                    <div>
                      <label for="slug" class={ADMIN_FORM_LABEL_CLASS}>
                        {translateApp(lang, 'blog.slug')}
                      </label>
                      <input
                        id="slug"
                        name="slug"
                        type="text"
                        value={slugField.value}
                        onInput$={$((e) => {
                          blogSlugAuto.slugLocked.value = true;
                          slugField.value = (e.target as HTMLInputElement).value;
                        })}
                        onBlur$={blogSlugAuto.onSlugBlurEnsureUnique$}
                        class={`${ADMIN_FORM_INPUT_CLASS} font-mono text-xs`}
                      />
                      <AdminPublicPageLink lang={lang} kind="blog" slug={slugField.value} />
                    </div>

                    <FieldTranslationGlobe
                      fieldKey="excerpt"
                      gridSpan="full"
                      globeAriaLabel={translateApp(lang, 'contentTranslations.globeExcerpt')}
                      fallbackText={post.value.excerpt || ''}
                    >
                      <div>
                        <label for="excerpt" class={ADMIN_FORM_LABEL_CLASS}>
                          {translateApp(lang, 'blog.excerpt')}
                        </label>
                        <textarea
                          id="excerpt"
                          name="excerpt"
                          rows={3}
                          value={excerptField.value}
                          onInput$={(e) => {
                            excerptField.value = (e.target as HTMLTextAreaElement).value;
                          }}
                          class={ADMIN_FORM_TEXTAREA_CLASS}
                        />
                      </div>
                    </FieldTranslationGlobe>

                    <FieldTranslationGlobe
                      fieldKey="content"
                      gridSpan="full"
                      globeAriaLabel={translateApp(lang, 'contentTranslations.globeContent')}
                      fallbackText={post.value.content || ''}
                      secondaryTextareaRows={12}
                    >
                      <div>
                        <label for="content" class={ADMIN_FORM_LABEL_CLASS}>
                          {translateApp(lang, 'blog.content')}
                        </label>
                        <textarea
                          id="content"
                          name="content"
                          rows={14}
                          value={contentField.value}
                          onInput$={(e) => {
                            contentField.value = (e.target as HTMLTextAreaElement).value;
                          }}
                          class={ADMIN_FORM_TEXTAREA_CLASS}
                        />
                      </div>
                    </FieldTranslationGlobe>
                  </EditingLocaleFieldsShell>
                </TranslationsFormRoot>
              </div>
            </div>

            <div class={ADMIN_FORM_CARD_CLASS}>
              <h3 class="mb-3 text-base font-semibold text-gray-900 dark:text-gray-100">
                {translateApp(lang, 'blog.featuredImage') || 'Featured Image'}
              </h3>
              {featuredImage.value ? (
                <div class="mb-3 flex items-center gap-3">
                  {featuredImage.value.url ? (
                    <img
                      src={featuredImage.value.url}
                      alt={featuredImage.value.alt_text || featuredImage.value.name || ''}
                      width="96"
                      height="96"
                      class="h-24 w-24 rounded-lg border border-gray-300 object-cover dark:border-gray-700"
                    />
                  ) : featuredImage.value.file ? (
                    <div class="flex h-24 w-24 items-center justify-center rounded-lg border border-gray-300 bg-gray-100 dark:border-gray-700 dark:bg-gray-900">
                      <img
                        src={featuredImage.value.preview || ''}
                        alt={featuredImage.value.file?.name || ''}
                        width="96"
                        height="96"
                        class="h-full w-full rounded-lg object-cover"
                      />
                    </div>
                  ) : null}
                  <div class="flex-1">
                    <p class="text-sm font-medium text-gray-900 dark:text-gray-100">
                      {featuredImage.value.name || featuredImage.value.file?.name || ''}
                    </p>
                    <p class="text-xs text-gray-500 dark:text-gray-400">
                      {featuredImage.value.size
                        ? `${(featuredImage.value.size / 1024).toFixed(2)} KB`
                        : featuredImage.value.file?.size
                          ? `${(featuredImage.value.file.size / 1024).toFixed(2)} KB`
                          : ''}{' '}
                      · {featuredImage.value.mime_type || featuredImage.value.file?.type || ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick$={() => {
                      featuredImage.value = null;
                      featuredImageFile.value = null;
                    }}
                    class="rounded-lg bg-red-600 px-3 py-1 text-sm text-white hover:bg-red-700"
                  >
                    {translateApp(lang, 'common.delete')}
                  </button>
                </div>
              ) : (
                <div class="mb-3 text-sm text-gray-500 dark:text-gray-400">
                  {translateApp(lang, 'blog.noFeaturedImage')}
                </div>
              )}
              <div class="flex flex-wrap gap-2">
                <input
                  type="file"
                  accept="image/*"
                  id="featured-image-file-input"
                  class="hidden"
                  onChange$={(e: any) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const preview = URL.createObjectURL(file);
                    featuredImageFile.value = file;
                    featuredImage.value = {
                      file,
                      preview,
                      name: file.name,
                      size: file.size,
                      mime_type: file.type,
                    };
                    if (e.target) {
                      e.target.value = '';
                    }
                  }}
                />
                <button
                  type="button"
                  onClick$={() => {
                    document.getElementById('featured-image-file-input')?.click();
                  }}
                  class={ADMIN_BACK_BUTTON_CLASS}
                >
                  {translateApp(lang, 'blog.uploadFile')}
                </button>
                {featuredImageFile.value && (
                  <button
                    type="button"
                    onClick$={uploadFeaturedImage}
                    disabled={uploadImageAction.isRunning}
                    class={ADMIN_PRIMARY_BUTTON_CLASS}
                  >
                    {uploadImageAction.isRunning
                      ? translateApp(lang, 'common.loading')
                      : translateApp(lang, 'blog.uploadImage') || 'Upload Image'}
                  </button>
                )}
                <button
                  type="button"
                  onClick$={() => {
                    showFeaturedImageSelector.value = true;
                  }}
                  class={ADMIN_PRIMARY_BUTTON_CLASS}
                >
                  {featuredImage.value
                    ? translateApp(lang, 'blog.changeImage')
                    : translateApp(lang, 'blog.selectFromLibrary')}
                </button>
              </div>
              {featuredImage.value?.id && featuredImage.value?.url && (
                <div class="mt-4">
                  <ImageFramingEditor
                    lang={lang}
                    media={featuredImage.value as any}
                    onSaved$={(payload) => {
                      featuredImage.value = {
                        ...(featuredImage.value || {}),
                        ...(payload as any),
                      };
                    }}
                  />
                </div>
              )}
            </div>

            <div class={ADMIN_FORM_CARD_CLASS}>
              <h3 class="mb-3 text-base font-semibold text-gray-900 dark:text-gray-100">
                {translateApp(lang, 'seo.title')}
              </h3>
              <p class="mb-3 text-xs text-gray-600 dark:text-gray-400">
                {translateApp(lang, 'seo.forEditingLocale')}
              </p>
              <ContentSeoFields lang={lang} idPrefix="blog-post" draft={seoDraft} />
            </div>

            {updateAction.value?.failed && updateAction.value.error && (
              <div class="rounded-md bg-red-50 p-3 text-sm text-red-800 dark:bg-red-900/20 dark:text-red-300">
                {updateAction.value.error}
              </div>
            )}
          </div>

          <aside class="space-y-4 lg:sticky lg:top-24">
            <div class={ADMIN_FORM_SIDEBAR_CARD_CLASS}>
              <h3 class="mb-3 text-sm font-semibold text-gray-900 dark:text-gray-100">
                {translateApp(lang, 'blog.publish')}
              </h3>
              <div class="space-y-3">
                <div>
                  <label for="status" class={ADMIN_FORM_LABEL_CLASS}>
                    {translateApp(lang, 'blog.status')}
                  </label>
                  <select
                    id="status"
                    name="status"
                    value={post.value.status}
                    class={ADMIN_NATIVE_SELECT_CLASS}
                  >
                    <option class={ADMIN_NATIVE_OPTION_CLASS} value="draft">
                      {translateApp(lang, 'blog.statusDraft')}
                    </option>
                    <option class={ADMIN_NATIVE_OPTION_CLASS} value="published">
                      {translateApp(lang, 'blog.statusPublished')}
                    </option>
                    <option class={ADMIN_NATIVE_OPTION_CLASS} value="archived">
                      {translateApp(lang, 'blog.statusArchived')}
                    </option>
                  </select>
                </div>

                <div class="flex items-center gap-2">
                  <input
                    id="featured"
                    name="featured"
                    type="checkbox"
                    checked={post.value.featured}
                    value="1"
                    class="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <label for="featured" class="text-sm font-medium text-gray-700 dark:text-gray-200">
                    {translateApp(lang, 'blog.featured')}
                  </label>
                </div>

                <div>
                  <label for="published_at" class={ADMIN_FORM_LABEL_CLASS}>
                    {translateApp(lang, 'blog.publishedAt')}
                  </label>
                  <input
                    id="published_at"
                    name="published_at"
                    type="datetime-local"
                    value={
                      post.value.publishedAt
                        ? new Date(post.value.publishedAt).toISOString().slice(0, 16)
                        : ''
                    }
                    class={ADMIN_FORM_INPUT_CLASS}
                  />
                  <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    {translateApp(lang, 'blog.publishedAtHint')}
                  </p>
                </div>

                <div class="flex flex-col gap-2 border-t border-gray-200 pt-3 dark:border-gray-700">
                  <button
                    type="submit"
                    disabled={updateAction.isRunning}
                    class={ADMIN_PRIMARY_BUTTON_CLASS}
                  >
                    {updateAction.isRunning
                      ? translateApp(lang, 'common.loading')
                      : translateApp(lang, 'common.save')}
                  </button>
                  <Link href={R.ADMIN.BLOG} class={`${ADMIN_BACK_BUTTON_CLASS} text-center`}>
                    {translateApp(lang, 'common.cancel')}
                  </Link>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </Form>

      {showFeaturedImageSelector.value && (
        <div class="fixed inset-0 z-50 overflow-y-auto bg-white dark:bg-gray-900">
          <div class="container mx-auto max-w-screen-2xl p-6">
            <div class="mb-4 flex items-center justify-between">
              <h2 class="text-xl font-semibold text-gray-900 dark:text-gray-100">
                {translateApp(lang, 'media.selectMedia') || 'Select Featured Image'}
              </h2>
              <button
                onClick$={() => (showFeaturedImageSelector.value = false)}
                class={ADMIN_BACK_BUTTON_CLASS}
              >
                {translateApp(lang, 'common.cancel')}
              </button>
            </div>
            <iframe
              src={`${R.ADMIN.MEDIA}?select=true&accept=image/*&callback=featured_image`}
              class="h-[calc(100vh-200px)] w-full rounded-lg border border-gray-200 dark:border-gray-700"
            />
          </div>
        </div>
      )}
    </>
  );
});

export const head: DocumentHead = {
  title: 'Edit Blog Post - Dashboard',
  meta: [
    {
      name: 'description',
      content: 'Edit blog post',
    },
  ],
};
