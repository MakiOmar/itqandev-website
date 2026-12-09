import { component$, useContext, useSignal, useVisibleTask$, $ } from '@builder.io/qwik';
import { Link, useLocation, type DocumentHead } from '@builder.io/qwik-city';
import {
  BUILDER_LOCALE_PARAM,
  builderPrimaryLocale,
  resolveBuilderInitialLocale,
} from '~/lib/admin/builder-locale';
import { useFollowDashboardLocale } from '~/lib/admin/use-follow-dashboard-locale';
import { PageBuilderWorkspace } from '~/components/admin/pages/PageBuilderWorkspace';
import { useTranslate, translateApp } from '~/lib/i18n/useTranslate';
import { useSwal } from '~/lib/hooks/useSwal';
import { usePublicSiteMeta } from '../../layout';
import { adminPageEditHref, getLocalizedRoutes } from '~/lib/constants/routes';
import { ProjectSettingsContext } from '~/stores/project-settings-store';
import {
  EMPTY_DYNAMIC_TAG_CATALOG,
  fetchAppearanceRegistriesFromBrowser,
  fetchHomepageBuilderFromBrowser,
  formatAppearanceError,
  saveHomepageBuilderFromBrowser,
  type DynamicTagCatalog,
} from '~/lib/admin/appearance-actions';
import { dynamicTagCatalogForSite, dynamicTagCatalogFromRegistries } from '~/lib/admin/builder-dynamic-tags';
import { ensurePageLayoutBands } from '~/lib/admin/page-layout';
import type { AppearanceRegistryEntry, PageSectionNode } from '~/lib/marketing/appearance-types';

/**
 * Homepage Appearance uses the same band workspace as CMS pages (legacy flat sections wrap).
 */
export default component$(() => {
  const { lang } = useTranslate();
  const R = getLocalizedRoutes(lang);
  const langConfig = usePublicSiteMeta();
  const projectSettings = useContext(ProjectSettingsContext);
  const showOnFront = String(projectSettings.settings?.show_on_front || 'builder');
  const pageOnFront = Number(projectSettings.settings?.page_on_front || 0);
  const staticFrontActive = showOnFront === 'page' && Number.isInteger(pageOnFront) && pageOnFront > 0;
  const { success: showSuccess, error: showError } = useSwal();
  const loading = useSignal(true);
  const saving = useSignal(false);
  const sections = useSignal<PageSectionNode[]>([]);
  const registry = useSignal<AppearanceRegistryEntry[]>([]);
  const dynamicTags = useSignal<DynamicTagCatalog>(EMPTY_DYNAMIC_TAG_CATALOG);
  const loc = useLocation();
  const defaultLocale = builderPrimaryLocale(langConfig.value);
  const activeLocale = useSignal(
    resolveBuilderInitialLocale(
      langConfig.value,
      loc.url.searchParams.get(BUILDER_LOCALE_PARAM) || lang,
    ),
  );
  useFollowDashboardLocale(activeLocale, langConfig.value.site_languages);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      const [regs, home] = await Promise.all([
        fetchAppearanceRegistriesFromBrowser(),
        fetchHomepageBuilderFromBrowser(),
      ]);
      registry.value = [...(regs.widgets ?? []), ...(regs.kits ?? [])];
      dynamicTags.value = dynamicTagCatalogForSite(dynamicTagCatalogFromRegistries(regs));
      sections.value = ensurePageLayoutBands((home.sections || []) as PageSectionNode[]);
    } catch (e) {
      showError(translateApp(lang, 'common.error'), {
        text: formatAppearanceError(e, translateApp(lang, 'appearance.homepageLoadFailed')),
      });
    } finally {
      loading.value = false;
    }
  });

  const handleSave$ = $(async () => {
    saving.value = true;
    try {
      const res = await saveHomepageBuilderFromBrowser(sections.value);
      if (!res.success) {
        showError(translateApp(lang, 'common.error'), { text: res.error || '' });
        return false;
      }
      if (res.data?.sections) {
        sections.value = ensurePageLayoutBands(res.data.sections as PageSectionNode[]);
      }
      showSuccess(res.message || translateApp(lang, 'common.saved'));
      return true;
    } finally {
      saving.value = false;
    }
  });

  if (loading.value) {
    return (
      <div class="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
        {translateApp(lang, 'common.loading')}
      </div>
    );
  }

  return (
    <div class="flex min-h-0 flex-1 flex-col">
      {staticFrontActive ? (
        <div class="z-10 border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-100">
          <p>{translateApp(lang, 'appearance.homepageUnusedForFront')}</p>
          <p class="mt-2 flex flex-wrap gap-3 text-xs">
            <Link href={R.ADMIN.SETTINGS_GENERAL} class="font-medium underline underline-offset-2">
              {translateApp(lang, 'appearance.homepageOpenSettings')}
            </Link>
            <Link
              href={adminPageEditHref(lang, pageOnFront)}
              class="font-medium underline underline-offset-2"
            >
              {translateApp(lang, 'appearance.homepageOpenFrontPage')}
            </Link>
          </p>
        </div>
      ) : null}
      <PageBuilderWorkspace
        lang={lang}
        pageTitle={translateApp(lang, 'sidebar.appearanceHomepage')}
        classicEditHref={R.ADMIN.APPEARANCE_HOMEPAGE}
        breadcrumbs={[
          { label: translateApp(lang, 'sidebar.appearance'), href: R.ADMIN.APPEARANCE_HOMEPAGE },
          { label: translateApp(lang, 'sidebar.appearanceHomepage') },
        ]}
        sections={sections}
        registry={registry}
        siteLanguages={langConfig.value.site_languages || []}
        defaultLocale={defaultLocale}
        activeLocale={activeLocale}
        onSave$={handleSave$}
        saving={saving}
        previewSurface="page"
        exportBuilderKind="homepage"
        dynamicTags={dynamicTags.value}
      />
    </div>
  );
});

export const head: DocumentHead = { title: 'Homepage builder' };
