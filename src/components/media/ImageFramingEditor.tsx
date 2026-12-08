import { component$, useSignal, useTask$, $, type QRL } from '@builder.io/qwik';
import { translateApp } from '../../lib/i18n/useTranslate';
import { getApiClient } from '../../lib/api/client';
import { API_ENDPOINTS } from '../../lib/api/endpoints';

export type MediaFocal = { x: number; y: number };
export type MediaCrop = { x: number; y: number; width: number; height: number };

export type FramingMedia = {
  id: number | string;
  url?: string;
  mimeType?: string;
  mime_type?: string;
  focal?: MediaFocal | null;
  crop?: MediaCrop | null;
  derivatives?: { og?: string | null; card?: string | null } | null;
  object_position?: string | null;
};

type Props = {
  lang: string;
  media: FramingMedia;
  /** Called after a successful framing save with the API media payload. */
  onSaved$?: QRL<(media: Record<string, unknown>) => void>;
};

function isRasterImage(media: FramingMedia): boolean {
  const mime = String(media.mimeType || media.mime_type || '').toLowerCase();
  if (!mime.startsWith('image/')) return false;
  return mime !== 'image/svg+xml' && mime !== 'image/gif';
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/**
 * Focal-point + optional crop-box editor. Saves via PUT /v1/media/{id}/framing.
 * Does not replace the master file.
 */
export const ImageFramingEditor = component$<Props>((props) => {
  const focal = useSignal<MediaFocal>({ x: 50, y: 50 });
  const cropEnabled = useSignal(false);
  const crop = useSignal<MediaCrop>({ x: 10, y: 10, width: 80, height: 80 });
  const saving = useSignal(false);
  const error = useSignal('');
  const notice = useSignal('');
  const previewBox = useSignal<HTMLDivElement | undefined>(undefined);

  useTask$(({ track }) => {
    track(() => props.media);
    const m = props.media;
    focal.value = {
      x: typeof m.focal?.x === 'number' ? m.focal.x : 50,
      y: typeof m.focal?.y === 'number' ? m.focal.y : 50,
    };
    if (m.crop && typeof m.crop.width === 'number' && m.crop.width > 0) {
      cropEnabled.value = true;
      crop.value = {
        x: m.crop.x,
        y: m.crop.y,
        width: m.crop.width,
        height: m.crop.height,
      };
    } else {
      cropEnabled.value = false;
      crop.value = { x: 10, y: 10, width: 80, height: 80 };
    }
    error.value = '';
    notice.value = '';
  });

  const setFocalFromClick = $((event: MouseEvent) => {
    const el = previewBox.value;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const x = clamp(((event.clientX - rect.left) / rect.width) * 100, 0, 100);
    const y = clamp(((event.clientY - rect.top) / rect.height) * 100, 0, 100);
    focal.value = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
  });

  const saveFraming = $(async () => {
    if (!props.media?.id) return;
    saving.value = true;
    error.value = '';
    notice.value = '';
    try {
      const apiClient = getApiClient();
      const body: { focal: MediaFocal; crop: MediaCrop | null } = {
        focal: focal.value,
        crop: cropEnabled.value ? crop.value : null,
      };
      const response = await apiClient.put<{ data?: Record<string, unknown> } | Record<string, unknown>>(
        API_ENDPOINTS.MEDIA.FRAMING(props.media.id),
        body,
      );
      const payload = (response as any)?.data ?? response;
      notice.value = translateApp(props.lang, 'media.framingSaved') || 'Framing saved';
      if (props.onSaved$ && payload && typeof payload === 'object') {
        await props.onSaved$(payload as Record<string, unknown>);
      }
    } catch (e: any) {
      error.value = e?.message || translateApp(props.lang, 'media.framingSaveFailed') || 'Failed to save framing';
    } finally {
      saving.value = false;
    }
  });

  if (!isRasterImage(props.media) || !props.media.url) {
    return null;
  }

  return (
    <div class="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900">
      <div>
        <h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">
          {translateApp(props.lang, 'media.framingTitle') || 'Image framing'}
        </h3>
        <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {translateApp(props.lang, 'media.framingHint') ||
            'Click the image to set the focal point. Optional crop is non-destructive (original kept).'}
        </p>
      </div>

      <div
        ref={previewBox}
        class="relative aspect-video cursor-crosshair overflow-hidden rounded-md bg-black/5 dark:bg-black/40"
        onClick$={setFocalFromClick}
      >
        <img
          src={props.media.url}
          alt=""
          width="800"
          height="450"
          class="h-full w-full object-contain"
          draggable={false}
        />
        {cropEnabled.value && (
          <div
            class="pointer-events-none absolute border-2 border-dashed border-sky-400/90 bg-sky-400/10"
            style={{
              left: `${crop.value.x}%`,
              top: `${crop.value.y}%`,
              width: `${crop.value.width}%`,
              height: `${crop.value.height}%`,
            }}
          />
        )}
        <div
          class="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-primary-600 shadow"
          style={{ left: `${focal.value.x}%`, top: `${focal.value.y}%` }}
        />
      </div>

      <div class="grid grid-cols-2 gap-3 text-sm">
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">
            {translateApp(props.lang, 'media.focalX') || 'Focal X %'}
          </span>
          <input
            type="number"
            min={0}
            max={100}
            step={0.1}
            value={focal.value.x}
            class="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-gray-900 [color-scheme:light] dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100 dark:[color-scheme:dark]"
            onInput$={(e) => {
              focal.value = {
                ...focal.value,
                x: clamp(Number((e.target as HTMLInputElement).value) || 0, 0, 100),
              };
            }}
          />
        </label>
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">
            {translateApp(props.lang, 'media.focalY') || 'Focal Y %'}
          </span>
          <input
            type="number"
            min={0}
            max={100}
            step={0.1}
            value={focal.value.y}
            class="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-gray-900 [color-scheme:light] dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100 dark:[color-scheme:dark]"
            onInput$={(e) => {
              focal.value = {
                ...focal.value,
                y: clamp(Number((e.target as HTMLInputElement).value) || 0, 0, 100),
              };
            }}
          />
        </label>
      </div>

      <label class="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
        <input
          type="checkbox"
          checked={cropEnabled.value}
          class="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-900"
          onChange$={(e) => {
            cropEnabled.value = (e.target as HTMLInputElement).checked;
          }}
        />
        {translateApp(props.lang, 'media.enableCrop') || 'Enable crop box (percentages)'}
      </label>

      {cropEnabled.value && (
        <div class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {(['x', 'y', 'width', 'height'] as const).map((key) => (
            <label key={key} class="block">
              <span class="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">
                {translateApp(props.lang, `media.crop${key[0].toUpperCase()}${key.slice(1)}`) || key}
              </span>
              <input
                type="number"
                min={key === 'width' || key === 'height' ? 0.1 : 0}
                max={100}
                step={0.1}
                value={crop.value[key]}
                class="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-gray-900 [color-scheme:light] dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100 dark:[color-scheme:dark]"
                onInput$={(e) => {
                  const n = Number((e.target as HTMLInputElement).value) || 0;
                  crop.value = { ...crop.value, [key]: clamp(n, key === 'width' || key === 'height' ? 0.1 : 0, 100) };
                }}
              />
            </label>
          ))}
        </div>
      )}

      {error.value && <p class="text-sm text-red-600 dark:text-red-400">{error.value}</p>}
      {notice.value && <p class="text-sm text-emerald-600 dark:text-emerald-400">{notice.value}</p>}

      <button
        type="button"
        class="inline-flex items-center rounded-md bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-60"
        disabled={saving.value}
        onClick$={saveFraming}
      >
        {saving.value
          ? translateApp(props.lang, 'common.saving') || 'Saving…'
          : translateApp(props.lang, 'media.saveFraming') || 'Save framing'}
      </button>
    </div>
  );
});
