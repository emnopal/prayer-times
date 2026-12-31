import { useEffect, useRef, type ReactNode } from 'react'
import { useText } from '../text.tsx'
import { Button } from './ui/button.tsx'

interface Props {
  title: string
  /** One line under the title. */
  note: ReactNode
  onClose: () => void
  /** Stays in view below the scrolling part. */
  footer?: ReactNode
  children: ReactNode
}

/** A centred window; on phones, a sheet from the bottom edge, as wide as the screen. */
export function Dialog({ title, note, onClose, footer, children }: Props) {
  const { t } = useText()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    const opener = document.activeElement as HTMLElement | null
    if (!el.open) el.showModal()
    // React drops the autofocus attribute, so the browser would focus the Close button.
    el.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => {
      el.close()
      // React has already removed the dialog by now, so the browser can't hand focus back itself.
      opener?.focus()
    }
  }, [])
  return (
    // Clicking outside is a shortcut; Escape and the Close button do the same.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref} data-slot="dialog" aria-label={title}
      className="mt-auto max-h-[calc(100dvh-3rem)] w-full max-w-none flex-col overflow-hidden rounded-t-xl border border-input bg-background text-foreground backdrop:bg-black/50 open:flex sm:m-auto sm:max-w-2xl sm:rounded-xl"
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => {
        // The parts inside fill the dialog, so only its backdrop has the dialog itself as the target.
        if (e.target !== ref.current) return
        // Otherwise the press moves focus to the page, after it was handed back to the opener.
        e.preventDefault()
        onClose()
      }}
    >
      <div className="flex items-start justify-between gap-4 border-b px-4 py-4 sm:px-8 sm:py-6">
        <div>
          <h2>{title}</h2>
          <p className="mt-1.5 text-muted-foreground">{note}</p>
        </div>
        <Button variant="outline" onClick={onClose}>{t.app.close}</Button>
      </div>
      <div className="min-h-0 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">{children}</div>
      {footer && <div className="border-t bg-card px-4 py-3 sm:px-8 sm:py-4">{footer}</div>}
    </dialog>
  )
}
