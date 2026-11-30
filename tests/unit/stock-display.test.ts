import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { BuyBox } from '@/components/product/BuyBox'
import { ProductCard } from '@/components/product/ProductCard'
import { productFromFixture } from './helpers/product-fixture'

it('shows sold-out status on a card while still allowing its details to be opened', () => {
  const card = productFromFixture('product-simple', { stock: 0, inStock: false })
  const html = renderToStaticMarkup(createElement(ProductCard, { card }))
  expect(html).toContain('Изчерпан')
  expect(html).toContain(`/store/${card.slug}`)
})
it('caps a tracked quantity at the same per-line limit accepted by checkout', () => {
  const product = productFromFixture('product-simple', { stock: 1000, inStock: true })
  const html = renderToStaticMarkup(createElement(BuyBox, { product, variantId: null, onVariantChange: () => {} }))
  expect(html).toContain('max="99"')
  expect(html).not.toContain('max="1000"')
})
