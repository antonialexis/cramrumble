"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const ArrowUpNudgeIcon = forwardRef((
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
    // Leaves in the direction it points, then arrives from the opposite side.
    // The jump between the two happens while it is invisible.
    await animate(
      ".aun-head, .aun-shaft",
      { y: [0, -11, 11, 0], opacity: [1, 0, 0, 1] },
      { duration: 0.72, ease: "easeInOut", times: [0, 0.46, 0.47, 1] },
    );
  }, [animate, scope]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    animate(".aun-head, .aun-shaft", { y: 0, opacity: 1 }, { duration: 0.2 });
  }, [animate, scope]);

  useImperativeHandle(ref, () => ({
    startAnimation: start,
    stopAnimation: stop,
  }));

  useEffect(() => {
    if (trigger !== "loop") return;
    start();
    const id = setInterval(() => start(), 2100);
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
  const strokeCol = originalColor ? "#10B981" : color;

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
      <motion.line
        className="aun-shaft"
        x1="12"
        y1="19.5"
        x2="12"
        y2="5.5"
        stroke={strokeCol}
        style={{
          transformBox: "view-box",
          originX: "12px", originY: "19.5px",
          willChange: "transform",
        }}
      />
      <motion.polyline
        className="aun-head"
        points="6.5 10.8 12 5 17.5 10.8"
        stroke={strokeCol}
        fill="none"
        style={{ willChange: "transform" }}
      />
      </g>
    </motion.svg>
  );
});

ArrowUpNudgeIcon.displayName = "ArrowUpNudgeIcon";
export default ArrowUpNudgeIcon;
