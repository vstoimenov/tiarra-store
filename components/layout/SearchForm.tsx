'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import type { ProductCard } from '@/lib/catalog/types'
import { filterProducts } from '@/lib/catalog/filter'
import { imageUrl } from '@/lib/images'
import { formatPrice } from '@/lib/format'
import { SearchIcon } from './icons'
import styles from './SearchForm.module.css'

let loadedAt = 0
let catalogRequest: Promise<ProductCard[]> | null = null
function catalog() {
  if (!catalogRequest || Date.now() - loadedAt > 30_000) {
    loadedAt = Date.now()
    catalogRequest = fetch('/api/catalog', { cache: 'no-store' }).then(r => {if (!r.ok) throw new Error('Catalog unavailable');return r.json() as Promise<ProductCard[]>}).catch(error => {catalogRequest = null;throw error})
  }
  return catalogRequest
}

export function SearchForm({ large = false, onLeave, onRestore }: { large?: boolean; onLeave?: () => void; onRestore?: () => void }) {
  const path = usePathname()
  const [query, setQuery] = useState('')
  const [cards, setCards] = useState<ProductCard[]>([])
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState('')
  const form = useRef<HTMLFormElement>(null)
  // The header survives client navigation, but the menu may remount on Back or reload.
  // Keep the search on the specific history entry from which the suggestion was opened.
  useEffect(() => {
    function restore() {
      const saved = history.state?.tiarraSearch
      if (saved?.href === location.href && saved.large === large && typeof saved.query === 'string') {
        setQuery(saved.query)
        setOpen(true)
        onRestore?.()
      } else {
        setOpen(false)
      }
    }
    restore()
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [path, large, onRestore])

  function leave() {
    history.replaceState({ ...history.state, tiarraSearch: { href: location.href, query, large } }, '')
    setOpen(false)
    onLeave?.()
  }
  const suggest = query.trim().length >= 2 || /^\d$/.test(query.trim())
  useEffect(() => {
    if (!open || !suggest) return
    let active = true
    const timer = setTimeout(() => {
      setStatus('Зареждане…')
      catalog().then(data => {if(active){setCards(data);setStatus('')}}).catch(() => {if(active) setStatus('Натисни „Търси“, за да видиш резултатите.')})
    }, 200)
    return () => {active=false;clearTimeout(timer)}
  }, [query, open, suggest])
  const results = filterProducts(cards, { text: query }).slice(0, 5)
  return (
    <form ref={form} action="/store" method="get" onSubmit={leave} role="search" className={large ? `${styles.form} ${styles.large}` : styles.form} onBlur={e => {if(!e.currentTarget.contains(e.relatedTarget)) setOpen(false)}} onKeyDown={e => {if(e.key === 'Escape') setOpen(false);if(e.key === 'ArrowDown'){e.preventDefault();form.current?.querySelector<HTMLAnchorElement>('a')?.focus()}}}>
      <input type="search" name="q" value={query} onChange={e => {setQuery(e.target.value);setOpen(true)}} onFocus={() => setOpen(true)} className={styles.input} placeholder="Търсене..." aria-label="Търсене" autoComplete="off" />
      <button type="submit" className={styles.submit} aria-label="Търси"><SearchIcon /></button>
      {open && suggest && <div className={styles.results}><p role="status">{status || (results.length ? 'Предложения' : 'Няма съвпадения. Опитай друга марка или име.')}</p>{!status && results.map(card => <Link onNavigate={leave} key={card.slug} href={`/store/${card.slug}`}>{card.imagePath && <img src={imageUrl(card.imagePath,400)} alt="" width={40} height={40}/>}<span>{card.title}<strong>{formatPrice(card.price)}</strong></span></Link>)}<Link onNavigate={leave} href={`/store?q=${encodeURIComponent(query)}`}>Всички резултати →</Link></div>}
    </form>
  )
}
