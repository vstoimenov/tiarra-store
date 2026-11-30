'use client'
import { useState } from 'react'
import { useLiveRefresh } from '@/lib/use-live-refresh'

/** Refresh independently fetched stock without resetting cart/form state. */
export function useStockRevision(enabled = true) {
  const [revision, setRevision] = useState(0)
  useLiveRefresh(() => setRevision(value => value + 1), enabled)
  return revision
}
