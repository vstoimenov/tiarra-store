import { matchesPerfumeNumber, matchScore, perfumeNumberQuery, searchText } from './search'
import { isDiscounted } from '@/lib/format'
import type { ProductCard } from './types'

export type SortKey = 'newest' | 'price-asc' | 'price-desc' | 'discount'

export interface ListingQuery {
  /** Words to look for in the title or the brand. */
  text?: string
  /** Exactly this brand. */
  brand?: string
  /** Newest first when left out. */
  sort?: SortKey
  gender?: ProductCard['gender']
  minPrice?: number
  maxPrice?: number
  onlyDiscounted?: boolean
}

/** The saving as a share of the old price, or -1 when the card has no real discount. */
function savedShare(card: ProductCard): number {
  return isDiscounted(card.price, card.compareAtPrice) ? (card.compareAtPrice - card.price) / card.compareAtPrice : -1
}

const newestFirst = (a: ProductCard, b: ProductCard) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0)

// Every order falls back to newest-first, so cards that tie always come out the same way.
const orders: Record<SortKey, (a: ProductCard, b: ProductCard) => number> = {
  newest: newestFirst,
  'price-asc': (a, b) => a.price - b.price || newestFirst(a, b),
  'price-desc': (a, b) => b.price - a.price || newestFirst(a, b),
  discount: (a, b) => savedShare(b) - savedShare(a) || newestFirst(a, b),
}

/**
 * The cards matching the query, in the order asked for. Every word of `text` has to be found in the
 * title or the brand (case-insensitive); the input array is left as it is.
 */
export function filterProducts(cards: ProductCard[], q: ListingQuery): ProductCard[] {
  const scores = new Map<ProductCard, number>()
  const term = q.text?.trim().toLowerCase() ?? ''
  const words = searchText(term).split(/\s+/).filter(Boolean)

  const numberQuery = perfumeNumberQuery(term)
  const exactNumbers = new Set<ProductCard>()
  const matching = cards.filter((card) => {
    if (q.gender && card.gender !== q.gender && card.gender !== 'unisex') return false
    if (q.brand && card.brand !== q.brand) return false
    if (q.minPrice !== undefined && card.price < q.minPrice) return false
    if (q.maxPrice !== undefined && card.price > q.maxPrice) return false
    if (q.onlyDiscounted && !isDiscounted(card.price, card.compareAtPrice)) return false
    if (numberQuery) {
      if (matchesPerfumeNumber(card, numberQuery.number)) {
        exactNumbers.add(card)
        return true
      }
      if (numberQuery.explicit) return false
    }
    if (words.length === 0) return true
    if (term.length === 1) return [card.title, card.brand, card.searchTerms].some(field => field?.toLowerCase().includes(term))
    const score = matchScore(card, words)
    scores.set(card, score)
    return score > 0
  })

  if (exactNumbers.size) return [...exactNumbers].sort(orders[q.sort ?? 'newest'])
  const order = orders[q.sort ?? 'newest']
  return matching.sort((a, b) => ((!q.sort && words.length) ? (scores.get(b) ?? 0) - (scores.get(a) ?? 0) : 0) || order(a, b))
}

/** The distinct brands of the cards, sorted, for the brand filter. */
export function brandsOf(cards: ProductCard[]): string[] {
  const brands = new Set<string>()
  for (const card of cards) if (card.brand) brands.add(card.brand)
  return [...brands].sort((a, b) => a.localeCompare(b, 'bg'))
}
