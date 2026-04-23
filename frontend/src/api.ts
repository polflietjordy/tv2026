import type {
  AuthResponse,
  Category,
  Credentials,
  LiveStream,
  Series,
  SeriesInfo,
  VodInfo,
  VodStream,
} from "./types";

/** Backend proxy base. Empty string means "same origin" (preferred in prod). */
const BACKEND_BASE = import.meta.env.VITE_BACKEND_BASE || "";

function authParams(c: Credentials): URLSearchParams {
  return new URLSearchParams({
    host: c.host,
    username: c.username,
    password: c.password,
  });
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BACKEND_BASE}${path}`);
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (body?.detail) msg = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export async function authenticate(c: Credentials): Promise<AuthResponse> {
  return getJson<AuthResponse>(`/api/auth?${authParams(c).toString()}`);
}

export async function listLiveCategories(c: Credentials): Promise<Category[]> {
  const p = authParams(c);
  p.set("action", "get_live_categories");
  return getJson<Category[]>(`/api/xtream?${p.toString()}`);
}

export async function listLiveStreams(c: Credentials, categoryId?: string): Promise<LiveStream[]> {
  const p = authParams(c);
  p.set("action", "get_live_streams");
  if (categoryId) p.set("category_id", categoryId);
  return getJson<LiveStream[]>(`/api/xtream?${p.toString()}`);
}

export async function listVodCategories(c: Credentials): Promise<Category[]> {
  const p = authParams(c);
  p.set("action", "get_vod_categories");
  return getJson<Category[]>(`/api/xtream?${p.toString()}`);
}

export async function listVodStreams(c: Credentials, categoryId?: string): Promise<VodStream[]> {
  const p = authParams(c);
  p.set("action", "get_vod_streams");
  if (categoryId) p.set("category_id", categoryId);
  return getJson<VodStream[]>(`/api/xtream?${p.toString()}`);
}

export async function getVodInfo(c: Credentials, vodId: number | string): Promise<VodInfo> {
  const p = authParams(c);
  p.set("action", "get_vod_info");
  p.set("vod_id", String(vodId));
  return getJson<VodInfo>(`/api/xtream?${p.toString()}`);
}

export async function listSeriesCategories(c: Credentials): Promise<Category[]> {
  const p = authParams(c);
  p.set("action", "get_series_categories");
  return getJson<Category[]>(`/api/xtream?${p.toString()}`);
}

export async function listSeries(c: Credentials, categoryId?: string): Promise<Series[]> {
  const p = authParams(c);
  p.set("action", "get_series");
  if (categoryId) p.set("category_id", categoryId);
  return getJson<Series[]>(`/api/xtream?${p.toString()}`);
}

export async function getSeriesInfo(c: Credentials, seriesId: number | string): Promise<SeriesInfo> {
  const p = authParams(c);
  p.set("action", "get_series_info");
  p.set("series_id", String(seriesId));
  return getJson<SeriesInfo>(`/api/xtream?${p.toString()}`);
}

export type StreamKind = "live" | "movie" | "series";

export function streamUrl(
  c: Credentials,
  kind: StreamKind,
  streamId: number | string,
  ext: string,
): string {
  const p = authParams(c);
  return `${BACKEND_BASE}/api/stream/${kind}/${streamId}.${ext}?${p.toString()}`;
}
