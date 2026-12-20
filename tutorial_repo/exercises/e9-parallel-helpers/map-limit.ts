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
  // TODO
  // Idea: start `limit` workers. Each worker takes the next item until none is left.
  // JavaScript runs one thing at a time, so "const index = next++" is safe.
  throw new Error("not written yet");
}
