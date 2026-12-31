import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/** `control` is our own size in styles.css, which tailwind-merge can't know. */
const merge = extendTailwindMerge({ extend: { theme: { spacing: ['control'] } } })

/** Joins class names; where two of them set the same thing, the last one counts. */
export const cn = (...classes: ClassValue[]) => merge(clsx(classes))
