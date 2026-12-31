import { Switch as SwitchPrimitive } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn('inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-input p-0.5 transition-colors hover:border-foreground data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=unchecked]:bg-card', className)}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="block size-4.5 rounded-full transition-transform data-[state=checked]:translate-x-4 data-[state=checked]:bg-primary-foreground data-[state=unchecked]:bg-input rtl:data-[state=checked]:-translate-x-4"
      />
    </SwitchPrimitive.Root>
  )
}
