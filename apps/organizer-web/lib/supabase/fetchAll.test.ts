import { describe, expect, it } from 'vitest';
import { fetchAllByIds, fetchAllPages } from './fetchAll';

function fakeTable(count: number) {
  const rows = Array.from({ length: count }, (_, i) => ({ id: i, group: `g${i % 7}` }));
  const calls: Array<{ from: number; to: number; ids?: string[] }> = [];
  return {
    rows,
    calls,
    page(from: number, to: number, ids?: string[]) {
      calls.push({ from, to, ids });
      const filtered = ids ? rows.filter((r) => ids.includes(r.group)) : rows;
      return Promise.resolve({ data: filtered.slice(from, to + 1), error: null });
    },
  };
}

describe('fetchAllPages', () => {
  it('returns every row past the 1,000-row page size', async () => {
    const t = fakeTable(2500);
    const { data, error } = await fetchAllPages((from, to) => t.page(from, to));
    expect(error).toBeNull();
    expect(data).toHaveLength(2500);
    expect(t.calls.map((c) => c.from)).toEqual([0, 1000, 2000]);
  });

  it('asks for one more page when the total is an exact multiple of the page size', async () => {
    const t = fakeTable(2000);
    const { data } = await fetchAllPages((from, to) => t.page(from, to));
    expect(data).toHaveLength(2000);
    expect(t.calls).toHaveLength(3);
  });

  it('stops and reports the error', async () => {
    let n = 0;
    const { data, error } = await fetchAllPages<number>(() =>
      Promise.resolve(n++ === 0 ? { data: new Array(1000).fill(1), error: null } : { data: null, error: { message: 'boom' } })
    );
    expect(error).toEqual({ message: 'boom' });
    expect(data).toHaveLength(1000);
  });
});

describe('fetchAllByIds', () => {
  it('sends nothing for an empty id list', async () => {
    const t = fakeTable(10);
    const { data } = await fetchAllByIds([], (ids, from, to) => t.page(from, to, ids));
    expect(data).toEqual([]);
    expect(t.calls).toHaveLength(0);
  });

  it('chunks ids and pages each chunk in full', async () => {
    const t = fakeTable(7000); // 1,000 rows per group
    const ids = ['g0', 'g1', 'g2', 'g3', 'g4'];
    const { data } = await fetchAllByIds(ids, (chunk, from, to) => t.page(from, to, chunk), { chunkSize: 2 });
    expect(data).toHaveLength(5000);
    expect(new Set(t.calls.map((c) => c.ids?.join(',')))).toEqual(new Set(['g0,g1', 'g2,g3', 'g4']));
  });
});
