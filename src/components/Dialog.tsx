import { useEffect, useRef, type ReactNode } from 'react'
import { useText } from '../text.tsx'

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
      ref={ref}
      className="modal modal-bottom transition-none sm:modal-middle"
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => {
        if (e.target !== ref.current) return
        // Otherwise the press moves focus to the page, after it was handed back to the opener.
        e.preventDefault()
        onClose()
      }}
    >
      <div className="modal-box flex max-h-[calc(100dvh-3rem)] flex-col overflow-hidden border border-neutral bg-base-200 p-0 shadow-none transition-none sm:max-w-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-base-300 px-4 py-4 sm:px-8 sm:py-5">
          <div>
            <h2>{title}</h2>
            <p className="mt-1 text-muted">{note}</p>
          </div>
          <button className="btn btn-outline" onClick={onClose}>{t.app.close}</button>
        </div>
        <div className="min-h-0 overflow-y-auto px-4 py-6 sm:px-8 sm:py-7">{children}</div>
        {footer && <div className="border-t border-base-300 bg-base-100 px-4 py-3 sm:px-8 sm:py-4">{footer}</div>}
      </div>
    </dialog>
  )
}
