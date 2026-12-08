import {
  component$,
  Slot,
  useSignal,
  useVisibleTask$,
  type QwikIntrinsicElements,
} from '@builder.io/qwik';

export type LightboxImage = { src: string; alt?: string };

export type MarketingImageLightboxProps = Omit<QwikIntrinsicElements['div'], 'class'> & {
  class?: string;
  /**
   * Optional explicit gallery. When set, the overlay slides through this list
   * (thumbnails can use `data-no-lightbox` and still belong to the set).
   * When omitted, the slider uses every clickable `<img>` under the wrapper.
   */
  images?: LightboxImage[];
};

type Slide = { src: string; alt: string };

function normalizeSrc(raw: string): string {
  return raw.trim();
}

function collectDomSlides(root: HTMLElement): Slide[] {
  const out: Slide[] = [];
  const seen = new Set<string>();
  for (const img of Array.from(root.querySelectorAll('img'))) {
    if (img.closest('a[href]')) continue;
    if (img.hasAttribute('data-no-lightbox')) continue;
    const src = normalizeSrc((img as HTMLImageElement).currentSrc || img.getAttribute('src') || '');
    if (!src || src.startsWith('data:') || seen.has(src)) continue;
    seen.add(src);
    out.push({ src, alt: img.getAttribute('alt') || '' });
  }
  return out;
}

function slidesFromProp(images: LightboxImage[]): Slide[] {
  const out: Slide[] = [];
  const seen = new Set<string>();
  for (const img of images) {
    const src = normalizeSrc(img.src);
    if (!src || src.startsWith('data:') || seen.has(src)) continue;
    seen.add(src);
    out.push({ src, alt: img.alt || '' });
  }
  return out;
}

function indexForSrc(slides: Slide[], src: string): number {
  const exact = slides.findIndex((s) => s.src === src);
  if (exact >= 0) return exact;
  // Match when currentSrc is absolute but the list stores a relative path (or vice versa).
  try {
    const abs = new URL(src, typeof location !== 'undefined' ? location.href : 'https://local.test').href;
    return slides.findIndex((s) => {
      try {
        return new URL(s.src, abs).href === abs;
      } catch {
        return false;
      }
    });
  } catch {
    return -1;
  }
}

/**
 * Wraps marketing imagery; clicking a descendant <img> opens a fullscreen preview.
 * Multiple images slide with arrows / ← →. Skips images inside links and any img with `data-no-lightbox`.
 */
export const MarketingImageLightbox = component$<MarketingImageLightboxProps>(
  ({ class: className = '', images, ...rest }) => {
    const root = useSignal<HTMLElement>();
    const open = useSignal(false);
    const index = useSignal(0);
    const slides = useSignal<Slide[]>([]);
    const gallery = images;

    // eslint-disable-next-line qwik/no-use-visible-task -- DOM listeners for delegated image clicks
    useVisibleTask$(({ cleanup }) => {
      const el = root.value;
      if (!el) return;

      const onClick = (e: MouseEvent) => {
        const t = e.target;
        if (!(t instanceof Element)) return;
        const img = t.closest('img');
        if (!img || !el.contains(img)) return;
        if (img.closest('a[href]')) return;
        if (img.hasAttribute('data-no-lightbox')) return;
        const s = normalizeSrc((img as HTMLImageElement).currentSrc || img.getAttribute('src') || '');
        if (!s || s.startsWith('data:')) return;
        e.preventDefault();

        const list =
          gallery && gallery.length > 0 ? slidesFromProp(gallery) : collectDomSlides(el);
        if (!list.length) {
          slides.value = [{ src: s, alt: img.getAttribute('alt') || '' }];
          index.value = 0;
        } else {
          slides.value = list;
          const i = indexForSrc(list, s);
          index.value = i >= 0 ? i : 0;
        }
        open.value = true;
      };

      el.addEventListener('click', onClick);
      cleanup(() => el.removeEventListener('click', onClick));
    });

    // eslint-disable-next-line qwik/no-use-visible-task -- Escape / arrows while open
    useVisibleTask$(({ track, cleanup }) => {
      track(() => open.value);
      if (!open.value || typeof document === 'undefined') return;
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          open.value = false;
          return;
        }
        const n = slides.value.length;
        if (n < 2) return;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          index.value = (index.value - 1 + n) % n;
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          index.value = (index.value + 1) % n;
        }
      };
      document.addEventListener('keydown', onKey);
      cleanup(() => document.removeEventListener('keydown', onKey));
    });

    // eslint-disable-next-line qwik/no-use-visible-task -- lock body scroll while open
    useVisibleTask$(({ track, cleanup }) => {
      track(() => open.value);
      if (typeof document === 'undefined') return;
      if (!open.value) return;
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      cleanup(() => {
        document.body.style.overflow = prev;
      });
    });

    const current = slides.value[index.value];
    const multi = slides.value.length > 1;

    return (
      <>
        <div
          ref={root}
          class={['[&_img:not([data-no-lightbox])]:cursor-zoom-in', className]
            .filter(Boolean)
            .join(' ')}
          {...rest}
        >
          <Slot />
        </div>

        {open.value && current ? (
          <div
            class="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Image preview"
            onClick$={(e) => {
              if (e.target === e.currentTarget) {
                open.value = false;
              }
            }}
          >
            <button
              type="button"
              class="absolute end-4 top-4 z-[101] flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-2xl leading-none text-white shadow-lg ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              onClick$={() => {
                open.value = false;
              }}
              aria-label="Close image preview"
            >
              <span aria-hidden="true">×</span>
            </button>

            {multi ? (
              <>
                <button
                  type="button"
                  class="absolute start-3 top-1/2 z-[101] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-2xl leading-none text-white shadow-lg ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white sm:start-4"
                  onClick$={() => {
                    const n = slides.value.length;
                    index.value = (index.value - 1 + n) % n;
                  }}
                  aria-label="Previous image"
                >
                  <span aria-hidden="true">‹</span>
                </button>
                <button
                  type="button"
                  class="absolute end-3 top-1/2 z-[101] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-2xl leading-none text-white shadow-lg ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white sm:end-4"
                  onClick$={() => {
                    const n = slides.value.length;
                    index.value = (index.value + 1) % n;
                  }}
                  aria-label="Next image"
                >
                  <span aria-hidden="true">›</span>
                </button>
                <div class="absolute bottom-4 left-1/2 z-[101] -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-sm text-white/90 tabular-nums backdrop-blur-sm">
                  {index.value + 1} / {slides.value.length}
                </div>
              </>
            ) : null}

            {/* eslint-disable-next-line qwik/jsx-img -- full-size preview of user content */}
            <img
              src={current.src}
              alt={current.alt}
              class="max-h-[min(90vh,100%)] max-w-full rounded-lg object-contain shadow-2xl ring-1 ring-white/10"
              onClick$={(e) => e.stopPropagation()}
            />
          </div>
        ) : null}
      </>
    );
  },
);
