export function groupBy<T, K extends keyof T>(
  items: readonly T[],
  key: K,
): Map<T[K], T[]> {
  const groups = new Map<T[K], T[]>()

  for (const item of items) {
    const value = item[key]
    const group = groups.get(value)
    if (group) {
      group.push(item)
    } else {
      groups.set(value, [item])
    }
  }

  return groups
}
