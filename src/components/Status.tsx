import { Notice } from './ui.tsx'

/** Shown in place of times while they are worked out, or when that fails. */
export function Status({ failed }: { failed: boolean }) {
  return failed ? (
    <Notice alert>
      The times for this place couldn’t be calculated. Check the coordinates and time zone under Change location.
    </Notice>
  ) : (
    <p className="my-4 text-muted" role="status">Calculating prayer times…</p>
  )
}
