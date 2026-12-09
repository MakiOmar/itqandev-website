import { component$, type JSXOutput } from '@builder.io/qwik';
import {
  BlogPreviewHomeSection,
  CaseStudiesHomeSection,
  CtaHomeSection,
  HeroHomeSection,
  ServicesTeaserHomeSection,
  TechStackHomeSection,
  TestimonialsHomeSection,
} from '~/components/marketing/home-sections/HomeSections';
import { FormRenderer } from '~/components/marketing/forms/FormRenderer';
import { BlogPostsList } from '~/components/marketing/blog/BlogPostsList';
import { PortfolioProjectsList } from '~/components/marketing/portfolio/PortfolioProjectsList';
import { AtomicWidgetView } from '~/components/marketing/widgets/AtomicWidgetView';
import {
  LoopGridCard,
  loopGridCellClass,
  loopGridClass,
  loopGridItems,
  loopItemBands,
} from '~/components/marketing/widgets/loop-grid';
import { TestimonialsWidget } from '~/components/marketing/widgets/TestimonialsWidget';
import { ThemeSwitchWidget } from '~/components/marketing/widgets/ThemeSwitchWidget';
import { ContactFloatWidget } from '~/components/marketing/widgets/ContactFloatWidget';
import { StyledBuilderLeaf } from '~/components/marketing/widgets/StyledBuilderLeaf';
import { ContentKitView } from '~/components/marketing/kits/ContentKitView';
import { addonKits } from 'virtual:itqandev-addon-widgets';
import { isFeatureModuleEnabled } from '~/lib/api/project-settings';
import {
  columnSpanClassNames,
  isPageLayoutBand,
  normalizeColumnSpans,
  rowFlexStyle,
  columnBlockWrapperClass,
  columnContentLayout,
  rowGapClass,
} from '~/lib/marketing/page-layout-utils';
import { filterPageSectionsForDevice, hideOnClass } from '~/lib/marketing/device-visibility';
import { useLayoutDevice } from '~/lib/marketing/layout-device-context';
import { LayoutNodeShell } from '~/components/marketing/layout/LayoutNodeShell';
import { readBuilderBackground } from '~/lib/marketing/builder-background';
import {
  defaultHomepageSections,
  type HomepageSectionInstance,
  type PageLayoutBand,
  type PageLayoutBlock,
  type PageSectionNode,
} from '~/lib/marketing/appearance-types';
import type { CaseStudy, Testimonial, BlogPost, Service, ContactInfo } from '~/lib/marketing/types';
import type {
  BlogPostListResult,
  CaseStudyListResult,
  PortfolioCategory,
} from '~/lib/marketing/content-layer';
import type { PublicBrandingState } from '~/lib/marketing/public-shell';
import { getPublicSiteBaseUrl } from '~/lib/seo/canonical-url';
import { jsonLdScript } from '~/lib/seo/json-ld';
import { publicSiteName } from '~/lib/marketing/public-page-head';
import {
  builderDisplayClass,
  hasAnyStyles,
  hasWidgetStyleControls,
  type BuilderStyles,
} from '~/lib/marketing/builder-styles';
import { normalizeCssClasses } from '~/lib/marketing/builder-node-attrs';

const WIDGET_TYPES = new Set([
  'heading',
  'text',
  'rich_text',
  'image',
  'button',
  'video',
  'spacer',
  'divider',
  'list',
  'quote',
  'badge',
  'gallery',
  'icon',
  'embed',
  'button_group',
  'anchor',
  'breadcrumb',
  'map',
  'social_links',
  'lottie',
  'flip_box',
  'trust_badges',
  'text_logo',
  'post_title',
  'post_excerpt',
  'post_content',
  'post_featured_image',
  'post_info',
  'archive_title',
  'loop_grid',
  'testimonial_list',
  'theme_switch',
  'contact_float',
]);

const CONTENT_KITS = new Set([
  'faq',
  'stats',
  'pricing',
  'contact_info',
  'image_text',
  'timeline',
  'team',
  'feature_grid',
  'logo_cloud',
  'accordion_content',
  'tabs_content',
  'video_cta',
  'blog_article_hero',
  'callout',
  'page_header',
]);

export type HomepageSectionsRendererProps = {
  sections?: HomepageSectionInstance[] | PageSectionNode[] | null;
  uiLocale: string;
  services: Service[];
  caseStudies: CaseStudy[];
  testimonials: Testimonial[];
  blogPosts: BlogPost[];
  techStack: string[];
  branding: PublicBrandingState;
  /**
   * When true (default), empty/missing sections fall back to homepage defaults.
   * CMS pages should pass false so an empty builder stays empty.
   */
  allowDefaultSections?: boolean;
  /**
   * When true, treat `type: layout` nodes as band→row→column→block trees (CMS pages).
   * Homepage Appearance stays flat.
   */
  layoutAware?: boolean;
  /** Current CMS page identity for page_header kit (title / crumbs). */
  pageContext?: { title: string; subtitle?: string; slug?: string };
  /** Site contact for contact_info `use_site_contact`. */
  siteContact?: ContactInfo | null;
  /** Skip kit Section/Container when rendering inside layout columns. */
  embedKits?: boolean;
  /** SSR payload for `projects_list` kit (portfolio page). */
  portfolioList?: CaseStudyListResult | null;
  portfolioCategories?: PortfolioCategory[] | null;
  portfolioCategorySlug?: string | null;
  portfolioSkillSlug?: string | null;
  /** SSR payload for `blog_posts_list` kit (articles / blog page). */
  blogList?: BlogPostListResult | null;
  /** Builder editing canvas: widgets may show authoring hints the public site never renders. */
  editorPreview?: boolean;
};

function renderBlock(
  block: {
    id?: string;
    kind?: string;
    type: string;
    settings?: Record<string, unknown>;
    styles?: BuilderStyles | null;
    rows?: PageLayoutBand['rows'];
    layout_width?: 'boxed' | 'full';
    css_id?: string;
    css_classes?: string;
  },
  props: HomepageSectionsRendererProps,
) {
  if (block.type === 'inner_band') {
    return renderLayoutBand(
      {
        id: String(block.id || 'inner'),
        type: 'layout',
        layout_width: block.layout_width ?? 'boxed',
        settings: block.settings,
        styles: block.styles || undefined,
        rows: block.rows ?? [],
        css_id: block.css_id,
        css_classes: block.css_classes,
      },
      props,
      { isInnerBand: true },
    );
  }
  const key = block.id || block.type;
  const settings = block.settings ?? {};
  const showTestimonialsModule = isFeatureModuleEnabled(props.branding.features, 'testimonials');
  const showFormsModule = isFeatureModuleEnabled(props.branding.features, 'forms');
  const showBlogModule = isFeatureModuleEnabled(props.branding.features, 'blog');
  const showServicesModule = isFeatureModuleEnabled(props.branding.features, 'services');
  const showProjectsModule = isFeatureModuleEnabled(props.branding.features, 'projects');
  const kind = block.kind || (WIDGET_TYPES.has(block.type) ? 'widget' : 'kit');
  const wrapStyles = hasWidgetStyleControls(block.type) || hasAnyStyles(block.styles);
  const embedded = props.embedKits === true;
  // Locals, not `block.styles` / `props.uiLocale` in JSX: the optimizer freezes member props of plain
  // objects, so the builder canvas would keep the first styles and a client-side language switch the old locale.
  const blockStyles = block.styles;
  const cssId = block.css_id;
  const cssClasses = block.css_classes;
  const {
    uiLocale,
    editorPreview,
    pageContext,
    siteContact,
    services,
    caseStudies,
    testimonials,
    techStack,
    blogPosts,
    portfolioCategories,
  } = props;
  const wrap = (inner: JSXOutput) => {
    // Background sits inside the sized leaf so width/padding Style controls frame the fill.
    // No `styles` on the shell: the leaf's styles live on StyledBuilderLeaf; the id scopes background overrides.
    const leafId = String(block.id || key);
    const withBg = <LayoutNodeShell id={leafId} settings={settings}>{inner}</LayoutNodeShell>;
    return wrapStyles ? (
      <StyledBuilderLeaf
        key={key}
        id={leafId}
        styles={blockStyles}
        settings={settings}
        cssId={cssId}
        cssClasses={cssClasses}
      >
        {withBg}
      </StyledBuilderLeaf>
    ) : (
      <LayoutNodeShell key={key} id={leafId} settings={settings} cssId={cssId} cssClasses={cssClasses}>
        {inner}
      </LayoutNodeShell>
    );
  };

  if (block.type === 'testimonial_list') {
    if (!showTestimonialsModule) return null;
    return wrap(
      <TestimonialsWidget
        settings={settings}
        testimonials={testimonials}
        uiLocale={uiLocale}
        editorPreview={editorPreview}
      />,
    );
  }
  if (block.type === 'theme_switch') {
    return wrap(<ThemeSwitchWidget settings={settings} editorPreview={editorPreview} />);
  }
  if (block.type === 'contact_float') {
    return wrap(
      <ContactFloatWidget
        settings={settings}
        uiLocale={uiLocale}
        formsEnabled={showFormsModule}
        editorPreview={editorPreview}
      />,
    );
  }
  if (block.type === 'loop_grid') {
    // Lives here (not AtomicWidgetView) because loop item layouts reuse the band renderer.
    const mode = settings.mode;
    const cellClass = loopGridCellClass(mode);
    return wrap(
      <div class={loopGridClass(mode)}>
        {loopGridItems(settings).map((item, i) => {
          const bands = loopItemBands(item);
          return bands.length > 0 ? (
            <div key={item.id ?? i} class={cellClass}>
              {bands.map((band) => renderLayoutBand(band, props))}
            </div>
          ) : (
            <LoopGridCard key={item.id ?? i} item={item} class={cellClass} />
          );
        })}
      </div>,
    );
  }
  if (kind === 'widget' || WIDGET_TYPES.has(block.type)) {
    return wrap(
      <AtomicWidgetView
        type={block.type}
        settings={settings}
        uiLocale={uiLocale}
        styled={wrapStyles}
        pageContext={pageContext}
      />,
    );
  }
  if (CONTENT_KITS.has(block.type) || (kind === 'kit' && block.type in addonKits)) {
    return wrap(
      <ContentKitView
        type={block.type}
        settings={settings}
        uiLocale={uiLocale}
        pageContext={pageContext}
        embedded={embedded}
        siteContact={siteContact}
        styled={hasAnyStyles(block.styles)}
      />,
    );
  }

  // Kits registered in WIDGET_STYLE_GROUPS must go through wrap() so Style tab
  // width / spacing / border / background emit (same as widgets + ContentKitView).
  switch (block.type) {
    case 'hero':
      return wrap(
        <HeroHomeSection settings={settings} uiLocale={uiLocale} embedded={embedded} />,
      );
    case 'services_teaser':
      if (!showServicesModule) return null;
      return wrap(
        <ServicesTeaserHomeSection
          settings={settings}
          uiLocale={uiLocale}
          services={services}
          embedded={embedded}
        />,
      );
    case 'case_studies':
      if (!showProjectsModule) return null;
      return wrap(
        <CaseStudiesHomeSection
          settings={settings}
          uiLocale={uiLocale}
          caseStudies={caseStudies}
          portfolioCategories={portfolioCategories ?? []}
          embedded={embedded}
        />,
      );
    case 'testimonials':
      if (!showTestimonialsModule) return null;
      return wrap(
        <TestimonialsHomeSection
          settings={settings}
          testimonials={testimonials}
          uiLocale={uiLocale}
          embedded={embedded}
        />,
      );
    case 'tech_stack':
      return wrap(
        <TechStackHomeSection
          settings={settings}
          techStack={techStack}
          embedded={embedded}
        />,
      );
    case 'blog_preview':
      if (!showBlogModule) return null;
      return wrap(
        <BlogPreviewHomeSection
          settings={settings}
          uiLocale={uiLocale}
          blogPosts={blogPosts}
          embedded={embedded}
        />,
      );
    case 'cta':
      return wrap(
        <CtaHomeSection settings={settings} uiLocale={uiLocale} embedded={embedded} />,
      );
    case 'form': {
      if (!showFormsModule) return null;
      const formSlug = String(settings.form_slug ?? '').trim();
      if (!formSlug) return null;
      const title = String(settings.title ?? '').trim();
      const subtitle = String(settings.subtitle ?? '').trim();
      const form = (
        <FormRenderer
          slug={formSlug}
          contentLocale={uiLocale}
          title={title || undefined}
          subtitle={subtitle || undefined}
          class="w-full"
        />
      );
      if (embedded) {
        return wrap(
          <div class="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 p-6 shadow-sm shadow-primary-500/5 backdrop-blur-md dark:border-slate-700/80 dark:bg-slate-800/55 dark:backdrop-blur-none sm:p-8">
            <div
              class="pointer-events-none absolute -left-20 top-0 h-40 w-40 rounded-full bg-sky-300/20 blur-3xl dark:bg-sky-900/20"
              aria-hidden="true"
            />
            <div class="relative">{form}</div>
          </div>,
        );
      }
      return wrap(<section class="py-10">{form}</section>);
    }
    case 'projects_list': {
      if (!showProjectsModule) return null;
      const showFilters =
        settings.show_filters === true ||
        settings.show_filters === 'true' ||
        settings.show_filters === 1 ||
        settings.show_filters === undefined;
      const filterCategoryIds = Array.isArray(settings.category_ids)
        ? (settings.category_ids as unknown[])
            .map((v) => Number(v))
            .filter((n) => Number.isFinite(n) && n > 0)
        : [];
      const emptyList: CaseStudyListResult = {
        items: [],
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 12,
          total: 0,
          from: null,
          to: null,
        },
      };
      const list = (
        <PortfolioProjectsList
          uiLocale={uiLocale}
          initialList={props.portfolioList ?? emptyList}
          initialCategories={props.portfolioCategories ?? []}
          initialCategorySlug={props.portfolioCategorySlug ?? null}
          initialSkillSlug={props.portfolioSkillSlug ?? null}
          showFilters={showFilters}
          filterCategoryIds={filterCategoryIds}
          cardStyle={settings.card_style === 'detailed' ? 'detailed' : 'overlay'}
        />
      );
      if (embedded) {
        return wrap(<div class="w-full">{list}</div>);
      }
      return wrap(<section class="py-10">{list}</section>);
    }
    case 'blog_posts_list': {
      if (!showBlogModule) return null;
      const perPageRaw = Number(settings.per_page);
      const perPage = Number.isFinite(perPageRaw) && perPageRaw > 0 ? Math.min(48, perPageRaw) : 12;
      const emptyBlogList: BlogPostListResult = {
        items: [],
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: perPage,
          total: 0,
          from: null,
          to: null,
        },
      };
      const blogList = (
        <BlogPostsList
          uiLocale={uiLocale}
          initialList={props.blogList ?? emptyBlogList}
          perPage={perPage}
        />
      );
      if (embedded) {
        return wrap(<div class="w-full">{blogList}</div>);
      }
      return wrap(<section class="py-10">{blogList}</section>);
    }
    default:
      return null;
  }
}

/** Render one leaf (widget / kit / inner band) exactly as inside a public layout column. */
export function renderLayoutBlock(
  block: PageLayoutBlock,
  props: HomepageSectionsRendererProps,
): JSXOutput {
  return renderBlock(block, { ...props, embedKits: true });
}

function renderLayoutBand(
  band: PageLayoutBand,
  props: HomepageSectionsRendererProps,
  opts?: { isInnerBand?: boolean },
) {
  const bandProps: HomepageSectionsRendererProps = { ...props, embedKits: true };
  const bandSettings = band.settings;
  const bandStyles = band.styles;
  const bandCssId = band.css_id;
  const bandCssClasses = band.css_classes;
  const isArticleSurface = /\bblog-article-surface\b/.test(String(bandCssClasses || ''));
  const hide = (hideOn: unknown) => (props.editorPreview ? '' : hideOnClass(hideOn));
  const isFull = (band.layout_width ?? 'boxed') === 'full';
  const contentContained = isFull && bandSettings?.content_width === 'contained';
  // Full-bleed cream: paint background on the outer section; keep the shell transparent so
  // blog-article-surface-inner can box the steps without clipping the band color.
  const shellSettings =
    isArticleSurface && bandSettings
      ? { ...bandSettings, background: { type: 'none' as const } }
      : bandSettings;
  const surfaceBg = isArticleSurface ? readBuilderBackground(bandSettings) : null;
  const surfaceBgColor =
    surfaceBg?.type === 'color' && surfaceBg.color ? surfaceBg.color : undefined;
  const rows = (band.rows ?? []).map((row) => {
    const stackBelow = row.stack_below ?? 'none';
    const rowSettings = row.settings;
    const rowStyles = row.styles;
    const rowCssId = row.css_id;
    const rowCssClasses = row.css_classes;
    return (
      <LayoutNodeShell
        key={row.id}
        id={row.id}
        settings={rowSettings}
        styles={rowStyles}
        cssId={rowCssId}
        cssClasses={rowCssClasses}
        class={`w-full ${isArticleSurface ? '' : 'rounded-xl'} ${hide(row.hide_on)}`}
      >
        <div
          class={`grid h-full grid-cols-12 items-stretch ${rowGapClass(row.gap)} ${
            row.direction === 'column' ? 'flex flex-col' : ''
          } ${/\bblog-article-cols\b/.test(String(rowCssClasses || '')) ? 'blog-article-cols' : ''}`}
          style={rowFlexStyle(row)}
        >
          {(row.columns ?? []).map((col) => {
            const span = normalizeColumnSpans(col.span);
            const spanClass = columnSpanClassNames(span, stackBelow);
            const colSettings = col.settings;
            const colStyles = col.styles;
            const colCssId = col.css_id;
            const colCssClasses = col.css_classes;
            const content = columnContentLayout(row, col);
            return (
              <LayoutNodeShell
                key={col.id}
                id={col.id}
                settings={colSettings}
                styles={colStyles}
                cssId={colCssId}
                cssClasses={colCssClasses}
                class={`${spanClass} h-full ${hide(col.hide_on)}`}
              >
                <div class={content.class} style={content.style}>
                  {(col.blocks ?? [])
                    .filter((b) => b.enabled !== false)
                    .map((block) => {
                      const wrapperClass = columnBlockWrapperClass(
                        col,
                        hide(block.hide_on),
                        builderDisplayClass(block.styles),
                      );
                      const rendered = renderBlock(block, bandProps);
                      return wrapperClass ? (
                        <div key={block.id || block.type} class={wrapperClass}>
                          {rendered}
                        </div>
                      ) : (
                        rendered
                      );
                    })}
                </div>
              </LayoutNodeShell>
            );
          })}
        </div>
      </LayoutNodeShell>
    );
  });
  const rowContent = contentContained ? (
    <div class="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">{rows}</div>
  ) : (
    rows
  );
  const inner = (
    <LayoutNodeShell
      id={band.id}
      settings={shellSettings}
      styles={bandStyles}
      cssId={bandCssId}
      cssClasses={isArticleSurface ? undefined : bandCssClasses}
      class={isArticleSurface ? 'w-full py-0' : 'w-full py-6 sm:py-8 lg:py-10'}
    >
      {rowContent}
    </LayoutNodeShell>
  );

  if (isArticleSurface) {
    const surfaceClasses = normalizeCssClasses(bandCssClasses) || 'light blog-article-surface';
    return (
      <section
        key={band.id}
        class={`w-full ${surfaceClasses} ${hide(band.hide_on)}`}
        style={surfaceBgColor ? { backgroundColor: surfaceBgColor } : undefined}
      >
        <div class="blog-article-surface-inner blog-article-steps-box">{inner}</div>
      </section>
    );
  }

  if (isFull) {
    // Inner Full bands sit inside a boxed theme column; break out to the viewport.
    // Both physical margins keep LTR and RTL geometry identical.
    const bleed =
      opts?.isInnerBand === true
        ? ({
            width: '100vw',
            marginLeft: 'calc(50% - 50vw)',
            marginRight: 'calc(50% - 50vw)',
          } as const)
        : undefined;
    return (
      <section key={band.id} class={`w-full ${hide(band.hide_on)}`} style={bleed}>
        {inner}
      </section>
    );
  }

  return (
    <section key={band.id} class={`mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 ${hide(band.hide_on)}`}>
      {inner}
    </section>
  );
}

export const HomepageSectionsRenderer = component$<HomepageSectionsRendererProps>((props) => {
  const allowDefaults = props.allowDefaultSections !== false;
  const layoutAware = props.layoutAware === true;
  const device = useLayoutDevice();
  const rawList =
    props.sections && props.sections.length > 0
      ? props.sections
      : allowDefaults
        ? defaultHomepageSections()
        : [];
  const list = filterPageSectionsForDevice(rawList as PageSectionNode[], device);
  const orgName = publicSiteName(props.branding);
  const orgDescription =
    props.branding?.site_description?.trim() || 'Web, Android & iOS development agency.';

  return (
    <>
      {list.map((node) => {
        if (layoutAware && isPageLayoutBand(node as PageSectionNode)) {
          return renderLayoutBand(node as PageLayoutBand, props);
        }
        const section = node as HomepageSectionInstance;
        return renderBlock(section, props);
      })}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLdScript({
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: orgName,
          url: getPublicSiteBaseUrl(),
          description: orgDescription,
        })}
      />
    </>
  );
});