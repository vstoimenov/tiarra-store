import { revalidatePath } from 'next/cache'

/** Quantities affect product pages, listings, home carousels and accessory offers. */
export function revalidateStockViews() {
  try {
    revalidatePath('/', 'layout')
    revalidatePath('/api/catalog')
    revalidatePath('/api/checkout/recommendations')
  } catch (error) {
    // A cache failure must never turn an already committed purchase into a failed order.
    console.error('Stock view revalidation failed', error)
  }
}
