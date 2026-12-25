import type { ReactNode } from 'react'

/** A row of buttons where one is chosen. */
export function Segments<T extends string>({ label, options, value, onChange }: {
  label: string
  options: { id: T; label: string }[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div className="tabs tabs-box w-fit bg-base-300 p-0.5 shadow-none" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}
          className={`tab px-3 active:underline ${o.id === value ? 'bg-primary text-primary-content hover:text-primary-content' : 'text-base-content hover:bg-base-100'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export const SELECT = 'select w-full border-neutral text-base'

/** A labelled control. */
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="font-semibold">{label}</span>
      {children}
      {hint && <small className="text-sm text-muted">{hint}</small>}
    </label>
  )
}

/** Segments with a visible label, for settings with only a few options. */
export const Choice = <T extends string>({ hint, ...props }: Parameters<typeof Segments<T>>[0] & { hint?: string }) => (
  <div className="grid gap-1.5">
    <span className="font-semibold" aria-hidden="true">{props.label}</span>
    <Segments {...props} />
    {hint && <small className="text-sm text-muted">{hint}</small>}
  </div>
)

export function Check({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-control items-start gap-3">
      <input
        type="checkbox" className="checkbox checkbox-primary mt-0.5 border-neutral"
        checked={checked} onChange={(e) => onChange(e.target.checked)}
      />
      <span className="font-semibold">
        {label}
        <small className="mt-0.5 block text-sm font-normal text-muted">{hint}</small>
      </span>
    </label>
  )
}

/** Label and value pairs, one per line. */
export function Rows({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl>
      {rows.map((r) => (
        <div key={r.label} className="flex justify-between gap-4 border-b border-base-300 py-1">
          <dt>{r.label}</dt>
          <dd className="text-right font-semibold">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * A long table that scrolls by itself in the height that is left on the screen. App.tsx looks for
 * data-fill to make the page as tall as the screen, and the section around this must be a flex column.
 */
export const TableBox = ({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) => (
  // The inner box is absolute, so the table doesn't stretch the page.
  <div data-fill className="relative min-h-[min(20rem,80dvh)] flex-1">
    {/* The scroll padding keeps a focused button out from under the fixed header. */}
    <div className={`absolute inset-x-0 top-0 max-h-full scroll-pt-12 overflow-auto rounded-box bg-base-100 focus-visible:-outline-offset-3 ${className}`} tabIndex={0} role="region" aria-label={label}>
      {children}
    </div>
  </div>
)

export const Notice =({ children, alert }: { children: ReactNode; alert?: boolean }) => (
  <p className="alert alert-warning alert-soft my-3 block px-3 py-2 text-base" role={alert ? 'alert' : undefined}>{children}</p>
)
