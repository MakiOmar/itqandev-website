/**
 * This is the base config for vite.
 * When building, the adapter config is used which loads this file and extends it.
 */
import { defineConfig, loadEnv, type Plugin, type UserConfig } from "vite";
import { qwikVite } from "@builder.io/qwik/optimizer";
import { qwikCity } from "@builder.io/qwik-city/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import pkg from "./package.json";
import { itqandevAddons } from "./scripts/vite-addons-plugin.mjs";

const addonsPlugin = itqandevAddons({ root: process.cwd() });

type ManifestInjection = { attributes?: Record<string, string> };
type QwikManifest = { injections?: ManifestInjection[] };

/** Set inside defineConfig when this Vite process is a production client build. */
let isClientBuildActive = false;

function isLayoutOrLazyCssHref(href: string | undefined): boolean {
  if (!href) return false;
  const file = href.split("/").pop() || href;
  return (
    file.endsWith("-admin.css") ||
    file.endsWith("-site.css") ||
    file.includes("monolith.min.css") ||
    /pickr/i.test(file)
  );
}

function stripManifestInjections(manifest: QwikManifest): number {
  const before = Array.isArray(manifest.injections) ? manifest.injections : [];
  const after = before.filter((item) => {
    const attrs = item?.attributes;
    return !(
      isLayoutOrLazyCssHref(attrs?.href) || isLayoutOrLazyCssHref(attrs?.["data-src"])
    );
  });
  const removed = before.length - after.length;
  if (removed > 0) {
    manifest.injections = after;
  }
  return removed;
}

function stripManifestFile(filePath: string): number {
  if (!fs.existsSync(filePath)) return 0;
  const manifest = JSON.parse(fs.readFileSync(filePath, "utf8")) as QwikManifest;
  const removed = stripManifestInjections(manifest);
  if (removed > 0) {
    fs.writeFileSync(filePath, JSON.stringify(manifest));
  }
  return removed;
}

/**
 * Qwik injects every CSS asset globally and copies that list into a temp manifest the SSR
 * build embeds. Strip layout/lazy sheets from both dist and the temp file so DocumentHead
 * (site/admin) and on-demand Pickr CSS own those loads. See strip-global-css-injections.mjs.
 */
function stripGlobalCssInjectionsPlugin(): Plugin {
  return {
    name: "credocode-strip-global-css-injections",
    apply: "build",
    enforce: "post",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        if (!isClientBuildActive) return;
        const asset = bundle["q-manifest.json"];
        if (!asset || asset.type !== "asset") return;
        const source =
          typeof asset.source === "string"
            ? asset.source
            : Buffer.isBuffer(asset.source)
              ? asset.source.toString("utf8")
              : null;
        if (!source) return;
        const manifest = JSON.parse(source) as QwikManifest;
        if (stripManifestInjections(manifest) > 0) {
          asset.source = JSON.stringify(manifest);
        }
      },
    },
    closeBundle: {
      order: "post",
      sequential: true,
      handler() {
        if (!isClientBuildActive) return;
        stripManifestFile(path.resolve("dist/q-manifest.json"));
        // SSR/preview embeds this temp copy (package name as scope), not dist/.
        for (const name of fs.readdirSync(os.tmpdir())) {
          if (name.startsWith("vite-plugin-qwik-q-manifest") && name.endsWith(".json")) {
            stripManifestFile(path.join(os.tmpdir(), name));
          }
        }
      },
    },
  };
}

const VITE_CLIENT_TAG = '<script type="module" src="/@vite/client"></script>';

/**
 * Qwik City dispatches `qcinit` (SPA bootstrap) before Vite's client script runs in dev SSR HTML.
 * Moving `@vite/client` into `<head>` avoids "spaInit_event failed to load" on first paint.
 */
function moveViteClientToHead(html: string): string {
  if (!html.includes(VITE_CLIENT_TAG)) {
    return html;
  }
  const headEnd = html.indexOf("</head>");
  const firstViteIdx = html.indexOf(VITE_CLIENT_TAG);
  const viteAlreadyInHead = headEnd >= 0 && firstViteIdx >= 0 && firstViteIdx < headEnd;
  const without = html.replaceAll(VITE_CLIENT_TAG, "");
  if (viteAlreadyInHead) {
    return without;
  }
  return without.replace("<head>", `<head>\n    ${VITE_CLIENT_TAG}`);
}

function viteClientFirstPlugin(): Plugin {
  return {
    name: "credocode-vite-client-first",
    apply: "serve",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        return moveViteClientToHead(html);
      },
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const accept = req.headers.accept ?? "";
        if (!accept.includes("text/html")) {
          next();
          return;
        }

        const chunks: Buffer[] = [];
        const originalEnd = res.end.bind(res);

        res.end = ((chunk?: unknown, encoding?: unknown, cb?: unknown) => {
          if (chunk) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          }

          const contentType = res.getHeader("content-type");
          if (
            typeof contentType === "string" &&
            contentType.includes("text/html") &&
            chunks.length > 0
          ) {
            const html = moveViteClientToHead(Buffer.concat(chunks).toString("utf8"));
            res.setHeader("content-length", Buffer.byteLength(html));
            return originalEnd(html, encoding as BufferEncoding, cb as (() => void) | undefined);
          }

          return originalEnd(chunk, encoding as BufferEncoding, cb as (() => void) | undefined);
        }) as typeof res.end;

        next();
      });
    },
  };
}

type PkgDep = Record<string, string>;
const { dependencies = {}, devDependencies = {} } = pkg as any as {
  dependencies: PkgDep;
  devDependencies: PkgDep;
  [key: string]: unknown;
};
errorOnDuplicatesPkgDeps(devDependencies, dependencies);

/**
 * Rollup manual chunk names for node_modules (client build only).
 * Keeps TinyMCE (~1.4MB) off the default route chunks.
 */
function manualVendorChunk(id: string): string | undefined {
  if (!id.includes("node_modules")) {
    return undefined;
  }
  // Addon packages split per Qwik symbol; the shared vendor chunk is on every public page.
  const normalizedId = id.replace(/\\/g, "/");
  if (addonsPlugin.addonPackages.some((name) => normalizedId.includes(`/node_modules/${name}/`))) {
    return undefined;
  }
  if (id.includes("tinymce")) {
    return "tinymce";
  }
  if (id.includes("sweetalert2")) {
    return "sweetalert2";
  }
  // Admin colour picker: loaded on first open only, never with the public vendor chunk.
  if (id.includes("@simonwep/pickr")) {
    return "pickr";
  }
  if (id.includes("@qwik-ui")) {
    return "qwik-ui";
  }
  if (id.includes("qwik-speak")) {
    return "qwik-speak";
  }
  if (id.includes("@qwikest/icons")) {
    return "icons";
  }
  if (id.includes("zod")) {
    return "zod";
  }
  if (id.includes("@builder.io/qwik-city")) {
    return "qwik-city";
  }
  if (id.includes("@builder.io/qwik")) {
    return "qwik-core";
  }
  // Admin icon picker `?url` stubs: keep with the picker chunk, not the shared public vendor chunk.
  if (id.includes("@iconify-json")) {
    return undefined;
  }
  return "vendor";
}

/**
 * Note that Vite normally starts from `index.html` but the qwikCity plugin makes start at `src/entry.ssr.tsx` instead.
 */
export default defineConfig(({ command, mode, isSsrBuild }): UserConfig => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiProxyTarget = (env.VITE_API_PROXY_TARGET || "http://127.0.0.1:8000").replace(
    /\/$/,
    "",
  );
  /** Shared proxy for dev server and preview — browser /api and /storage → Laravel. */
  const laravelDevProxy = {
    "/api": {
      target: apiProxyTarget,
      changeOrigin: true,
      secure: false,
    },
    "/sanctum": {
      target: apiProxyTarget,
      changeOrigin: true,
      secure: false,
    },
    "/storage": {
      target: apiProxyTarget,
      changeOrigin: true,
      secure: false,
    },
  };
  // Client-only production build. Adapter server builds use `-c adapters/.../vite.config.ts`
  // with `build.ssr: true` but do not pass `--ssr` on argv — detect both paths.
  const isAdapterServerBuild = process.argv.some((arg) => {
    const normalized = arg.replace(/\\/g, "/");
    return normalized.includes("adapters/") && normalized.includes("vite.config");
  });
  // Client bundle (production deploy or local `--mode preview`); not SSR / adapter server builds.
  const isClientBuild =
    command === "build" &&
    !isSsrBuild &&
    !isAdapterServerBuild;
  isClientBuildActive = isClientBuild;
  const isDevServer = command === "serve";

  return {
    resolve: {
      dedupe: ["@builder.io/qwik", "@builder.io/qwik-city"],
    },
    plugins: [
      addonsPlugin,
      qwikCity(),
      qwikVite({
        // Dev-only: skip Qwik City SPA bootstrap chunk (spaInit) — avoids flaky dynamic import on Windows/Vite 7.
        // Production keeps default client navigation.
        experimental: isDevServer ? ["noSPA"] : undefined,
      }),
      stripGlobalCssInjectionsPlugin(),
      viteClientFirstPlugin(),
      tsconfigPaths({ root: "." }),
    ],
    // Optimize CSS - Static generation with Vite + Tailwind v4
    css: {
      devSourcemap: false,
      // PostCSS processes Tailwind through @tailwindcss/postcss
      // Vite then minifies and optimizes the output
      postcss: './postcss.config.js',
    },
    // This tells Vite which dependencies to pre-build in dev mode.
    optimizeDeps: {
      // Qwik plugin owns these — prebundling twice causes duplicate @builder__io_qwik.js hashes in dev.
      exclude: ["@builder.io/qwik", "@builder.io/qwik-city"],
    },
    build: {
      // CSS is statically generated at build time by Tailwind v4 + PostCSS
      // Vite then minifies and optimizes it
      cssCodeSplit: true, // Split CSS for better caching
      // cssMinify: 'lightningcss', // Requires @lightningcss/cli - using default esbuild for now
      minify: 'esbuild',
      // Only apply manual chunks for client builds, not SSR/preview
      // Adapter server builds use multiple rollup inputs — omit manualChunks (not inlineDynamicImports).
      rollupOptions: isClientBuild
        ? {
            output: {
              manualChunks: manualVendorChunk,
            },
          }
        : isAdapterServerBuild
          ? {}
          : {
              output: {
                inlineDynamicImports: true,
              },
            },
      // TinyMCE (~1.3MB) is a single lazy chunk (q-*); only fetched when rich-text editor mounts.
      chunkSizeWarningLimit: 1400,
    },

    /**
     * This is an advanced setting. It improves the bundling of your server code. To use it, make sure you understand when your consumed packages are dependencies or dev dependencies. (otherwise things will break in production)
     */
    // ssr:
    //   command === "build" && mode === "production"
    //     ? {
    //         // All dev dependencies should be bundled in the server build
    //         noExternal: Object.keys(devDependencies),
    //         // Anything marked as a dependency will not be bundled
    //         // These should only be production binary deps (including deps of deps), CLI deps, and their module graph
    //         // If a dep-of-dep needs to be external, add it here
    //         // For example, if something uses `bcrypt` but you don't have it as a dep, you can write
    //         // external: [...Object.keys(dependencies), 'bcrypt']
    //         external: Object.keys(dependencies),
    //       }
    //     : undefined,

    server: {
      /** Bind beyond loopback so a hosts-file vhost (e.g. itqandev.com → 127.0.0.1) can open :5173. */
      host: true,
      headers: {
        // Don't cache the server response in dev mode
        "Cache-Control": "public, max-age=0",
      },
      /**
       * Proxy /api, /sanctum, and /storage to Laravel during dev when VITE_API_BASE_URL=/api.
       */
      proxy: laravelDevProxy,
    },
    preview: {
      headers: {
        // Long-lived caching for fingerprinted static assets in preview.
        // Route handlers can still override this for HTML/doc responses.
        "Cache-Control": "public, max-age=31536000, immutable",
      },
      /** Same as dev — preview (:4173) has no Laravel static files without this. */
      proxy: laravelDevProxy,
    },
  };
});

// *** utils ***

/**
 * Function to identify duplicate dependencies and throw an error
 * @param {Object} devDependencies - List of development dependencies
 * @param {Object} dependencies - List of production dependencies
 */
function errorOnDuplicatesPkgDeps(
  devDependencies: PkgDep,
  dependencies: PkgDep,
) {
  let msg = "";
  // Create an array 'duplicateDeps' by filtering devDependencies.
  // If a dependency also exists in dependencies, it is considered a duplicate.
  const duplicateDeps = Object.keys(devDependencies).filter(
    (dep) => dependencies[dep],
  );

  // include any known qwik core packages (but allow UI packages in dependencies)
  const qwikCorePkg = Object.keys(dependencies).filter((value) =>
    /^@builder\.io\/(qwik|qwik-city)$/.test(value),
  );

  // any errors for missing "qwik-city-plan"
  // [PLUGIN_ERROR]: Invalid module "@qwik-city-plan" is not a valid package
  // Note: UI packages like @qwik-ui/* and qwik-speak are allowed in dependencies
  msg = `Move qwik core packages ${qwikCorePkg.join(", ")} to devDependencies`;

  if (qwikCorePkg.length > 0) {
    throw new Error(msg);
  }

  // Format the error message with the duplicates list.
  // The `join` function is used to represent the elements of the 'duplicateDeps' array as a comma-separated string.
  msg = `
    Warning: The dependency "${duplicateDeps.join(", ")}" is listed in both "devDependencies" and "dependencies".
    Please move the duplicated dependencies to "devDependencies" only and remove it from "dependencies"
  `;

  // Throw an error with the constructed message.
  if (duplicateDeps.length > 0) {
    throw new Error(msg);
  }
}
