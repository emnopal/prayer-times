import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      className={cn('h-control w-full min-w-0 rounded-md border border-input bg-card px-3 text-base transition-colors placeholder:text-muted-foreground hover:border-foreground disabled:opacity-50 aria-invalid:border-destructive', className)}
      {...props}
    />
  )
}
