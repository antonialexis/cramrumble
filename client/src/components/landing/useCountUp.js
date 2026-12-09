import { useEffect, useRef, useState } from "react"
import { animate, useReducedMotion } from "motion/react"

/** Animates a displayed integer toward `value` (ease-out, interruptible). */
export function useCountUp(value, duration = 0.8) {
  const reduce = useReducedMotion()
  const [display, setDisplay] = useState(value)
  const from = useRef(value)

  useEffect(() => {
    if (reduce) {
      from.current = value
      return
    }
    const controls = animate(from.current, value, {
      duration,
      ease: [0.23, 1, 0.32, 1],
      onUpdate: (v) => {
        from.current = v
        setDisplay(Math.round(v))
      },
    })
    return () => controls.stop()
  }, [value, duration, reduce])

  return reduce ? value : display
}
