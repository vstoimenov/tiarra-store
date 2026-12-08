import { describe, expect, it } from 'vitest'
import { defaultListingState, listingStateUrl, readListingState } from '@/lib/catalog/listing-state'

describe('saved catalog searches', () => {
  it('restores a Bulgarian query, filters, sorting and the expanded results', () => {
    const state = { ...defaultListingState(), text: 'крем & роза', brand: 'Brand A', gender: 'female' as const, sort: 'price-desc' as const, onlyDiscounted: true, minPrice: '5.50', maxPrice: '100', visible: 72 }
    const url = new URL(listingStateUrl('https://example.com/store?utm_source=campaign#products', state), 'https://example.com')
    expect(readListingState(url.searchParams)).toEqual(state)
    expect(url.searchParams.get('utm_source')).toBe('campaign')
    expect(url.hash).toBe('#products')
  })

  it('clears only listing parameters, so a reload cannot resurrect old filters', () => {
    expect(listingStateUrl('https://example.com/store?q=крем&brand=A&gender=male&sort=discount&sale=1&minPrice=5&maxPrice=50&limit=48&utm_source=campaign', defaultListingState()))
      .toBe('/store?utm_source=campaign')
  })

  it('ignores malformed quantities and filters in shared URLs', () => {
    const state = readListingState(new URLSearchParams('gender=unknown&sort=unknown&limit=Infinity&minPrice=-5&maxPrice=NaN'))
    expect(state).toEqual(defaultListingState())
    expect(readListingState(new URLSearchParams('limit=1')).visible).toBe(24)
    expect(readListingState(new URLSearchParams('limit=99999999')).visible).toBe(10000)
  })

  it('preserves a page gender default while reading a header search', () => {
    expect(readListingState(new URLSearchParams('q=роза'), 'female')).toEqual({ ...defaultListingState('female'), text: 'роза' })
  })
})
