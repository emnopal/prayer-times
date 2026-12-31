import { useLayoutEffect, useRef, type ReactNode } from 'preact/compat'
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
  // Before the paint, so that a key pressed at once goes to the dialog and not to the page.
  useLayoutEffect(() => {
    const el = ref.current!
    const opener = document.activeElement as HTMLElement | null
    if (!el.open) el.showModal()
    // The browser focuses the first button, which is Close. On a touch screen it stays there, because focus in a field
    // opens the keyboard over the rest of the window before anyone has seen it.
    if (!matchMedia('(pointer: coarse)').matches) el.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => {
      el.close()
      // The dialog is already off the page by now, so the browser can't hand focus back itself.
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
      <div className="modal-box flex h-[calc(100dvh-3rem)] max-h-[calc(100dvh-3rem)] flex-col short:h-[calc(100dvh-1rem)] short:max-h-[calc(100dvh-1rem)] sm:max-h-[min(52rem,100dvh-3rem)] overflow-hidden border border-base-300 bg-base-200 p-0 shadow-none transition-none sm:max-w-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-base-300 px-4 py-4 sm:px-8 sm:py-6 short:items-center short:py-2">
          <div className="min-w-0 short:flex short:flex-wrap short:items-baseline short:gap-x-4">
            <h2>{title}</h2>
            <p className="mt-1 text-muted">{note}</p>
          </div>
          <button className="btn btn-soft flex-none" onClick={onClose}>{t.app.close}</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8 short:py-4">{children}</div>
        {footer && <div className="border-t border-base-300 bg-base-100 px-4 py-3 sm:px-8 sm:py-4 short:py-2">{footer}</div>}
      </div>
    </dialog>
  )
}
