// ตัวช่วยเรียก Meta Graph API (Marketing API)
// ใช้ global fetch (Node 18+) — ไม่ต้องลง dependency เพิ่ม

const DEFAULT_VERSION = process.env.META_API_VERSION ?? "v21.0";
const BASE = "https://graph.facebook.com";

export interface GraphConfig {
  accessToken: string;
  version?: string;
}

interface Paging {
  cursors?: { before?: string; after?: string };
  next?: string;
  previous?: string;
}

interface GraphList<T> {
  data: T[];
  paging?: Paging;
}

function buildUrl(path: string, params: Record<string, string | undefined>, version: string) {
  const url = new URL(`${BASE}/${version}/${path.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) url.searchParams.set(k, v);
  }
  return url.toString();
}

async function handle<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok || (json as { error?: unknown }).error) {
    const err = (json as { error?: { message?: string; code?: number } }).error;
    throw new Error(
      `Meta API error (${res.status})${err?.code ? ` [${err.code}]` : ""}: ${
        err?.message ?? res.statusText
      }`
    );
  }
  return json as T;
}

/** GET เดี่ยว (ไม่ตามหน้า) */
export async function graphGet<T>(
  path: string,
  params: Record<string, string | undefined>,
  cfg: GraphConfig
): Promise<T> {
  const version = cfg.version ?? DEFAULT_VERSION;
  const url = buildUrl(path, { ...params, access_token: cfg.accessToken }, version);
  const res = await fetch(url, { cache: "no-store" });
  return handle<T>(res);
}

/** GET แบบตามหน้า (paging.next) จนหมด — มีเพดานกันวนไม่จบ */
export async function graphGetAll<T>(
  path: string,
  params: Record<string, string | undefined>,
  cfg: GraphConfig,
  maxPages = 25
): Promise<T[]> {
  const version = cfg.version ?? DEFAULT_VERSION;
  let url: string | undefined = buildUrl(
    path,
    { ...params, access_token: cfg.accessToken },
    version
  );
  const out: T[] = [];
  let pages = 0;
  while (url && pages < maxPages) {
    const res: Response = await fetch(url, { cache: "no-store" });
    const json: GraphList<T> = await handle<GraphList<T>>(res);
    out.push(...(json.data ?? []));
    url = json.paging?.next;
    pages++;
  }
  return out;
}

/** POST (ใช้ตอนสั่งเปิด/ปิด) */
export async function graphPost<T>(
  path: string,
  body: Record<string, string>,
  cfg: GraphConfig
): Promise<T> {
  const version = cfg.version ?? DEFAULT_VERSION;
  const url = buildUrl(path, {}, version);
  const form = new URLSearchParams({ ...body, access_token: cfg.accessToken });
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
    cache: "no-store",
  });
  return handle<T>(res);
}
