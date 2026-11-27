import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Preference } from '../theme'
import './ThemeControl.css'

/** Off the initial chunk. The resume page's shell budget is 95 KB gzipped. */
const Glass = lazy(() => import('@samasante/liquid-glass').then((mod) => ({ default: mod.Glass })))

/** One rounded pill under the trigger; the open list hangs inside the same shape. ADR-0015. */
const GLASS_RADIUS = 18
const GLASS_OPTICS = {
  frost: 0,
  dispersion: 0.8,
  bend: 1,
  bendWidth: 0.9,
  depth: 1,
  curvature: 0.15,
  strength: 0.18,
  sheen: 0.45,
  sheenWidth: 4,
}

const options = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const satisfies ReadonlyArray<{ value: Preference; label: string }>

const LABEL: Record<Preference, string> = {
  light: 'Light',
  dark: 'Dark',
  system: 'System',
}

export function ThemeControl({
  preference,
  onChange,
}: {
  preference: Preference
  onChange: (next: Preference, origin: DOMRect, group: HTMLElement) => void
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [box, setBox] = useState<{ width: number; height: number } | null>(null)

  // Measure the trigger so the glass sits exactly over it.
  useLayoutEffect(() => {
    const button = buttonRef.current
    if (!button) return
    const place = () => setBox({ width: button.offsetWidth, height: button.offsetHeight })
    place()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(place)
    observer.observe(button)
    return () => observer.disconnect()
  }, [])

  // An outside press closes the menu. Escape is handled on the menu itself.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  function openMenu(andFocus = true) {
    setOpen(true)
    if (!andFocus) return
    requestAnimationFrame(() => listRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus())
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openMenu()
    }
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      buttonRef.current?.focus()
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const items = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])
    if (items.length === 0) return
    const at = items.indexOf(document.activeElement as HTMLButtonElement)
    const step = event.key === 'ArrowDown' ? 1 : -1
    const next = at === -1 ? (step === 1 ? 0 : items.length - 1) : (at + step + items.length) % items.length
    items[next]?.focus()
  }

  function choose(next: Preference) {
    const origin = rootRef.current?.getBoundingClientRect()
    const group = rootRef.current
    setOpen(false)
    if (!origin || !group) return
    onChange(next, origin, group)
  }

  return (
    <div ref={rootRef} className="theme-dropdown" data-open={open ? 'true' : undefined}>
      {box ? (
        <Suspense
          fallback={
            <span className="theme-glass" style={{ width: box.width, height: box.height }} aria-hidden="true" />
          }
        >
          <Glass
            className="theme-glass"
            radius={GLASS_RADIUS}
            optics={GLASS_OPTICS}
            style={{ width: box.width, height: box.height }}
            aria-hidden="true"
          >
            <span className="theme-glass-face" />
          </Glass>
        </Suspense>
      ) : null}
      <button
        ref={buttonRef}
        type="button"
        className="theme-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Theme: ${LABEL[preference]}`}
        onClick={() => (open ? setOpen(false) : openMenu(false))}
        onKeyDown={onTriggerKeyDown}
      >
        <span className="theme-trigger-label">{LABEL[preference]}</span>
        <svg className="theme-caret" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M2.5 4.5 L6 8 L9.5 4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open ? (
        <ul ref={listRef} className="theme-menu" role="menu" aria-label="Theme" onKeyDown={onMenuKeyDown}>
          {options.map((option) => (
            <li key={option.value} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={preference === option.value}
                className={preference === option.value ? 'theme-option is-selected' : 'theme-option'}
                onClick={() => choose(option.value)}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
