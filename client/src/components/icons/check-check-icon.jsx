"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const CheckCheckIcon = forwardRef((
  {
    size = 24,
    color = "currentColor",
    strokeWidth = 1.25,
    className = "",
    trigger = "hover",
    filled: filledProp = false,
    originalColor = false,
    cutoutColor,
    onClick,
    ...props
  },
  ref,
) => {
  // Light is the solid artwork in one soft tone, with no outline.
  const isLightTone = filledProp === "light";
  const filled = (isLightTone ? "dark" : filledProp);
  const [scope, animate] = useAnimate();

  const start = useCallback(() => {
    if (!scope.current) return;
    // 1. First checkmark stroke draws energetically (Delivered)
    animate(
      ".check-1",
      { pathLength: [0, 1] },
      { duration: 0.28, ease: [0.16, 1, 0.3, 1] },
    );

    // 2. Second checkmark stroke draws sequentially (Read receipt verified)
    animate(
      ".check-2",
      { pathLength: [0, 1], opacity: [0, 1] },
      { duration: 0.3, delay: 0.14, ease: [0.16, 1, 0.3, 1] },
    );
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(".check-1", { pathLength: 1 }, { duration: 0.2 });
    animate(".check-2", { pathLength: 1, opacity: 1 }, { duration: 0.2 });
    } catch {}
  }, [animate]);

  useImperativeHandle(ref, () => ({
    startAnimation: start,
    stopAnimation: stop,
  }));

  // trigger="loop": replay continuously until unmounted or trigger changes
  useEffect(() => {
    if (trigger !== "loop") return;
    start();
    const id = setInterval(() => start(), 1800);
    return () => {
      clearInterval(id);
      stop();
    };
  }, [trigger, start, stop]);

  const isSolidDark = (filled === "dark" || filled === true) && !originalColor;
  const isLight = filled === "light" && !originalColor;
  void cutoutColor;

  const firstTickColor = originalColor ? "#1D4ED8" : color;
  const secondTickColor = originalColor ? "#38BDF8" : color;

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
      onClick={(e) => {
        if (trigger === "click") start();
        onClick?.(e);
      }}
      style={{ overflow: "visible" }}
      {...props}
    >
      <g opacity={isLightTone ? 0.28 : undefined}>
      {/* Primary Delivery Checkmark */}
      <motion.path
        className="check-1"
        d="M 18 6 L 7 17 L 2 12"
        stroke={firstTickColor}
        strokeOpacity={isLight ? 0.78 : 1}
      />

      {/* Secondary Verification Read Receipt Checkmark */}
      <motion.path
        className="check-2"
        d="M 22 10 L 13.5 18.5 L 11.5 16.5"
        stroke={secondTickColor}
        initial={{ opacity: originalColor ? 1 : 0.7 }}
      />
      </g>
    </motion.svg>
  );
});

CheckCheckIcon.displayName = "CheckCheckIcon";
export default CheckCheckIcon;
