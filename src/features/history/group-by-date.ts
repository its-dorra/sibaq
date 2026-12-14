import { formatArabicDate } from '#/lib/format'

export function groupHistoryItemsByDate<
  T extends { publishedAtMs: number | null },
>(items: T[]) {
  const groups = new Map<string, { date: string; items: T[] }>()

  for (const item of items) {
    const date =
      item.publishedAtMs === null
        ? 'غير محدد'
        : formatArabicDate(item.publishedAtMs, { dateStyle: 'long' })
    const group = groups.get(date)

    if (group) {
      group.items.push(item)
    } else {
      groups.set(date, { date, items: [item] })
    }
  }

  return [...groups.values()]
}
