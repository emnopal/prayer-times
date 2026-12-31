import { Toggle as TogglePrimitive } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

/** The line around a chosen toggle has 3:1 contrast, because the tint alone is too faint to see for everyone. */
export function Toggle({ className, ...props }: ComponentProps<typeof TogglePrimitive.Root>) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle"
      className={cn(
        'inline-flex h-control min-w-control items-center justify-center rounded-md border border-transparent px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground active:translate-y-px data-[state=off]:hover:bg-muted/50 data-[state=on]:border-input data-[state=on]:bg-muted data-[state=on]:text-foreground',
        className,
      )}
      {...props}
    />
  )
}
