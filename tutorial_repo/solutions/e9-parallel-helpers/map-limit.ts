// Exercise 9 (after lesson 17): run several helpers at the same time, but not all
// at once. Thirty requests in the same second would hit the server's rate limit.

/**
 * Like Promise.all(items.map(work)), but at most `limit` run at the same time.
 * Results keep the order of the items. A failed item becomes "Error: ..." text,
 * so one broken helper does not throw away the work of the others.
 */
export async function mapLimit<T>(
  items: T[],
  limit: number,
  work: (item: T) => Promise<string>,
): Promise<string[]> {
  const results: string[] = new Array(items.length);
  let next = 0;

  async function worker(): Promise<void> {
    while (next < items.length) {
      const index = next++;
      try {
        results[index] = await work(items[index] as T);
      } catch (err) {
        results[index] = `Error: ${(err as Error).message}`;
      }
    }
  }

  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}
