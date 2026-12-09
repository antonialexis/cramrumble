import { useEffect } from "react"
import { createScope } from "animejs"

const MEDIA = {
  reduce: "(prefers-reduced-motion: reduce)",
  desktop: "(min-width: 1024px)",
}

/**
 * Runs anime.js setup inside a scope bound to `ref`, re-running when media
 * queries change and reverting everything on unmount.
 * `setup(scope)` may return a cleanup function.
 */
export function useAnimeScope(ref, setup, deps = []) {
  useEffect(() => {
    if (!ref.current) return
    const scope = createScope({ root: ref, mediaQueries: MEDIA }).add((self) => setup(self))
    return () => scope.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
