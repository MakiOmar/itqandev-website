/**
 * Fails the build if the public marketing stylesheet exceeds the budget.
 * Run after `npm run build.client` (or any vite client build that emits dist/assets/*-site.css).
 *
 * Budget = measured post-scan-lock size (136_884) + ~15%.
 */
import fs from 'fs';
import path from 'path';

const DIST_ASSETS = path.resolve('dist/assets');
/** Bytes; 136884 * 1.15 ≈ 157417, rounded up. */
const PUBLIC_SITE_CSS_MAX_BYTES = 160_000;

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

  process.exit(failed ? 1 : 0);
}

main();
