import siteCssUrl from '~/styles/site.css?url';
import { component$, Slot, useContextProvider, useSignal, useTask$ } from '@builder.io/qwik';
import type { DocumentHead, RequestHandler } from '@builder.io/qwik-city';
import { routeLoader$, useLocation } from '@builder.io/qwik-city';
import { guardPublicShell, readGuardedPublicShell } from '~/lib/marketing/backend-unavailable';
import {
  PublicDocumentNavContext,
  shouldUsePublicDocumentNav,
} from '~/lib/marketing/public-document-nav-context';
import { detectLayoutBreakpointFromUserAgent } from '~/lib/marketing/device-visibility';
import { LayoutDeviceProvider } from '~/lib/marketing/layout-device-context';
import { uiLangFromUrlPathname, stripUiLocaleFromPathname } from '~/lib/i18n/ui-locale-path';
import { LocaleTransitionProvider } from '~/components/common/LocaleTransitionOverlay';
import { Header } from '~/components/marketing/Header';
import { Footer } from '~/components/marketing/Footer';
import { PublicOverlayHost } from '~/components/marketing/overlays/PublicOverlayHost';
import { AdminQuickDrawer } from '~/components/marketing/admin/AdminQuickDrawer';
import { userHasDashboardMenu } from '~/lib/auth/dashboard-user';
import {
  AdminEditTargetContext,
  type AdminEditTargetState,
} from '~/lib/marketing/admin-edit-target';
import { PublicShellTypographyHead } from '~/components/perf/PublicShellTypographyHead';
import { defaultSystemTypography } from '~/lib/perf/typography';
import { auth } from '~/lib/auth';
import { useDevClientMarketingHydration } from '~/lib/marketing/dev-client-marketing';
import type { PublicBrandingState, PublicShellState } from '~/lib/marketing/public-shell';
import { marketingRoutes } from '~/lib/marketing/constants';
import type { PublicNavItem } from '~/lib/marketing/public-menu';
import type { SiteContent } from '~/lib/marketing/types';
import type { HomepageSectionInstance } from '~/lib/marketing/appearance-types';
import { isSearchEngineIndexingEnabled, publicRobotsContent } from '~/lib/seo/search-engine-indexing';
import { faviconLink } from '~/lib/seo/favicon';
import { siteSocialMetaAdditions } from '~/lib/seo/social-meta';
import { buildHreflangLinks } from '~/lib/seo/hreflang';
import { publicSiteName } from '~/lib/marketing/public-page-head';
import { pathLooksLikeFrontPageAlias } from '~/lib/marketing/static-homepage';
import { speakConfig } from '~/lib/i18n/config';

/** Loads the shell before any loader runs; answers 503 instead of placeholder content when the API is down. */
export const onRequest: RequestHandler = async (ev) => {
  await guardPublicShell(ev);
};

/**
 * One Laravel round-trip for branding, primary menu, and services merged into site content.
 */
export const usePublicShell = routeLoader$(async (ev) => readGuardedPublicShell(ev));

/** Canonical `/` when a CMS page is assigned as the WordPress-style static homepage. */
export const useFrontPageCanonicalRedirect = routeLoader$(async ({ url, params, redirect, resolveValue }) => {
  const shell = await resolveValue(usePublicShell);
  const slug = shell.frontPage?.slug;
  if (!slug) {
    return null;
  }
  const logical = stripUiLocaleFromPathname(url.pathname);
  if (!pathLooksLikeFrontPageAlias(logical, slug)) {
    return null;
  }
  throw redirect(301, marketingRoutes(params.lang).home);
});

export type { PublicBrandingState, PublicShellState, SiteContent };

/**
 * Load authenticated user session for public header UI.
 * If auth check fails, keep public pages accessible.
 */

/**
 * UA-based layout breakpoint for Advanced responsive visibility (SSR omit, not CSS).
 */
export const usePublicLayoutDevice = routeLoader$(({ request }) => {
  return detectLayoutBreakpointFromUserAgent(request.headers.get('user-agent'));
});

export const usePublicAuth = routeLoader$(async ({ cookie, request }) => {
  try {
    return await auth.getSession(cookie, request.url);
  } catch {
    return null;
  }
});

function isPublicHomePath(pathname: string, uiLocale: string): boolean {
  const home = marketingRoutes(uiLocale).home.replace(/\/+$/, '') || '/';
  const path = pathname.replace(/\/+$/, '') || '/';
  return path === home;
}

function heroWantsOverlayNav(sections: HomepageSectionInstance[] | undefined): boolean {
  if (!sections?.length) return false;
  const hero = sections.find((s) => s.type === 'hero');
  if (!hero) return false;
  const v = hero.settings?.full_viewport;
  return v === true || v === 'true' || v === 1 || v === '1';
}

/**
 * Public marketing layout: Header + main + Footer.
 */
export default component$(() => {
  const loc = useLocation();
  const uiLocale = uiLangFromUrlPathname(loc.url.pathname);
  const shellLoader = usePublicShell();
  useFrontPageCanonicalRedirect();
  const authSession = usePublicAuth();
  const layoutDevice = usePublicLayoutDevice();
  const branding = useSignal<PublicBrandingState>(shellLoader.value.branding);
  const primaryMenu = useSignal<PublicNavItem[]>(shellLoader.value.primaryMenu);
  useDevClientMarketingHydration(branding, primaryMenu, uiLocale);
  const contact = shellLoader.value.siteContent?.contact;
  const overlayNav =
    isPublicHomePath(loc.url.pathname, uiLocale) &&
    heroWantsOverlayNav(
      (shellLoader.value.themeBody && shellLoader.value.themeBody.length > 0
        ? (shellLoader.value.themeBody as unknown as HomepageSectionInstance[])
        : shellLoader.value.homepageSections) as HomepageSectionInstance[],
    );

  const documentNav = useSignal(
    shouldUsePublicDocumentNav(loc.url.pathname, shellLoader.value.themeContext),
  );
  useTask$(({ track }) => {
    const path = track(() => loc.url.pathname);
    const themeContext = track(() => shellLoader.value.themeContext);
    documentNav.value = shouldUsePublicDocumentNav(path, themeContext);
  });
  useContextProvider(PublicDocumentNavContext, documentNav);
  const adminEditTarget = useSignal<AdminEditTargetState>(null);
  useContextProvider(AdminEditTargetContext, adminEditTarget);
  const drawerUser = authSession.value?.user;
  const showAdminDrawer = userHasDashboardMenu(drawerUser);

  return (
    <div
      data-public-page
      data-hero-overlay-nav={overlayNav ? 'true' : undefined}
      class="relative isolate min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20 dark:from-slate-900 dark:via-slate-800/30 dark:to-slate-900/20 transition-colors duration-300"
    >
      <PublicShellTypographyHead
        typography={branding.value.typography ?? shellLoader.value.branding?.typography ?? defaultSystemTypography()}
      />
      <LocaleTransitionProvider>
        <LayoutDeviceProvider device={layoutDevice.value}>
        <div class="relative z-10 flex min-h-screen flex-1 flex-col">
          <Header
            session={authSession.value}
            branding={branding.value}
            navItems={primaryMenu.value}
            features={branding.value?.features}
            overlayNav={overlayNav}
            headerSections={shellLoader.value.header?.sections ?? []}
          />
          {/* overflow-y-auto alone makes overflow-x compute to auto — decorative
              hero/section orbs then create a page-level horizontal scrollbar. */}
          <main class="min-w-0 flex-1 overflow-x-clip overflow-y-auto">
            {shellLoader.value.themeBodyCss ? (
              <style dangerouslySetInnerHTML={shellLoader.value.themeBodyCss} />
            ) : null}
            {branding.value.design_kit_css ? (
              <style dangerouslySetInnerHTML={branding.value.design_kit_css} />
            ) : null}
            <Slot />
          </main>
          <Footer
            contact={contact}
            branding={branding.value}
            features={branding.value?.features}
            footer={shellLoader.value.footer}
          />
          <PublicOverlayHost
            uiLocale={uiLocale}
            branding={branding.value}
            scheduled={shellLoader.value.overlays ?? []}
            services={shellLoader.value.siteContent?.services ?? []}
            techStack={shellLoader.value.siteContent?.techStack ?? []}
            siteContact={shellLoader.value.siteContent?.contact}
          />
          {/* Admin quick drawer: dashboard users only, so visitors never download its chunk */}
          {showAdminDrawer && drawerUser ? (
            <AdminQuickDrawer
              lang={uiLocale}
              user={{
                name: drawerUser.name,
                email: drawerUser.email,
                avatar: drawerUser.avatar,
                role: drawerUser.role,
                permissions: drawerUser.permissions,
              }}
              features={branding.value?.features}
              themeTemplateId={shellLoader.value.themeTemplateId}
            />
          ) : null}
        </div>
        </LayoutDeviceProvider>
      </LocaleTransitionProvider>
    </div>
  );
});

export const head: DocumentHead = ({ resolveValue, head: routeHead, params, url }) => {
  try {
    const shell = resolveValue(usePublicShell);
    const branding = shell.branding;
    const robots = publicRobotsContent({
      siteIndexingEnabled: isSearchEngineIndexingEnabled(branding?.search_engine_indexing),
    });
    const icon = faviconLink(branding?.favicon);
    // Route heads resolve first, so only the social tags the page left out are added here
    const siteLanguageCodes = (branding?.site_languages ?? []).map((l) => l.code);
    const social = siteSocialMetaAdditions({
      meta: routeHead.meta,
      title: routeHead.title,
      canonicalHref: routeHead.links.find((l) => l.rel === 'canonical')?.href,
      siteName: publicSiteName(branding),
      lang: params.lang || uiLangFromUrlPathname(url.pathname),
      siteLanguageCodes,
      facebookAppId: branding?.seo_defaults?.facebook_app_id,
    });
    const meta = [...(robots ? [{ name: 'robots', content: robots }] : []), ...social];
    const hasRouteHreflang = routeHead.links.some((l) => l.rel === 'alternate' && l.hreflang);
    const hreflang = hasRouteHreflang
      ? []
      : buildHreflangLinks({
          pathname: url.pathname,
          pageOrigin: url.origin,
          siteLanguageCodes,
          xDefaultLang: speakConfig.defaultLocale.lang,
        });
    const links = [
      { rel: 'stylesheet', href: siteCssUrl },
      ...(icon ? [icon] : []),
      ...hreflang,
    ];
    return {
      ...(meta.length ? { meta } : {}),
      links,
      // RouterHead's theme bootstrap reads this before first paint
      frontmatter: { defaultTheme: shell.branding?.default_theme },
    };
  } catch {
    return {};
  }
};
