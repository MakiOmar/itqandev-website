/**
 * Soft warning when a meta title already ends with the site name and the title
 * template will append `{site}` again.
 */
export function metaTitleDoublesSiteBrand(
  metaTitle: string,
  siteName: string,
  titleTemplate: string | null | undefined,
): boolean {
  const title = metaTitle.trim();
  const site = siteName.trim();
  if (!title || !site) {
    return false;
  }
  const template = (titleTemplate && titleTemplate.trim()) || '{title} | {site}';
  if (!template.includes('{site}')) {
    return false;
  }
  const normalizedTitle = title.replace(/[\s|–—\-·•]+$/u, '').trim().toLowerCase();
  const normalizedSite = site.toLowerCase();
  return (
    normalizedTitle === normalizedSite ||
    normalizedTitle.endsWith(` ${normalizedSite}`) ||
    normalizedTitle.endsWith(`| ${normalizedSite}`) ||
    normalizedTitle.endsWith(`- ${normalizedSite}`)
  );
}
