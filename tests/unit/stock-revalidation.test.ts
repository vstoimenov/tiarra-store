import { beforeEach, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
const mocks = vi.hoisted(() => ({ path: vi.fn(), status: vi.fn(), cancel: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: mocks.path }))
vi.mock('@/lib/admin/order-status', () => ({ updateAdminOrderStatus: mocks.status }))
vi.mock('@/lib/ordyx-sync', () => ({ cancelOrderInOrdyx: mocks.cancel }))
import { PATCH } from '@/app/api/admin/orders/[orderNumber]/status/route'
import { revalidateStockViews } from '@/lib/catalog/revalidate-stock'
const change = () => PATCH(new NextRequest('https://shop.test/api/admin/orders/16/status', { method: 'PATCH', headers: { origin: 'https://shop.test' }, body: JSON.stringify({ status: 'cancelled' }) }), { params: Promise.resolve({ orderNumber: '16' }) })
beforeEach(() => { vi.resetAllMocks(); mocks.status.mockResolvedValue({ changed: true, stock_released: true, ordyx_cancel_required: false }) })
it('invalidates stock shown across the storefront immediately after cancellation restores it', async () => {
  expect((await change()).status).toBe(200)
  expect(mocks.path).toHaveBeenCalledWith('/', 'layout')
  expect(mocks.path).toHaveBeenCalledWith('/api/catalog')
})
it('does not repeatedly invalidate or restore on an idempotent cancellation retry', async () => {
  mocks.status.mockResolvedValue({ changed: false, stock_released: false, ordyx_cancel_required: false })
  expect((await change()).status).toBe(200)
  expect(mocks.path).not.toHaveBeenCalled()
})
it('never reports a committed inventory/order change as failed because caching is unavailable', () => {
  mocks.path.mockImplementation(() => { throw new Error('cache unavailable') })
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  try { expect(() => revalidateStockViews()).not.toThrow() } finally { log.mockRestore() }
})
