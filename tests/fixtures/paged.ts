// One page of a list, as the API answers it.
export function pageOf<T>(items: T[], page = 1, pageCount = 1) {
  return { items, total: items.length, page, pageCount };
}
