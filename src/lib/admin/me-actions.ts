import { getApiClient } from '../api/client';

type MeApiClient = Pick<ReturnType<typeof getApiClient>, 'patch' | 'put'>;

export interface MeUpdatePayload {
  name: string;
  email: string;
  display_name?: string | null;
}

export interface MePasswordPayload {
  current_password: string;
  password: string;
  password_confirmation: string;
}

function formatApiError(err: unknown): string {
  const e = err as { message?: string; status?: number; errors?: Record<string, string[] | string> };
  const base = String(e?.message ?? 'Request failed');
  if (e?.status === 422 && e.errors && typeof e.errors === 'object') {
    const lines: string[] = [];
    for (const [k, v] of Object.entries(e.errors)) {
      if (Array.isArray(v)) {
        for (const m of v) {
          lines.push(`${k}: ${m}`);
        }
      } else if (v != null) {
        lines.push(`${k}: ${String(v)}`);
      }
    }
    if (lines.length > 0) {
      return `${base} — ${lines.slice(0, 6).join('; ')}`.slice(0, 600);
    }
  }
  return base.slice(0, 400);
}

export type MeUpdateResult =
  | { success: true; user?: unknown }
  | { success: false; error: string; status: number };

function errorStatus(err: unknown): number {
  const status = (err as { status?: number })?.status;
  return typeof status === 'number' && status >= 400 ? status : 400;
}

export async function runMeUpdateWithClient(client: MeApiClient, payload: MeUpdatePayload): Promise<MeUpdateResult> {
  try {
    const res = await client.patch<{ user?: unknown }>('/me', payload);
    const body = res.data as { user?: unknown };
    return { success: true, user: body?.user };
  } catch (err) {
    return { success: false, error: formatApiError(err), status: errorStatus(err) };
  }
}

export async function runMeUpdateFromBrowser(payload: MeUpdatePayload) {
  return runMeUpdateWithClient(getApiClient(null), payload);
}

export async function runMePasswordUpdateWithClient(client: MeApiClient, payload: MePasswordPayload) {
  try {
    await client.put('/me/password', payload);
    return { success: true as const };
  } catch (err) {
    return { success: false as const, error: formatApiError(err), status: errorStatus(err) };
  }
}

export async function runMePasswordUpdateFromBrowser(payload: MePasswordPayload) {
  return runMePasswordUpdateWithClient(getApiClient(null), payload);
}
