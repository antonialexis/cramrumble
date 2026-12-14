"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const RepeatIcon = forwardRef((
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
    // Full 360-degree clockwise loop rotation following the natural arrow path
    await animate(
      ".repeat-loop",
      {
        rotate: [0, -20, 380, 356, 360],
        scale: [1, 0.95, 1.05, 0.98, 1],
      },
      {
        duration: 0.88,
        ease: "easeInOut",
        times: [0, 0.18, 0.72, 0.88, 1],
      },
    );
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".repeat-loop",
      { rotate: 0, scale: 1 },
      { type: "spring", stiffness: 320, damping: 24 },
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
    const id = setInterval(() => start(), 1900);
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
      <motion.g
        className="repeat-loop"
        style={{
          transformBox: "view-box",
          originX: "12px", originY: "12px",
          willChange: "transform",
        }}
      >
        {/* Top Repeat Track + Connected Arrowhead */}
        <motion.g className="repeat-half-top">
          <path d="M 3 11 V 9 A 4 4 0 0 1 7 5 H 21" />
          {filled ? (
            <polygon points="17 2 21 5 17 8" fill={strokeCol} />
          ) : (
            <polyline points="17 2 21 5 17 8" />
          )}
        </motion.g>

        {/* Bottom Repeat Track + Connected Arrowhead */}
        <motion.g className="repeat-half-bottom">
          <path d="M 21 13 V 15 A 4 4 0 0 1 17 19 H 3" />
          {filled ? (
            <polygon points="7 22 3 19 7 16" fill={strokeCol} />
          ) : (
            <polyline points="7 22 3 19 7 16" />
          )}
        </motion.g>
      </motion.g>
      </g>
    </motion.svg>
  );
});

RepeatIcon.displayName = "RepeatIcon";
export default RepeatIcon;
