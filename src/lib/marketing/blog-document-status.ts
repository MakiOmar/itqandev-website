/**
 * What the blog slug document should do when the public API did not return a post.
 *
 * A 410 is a tombstone, so it is authoritative from any origin.
 * A 404 from a different host (itqandev.com page, base.itqandev.com API) is not:
 * anonymous SSR can miss a published post, and the browser retries. Marking that
 * document 404 would publish "Loading post…" as a real 404.
 */
export type BlogDocumentMiss = 'defer' | 'not-found' | 'gone';

export function blogDocumentMiss(apiStatus: number | null, originMismatch: boolean): BlogDocumentMiss {
  if (apiStatus === 410) {
    return 'gone';
  }
  if (originMismatch) {
    return 'defer';
  }
  return 'not-found';
}
