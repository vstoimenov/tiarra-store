'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAdminLiveRefresh } from '@/lib/admin/use-live-refresh'
import type { InventoryItem } from '@/lib/admin/inventory'
import styles from './InventoryAdmin.module.css'
const textOf = (stock: number | null) => stock === null ? '' : String(stock)
function InventoryRow({ item, onSaved, onDirty }: { item: InventoryItem; onSaved: (stock: number | null, message?: string) => void; onDirty: (id: string, dirty: boolean) => void }) {
  const [value, setValue] = useState(textOf(item.stock))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState<{ stock: number | null } | null>(null)
  const dirty = value !== textOf(item.stock)
  useEffect(() => { setValue(textOf(item.stock)) }, [item.stock])
  useEffect(() => { onDirty(item.id, dirty || pending); return () => onDirty(item.id, false) }, [item.id, dirty, pending, onDirty])
  async function save() {
    if (pending) return
    const stock = value === '' ? null : Number(value)
    if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 99999)) { setError('Въведи цяло число от 0 до 99999.'); return }
    setPending(true); setError(''); setConflict(null)
    try {
      const response = await fetch('/api/admin/inventory', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: item.id, kind: item.kind, stock, expectedStock: item.stock }) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (response.status === 409 && (data.currentStock === null || typeof data.currentStock === 'number')) setConflict({ stock: data.currentStock })
        throw new Error(response.status === 401 ? 'Влез отново в администрацията.' : data.error || 'Наличността не беше записана.')
      }
      onSaved(stock)
      window.dispatchEvent(new Event('tiarra-stock-changed'))
    } catch (e) { setError(e instanceof Error ? e.message : 'Няма връзка.') }
    finally { setPending(false) }
  }
  function loadCurrent() {
    if (!conflict) return
    setValue(textOf(conflict.stock)); onSaved(conflict.stock, 'Показана е актуалната наличност.'); setConflict(null); setError('')
  }
  return <div className={styles.row}><div><strong>{item.title}</strong>{item.variantName && <span>{item.variantName}</span>}<a href={`/store/${item.slug}`} target="_blank" rel="noreferrer">Преглед ↗</a>{error && <p role="alert">{error}</p>}{conflict && <button type="button" onClick={loadCurrent}>Зареди актуалната: {conflict.stock === null ? '∞' : conflict.stock}</button>}</div><label><span className="visually-hidden">Наличност за {item.title} {item.variantName}</span><input type="number" min="0" max="99999" step="1" value={value} disabled={pending} placeholder="∞" onChange={e => setValue(e.target.value)} /></label><button type="button" disabled={!dirty || pending} onClick={save}>{pending ? '…' : 'Запази'}</button></div>
}
export function InventoryAdmin({ initialItems }: { initialItems: InventoryItem[] }) {
  const [items, setItems] = useState(initialItems)
  const [query, setQuery] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [message, setMessage] = useState('')
  const router = useRouter()
  const dirtyRows = useRef(new Set<string>())
  const onDirty = useCallback((id: string, dirty: boolean) => { if (dirty) dirtyRows.current.add(id); else dirtyRows.current.delete(id) }, [])
  useEffect(() => { setItems(current => initialItems.map(incoming => dirtyRows.current.has(incoming.id) ? current.find(item => item.id === incoming.id) ?? incoming : incoming)) }, [initialItems])
  useAdminLiveRefresh(() => router.refresh())
  const q = query.trim().toLocaleLowerCase('bg')
  const visible = items.filter(item => (!lowOnly || (item.stock !== null && item.stock <= 3)) && (!q || `${item.title} ${item.variantName ?? ''}`.toLocaleLowerCase('bg').includes(q)))
  return <section className={styles.panel}><div className={styles.toolbar}><label>Търсене<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Продукт или разновидност…" /></label><span>{visible.length} позиции</span></div><label><input type="checkbox" checked={lowOnly} onChange={e => setLowOnly(e.target.checked)} /> Само с ниска наличност (до 3 броя)</label><p>Празно поле означава неограничена наличност. 0 означава изчерпана позиция. Промените се прилагат с „Запази“.</p><p className={styles.message} role="status">{message}</p><div className={styles.rows}>{visible.map(item => <InventoryRow key={item.id} item={item} onDirty={onDirty} onSaved={(stock, note = 'Наличността е обновена.') => { setItems(current => current.map(entry => entry.id === item.id ? { ...entry, stock } : entry)); setMessage(note) }} />)}</div>{!visible.length && <p>Няма намерени позиции.</p>}</section>
}
