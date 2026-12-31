import { useText } from '../text.tsx'
import { Notice } from './controls.tsx'

/** Shown in place of times while they are worked out, or when that fails. */
export function Status({ failed }: { failed: boolean }) {
  const { t } = useText()
  return failed ? <Notice alert>{t.app.calculationFailed}</Notice> : <p className="my-4 text-muted-foreground" role="status">{t.app.calculating}</p>
}
