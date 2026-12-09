import { useEffect, useState } from 'react'

/** Current unix time in seconds, refreshed every `everyMs` (default 30s). */
export function useNowSec(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), everyMs)
    return () => clearInterval(id)
  }, [everyMs])
  return now
}
