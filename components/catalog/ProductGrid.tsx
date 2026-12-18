'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type MouseEvent, type ReactNode } from 'react'
import { FIRST_ROW_CARDS, ProductCard } from '@/components/product/ProductCard'
import { brandsOf, filterProducts, type SortKey } from '@/lib/catalog/filter'
import type { ProductCard as Card } from '@/lib/catalog/types'
import type { Gender } from '@/lib/catalog/types'
import styles from './ProductGrid.module.css'
import { UrlQuery } from './UrlQuery'
import { isDiscounted } from '@/lib/format'
import { SearchIcon, FilterIcon } from '@/components/layout/icons'
import { defaultListingState, isSortKey, listingStateUrl, LISTING_PAGE_SIZE, readListingState, sameListingState, type ListingState } from '@/lib/catalog/listing-state'

interface Props {
  /** The page's `<h1>`. */
  title: string
  /** Every card of the page; the search, the filters and the sorting run here, in the browser. */
  cards: Card[]
  /** Restore search and filters from the address, including after opening a product. */
  readQuery?: boolean
  /** Shown between the heading and the grid (the category links). */
  children?: ReactNode
  initialGender?: Gender
}

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'female', label: 'За нея' },
  { value: 'male', label: 'За него' },
  { value: 'unisex', label: 'Унисекс' },
]

const PAGE_SIZE = LISTING_PAGE_SIZE
const SIZES = '(min-width: 900px) 374px, 46vw'

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'Най-нови' },
  { value: 'price-asc', label: 'Цена ↑' },
  { value: 'price-desc', label: 'Цена ↓' },
  { value: 'discount', label: 'Най-голяма отстъпка' },
]

function countText(shown: number, total: number): string {
  if (total === 0) return 'Няма резултати'
  if (total === 1) return 'Показва се 1 резултат'
  return `Показват се 1 – ${shown} от ${total} резултата`
}

/**
 * A page of products: heading, brand filter, sort, the cards 24 at a time and „Покажи още“.
 * Rendered on the server like the rest of the page, so the first 24 cards are in the HTML.
 */
export function ProductGrid({ title, cards, readQuery = true, children, initialGender }: Props) {
  const [state, setState] = useState(() => defaultListingState(initialGender))
  const { onlyDiscounted, minPrice, maxPrice, text, brand, sort, visible, gender } = state
  const wrap = useRef<HTMLDivElement>(null)
  const restoredScroll = useRef<string | null>(null)
  const savePosition = useCallback(() => {
    const previous = window.history.state?.tiarraListing
    const saved = {
      id: previous?.href === window.location.href && typeof previous.id === 'string' ? previous.id : crypto.randomUUID(),
      href: window.location.href, y: window.scrollY, filtersOpen: wrap.current?.querySelector('details')?.open ?? false,
    }
    // A reload can snapshot history before pagehide. The tab-local copy retains its latest
    // position; history alone remains a fallback when browser storage is blocked.
    try { sessionStorage.setItem(`tiarra:listing-position:${saved.id}`, JSON.stringify(saved)) } catch {}
    window.history.replaceState({ ...window.history.state, tiarraListing: saved }, '')
  }, [])
  // A full reload must remember the current position, rather than a previous product visit.
  useEffect(() => {
    window.addEventListener('pagehide', savePosition)
    return () => window.removeEventListener('pagehide', savePosition)
  }, [savePosition])

  // Next can restore scroll before the URL's expanded results have mounted, clipping the
  // position to the first 24 cards. Restore once, after the correct listing is on screen.
  useEffect(() => {
    let saved = window.history.state?.tiarraListing
    if (typeof saved?.id === 'string') {
      try {
        const latest = JSON.parse(sessionStorage.getItem(`tiarra:listing-position:${saved.id}`) ?? 'null')
        if (latest?.id === saved.id && latest.href === saved.href) saved = latest
      } catch {}
    }
    if (!saved || saved.href !== window.location.href || typeof saved.y !== 'number' || !Number.isFinite(saved.y) || saved.y < 0) return
    const key = `${saved.href}:${saved.y}:${saved.filtersOpen}`
    if (restoredScroll.current === key || !sameListingState(state, readListingState(new URLSearchParams(window.location.search), initialGender))) return
    const frame = requestAnimationFrame(() => {
      const filters = wrap.current?.querySelector('details')
      if (filters) filters.open = saved.filtersOpen === true
      window.scrollTo({ top: saved.y, behavior: 'instant' })
      restoredScroll.current = key
    })
    return () => cancelAnimationFrame(frame)
  })

  function rememberPosition(event: MouseEvent<HTMLDivElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return
    const link = event.target.closest<HTMLAnchorElement>('article[data-gender] a')
    if (!link || link.target === '_blank') return
    savePosition()
    restoredScroll.current = null
  }

  const brands = useMemo(() => brandsOf(cards), [cards])
  const genders = useMemo(() => GENDERS.filter(option => cards.some(card => card.gender === option.value)), [cards])
  const hasDiscounts = useMemo(() => cards.some(card => isDiscounted(card.price, card.compareAtPrice)), [cards])
  const matching = useMemo(() => filterProducts(cards, {
    text, brand, sort, gender, onlyDiscounted,
    minPrice: minPrice === '' ? undefined : Number(minPrice),
    maxPrice: maxPrice === '' ? undefined : Number(maxPrice),
  }), [cards, text, brand, sort, gender, onlyDiscounted, minPrice, maxPrice])
  const shown = matching.slice(0, visible)
  const activeCount = [text !== '', brand !== '', Boolean(gender), onlyDiscounted, minPrice !== '' || maxPrice !== ''].filter(Boolean).length
  const filtered = activeCount > 0
  const invalidRange = minPrice !== '' && maxPrice !== '' && Number(minPrice) > Number(maxPrice)

  const onUrlQuery = useCallback((next: ListingState) => {
    setState(current => sameListingState(current, next) ? current : next)
  }, [])

  function apply(next: ListingState) {
    setState(next)
    // Replace, rather than push: typing must not add a Back step for each letter.
    const url = listingStateUrl(window.location.href, next)
    if (url !== window.location.pathname + window.location.search + window.location.hash) {
      // Next copies its own router fields. Passing them back marks this as an internal
      // write, leaving the router on the old URL when live stock triggers a refresh.
      window.history.replaceState(null, '', url)
    }
  }

  // A changed filter starts from the first 24; returning to a saved URL restores its limit.
  function update(patch: Partial<ListingState>) {
    apply({ ...state, ...patch, visible: PAGE_SIZE })
  }

  function onBrand(event: ChangeEvent<HTMLSelectElement>) {
    update({ brand: event.target.value })
  }

  function onGender(value: string) {
    const next = GENDERS.find(option => option.value === value)?.value
    update({ gender: next })
  }

  function onSort(event: ChangeEvent<HTMLSelectElement>) {
    if (isSortKey(event.target.value)) update({ sort: event.target.value })
  }

  function clearFilters() {
    apply(defaultListingState(initialGender))
  }

  return (
    <div className={styles.wrap} ref={wrap} onClickCapture={rememberPosition}>
      {readQuery && (
        <Suspense fallback={null}>
          <UrlQuery onChange={onUrlQuery} initialGender={initialGender} />
        </Suspense>
      )}

      <header className={styles.head}>
        <div className={styles.intro}>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.count} data-testid="result-count" aria-live="polite">
            {countText(shown.length, matching.length)}
          </p>
          {text !== '' && <p className={styles.term}>Търсене: „{text}“</p>}
        </div>

        <div className={styles.controls}>
          <label className={`${styles.field} ${styles.searchField}`}>
            <span className="visually-hidden">Търсене в категорията</span>
            <input
              type="search"
              className={styles.searchInput}
              value={text}
              onChange={(event) => {
                update({ text: event.target.value })
              }}
              placeholder="Търси продукт..."
              autoComplete="off"
            />
            <SearchIcon className={styles.searchIcon} />
          </label>
          {brands.length > 1 && (
            <label className={styles.field}>
              Марка
              <select className={styles.select} value={brand} onChange={onBrand}>
                <option value="">Всички марки</option>
                {brands.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className={styles.field}>
            Сортиране по
            <select className={styles.select} value={sort} onChange={onSort}>
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <details className={styles.extraFilters}>
        <summary><FilterIcon className={styles.filterIcon} /><span>Филтри</span>{filtered && <span className={styles.filterCount}>{activeCount}</span>}<span className={styles.chevron} aria-hidden="true" /></summary>
        <div className={styles.filterPanel}>
          {genders.length > 1 && <fieldset className={styles.filterGroup}>
            <legend>За кого</legend>
            <div className={styles.genderOptions}>
              {[{ value: '', label: 'Всички' }, ...genders].map(option => <button type="button" key={option.value} aria-pressed={(gender ?? '') === option.value} onClick={() => onGender(option.value)}>{option.label}</button>)}
            </div>
          </fieldset>}
          <fieldset className={styles.filterGroup}>
            <legend>Ценови диапазон</legend>
            <div className={styles.priceRange}>
              <label>От (€)<input type="number" min="0" step="0.01" inputMode="decimal" value={minPrice} onChange={e => update({ minPrice: e.target.value })} placeholder="0" aria-invalid={invalidRange || undefined} aria-describedby={invalidRange ? 'price-range-error' : undefined} /></label>
              <span aria-hidden="true">—</span>
              <label>До (€)<input type="number" min="0" step="0.01" inputMode="decimal" value={maxPrice} onChange={e => update({ maxPrice: e.target.value })} placeholder="Без лимит" aria-invalid={invalidRange || undefined} aria-describedby={invalidRange ? 'price-range-error' : undefined} /></label>
            </div>
            {invalidRange && <p id="price-range-error" className={styles.rangeError} role="status">Цената „От“ трябва да е по-ниска или равна на „До“.</p>}
          </fieldset>
          {hasDiscounts && <label className={styles.promotionFilter}><input type="checkbox" checked={onlyDiscounted} onChange={e => update({ onlyDiscounted: e.target.checked })} /><span>Само промоции<small>Продукти с намалена цена</small></span></label>}
        </div>
      </details>
      {filtered && <p className={styles.activeFilters}>Активни: {[text && `Търсене: ${text}`, brand, GENDERS.find(option => option.value === gender)?.label, onlyDiscounted && 'Промоции', minPrice && `От ${minPrice} €`, maxPrice && `До ${maxPrice} €`].filter(Boolean).join(' · ')} <button type="button" onClick={clearFilters}>Изчисти</button></p>}
      {children}
      {matching.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyText}>Няма намерени продукти</p>
          {filtered && (
            <button type="button" className={styles.button} onClick={clearFilters}>
              Изчисти филтрите
            </button>
          )}
        </div>
      ) : (
        <>
          <h2 className="visually-hidden">Продукти</h2>
          <ul className={styles.grid}>
            {shown.map((card, index) => (
              <li key={card.slug}>
                <ProductCard card={card} sizes={SIZES} priority={index < FIRST_ROW_CARDS} />
              </li>
            ))}
          </ul>
          {shown.length < matching.length && (
            <p className={styles.more}>
              <button type="button" className={styles.button} onClick={() => apply({ ...state, visible: visible + PAGE_SIZE })}>
                Покажи още
              </button>
            </p>
          )}
        </>
      )}
    </div>
  )
}
