import { expect, test } from 'bun:test'
import { cn } from '../../src/lib/utils.ts'

test('the last class counts, for our own control size too', () => {
  expect(cn('h-control px-4', false, 'h-8')).toBe('px-4 h-8')
  expect(cn('size-4', 'size-control')).toBe('size-control')
})
