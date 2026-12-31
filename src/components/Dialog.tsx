import { Dialog as DialogPrimitive } from 'radix-ui'
import { useState, type ReactNode } from 'react'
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
  // The buttons that open a dialog are in the page header, outside Radix, so it can't find the way back itself.
  const [opener] = useState(() => document.activeElement as HTMLElement | null)
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay data-slot="dialog-overlay" className="fixed inset-0 z-40 bg-black/50" />
        <DialogPrimitive.Content
          data-slot="dialog-content"
          className="fixed inset-x-0 bottom-0 z-40 flex max-h-[calc(100dvh-3rem)] flex-col overflow-hidden rounded-t-xl border border-input bg-background sm:inset-0 sm:m-auto sm:h-fit sm:max-w-2xl sm:rounded-xl"
          onOpenAutoFocus={(e) => {
            const field = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('[data-autofocus]')
            if (!field) return
            e.preventDefault()
            field.focus()
          }}
          onCloseAutoFocus={(e) => { e.preventDefault(); opener?.focus() }}
        >
          <div className="flex items-start justify-between gap-4 border-b px-4 py-4 sm:px-8 sm:py-6">
            <div>
              <DialogPrimitive.Title>{title}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-1.5 text-muted-foreground">{note}</DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close asChild><Button variant="outline">{t.app.close}</Button></DialogPrimitive.Close>
          </div>
          <div className="min-h-0 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">{children}</div>
          {footer && <div className="border-t bg-card px-4 py-3 sm:px-8 sm:py-4">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
