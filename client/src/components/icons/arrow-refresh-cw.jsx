"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const ArrowRefreshCwIcon = forwardRef((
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

    await animate(
      ".ref-rig",
      { rotate: [0, 360] },
      { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
    );

    if (scope.current) {
      await animate(".ref-rig", { rotate: 0 }, { duration: 0 });
    }
  }, [animate, scope]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".ref-rig",
      { rotate: 0 },
      { type: "spring", stiffness: 360, damping: 24, mass: 0.5 },
    );
    } catch {}
  }, [animate, scope]);

  useImperativeHandle(ref, () => ({
    startAnimation: start,
    stopAnimation: stop,
  }));

  useEffect(() => {
    if (trigger !== "loop") return;
    start();
    const id = setInterval(() => start(), 2200);
    return () => {
      clearInterval(id);
      stop();
    };
  }, [trigger, start, stop]);

  const handleClick = (e) => {
    if (trigger === "click") start();
    onClick?.(e);
  };

  const isSolidDark = (filled === "dark" || filled === true) && !originalColor;
  const strokeCol = originalColor ? "#0EA5E9" : color;

  return (
    <motion.svg
      ref={scope}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={isSolidDark ? strokeWidth * 1.15 : strokeWidth}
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
      <g transform="translate(12, 12)">
        <motion.g
          className="ref-rig"
          stroke={strokeCol}
          style={{ transformBox: "view-box", originX: "0px", originY: "0px", willChange: "transform" }}
        >
          <path d="M 8 -2.8 A 8.4 8.4 0 1 0 7.6 3.5" fill="none" />
          <polyline points="8.4 -7 8.2 -2.6 3.8 -3" fill="none" />
        </motion.g>
      </g>
      </g>
    </motion.svg>
  );
});

ArrowRefreshCwIcon.displayName = "ArrowRefreshCwIcon";
export default ArrowRefreshCwIcon;
