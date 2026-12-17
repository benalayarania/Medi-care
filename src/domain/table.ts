/** Search, sort and pagination for any list. */

/** Lower case without accents, so "helene" finds "Hélène". */
export const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Every word must appear somewhere in the text. */
export function matches(text: string, query: string): boolean {
  const haystack = normalize(text)
  return normalize(query).split(/\s+/).every((word) => haystack.includes(word))
}

export type SortValue = string | number
const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' })

export function sortBy<T>(rows: T[], value: (row: T) => SortValue, descending: boolean): T[] {
  const sign = descending ? -1 : 1
  return [...rows].sort((a, b) => {
    const x = value(a), y = value(b)
    return sign * (typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y)))
  })
}

export function paginate<T>(rows: T[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const current = Math.min(Math.max(1, page), pages)
  return { rows: rows.slice((current - 1) * size, current * size), page: current, pages }
}
