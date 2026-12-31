import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'
import { Chevron } from './chevron.tsx'

/** The browser's own select, so a phone shows its own picker. `className` sets the box around it. */
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <div className={cn('relative w-full min-w-0 text-foreground', className)}>
      <select
        data-slot="select"
        className="h-control w-full cursor-pointer appearance-none truncate rounded-md border border-input bg-card ps-3 pe-8 text-base transition-colors hover:enabled:border-foreground disabled:cursor-not-allowed disabled:opacity-50 [&_:is(option,optgroup)]:bg-popover"
        {...props}
      />
      <Chevron className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2" />
    </div>
  )
}
