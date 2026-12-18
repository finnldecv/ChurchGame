import {
  PRAYER_REQUESTS_PATH,
  deletePrayerRequestResponseSchema,
  listPrayerRequestsResponseSchema,
  postPrayerRequestResponseSchema,
  prayResponseSchema,
  prayerPrayPath,
  prayerRequestPath,
  type PrayerRequestItem,
  type PrayResponse,
} from "@church/shared";
import { ApiError, request } from "./api";
import { getStoredToken } from "./guestToken";

// The only code that calls the prayer wall REST API (invariant 5). Every response is parsed with
// the shared schema. A failure throws an `ApiError` whose `code` is one of `API_ERROR_CODE`
// ("UNKNOWN" and "BAD_RESPONSE" for the rest); a network failure throws whatever `fetch` throws.

function authHeaders(json: boolean): HeadersInit {
  const token = getStoredToken();
  if (!token) throw new ApiError("UNAUTHORIZED", "No guest token", 401);
  return json
    ? { authorization: `Bearer ${token}`, "content-type": "application/json" }
    : { authorization: `Bearer ${token}` };
}

export interface PrayerPageResult {
  items: PrayerRequestItem[];
  nextCursor: string | null;
}

/** One page, newest first. Pass the previous `nextCursor` for the next page. */
export async function fetchPrayerRequests(cursor?: string | null): Promise<PrayerPageResult> {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  const { data } = await request(
    `${PRAYER_REQUESTS_PATH}${query}`,
    listPrayerRequestsResponseSchema,
    {
      method: "GET",
      headers: authHeaders(false),
    },
  );
  return data;
}

export async function postPrayerRequest(text: string): Promise<PrayerRequestItem> {
  const { data } = await request(PRAYER_REQUESTS_PATH, postPrayerRequestResponseSchema, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify({ text }),
  });
  return data;
}

export async function prayForRequest(id: string): Promise<PrayResponse["data"]> {
  const { data } = await request(prayerPrayPath(id), prayResponseSchema, {
    method: "POST",
    headers: authHeaders(false),
  });
  return data;
}

export async function deletePrayerRequest(id: string): Promise<void> {
  await request(prayerRequestPath(id), deletePrayerRequestResponseSchema, {
    method: "DELETE",
    headers: authHeaders(false),
  });
}
