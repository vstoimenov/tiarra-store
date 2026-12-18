'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Navigation } from '@/lib/site/schema'
import { BurgerIcon, CloseIcon } from './icons'
import styles from './MobileMenu.module.css'
import { SearchForm } from './SearchForm'

// Must match the desktop breakpoint in Header.module.css and MobileMenu.module.css.
const DESKTOP_QUERY = '(min-width: 1180px)'

/** Burger button and the slide-in drawer with the menu and search. Only shown below the desktop breakpoint. */
export function MobileMenu({ menu }: { menu: Navigation['menu'] }) {
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const restoreSearch = useCallback(() => setOpen(true), [])
  const burger = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const opener = burger.current
    const desktop = window.matchMedia(DESKTOP_QUERY)
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    const onBreakpoint = () => desktop.matches && setOpen(false)
    const previousOverflow = document.body.style.overflow

    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    desktop.addEventListener('change', onBreakpoint)
    closeButton.current?.focus()

    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKey)
      desktop.removeEventListener('change', onBreakpoint)
      opener?.focus()
    }
  }, [open])

  return (
    <>
      <button
        ref={burger}
        type="button"
        className={styles.burger}
        aria-label="Меню"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen(true)}
      >
        <BurgerIcon width="22" height="17" />
      </button>
      <div className={open ? `${styles.root} ${styles.open}` : styles.root}>
        <div className={styles.backdrop} onClick={() => setOpen(false)} aria-hidden="true" />
        <div id="mobile-menu" className={styles.drawer}>
          <nav aria-label="Мобилно меню">
            <ul className={styles.list}>
              {menu.map((item) => {
                // "За него" stays a direct destination on phones. Its nested category list
                // made the compact drawer unnecessarily long and duplicated the category page.
                const hasChildren = item.href !== '/store/category/men' && (item.children?.length ?? 0) > 0
                const isExpanded = expanded === item.href
                return (
                  <li key={item.href}>
                    {hasChildren ? (
                      <button
                        type="button"
                        className={`${styles.link} ${styles.parent}`}
                        aria-expanded={isExpanded}
                        onClick={() => setExpanded(isExpanded ? null : item.href)}
                      >
                        {item.label}<span aria-hidden="true">{isExpanded ? '−' : '+'}</span>
                      </button>
                    ) : (
                      <Link href={item.href} className={styles.link} onClick={() => setOpen(false)}>
                        {item.label}
                      </Link>
                    )}
                    {hasChildren && isExpanded ? (
                      <ul className={styles.sublist}>
                        {item.children!.map((child) => (
                          <li key={child.href}>
                            <Link href={child.href} className={styles.sublink} onClick={() => setOpen(false)}>{child.label}</Link>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </nav>
          <SearchForm large onLeave={() => setOpen(false)} onRestore={restoreSearch} />
        </div>
        <button ref={closeButton} type="button" className={styles.close} aria-label="Затвори менюто" onClick={() => setOpen(false)}>
          <CloseIcon width="20" height="20" />
        </button>
      </div>
    </>
  )
}
