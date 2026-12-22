import React from 'react'

const badgeStyles = {
  Healthy: 'bg-teal-50 text-teal-800 border-teal-200',
  Distressed: 'bg-amber-50 text-amber-800 border-amber-200',
  Failed: 'bg-rose-50 text-rose-800 border-rose-200',
}

export function StatusBadge({ status }) {
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ' +
        (badgeStyles[status] || 'bg-slate-100 text-slate-700 border-slate-200')
      }
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{
          background:
            status === 'Healthy' ? '#078875' : status === 'Distressed' ? '#b56308' : '#d73951',
        }}
        aria-hidden="true"
      />
      {status}
    </span>
  )
}

export function DeltaBadge({ delta, format = v => String(v), lowerIsBetter = true }) {
  if (delta === 0 || Number.isNaN(delta)) {
    return (
      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
        No change
      </span>
    )
  }
  const good = lowerIsBetter ? delta < 0 : delta > 0
  const prefix = delta > 0 ? '+' : '−'
  return (
    <span
      className={
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ' +
        (good ? 'bg-teal-50 text-teal-800' : 'bg-rose-50 text-rose-800')
      }
    >
      {prefix}
      {format(Math.abs(delta))}
    </span>
  )
}

export function ErrorBanner({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div
      role="alert"
      className="panel border-rose-200 bg-rose-50/60 p-5 self-start flex flex-wrap items-center justify-between gap-4"
    >
      <div className="min-w-0">
        <p className="font-semibold text-rose-900">{title}</p>
        <p className="text-sm text-rose-700 mt-0.5 [overflow-wrap:anywhere]">
          {message || 'Check that the local FinShield server is running and try again.'}
        </p>
      </div>
      {onRetry && (
        <button type="button" className="btn border-rose-200 text-rose-800 hover:bg-rose-100" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}

export function LoadingPanel({ label = 'Loading…', cards = 0 }) {
  return (
    <div className="min-w-0 space-y-4" role="status" aria-live="polite">
      {cards > 0 && (
        <div className={'grid gap-3 grid-cols-2 ' + (cards === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4')}>
          {Array.from({ length: cards }, (_, i) => (
            <div key={i} className="panel p-4 space-y-3 animate-pulse">
              <div className="h-3.5 w-24 rounded bg-slate-200" />
              <div className="h-7 w-20 rounded bg-slate-200" />
              <div className="h-3 w-28 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}
      <div className="panel p-8 space-y-4 animate-pulse">
        <div className="flex items-center gap-3">
          <span className="inline-block w-4 h-4 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
          <span className="text-sm font-medium text-slate-600">{label}</span>
        </div>
        <div className="h-4 w-3/4 rounded bg-slate-100" />
        <div className="h-4 w-1/2 rounded bg-slate-100" />
        <div className="h-32 w-full rounded-xl bg-slate-100" />
      </div>
    </div>
  )
}

export function SortHeader({ label, sortKey, current, onSort, align = 'right' }) {
  const active = current.key === sortKey
  const arrow = active ? (current.dir === 'asc' ? '↑' : '↓') : ''
  return (
    <th style={{ textAlign: align }}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={
          'inline-flex items-center gap-1 font-semibold uppercase tracking-wide text-[11px] hover:text-slate-900 ' +
          (active ? 'text-blue-700' : 'text-slate-500')
        }
      >
        <span>{label}</span>
        <span className="w-2.5 text-center" aria-hidden="true">
          {arrow}
        </span>
      </button>
    </th>
  )
}

export function RandomSeedButton({ onPick }) {
  return (
    <button
      type="button"
      className="btn px-2.5 py-2 text-xs shrink-0"
      title="Pick a random seed"
      aria-label="Randomize seed"
      onClick={() => onPick(Math.floor(Math.random() * 1000000))}
    >
      Random
    </button>
  )
}
