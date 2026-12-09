import { useState } from 'react'

/** True once `open` has been true at least once. Used to load a sheet's code on first open only. */
export function useEverOpen(open: boolean): boolean {
  const [ever, setEver] = useState(open)
  if (open && !ever) setEver(true)
  return ever
}
