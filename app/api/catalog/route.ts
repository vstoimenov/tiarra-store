import { NextResponse } from 'next/server'
import { getProductCards } from '@/lib/catalog/queries'

export const dynamic = 'force-dynamic'
export async function GET() {
  return NextResponse.json(await getProductCards({ searchable: true }), { headers: { 'Cache-Control': 'no-store' } })
}
