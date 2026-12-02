/**
 * Assert SSR HTTP status for blog posts (en and ar).
 *
 *   node scripts/check-blog-http-status.mjs --base http://127.0.0.1:5173 --valid my-post --gone deleted-post
 *
 * Uses HEAD, same as `curl -I`. Trailing slashes match the public routes.
 * Exit 0 only when every case matches: valid 200, unknown 404, tombstone 410.
 */
const args = process.argv.slice(2);

function flag(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : '';
}

const base = (flag('--base') || 'http://127.0.0.1:5173').replace(/\/$/, '');
const valid = flag('--valid');
const gone = flag('--gone');
const unknown = flag('--unknown') || 'zz-not-a-real-post-123';

if (!valid || !gone) {
  console.error('Required: --valid <published-slug> --gone <tombstoned-slug>');
  process.exit(1);
}

const cases = [];
for (const lang of ['en', 'ar']) {
  cases.push([`${base}/${lang}/blog/${valid}/`, 200]);
  cases.push([`${base}/${lang}/blog/${unknown}/`, 404]);
  cases.push([`${base}/${lang}/blog/${gone}/`, 410]);
}

let failed = 0;
for (const [url, expect] of cases) {
  const res = await fetch(url, { method: 'HEAD', redirect: 'manual' });
  const ok = res.status === expect;
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok' : 'FAIL'} ${res.status} (expected ${expect}) ${url}`);
}

if (failed > 0) {
  console.error(`${failed} check(s) failed`);
  process.exit(1);
}
