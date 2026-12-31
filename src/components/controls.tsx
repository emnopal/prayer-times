import { useId, type ReactNode } from 'react'
import { cn } from '../lib/utils.ts'
import { Alert } from './ui/alert.tsx'
import { Select, SelectContent, SelectTrigger, SelectValue } from './ui/select.tsx'
import { Switch } from './ui/switch.tsx'
import { Toggle } from './ui/toggle.tsx'

/** A row of buttons where one is chosen. */
export function Segments<T extends string>({ label, options, value, onChange }: {
  label: string
  options: { id: T; label: string }[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div className="flex w-fit max-w-full flex-wrap gap-0.5 rounded-lg border bg-card p-0.5" role="group" aria-label={label}>
      {options.map((o) => (
        <Toggle key={o.id} pressed={o.id === value} onPressedChange={() => onChange(o.id)}>{o.label}</Toggle>
      ))}
    </div>
  )
}

/** What a control needs to be tied to its label and hint. */
interface Ties { id: string; 'aria-describedby'?: string }

/** A labelled control. */
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: (ties: Ties) => ReactNode }) {
  const id = useId()
  return (
    <div className="grid gap-2">
      <label className="font-semibold" htmlFor={id}>{label}</label>
      {children({ id, 'aria-describedby': hint ? `${id}-hint` : undefined })}
      {hint && <small id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</small>}
    </div>
  )
}

/** A select. The children are SelectItems. */
export function Picker<T extends string>({ value, onChange, disabled, placeholder, className, children, ...ties }: Partial<Ties> & {
  value: T
  onChange: (value: T) => void
  disabled?: boolean
  placeholder?: string
  className?: string
  children: ReactNode
}) {
  return (
    // In a form, Radix can report an empty value while the list changes. That is never a choice.
    <Select value={value} onValueChange={(v) => v && onChange(v as T)} disabled={disabled}>
      <SelectTrigger className={className} {...ties}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  )
}

/** Segments with a visible label, for settings with only a few options. */
export const Choice = <T extends string>({ hint, ...props }: Parameters<typeof Segments<T>>[0] & { hint?: string }) => (
  <div className="grid gap-2">
    <span className="font-semibold" aria-hidden="true">{props.label}</span>
    <Segments {...props} />
    {hint && <small className="text-sm text-muted-foreground">{hint}</small>}
  </div>
)

/** On or off. A switch and not a checkbox, because it takes effect at once. */
export function Check({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex min-h-control items-start justify-between gap-4">
      <label className="flex-1 font-semibold" htmlFor={id}>
        <span id={`${id}-label`}>{label}</span>
        <small id={`${id}-hint`} className="mt-1 block text-sm font-normal text-muted-foreground">{hint}</small>
      </label>
      {/* The hint is a description, so it isn't read as part of the name. */}
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-labelledby={`${id}-label`} aria-describedby={`${id}-hint`} />
    </div>
  )
}

/** Label and value pairs, one per line. */
export function Rows({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y">
      {rows.map((r) => (
        <div key={r.label} className="flex justify-between gap-4 py-1">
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
export const TableBox = ({ label, className, children }: { label: string; className?: string; children: ReactNode }) => (
  // The inner box is absolute, so the table doesn't stretch the page.
  <div data-fill className="relative min-h-[min(20rem,80dvh)] flex-1">
    {/* The scroll padding keeps a focused button out from under the fixed header. */}
    <div className={cn('absolute inset-x-0 top-0 max-h-full scroll-pt-12 overflow-auto rounded-xl bg-card focus-visible:-outline-offset-3', className)} tabIndex={0} role="region" aria-label={label}>
      {children}
    </div>
  </div>
)

export const Notice = ({ children, alert }: { children: ReactNode; alert?: boolean }) => (
  <Alert className="my-3" role={alert ? 'alert' : undefined}>{children}</Alert>
)
