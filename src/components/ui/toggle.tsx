import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

/** The line around a chosen toggle has 3:1 contrast, because the tint alone is too faint to see for everyone. */
export function Toggle({ className, pressed, ...props }: ComponentProps<'button'> & { pressed: boolean }) {
  return (
    <button
      data-slot="toggle" type="button" aria-pressed={pressed}
      className={cn(
        'inline-flex h-control min-w-control items-center justify-center rounded-md border border-transparent px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:not-aria-pressed:bg-muted/50 hover:text-foreground active:translate-y-px aria-pressed:border-input aria-pressed:bg-muted aria-pressed:text-foreground',
        className,
      )}
      {...props}
    />
  )
}
