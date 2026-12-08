import type { Gender } from './types'
import type { SortKey } from './filter'

export const LISTING_PAGE_SIZE = 24

export interface ListingState {
  text: string
  brand: string
  gender: Gender | undefined
  sort: SortKey
  onlyDiscounted: boolean
  minPrice: string
  maxPrice: string
  visible: number
}

export function defaultListingState(gender?: Gender): ListingState {
  return { text: '', brand: '', gender, sort: 'newest', onlyDiscounted: false, minPrice: '', maxPrice: '', visible: LISTING_PAGE_SIZE }
}

export function isSortKey(value: string): value is SortKey {
  return ['newest', 'price-asc', 'price-desc', 'discount'].includes(value)
}

export function readListingState(params: URLSearchParams, initialGender?: Gender): ListingState {
  const gender = params.get('gender')
  const sort = params.get('sort') ?? ''
  const limit = Number(params.get('limit'))
  const price = (key: string) => {
    const value = params.get(key) ?? ''
    return value.trim() && Number.isFinite(Number(value)) && Number(value) >= 0 ? value : ''
  }
  return {
    text: params.get('q') ?? '',
    brand: params.get('brand') ?? '',
    gender: gender === 'male' || gender === 'female' || gender === 'unisex' ? gender : initialGender,
    sort: isSortKey(sort) ? sort : 'newest',
    onlyDiscounted: params.get('sale') === '1',
    minPrice: price('minPrice'),
    maxPrice: price('maxPrice'),
    visible: Number.isSafeInteger(limit) && limit >= LISTING_PAGE_SIZE ? Math.min(limit, 10000) : LISTING_PAGE_SIZE,
  }
}

/** Replace the listing's parameters, retaining campaign tags and the page's hash. */
export function listingStateUrl(href: string, state: ListingState): string {
  const url = new URL(href)
  const values = {
    q: state.text, brand: state.brand, gender: state.gender ?? '',
    sort: state.sort === 'newest' ? '' : state.sort,
    sale: state.onlyDiscounted ? '1' : '', minPrice: state.minPrice, maxPrice: state.maxPrice,
    limit: state.visible > LISTING_PAGE_SIZE ? String(state.visible) : '',
  }
  for (const [key, value] of Object.entries(values)) {
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  }
  return url.pathname + url.search + url.hash
}

export function sameListingState(a: ListingState, b: ListingState): boolean {
  return (Object.keys(a) as (keyof ListingState)[]).every(key => a[key] === b[key])
}
