import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { sql } from '@/lib/db'
import { revalidateStockViews } from '@/lib/catalog/revalidate-stock'

const quantity = z.number().int().min(0).max(99999).nullable()
const schema = z.object({ id: z.string().uuid(), kind: z.enum(['product', 'variant']), stock: quantity, expectedStock: quantity })

export async function PATCH(request: NextRequest) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({ error: 'Невалиден произход.' }, { status: 403 })
  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Презареди панела и въведи цяло число от 0 до 99999 или остави полето празно.' }, { status: 400 })
  const { id, kind, stock, expectedStock } = parsed.data
  try {
    const result = await sql.begin(async tx => {
      const rows = kind === 'variant'
        ? await tx<{ stock: number | null }[]>`select stock from store.variants where id=${id} for update`
        : await tx<{ stock: number | null }[]>`select stock from store.products p where p.id=${id} and not exists(select 1 from store.variants v where v.product_id=p.id) for update`
      if (!rows.length) return { status: 404, error: 'Позицията вече не е намерена.' }
      const currentStock = rows[0].stock
      // A lost success response can safely be retried; otherwise require the viewed quantity.
      if (currentStock !== stock && currentStock !== expectedStock) return { status: 409, error: 'Наличността е променена от поръчка или друг администратор. Зареди актуалната стойност, преди да редактираш отново.', currentStock }
      if (currentStock !== stock) await tx`select * from store.update_inventory(${id},${kind},${stock})`
      return { status: 200, stock }
    })
    if (result.status !== 200) return NextResponse.json(result, { status: result.status })
    revalidateStockViews()
    return NextResponse.json({ ok: true, stock: result.stock }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Inventory update failed', error)
    return NextResponse.json({ error: 'Наличността не беше записана. Опитай отново.' }, { status: 500 })
  }
}
