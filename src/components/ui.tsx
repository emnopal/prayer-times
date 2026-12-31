import { useId, type ReactNode } from 'preact/compat'
import { skyColour } from '../lib/sky.ts'
import { useText } from '../text.tsx'

/** A row of buttons where one is chosen. */
export function Segments<T extends string>({ label, options, value, onChange }: {
  label: string
  options: { id: T; label: string }[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div className="tabs tabs-box w-fit max-w-full gap-0.5 bg-base-100 p-1 shadow-none" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}
          className={`tab rounded-selector px-3.5 font-medium active:underline ${o.id === value ? 'bg-primary text-primary-content hover:text-primary-content' : 'text-muted hover:bg-base-300/50 hover:text-base-content'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export const SELECT = 'select w-full border-neutral text-base'

/** What a control needs to be tied to its label and hint. */
interface Ties { id: string; 'aria-describedby'?: string }

/** A labelled control. */
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: (ties: Ties) => ReactNode }) {
  const id = useId()
  return (
    <div className="grid grid-cols-1 gap-2">
      <label className="font-semibold" htmlFor={id}>{label}</label>
      {children({ id, 'aria-describedby': hint ? `${id}-hint` : undefined })}
      {hint && <small id={`${id}-hint`} className="text-sm text-muted">{hint}</small>}
    </div>
  )
}

/** Segments with a visible label, for settings with only a few options. */
export const Choice = <T extends string>({ hint, ...props }: Parameters<typeof Segments<T>>[0] & { hint?: string }) => (
  <div className="grid grid-cols-1 gap-2">
    <span className="font-semibold" aria-hidden="true">{props.label}</span>
    <Segments {...props} />
    {hint && <small className="text-sm text-muted">{hint}</small>}
  </div>
)

/** On or off. A switch and not a checkbox, because it takes effect at once. */
export function Check({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex min-h-control items-start justify-between gap-4">
      <label className="min-w-0 flex-1 font-semibold" htmlFor={id}>
        <span id={`${id}-label`}>{label}</span>
        <small id={`${id}-hint`} className="mt-1 block text-sm font-normal text-muted">{hint}</small>
      </label>
      {/* The hint is a description, so it isn't read as part of the name. */}
      <input
        id={id} type="checkbox" className="toggle checked:border-primary checked:bg-primary checked:text-primary-content"
        // A native checkbox reports its own state; ARIA doesn't allow aria-checked on it.
        // oxlint-disable-next-line jsx-a11y/role-has-required-aria-props
        role="switch"
        checked={checked} onChange={(e) => onChange(e.currentTarget.checked)} aria-labelledby={`${id}-label`} aria-describedby={`${id}-hint`}
      />
    </div>
  )
}

/**
 * The main thing on a page, on the colour of the sky at this height of the sun. The sun theme inside
 * gives everything on it colours that are readable on every sky.
 */
export const SkyPanel = ({ altitude, className = '', children }: { altitude: number; className?: string; children: ReactNode }) => (
  <div data-theme="sun" className={`overflow-hidden rounded-box bg-sky-now text-base-content ${className}`} style={{ '--sky': skyColour(altitude) }}>
    {children}
  </div>
)

/** Label and value pairs, one per line. */
export function Rows({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-base-300">
      {rows.map((r) => (
        <div key={r.label} className="flex justify-between gap-4 py-2">
          <dt>{r.label}</dt>
          <dd className="text-end font-semibold">{r.value}</dd>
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
    <div className={`absolute inset-x-0 top-0 max-h-full scroll-pt-12 overflow-auto rounded-field bg-base-100 sm:[&_:is(td,th):first-child]:ps-5 focus-visible:-outline-offset-3! ${className}`} tabIndex={0} role="region" aria-label={label}>
      {children}
    </div>
  </div>
)

export const Notice = ({ children, alert }: { children: ReactNode; alert?: boolean }) => (
  <p className="alert alert-warning alert-soft my-3 block px-3 py-2 text-base" role={alert ? 'alert' : undefined}>{children}</p>
)

/** In place of times that couldn't be calculated. */
export const Failed = () => <Notice alert>{useText().t.app.calculationFailed}</Notice>
