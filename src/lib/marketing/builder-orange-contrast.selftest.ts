/**
 * Orange contrast guard (run: npx --yes tsx src/lib/marketing/builder-orange-contrast.selftest.ts).
 */
import {
  TEXT_ON_ORANGE,
  bestTextOn,
  builderStyleCssVars,
  contrastRatio,
  guardOrangeInCustomCss,
  isOrange,
  orangeSafeText,
  scopedCustomCss,
} from './builder-styles';
import { builderDarkStyleCss } from './builder-dark-styles';

function assert(cond: unknown, message: string): void {
  if (!cond) throw new Error(message);
}

function approx(actual: number | null, expected: number, tol = 0.05): boolean {
  return actual !== null && Math.abs(actual - expected) <= tol;
}

assert(isOrange('#f59e0b'), 'brand amber is orange');
assert(isOrange('#ea580c'), 'hover orange is orange');
assert(!isOrange('#0389a1'), 'teal primary is not orange');
assert(!isOrange('#e0f2fe'), 'sky tint is not orange');

assert(approx(contrastRatio('#ffffff', '#f59e0b'), 2.15), 'white on amber ≈ 2.15:1');
assert(approx(contrastRatio(TEXT_ON_ORANGE, '#f59e0b'), 8.26), 'near-black on amber ≈ 8.26:1');
assert(approx(contrastRatio('#ffffff', '#a06706'), 4.73), 'white on hero hover amber still AA');
assert(approx(contrastRatio(TEXT_ON_ORANGE, '#ea580c'), 4.98), 'near-black on directions hover');

assert(orangeSafeText('#f59e0b', '#ffffff') === TEXT_ON_ORANGE, 'white on amber → near-black');
assert(orangeSafeText('#f59e0b', '#cbd5e1') === TEXT_ON_ORANGE, 'slate on amber → near-black');
assert(orangeSafeText('#f59e0b', '#03032d') === null, 'navy on amber already AA');
assert(orangeSafeText('#a06706', '#ffffff') === null, 'white on dark amber already AA');
assert(orangeSafeText('#0389a1', '#ffffff') === null, 'non-orange backgrounds untouched');
assert(bestTextOn('#f59e0b') === TEXT_ON_ORANGE, 'best text on amber is near-black');

const hero = builderStyleCssVars({
  desktop: { btn_primary_bg: '#f59e0b', btn_primary_color: '#ffffff', btn_primary_hover_bg: '#a06706' },
});
assert(hero['--s-btn-primary-color'] === TEXT_ON_ORANGE, 'hero resting label rewritten');
assert(hero['--s-btn-primary-color-lg'] === TEXT_ON_ORANGE, 'hero desktop label rewritten');
assert(
  hero['--s-btn-primary-hover-color'] === '#ffffff' || hero['--s-btn-primary-hover-color'] === undefined,
  'hero hover keeps a passing light label (explicit white or inherit)',
);
// Hover bg is orange and no saved hover colour → guard emits bestTextOn (#ffffff wins on #a06706).
assert(hero['--s-btn-primary-hover-color'] === '#ffffff', 'hero hover colour set to winning white');

const cardHover = builderStyleCssVars({
  desktop: { btn_card_hover_bg: '#f59e0b' },
});
assert(cardHover['--s-btn-card-hover-color'] === TEXT_ON_ORANGE, 'missing card hover colour filled');

const cta = builderStyleCssVars({
  desktop: { card_bg: '#f59e0b', title_color: '#03032d', btn_primary_bg: '#03032d', btn_primary_color: '#ffffff' },
});
assert(cta['--s-title-color'] === '#03032d', 'CTA title already dark — kept');
assert(cta['--s-subtitle-color'] === TEXT_ON_ORANGE, 'CTA subtitle injected for orange card');
assert(cta['--s-btn-primary-color'] === '#ffffff', 'navy CTA button keeps white label');

const directions = builderStyleCssVars({
  mobile: {
    btn_primary_bg: '#f59e0b',
    btn_primary_color: '#ffffff',
    btn_primary_hover_bg: '#ea580c',
    btn_primary_hover_color: '#ffffff',
  },
});
assert(directions['--s-btn-primary-color'] === TEXT_ON_ORANGE, 'directions resting fixed');
assert(directions['--s-btn-primary-hover-color'] === TEXT_ON_ORANGE, 'directions hover fixed');

const darkCss = builderDarkStyleCss('b-sec_testimonials', {
  dark: { nav_bg: '#f59e0b', nav_color: '#cbd5e1' },
});
assert(!!darkCss && darkCss.includes(`--s-nav-color:${TEXT_ON_ORANGE}!important`), 'dark nav label rewritten');

const iconCss = guardOrangeInCustomCss(
  '#b-widget_contact_address_icon .aw-c{color:#fff;background:linear-gradient(135deg,#f59e0b,#ea580c)}',
);
assert(iconCss.includes(`color:${TEXT_ON_ORANGE}`), 'custom CSS icon colour rewritten');
assert(iconCss.includes('linear-gradient(135deg,#f59e0b,#ea580c)'), 'custom CSS gradient kept');

const scoped = scopedCustomCss('widget_contact_address_icon', {
  desktop: {
    custom_css: 'selector .aw-c{color:#fff;background:linear-gradient(135deg,#f59e0b,#ea580c)}',
  },
});
assert(!!scoped && scoped.includes(`color:${TEXT_ON_ORANGE}`), 'scoped custom CSS runs the guard');

console.log('builder-orange-contrast selftest: ok');
