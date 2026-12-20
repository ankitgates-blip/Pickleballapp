// Supabase (PostgREST) returns at most 1,000 rows per request by default, and a
// long `.in(...)` list of UUIDs can push the request URL past server limits.
// Cross-tournament stats (leaderboards, Player of the Month, player profiles)
// read every match an organizer has ever recorded, so a single plain query would
// silently drop rows once the club passes 1,000 matches. These helpers page
// through every row and split long id lists into chunks.

export const PAGE_SIZE = 1000;
export const ID_CHUNK_SIZE = 150;

type PageError = { message: string } | null;
type PageResult<T> = { data: T[] | null; error: PageError };

/**
 * Reads every row of a query, PAGE_SIZE at a time. `page` must build the full
 * query and end with `.order(<unique column>).range(from, to)` so pages are stable.
 */
export async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<PageResult<T>>,
  pageSize: number = PAGE_SIZE
): Promise<{ data: T[]; error: PageError }> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await page(from, from + pageSize - 1);
    if (error) return { data: rows, error };
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < pageSize) return { data: rows, error: null };
  }
}

/**
 * Like fetchAllPages, for a query filtered by a (possibly long) list of ids:
 * the ids are split into chunks of ID_CHUNK_SIZE, each chunk is paged in full,
 * and the chunks run in parallel. Returns no rows (and sends no request) for an
 * empty id list.
 */
export async function fetchAllByIds<T>(
  ids: readonly string[],
  page: (idChunk: string[], from: number, to: number) => PromiseLike<PageResult<T>>,
  { chunkSize = ID_CHUNK_SIZE, pageSize = PAGE_SIZE }: { chunkSize?: number; pageSize?: number } = {}
): Promise<{ data: T[]; error: PageError }> {
  if (ids.length === 0) return { data: [], error: null };
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += chunkSize) chunks.push(ids.slice(i, i + chunkSize));
  const results = await Promise.all(
    chunks.map((chunk) => fetchAllPages<T>((from, to) => page(chunk, from, to), pageSize))
  );
  const error = results.find((r) => r.error)?.error ?? null;
  return { data: results.flatMap((r) => r.data), error };
}
