import { useState } from 'react'

interface Props {
  label: string
  value: number
  min: number
  max: number
  /** Decimal places kept. */
  decimals?: number
  onCommit: (n: number) => void
}

/**
 * Keeps what is being typed as text and commits it on Enter or on leaving the field, so
 * half-typed values such as "-" are left alone. Text that isn't a number reverts.
 */
export function NumberField({ label, value, min, max, decimals = 0, onCommit }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  function commit() {
    const text = (draft ?? '').trim().replace('−', '-').replace(',', '.')
    const n = Number(text)
    if (text !== '' && Number.isFinite(n)) onCommit(Number(Math.max(min, Math.min(max, n)).toFixed(decimals)))
    setDraft(null)
  }
  return (
    <label className="grid gap-1">
      <span>{label}</span>
      <input
        className="input w-full border-neutral text-base" type="text" value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit()
          else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault()
            setDraft(null)
            onCommit(Math.max(min, Math.min(max, value + (e.key === 'ArrowUp' ? 1 : -1))))
          }
        }}
      />
    </label>
  )
}
