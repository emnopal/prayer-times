import { Select as SelectPrimitive } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'
import { Chevron } from './chevron.tsx'

export const Select = SelectPrimitive.Root
export const SelectGroup = SelectPrimitive.Group
export const SelectValue = SelectPrimitive.Value

export function SelectTrigger({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn('flex h-control w-full min-w-0 items-center justify-between gap-2 rounded-md border border-input bg-card px-3 text-start text-base text-foreground transition-colors hover:enabled:border-foreground disabled:opacity-50 data-[placeholder]:text-muted-foreground *:first:truncate', className)}
      {...props}
    >
      {children}
      <Chevron />
    </SelectPrimitive.Trigger>
  )
}

export function SelectContent({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      {/* The shadow lifts the list off the fields that it covers. */}
      <SelectPrimitive.Content
        data-slot="select-content" position="popper" sideOffset={4}
        className={cn('z-50 max-h-[min(24rem,var(--radix-select-content-available-height))] max-w-(--radix-select-content-available-width) min-w-(--radix-select-trigger-width) overflow-hidden rounded-md border border-input bg-popover text-popover-foreground shadow-lg', className)}
        {...props}
      >
        <SelectPrimitive.ScrollUpButton className="flex h-6 items-center justify-center"><Chevron className="rotate-180" /></SelectPrimitive.ScrollUpButton>
        <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
        <SelectPrimitive.ScrollDownButton className="flex h-6 items-center justify-center"><Chevron /></SelectPrimitive.ScrollDownButton>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

export function SelectLabel({ className, ...props }: ComponentProps<typeof SelectPrimitive.Label>) {
  return <SelectPrimitive.Label data-slot="select-label" className={cn('px-2.5 pt-3 pb-1 text-sm text-muted-foreground', className)} {...props} />
}

export function SelectItem({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn('flex min-h-9 items-center justify-between gap-3 rounded-sm px-2.5 py-1.5 select-none focus:bg-primary focus:text-primary-foreground focus:outline-none pointer-coarse:min-h-control', className)}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator>
        <svg className="size-3 flex-none" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 6.5 4.5 9.5 10.5 2.5" className="fill-none stroke-current" strokeWidth={2} /></svg>
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}
