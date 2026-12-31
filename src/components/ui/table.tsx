import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

/*
 * TableBox does the scrolling, so there is no box here. The lines belong to the cells and not to the
 * rows, because the lines of a collapsed table don't move with a header that stays in place.
 */
export function Table({ className, ...props }: ComponentProps<'table'>) {
  return <table data-slot="table" className={cn('w-full border-separate border-spacing-0 text-sm whitespace-nowrap', className)} {...props} />
}

export function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
  return <thead data-slot="table-header" className={cn('sticky top-0 z-2 bg-card text-muted-foreground', className)} {...props} />
}

export function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
  return <tbody data-slot="table-body" className={cn('[&_tr:last-child>*]:border-0', className)} {...props} />
}

export function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return <th data-slot="table-head" className={cn('border-b px-3 py-2.5 text-start align-middle font-semibold', className)} {...props} />
}

export function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return <td data-slot="table-cell" className={cn('border-b px-3 py-2.5 align-middle', className)} {...props} />
}
