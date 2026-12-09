/**
 * Persistent builder history (list + restore) for pages, blog posts, and chrome layouts.
 */
import { getApiClient } from '~/lib/api/client';
import { API_ENDPOINTS } from '~/lib/api/endpoints';
import type { PageSectionNode } from '~/lib/marketing/appearance-types';
import { ensurePageLayoutBands } from './page-layout';

export type BuilderRevisionRow = {
  id: number;
  created_at: string | null;
  created_by: number | null;
};

export type BuilderRevisionTarget =
  | { kind: 'page'; id: number }
  | { kind: 'blog_post'; id: number }
  | {
      kind: 'chrome';
      chromeKind: 'headers' | 'footers' | 'bodies' | 'singles' | 'archives' | 'loop-items' | 'overlays';
      id: number;
    };

type ChromeApiKind = Extract<BuilderRevisionTarget, { kind: 'chrome' }>['chromeKind'];

const CHROME_KIND_PATH: Record<string, ChromeApiKind> = {
  header: 'headers',
  footer: 'footers',
  body: 'bodies',
  single: 'singles',
  archive: 'archives',
  loop_item: 'loop-items',
  overlay: 'overlays',
};

export function revisionTargetFromBuilder(
  exportBuilderKind: string | undefined,
  recordId: number | undefined,
): BuilderRevisionTarget | null {
  if (!recordId || !Number.isInteger(recordId) || recordId < 1) {
    return null;
  }
  const kind = exportBuilderKind || 'page';
  if (kind === 'page') {
    return { kind: 'page', id: recordId };
  }
  if (kind === 'blog_post') {
    return { kind: 'blog_post', id: recordId };
  }
  if (kind === 'homepage') {
    return null;
  }
  const chromeKind = CHROME_KIND_PATH[kind];
  if (!chromeKind) {
    return null;
  }
  return { kind: 'chrome', chromeKind, id: recordId };
}

function unwrapList(payload: unknown): BuilderRevisionRow[] {
  const body = payload as { data?: unknown; success?: boolean };
  const rows = Array.isArray(body?.data) ? body.data : Array.isArray(payload) ? payload : [];
  return rows
    .map((row) => {
      const r = row as Record<string, unknown>;
      const id = Number(r.id);
      if (!Number.isInteger(id) || id < 1) {
        return null;
      }
      return {
        id,
        created_at: typeof r.created_at === 'string' ? r.created_at : null,
        created_by: r.created_by == null ? null : Number(r.created_by),
      } satisfies BuilderRevisionRow;
    })
    .filter((row): row is BuilderRevisionRow => row !== null);
}

export async function listBuilderRevisionsFromBrowser(
  target: BuilderRevisionTarget,
): Promise<{ success: boolean; data?: BuilderRevisionRow[]; error?: string }> {
  try {
    const api = getApiClient(null);
    const path =
      target.kind === 'page'
        ? API_ENDPOINTS.PAGES.REVISIONS(target.id)
        : target.kind === 'blog_post'
          ? API_ENDPOINTS.BLOG.REVISIONS(target.id)
          : API_ENDPOINTS.APPEARANCE.REVISIONS(target.chromeKind, target.id);
    const res = await api.get(path);
    return { success: true, data: unwrapList((res as { data?: unknown })?.data ?? res) };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function restoreBuilderRevisionFromBrowser(
  target: BuilderRevisionTarget,
  revisionId: number,
): Promise<{ success: boolean; sections?: PageSectionNode[]; error?: string; message?: string }> {
  try {
    const api = getApiClient(null);
    const path =
      target.kind === 'page'
        ? API_ENDPOINTS.PAGES.REVISION_RESTORE(target.id, revisionId)
        : target.kind === 'blog_post'
          ? API_ENDPOINTS.BLOG.REVISION_RESTORE(target.id, revisionId)
          : API_ENDPOINTS.APPEARANCE.REVISION_RESTORE(target.chromeKind, target.id, revisionId);
    const res = await api.post(path, {});
    const body = ((res as { data?: unknown })?.data ?? res) as {
      data?: { sections?: unknown; document?: { sections?: unknown } };
      message?: string;
      sections?: unknown;
    };
    const rawSections =
      body?.data?.sections ??
      body?.data?.document?.sections ??
      body?.sections ??
      [];
    const sections = ensurePageLayoutBands(
      (Array.isArray(rawSections) ? rawSections : []) as PageSectionNode[],
    );
    return { success: true, sections, message: body?.message };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : String(e) };
  }
}
