import { afterAll, beforeEach, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { sql } from '@/lib/db'
import { getInventory } from '@/lib/admin/inventory'
import { getAdminProducts } from '@/lib/admin/products'
import { getProductBySlug, getProductCards } from '@/lib/catalog/queries'
import { resetCatalog } from './helpers'

const mocks = vi.hoisted(() => ({ path: vi.fn(), after: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: mocks.path, unstable_cache: (fn: () => unknown) => fn }))
vi.mock('next/server', async original => ({ ...await original<typeof import('next/server')>(), after: mocks.after }))
vi.mock('@/lib/rate-limit', () => ({ checkoutRateLimit: async () => true }))
vi.mock('@/lib/ordyx-sync', () => ({ syncOrder: vi.fn(), cancelOrderInOrdyx: vi.fn() }))
import { PATCH as inventory } from '@/app/api/admin/inventory/route'
import { POST as order } from '@/app/api/orders/route'
import { POST as quote } from '@/app/api/orders/quote/route'
import { PATCH as status } from '@/app/api/admin/orders/[orderNumber]/status/route'
import { GET as catalog } from '@/app/api/catalog/route'

beforeEach(async () => { await resetCatalog(); vi.clearAllMocks() })
afterAll(() => sql.end())
const request = (path: string, method: string, data: unknown) => new NextRequest('https://shop.test'+path, { method, headers: { origin: 'https://shop.test', 'content-type': 'application/json' }, body: JSON.stringify(data) })
async function fixture(stock: number | null = 3) {
  const [p] = await sql<{ id: string; slug: string }[]>`insert into store.products(slug,title,gender,price,stock) values (${crypto.randomUUID()},'Продукт','unisex',10,${stock}) returning id,slug`
  return p
}
const lines = (p: { id: string }, variantId: string | null = null, quantity = 1) => [{ productId: p.id, variantId, quantity }]
const purchase = (items: ReturnType<typeof lines>, requestId = crypto.randomUUID(), expectedTotal = items.reduce((sum, item) => sum + item.quantity * 10, 0) + (items.reduce((sum, item) => sum + item.quantity * 10, 0) >= 39 ? 0 : 6.5)) => order(request('/api/orders', 'POST', { requestId, expectedTotal, customerName: 'Тестов клиент', phone: '0888123456', email: 'test@example.invalid', courier: 'econt', deliveryType: 'address', officeId: null, city: 'София', postCode: '1000', deliveryAddress: 'Тестов адрес 1', notes: '', promoCode: '', items }))
const edit = (id: string, stock: number | null, expectedStock: number | null, kind: 'product' | 'variant' = 'product') => inventory(request('/api/admin/inventory', 'PATCH', { id, kind, stock, expectedStock }))
const transition = (number: string, next: string) => status(request(`/api/admin/orders/${number}/status`, 'PATCH', { status: next }), { params: Promise.resolve({ orderNumber: number }) })

it('keeps inventory, product editor, catalog, detail and cancellation in agreement', async () => {
  const p = await fixture(1)
  expect((await getInventory()).find(item => item.id === p.id)?.stock).toBe(1)
  const created = await purchase(lines(p)); expect(created.status).toBe(201)
  const { orderNumber } = await created.json()
  expect((await getInventory()).find(item => item.id === p.id)?.stock).toBe(0)
  expect((await getAdminProducts()).find(item => item.id === p.id)?.stock).toBe(0)
  expect((await getProductCards()).find(item => item.slug === p.slug)?.inStock).toBe(false)
  expect(await getProductBySlug(p.slug)).toMatchObject({ stock: 0, inStock: false })
  expect(mocks.path).toHaveBeenCalledWith('/', 'layout')
  expect(mocks.path).toHaveBeenCalledWith('/api/catalog')
  expect((await transition(orderNumber, 'cancelled')).status).toBe(200)
  expect((await getProductBySlug(p.slug))?.stock).toBe(1)
  await transition(orderNumber, 'cancelled')
  expect((await getProductBySlug(p.slug))?.stock).toBe(1)
  expect((await getInventory()).find(item => item.id === p.id)?.stock).toBe(1)
})
it('reserves the last item only once under concurrent purchases', async () => {
  const p = await fixture(1)
  const responses = await Promise.all([purchase(lines(p)), purchase(lines(p))])
  expect(responses.map(response => response.status).sort()).toEqual([201, 409])
  expect((await getProductBySlug(p.slug))?.stock).toBe(0)
  const [count] = await sql<{ count: number }[]>`select count(*)::int from store.order_items where product_id=${p.id}`
  expect(count.count).toBe(1)
})
it('does not reserve twice on a checkout retry or later status changes', async () => {
  const p = await fixture(4), id = crypto.randomUUID()
  const first = await purchase(lines(p, null, 2), id), { orderNumber } = await first.json()
  expect(first.status).toBe(201)
  expect((await purchase(lines(p, null, 2), id)).status).toBe(200)
  expect((await getProductBySlug(p.slug))?.stock).toBe(2)
  for (const next of ['confirmed', 'sent', 'completed']) expect((await transition(orderNumber, next)).status).toBe(200)
  expect((await getProductBySlug(p.slug))?.stock).toBe(2)
})
it('rolls back reservation, order and emails when the approved total changed', async () => {
  const p = await fixture(2)
  expect((await purchase(lines(p), crypto.randomUUID(), 1)).status).toBe(409)
  expect((await getProductBySlug(p.slug))?.stock).toBe(2)
  expect(mocks.path).not.toHaveBeenCalled()
  const [queues] = await sql<{ count: number }[]>`select count(*)::int from store.order_email_queue q join store.order_items i on i.order_id=q.order_id where i.product_id=${p.id}`
  expect(queues.count).toBe(0)
})
it('rejects stale inventory edits after a purchase instead of restoring the sold item', async () => {
  const p = await fixture(3)
  await purchase(lines(p))
  const rejected = await edit(p.id, 5, 3)
  expect(rejected.status).toBe(409)
  expect((await rejected.json()).currentStock).toBe(2)
  expect((await getProductBySlug(p.slug))?.stock).toBe(2)
  expect((await edit(p.id, 5, 2)).status).toBe(200)
  expect((await edit(p.id, 5, 2)).status).toBe(200) // safely retry a lost success response
  expect((await getProductBySlug(p.slug))?.stock).toBe(5)
})
it('uses separate variant quantities and ignores the product-level number', async () => {
  const p = await fixture(999)
  const variants = await sql<{ id: string; name: string }[]>`insert into store.variants(product_id,name,price,stock,position) values (${p.id},'M1',10,1,0),(${p.id},'M2',10,4,1) returning id,name`
  expect((await getInventory()).filter(item => item.productId === p.id).map(item => item.stock)).toEqual([1, 4])
  expect((await edit(p.id, 0, 999)).status).toBe(404)
  const created = await purchase(lines(p, variants[0].id)); expect(created.status).toBe(201)
  expect((await getProductBySlug(p.slug))?.variants.map(variant => variant.stock)).toEqual([0, 4])
  expect((await getProductCards()).find(card => card.slug === p.slug)?.inStock).toBe(true)
  expect((await edit(variants[1].id, 0, 4, 'variant')).status).toBe(200)
  expect((await getProductBySlug(p.slug))?.inStock).toBe(false)
  const { orderNumber } = await created.json(); await transition(orderNumber, 'cancelled')
  expect((await getProductBySlug(p.slug))?.variants.map(variant => variant.stock)).toEqual([1, 0])
})
it('distinguishes unlimited from zero in all read models and keeps unlimited after purchase/cancel', async () => {
  const p = await fixture(null)
  const created = await purchase(lines(p, null, 99)), { orderNumber } = await created.json()
  expect(created.status).toBe(201); await transition(orderNumber, 'cancelled')
  expect((await getProductBySlug(p.slug))?.stock).toBeNull()
  expect((await getInventory()).find(item => item.id === p.id)?.stock).toBeNull()
  expect((await edit(p.id, 0, null)).status).toBe(200)
  expect((await getProductBySlug(p.slug))?.inStock).toBe(false)
  expect((await edit(p.id, null, 0)).status).toBe(200)
  expect((await getProductBySlug(p.slug))?.inStock).toBe(true)
})
it('checks combined duplicate quantities and fresh stock without reserving during quote', async () => {
  const p = await fixture(200)
  const call = (items: ReturnType<typeof lines>) => quote(request('/api/orders/quote', 'POST', { courier: 'econt', deliveryType: 'office', promoCode: '', items }))
  expect((await call([...lines(p, null, 99), ...lines(p, null, 99)])).status).toBe(400)
  expect((await call(lines(p, null, 99))).status).toBe(200)
  expect((await getProductBySlug(p.slug))?.stock).toBe(200)
  await edit(p.id, 0, 200)
  expect((await call(lines(p))).status).toBe(409)
})
it('returns fresh catalog stock with no public response cache', async () => {
  const p = await fixture(1)
  const initial = await catalog(); expect(initial.headers.get('cache-control')).toBe('no-store')
  expect((await initial.json()).find((item: { slug: string }) => item.slug === p.slug).inStock).toBe(true)
  await edit(p.id, 0, 1)
  expect((await (await catalog()).json()).find((item: { slug: string }) => item.slug === p.slug).inStock).toBe(false)
})
