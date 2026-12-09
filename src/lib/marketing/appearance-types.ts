import type { BuilderStyles } from './builder-styles';
import type { BuilderNodeAttrs } from './builder-node-attrs';

export type HomepageLayoutWidth = 'boxed' | 'full';

/** Advanced → Responsive: hide on device (omit from HTML; not CSS-only). */
export type DeviceHideOn = {
  mobile?: boolean;
  tablet?: boolean;
  desktop?: boolean;
};

export type HomepageSectionType =
  | 'hero'
  | 'services_teaser'
  | 'case_studies'
  | 'testimonials'
  | 'tech_stack'
  | 'blog_preview'
  | 'cta'
  | 'form';

export type HomepageSectionInstance = {
  id: string;
  type: HomepageSectionType | string;
  enabled?: boolean;
  layout_width?: HomepageLayoutWidth;
  /** When true for a breakpoint, section is not rendered for that device. */
  hide_on?: DeviceHideOn;
  /** Presentation overrides (not translatable). */
  styles?: BuilderStyles;
  settings?: Record<string, unknown>;
};

/** CMS Pages / Appearance homepage layout: band → row → columns → leaf blocks. */
export type LayoutBreakpoint = 'mobile' | 'tablet' | 'desktop';

export type ColumnSpans = {
  mobile: number;
  tablet: number;
  desktop: number;
};

export type PageLayoutStackBelow = 'none' | 'tablet' | 'desktop';

export type PageLayoutBlock = BuilderNodeAttrs & {
  id: string;
  kind?: 'widget' | 'kit' | 'global' | 'inner';
  type: HomepageSectionType | string;
  global_id?: number;
  enabled?: boolean;
  /** When true for a breakpoint, node is not rendered for that device. */
  hide_on?: DeviceHideOn;
  /** Presentation overrides (not translatable). */
  styles?: BuilderStyles;
  settings?: Record<string, unknown>;
  /** Inner band only: nested rows (one extra nest). */
  rows?: PageLayoutRow[];
  /** Inner band only: boxed vs full (copied from the source page band). */
  layout_width?: HomepageLayoutWidth;
};

export type ColumnFlexJustify = 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';

export type ColumnFlexAlign = 'start' | 'center' | 'end' | 'stretch';

/** Flexbox layout for a column's blocks; absent = legacy vertical stack. */
export type ColumnFlex = {
  direction: 'row' | 'column';
  justify: ColumnFlexJustify;
  align: ColumnFlexAlign;
  wrap: boolean;
  /** Tailwind spacing scale (0–16), 1 = 0.25rem. */
  gap: number;
};

export type PageLayoutColumn = BuilderNodeAttrs & {
  id: string;
  span: ColumnSpans;
  flex?: ColumnFlex;
  hide_on?: DeviceHideOn;
  /** Container chrome (width, padding, border, …). */
  styles?: BuilderStyles;
  settings?: Record<string, unknown>;
  blocks: PageLayoutBlock[];
};

export type PageLayoutRow = BuilderNodeAttrs & {
  id: string;
  stack_below?: PageLayoutStackBelow;
  gap?: number;
  direction?: 'row' | 'column';
  justify?: 'start' | 'center' | 'end' | 'between';
  align?: 'start' | 'center' | 'end' | 'stretch';
  wrap?: boolean;
  hide_on?: DeviceHideOn;
  /** Container chrome (width, padding, border, …). */
  styles?: BuilderStyles;
  settings?: Record<string, unknown>;
  columns: PageLayoutColumn[];
};

export type PageLayoutBand = BuilderNodeAttrs & {
  id: string;
  type: 'layout';
  enabled?: boolean;
  layout_width?: HomepageLayoutWidth;
  hide_on?: DeviceHideOn;
  /** Container chrome (width, padding, border, …). */
  styles?: BuilderStyles;
  settings?: Record<string, unknown>;
  rows: PageLayoutRow[];
};

/** Pages admin / API may still hold legacy flat sections until normalize wraps them. */
export type PageSectionNode = PageLayoutBand | HomepageSectionInstance;

export const FULL_COLUMN_SPANS: ColumnSpans = { mobile: 12, tablet: 12, desktop: 12 };

/** Header / footer appearance builder document (page-layout tree). */
export type ChromeBuilderDocument = {
  sections: PageSectionNode[];
};

/** @deprecated Alias for ChromeBuilderDocument */
export type FooterBuilderDocument = ChromeBuilderDocument;

export type FooterPublicPayload = ChromeBuilderDocument;
export type HeaderPublicPayload = ChromeBuilderDocument;

export type AppearanceSettingFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'boolean'
  | 'media'
  | 'json'
  | 'floating_icons'
  | 'color'
  | 'form'
  | 'select'
  | 'url'
  | 'link'
  | 'video'
  | 'richtext'
  | 'repeater'
  | 'icon'
  | 'page'
  | 'menu'
  | 'category_multi'
  | 'loop_item'
  | 'responsive_columns';

export type AppearanceSettingField = {
  key: string;
  type: AppearanceSettingFieldType;
  label: string;
  accept?: string;
  min?: number;
  max?: number;
  /** Number / boolean fields: value used when the setting is unset (instances saved before the field existed). */
  default?: number | boolean;
  /** Number fields: render a range slider with the value beside it. */
  slider?: boolean;
  /** Inspector section id; when any field has one, the Content tab renders collapsible sections. */
  group?: string;
  /** Key of a boolean setting that must be on for this field to be shown. */
  show_if?: string;
  /** Key of a boolean setting that hides this field while on (e.g. manual items under a dynamic toggle). */
  hide_if?: string;
  /** When true, edited per language tab into settings.translations.{locale}. */
  translatable?: boolean;
  /** Repeater rows render as click-to-expand sections, closed until opened. */
  accordion?: boolean;
  /** Item field whose value titles an accordion row. */
  item_label_key?: string;
  options?: Array<{ value: string; label: string }>;
  item_fields?: AppearanceSettingField[];
};

/** Floating ornament icons around the hero media (admin stores media_id; public gets url). */
export type HeroFloatingIconMotion = 'rotate' | 'diagonal' | 'bounce';

export type HeroFloatingIcon = {
  id: string;
  enabled?: boolean;
  media_id?: number | null;
  /** Present on public shell after resolve. */
  url?: string;
  alt?: string | null;
  motion?: HeroFloatingIconMotion | string;
  /** Percent of hero media box (−20…120; &lt;0 / &gt;100 hangs outside edges). */
  x?: number;
  y?: number;
  size?: number;
};

export type AppearanceRegistryEntry = {
  type: string;
  kind?: 'widget' | 'kit';
  label: string;
  category?: string;
  default_settings?: Record<string, unknown>;
  settings_fields?: AppearanceSettingField[];
};

export const DEFAULT_HOMEPAGE_SECTION_ORDER: HomepageSectionType[] = [
  'hero',
  'services_teaser',
  'testimonials',
  'tech_stack',
  'blog_preview',
  'cta',
];

export function defaultHomepageSections(): HomepageSectionInstance[] {
  return DEFAULT_HOMEPAGE_SECTION_ORDER.map((type) => ({
    id: `sec_${type}`,
    type,
    enabled: true,
    layout_width: type === 'hero' ? 'full' : 'boxed',
    settings: {},
  }));
}
