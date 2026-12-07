/**
 * Fails the build if the public marketing stylesheet exceeds the budget, or if
 * Qwik still globally injects admin/site/Pickr CSS (run strip-global-css-injections first).
 * Run after `npm run build.client` (or any vite client build that emits dist/assets/*-site.css).
 *
 * Budget = measured post-scan-lock size (136_884) + ~15%.
 */
import fs from 'fs';
import path from 'path';

const DIST_ASSETS = path.resolve('dist/assets');
const MANIFEST_PATH = path.resolve('dist/q-manifest.json');
/** Bytes; 136884 * 1.15 ≈ 157417, rounded up. */
const PUBLIC_SITE_CSS_MAX_BYTES = 160_000;

/** @param {string | undefined} href */
function isForbiddenGlobalCss(href) {
  if (!href) return false;
  const file = href.split('/').pop() || href;
  return (
    file.endsWith('-admin.css') ||
    file.endsWith('-site.css') ||
    file.includes('monolith.min.css') ||
    /pickr/i.test(file)
  );
}

function main() {
  if (!fs.existsSync(DIST_ASSETS)) {
    console.error(`check-public-css-budget: missing ${DIST_ASSETS} (run build.client first)`);
    process.exit(1);
  }

  const sites = fs
    .readdirSync(DIST_ASSETS)
    .filter((name) => name.endsWith('-site.css'))
    .map((name) => {
      const full = path.join(DIST_ASSETS, name);
      return { name, size: fs.statSync(full).size };
    });

  if (sites.length === 0) {
    console.error('check-public-css-budget: no *-site.css in dist/assets');
    process.exit(1);
  }

  let failed = false;
  for (const file of sites) {
    const ok = file.size <= PUBLIC_SITE_CSS_MAX_BYTES;
    console.log(
      `check-public-css-budget: ${file.name} ${file.size} bytes (max ${PUBLIC_SITE_CSS_MAX_BYTES}) ${ok ? 'OK' : 'FAIL'}`,
    );
    if (!ok) failed = true;
  }

  if (!fs.existsSync(MANIFEST_PATH)) {
    console.error(`check-public-css-budget: missing ${MANIFEST_PATH}`);
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const injections = Array.isArray(manifest.injections) ? manifest.injections : [];
  const leaked = injections.filter((item) => {
    const attrs = item?.attributes;
    return isForbiddenGlobalCss(attrs?.href) || isForbiddenGlobalCss(attrs?.['data-src']);
  });
  if (leaked.length) {
    console.error(
      `check-public-css-budget: q-manifest still globally injects layout/lazy CSS (${leaked.length}); run strip-global-css-injections.mjs`,
    );
    failed = true;
  } else {
    console.log('check-public-css-budget: q-manifest injections OK (no admin/site/Pickr globals)');
  }

  process.exit(failed ? 1 : 0);
}

main();
