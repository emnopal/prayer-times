import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

/** Give it role="alert" only when it appears after something the user did. */
export function Alert({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="alert" className={cn('w-full rounded-lg border border-event bg-card px-4 py-3 text-event', className)} {...props} />
}
