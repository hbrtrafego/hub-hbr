'use client'

import { useState, useRef, useEffect } from 'react'

interface Option<T extends string> {
  value: T
  label: string
  meta?: React.ReactNode  // avatar, color dot, etc.
}

interface Props<T extends string> {
  label:    string
  options:  Option<T>[]
  selected: T[]
  onToggle: (val: T) => void
}

export default function FilterDropdown<T extends string>({ label, options, selected, onToggle }: Props<T>) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  const count = selected.length
  const active = count > 0

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition select-none ${
          active
            ? 'bg-accent/10 border-accent/30 text-accent'
            : 'bg-card border-edge text-dim hover:border-edge-strong hover:text-ink'
        }`}>
        {label}{active ? ` (${count})` : ''}
        <svg className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute top-full mt-1.5 left-0 z-50 bg-elevated border border-edge rounded-xl shadow-modal min-w-[160px] py-1.5 overflow-hidden">
          {options.map(opt => {
            const checked = selected.includes(opt.value)
            return (
              <label key={opt.value}
                className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer transition ${checked ? 'bg-accent/5' : 'hover:bg-overlay'}`}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(opt.value)}
                  className="rounded border-edge-strong text-accent focus:ring-accent focus:ring-1 bg-elevated"
                  onClick={e => e.stopPropagation()}
                />
                {opt.meta && <span className="flex-shrink-0">{opt.meta}</span>}
                <span className={`text-xs ${checked ? 'text-ink font-medium' : 'text-dim'}`}>{opt.label}</span>
              </label>
            )
          })}
          {options.length === 0 && (
            <p className="px-3 py-2 text-xs text-faint">Nenhuma opção</p>
          )}
        </div>
      )}
    </div>
  )
}
