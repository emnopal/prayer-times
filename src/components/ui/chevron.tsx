import { cn } from '../../lib/utils.ts'

/** Points down: this opens. Turn it with a rotate class. */
export const Chevron = ({ className }: { className?: string }) => (
  <svg className={cn('size-3 flex-none', className)} viewBox="0 0 12 12" aria-hidden="true">
    <path d="M1 3.5 6 8.5 11 3.5" className="fill-none stroke-current" strokeWidth={2} />
  </svg>
)
