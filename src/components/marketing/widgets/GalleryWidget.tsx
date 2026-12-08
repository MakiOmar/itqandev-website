import { component$, useSignal } from '@builder.io/qwik';
import { MarketingImageLightbox, type LightboxImage } from '~/components/marketing/MarketingImageLightbox';

export type GalleryWidgetProps = {
  images: LightboxImage[];
  /** When true, main image uses Style wrapper media classes. */
  styled?: boolean;
};

/**
 * WooCommerce-style product gallery: large main image + thumbnail strip.
 * Main image opens a multi-image lightbox slider.
 */
export const GalleryWidget = component$<GalleryWidgetProps>((props) => {
  const active = useSignal(0);
  const images = props.images;
  if (!images.length) return null;

  const safeIndex = Math.min(Math.max(active.value, 0), images.length - 1);
  const main = images[safeIndex]!;
  const mediaClass = props.styled === true ? 'b-styled-media' : '';

  return (
    <MarketingImageLightbox class="aw-gallery" images={images}>
      <div class="aw-gallery-main">
        {/* eslint-disable-next-line qwik/jsx-img -- CMS / library URLs */}
        <img
          src={main.src}
          alt={main.alt || ''}
          class={mediaClass || undefined}
          width={800}
          height={800}
          loading={safeIndex === 0 ? 'eager' : 'lazy'}
          fetchPriority={safeIndex === 0 ? 'high' : undefined}
          decoding="async"
        />
      </div>
      {images.length > 1 ? (
        <ul class="aw-gallery-thumbs">
          {images.map((img, index) => (
            <li key={`${img.src}-${index}`}>
              <button
                type="button"
                aria-label={`Show image ${index + 1}`}
                aria-current={index === safeIndex ? 'true' : undefined}
                onClick$={() => {
                  active.value = index;
                }}
              >
                {/* eslint-disable-next-line qwik/jsx-img -- thumbnail strip */}
                <img src={img.src} alt="" width={96} height={96} loading="lazy" decoding="async" data-no-lightbox />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </MarketingImageLightbox>
  );
});
