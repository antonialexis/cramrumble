"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const ShuffleIcon = forwardRef((
  {
    size = 24,
    color = "currentColor",
    strokeWidth = 1.25,
    className = "",
    trigger = "hover",
    filled: filledProp = false,
    originalColor = false,
    onClick,
    cutoutColor: _cutoutColor,
    ...props
  },
  ref,
) => {
  // Light is the solid artwork in one soft tone, with no outline.
  const isLightTone = filledProp === "light";
  const filled = (isLightTone ? "dark" : filledProp);
  const [scope, animate] = useAnimate();

  const start = useCallback(async () => {
    if (!scope.current) return;
    // 1. Primary Bottom-Left to Top-Right S-Track Draw & Surge
    const trackUpAnim = animate(
      ".shuffle-track-up",
      {
        pathLength: [0.3, 1],
        opacity: [0.5, 1],
      },
      {
        duration: 0.65,
        ease: [0.22, 1, 0.36, 1],
      },
    );

    const headUpAnim = animate(
      ".shuffle-head-up",
      {
        x: [0, -2, 1.8, -0.4, 0],
        scale: [1, 0.9, 1.15, 1],
      },
      {
        duration: 0.75,
        ease: [0.22, 1, 0.36, 1],
        times: [0, 0.22, 0.58, 0.84, 1],
      },
    );

    // 2. Secondary Top-Left to Bottom-Right S-Track Draw & Staggered Surge
    const trackDownAnim = animate(
      ".shuffle-track-down",
      {
        pathLength: [0.3, 1],
        opacity: [0.5, 1],
      },
      {
        duration: 0.65,
        delay: 0.08,
        ease: [0.22, 1, 0.36, 1],
      },
    );

    const headDownAnim = animate(
      ".shuffle-head-down",
      {
        x: [0, -2, 1.8, -0.4, 0],
        scale: [1, 0.9, 1.15, 1],
      },
      {
        duration: 0.75,
        delay: 0.08,
        ease: [0.22, 1, 0.36, 1],
        times: [0, 0.22, 0.58, 0.84, 1],
      },
    );

    await Promise.all([
      trackUpAnim,
      headUpAnim,
      trackDownAnim,
      headDownAnim,
    ]);
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".shuffle-track-up, .shuffle-track-down",
      { pathLength: 1, opacity: 1 },
      { duration: 0.2 },
    );
    animate(
      ".shuffle-head-up, .shuffle-head-down",
      { x: 0, scale: 1 },
      { type: "spring", stiffness: 340, damping: 22 },
    );
    } catch {}
  }, [animate]);

  useImperativeHandle(ref, () => ({
    startAnimation: start,
    stopAnimation: stop,
  }));

  useEffect(() => {
    if (trigger !== "loop") return;
    start();
    const id = setInterval(() => start(), 1800);
    return () => {
      clearInterval(id);
      stop();
    };
  }, [trigger, start, stop]);

  const handleClick = (e) => {
    if (trigger === "click") {
      start();
    }
    onClick?.(e);
  };

  const strokeCol = originalColor ? "#FA243C" : color;

  return (
    <motion.svg
      ref={scope}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={strokeCol}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`select-none ${className}`}
      onHoverStart={trigger === "hover" ? start : undefined}
      onHoverEnd={trigger === "hover" ? stop : undefined}
      onClick={handleClick}
      style={{ overflow: "visible" }}
      {...props}
    >
      <g opacity={isLightTone ? 0.28 : undefined}>
      {/* Top-Left to Bottom-Right Broken Crossover Track */}
      <motion.path
        className="shuffle-track-down"
        d="M 2 6 H 4.5 C 7 6 8.5 7.2 9.8 9.2 M 14.2 14.8 C 15.5 16.8 17 18 19.5 18 H 21"
        initial={{ pathLength: 1 }}
      />

      {/* Bottom-Left to Top-Right Continuous S-Curve Track */}
      <motion.path
        className="shuffle-track-up"
        d="M 2 18 H 4.5 C 8.5 18 10.5 6 15.5 6 H 21"
        initial={{ pathLength: 1 }}
      />

      {/* Upper Right Arrowhead */}
      <motion.g
        className="shuffle-head-up"
        style={{
          transformBox: "view-box",
          originX: "19px", originY: "6px",
          willChange: "transform",
        }}
      >
        {filled ? (
          <polygon points="17 3 21 6 17 9" fill={strokeCol} />
        ) : (
          <polyline points="17 3 21 6 17 9" />
        )}
      </motion.g>

      {/* Lower Right Arrowhead */}
      <motion.g
        className="shuffle-head-down"
        style={{
          transformBox: "view-box",
          originX: "19px", originY: "18px",
          willChange: "transform",
        }}
      >
        {filled ? (
          <polygon points="17 15 21 18 17 21" fill={strokeCol} />
        ) : (
          <polyline points="17 15 21 18 17 21" />
        )}
      </motion.g>
      </g>
    </motion.svg>
  );
});

ShuffleIcon.displayName = "ShuffleIcon";
export default ShuffleIcon;