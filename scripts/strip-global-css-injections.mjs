/**
 * Qwik's client build registers every CSS asset as a global SSR injection, so
 * `admin.css?url` / `site.css?url` / Pickr theme CSS would ship on every page.
 * Layouts already link site/admin via DocumentHead; Pickr loads its theme on first open.
 * Keep only incidental component sheets (e.g. *-style.css) in manifest.injections.
 *
 * Also rewrites the temp manifest under os.tmpdir() that the SSR/preview build embeds
 * (`vite-plugin-qwik-q-manifest.json`). Dist alone is not enough.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';

function collectManifestPaths() {
  const paths = [path.resolve('dist/q-manifest.json')];
  try {
    for (const name of fs.readdirSync(os.tmpdir())) {
      if (name.startsWith('vite-plugin-qwik-q-manifest') && name.endsWith('.json')) {
        paths.push(path.join(os.tmpdir(), name));
      }
    }
  } catch {
    // tmpdir unreadable — dist strip still required
  }
  return paths;
}

/** @param {string | undefined} href */
function isLayoutOrLazyCss(href) {
  if (!href) return false;
  const file = href.split('/').pop() || href;
  return (
    file.endsWith('-admin.css') ||
    file.endsWith('-site.css') ||
    file.includes('monolith.min.css') ||
    /pickr/i.test(file)
  );
}

/** @param {unknown} injection */
function shouldStripInjection(injection) {
  if (!injection || typeof injection !== 'object') return false;
  const attrs = /** @type {{ attributes?: Record<string, string> }} */ (injection).attributes;
  if (!attrs) return false;
  return isLayoutOrLazyCss(attrs.href) || isLayoutOrLazyCss(attrs['data-src']);
}

/** @param {string} filePath */
function stripFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return { path: filePath, removed: 0, kept: 0, missing: true };
  }
  const manifest = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const before = Array.isArray(manifest.injections) ? manifest.injections : [];
  const after = before.filter((item) => !shouldStripInjection(item));
  const removed = before.length - after.length;
  if (removed > 0) {
    manifest.injections = after;
    fs.writeFileSync(filePath, JSON.stringify(manifest));
  }
  return { path: filePath, removed, kept: after.length, missing: false };
}

function main() {
  const distManifest = path.resolve('dist/q-manifest.json');
  const paths = collectManifestPaths();
  let distOk = false;
  for (const filePath of paths) {
    const result = stripFile(filePath);
    const isDist = path.resolve(filePath) === distManifest;
    if (result.missing) {
      if (isDist) {
        console.error(`strip-global-css-injections: missing ${filePath} (run vite build first)`);
        process.exit(1);
      }
      continue;
    }
    if (isDist) distOk = true;
    if (result.removed === 0) {
      console.log(`strip-global-css-injections: ${filePath} already clean (kept ${result.kept})`);
    } else {
      console.log(
        `strip-global-css-injections: ${filePath} removed ${result.removed}; kept ${result.kept}`,
      );
    }
  }
  if (!distOk) {
    console.error('strip-global-css-injections: dist/q-manifest.json not updated');
    process.exit(1);
  }
}

main();
