import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors active:translate-y-px disabled:opacity-50 disabled:active:translate-y-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:enabled:bg-primary/85',
        outline: 'border border-input bg-card hover:enabled:border-foreground hover:enabled:bg-muted',
      },
      size: {
        default: 'h-control px-4 text-sm',
        // Small beside a mouse, full size under a finger.
        sm: 'h-8 px-3 text-xs pointer-coarse:h-control',
        icon: 'size-control',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export function Button({ className, variant, size, type = 'button', ...props }: ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return <button data-slot="button" type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
