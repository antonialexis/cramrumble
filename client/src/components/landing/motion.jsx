import { motion, useReducedMotion } from "motion/react"

import { EASE_OUT, SPRING } from "./motion-tokens"

/**
 * Scroll reveal. `variant` keeps sections from all entering the same way.
 *  - "rise": translate + blur
 *  - "clip": wipe in from the bottom edge
 *  - "tilt": slight rotation settle (for brutal cards)
 */
export function Reveal({
  children,
  className,
  delay = 0,
  variant = "rise",
  as = "div",
  ...rest
}) {
  const reduce = useReducedMotion()
  const Comp = motion[as]

  const variants = {
    rise: {
      hidden: { opacity: 0, y: 28, filter: "blur(6px)" },
      shown: { opacity: 1, y: 0, filter: "blur(0px)" },
    },
    clip: {
      hidden: { opacity: 0, clipPath: "inset(0 0 100% 0)", y: 16 },
      shown: { opacity: 1, clipPath: "inset(0 0 0% 0)", y: 0 },
    },
    tilt: {
      hidden: { opacity: 0, y: 40, rotate: -3, scale: 0.97 },
      shown: { opacity: 1, y: 0, rotate: 0, scale: 1 },
    },
  }[variant]

  const reduced = { hidden: { opacity: 0 }, shown: { opacity: 1 } }

  return (
    <Comp
      className={className}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      variants={reduce ? reduced : variants}
      transition={{ duration: variant === "clip" ? 0.9 : 0.75, ease: EASE_OUT, delay }}
      {...rest}
    >
      {children}
    </Comp>
  )
}

/** Container that staggers direct `StaggerItem` children (non-uniform via index). */
export function Stagger({ children, className, gap = 0.06, as = "div", ...rest }) {
  const Comp = motion[as]
  return (
    <Comp
      className={className}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      variants={{ shown: { transition: { staggerChildren: gap } } }}
      {...rest}
    >
      {children}
    </Comp>
  )
}

export function StaggerItem({ children, className, as = "div", ...rest }) {
  const reduce = useReducedMotion()
  const Comp = motion[as]
  return (
    <Comp
      className={className}
      variants={
        reduce
          ? { hidden: { opacity: 0 }, shown: { opacity: 1 } }
          : {
              hidden: { opacity: 0, y: 22, scale: 0.97 },
              shown: { opacity: 1, y: 0, scale: 1, transition: SPRING },
            }
      }
      {...rest}
    >
      {children}
    </Comp>
  )
}
