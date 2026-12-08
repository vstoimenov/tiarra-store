'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useMemo } from 'react'
import type { Gender } from '@/lib/catalog/types'
import { readListingState, type ListingState } from '@/lib/catalog/listing-state'

/**
 * Renders nothing: restores the listing from its URL on entry and browser Back/Forward.
 * Reading the address is what makes the page wait for the browser, so only this piece does it
 * (inside a <Suspense>) and the cards around it stay in the static HTML.
 */
export function UrlQuery({ onChange, initialGender }: { onChange: (state: ListingState) => void; initialGender?: Gender }) {
  const params = useSearchParams()
  const query = params.toString()
  const state = useMemo(() => readListingState(new URLSearchParams(query), initialGender), [query, initialGender])

  useEffect(() => {
    onChange(state)
  }, [state, onChange])

  return null
}
