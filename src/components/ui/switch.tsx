import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

/** The browser's own checkbox, drawn and announced as a switch. */
export function Switch({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="switch" type="checkbox"
      // A native checkbox reports its own state; ARIA doesn't allow aria-checked on it.
      // oxlint-disable-next-line jsx-a11y/role-has-required-aria-props
      role="switch"
      className={cn('inline-flex h-6 w-10 shrink-0 cursor-pointer appearance-none items-center rounded-full border border-input bg-card p-0.5 transition-colors before:block before:size-4.5 before:rounded-full before:bg-input before:transition-transform hover:border-foreground checked:border-primary checked:bg-primary checked:before:translate-x-4 checked:before:bg-primary-foreground rtl:checked:before:-translate-x-4', className)}
      {...props}
    />
  )
}
