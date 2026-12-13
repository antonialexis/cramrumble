"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const AtSignIcon = forwardRef((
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
  // Solid and Light fill fully; Colour keeps the artwork's own tones.
  const isFullFill = (filled === "dark" || filled === true) && !originalColor;
  const [scope, animate] = useAnimate();

  const start = useCallback(async () => {
    if (!scope.current) return;
    // 1. Unified '@' Glyph Elastic Swirl (Keeps vertical stem tangent to inner 'a' circle)
    const masterAnim = animate(
      ".atsign-master",
      {
        rotate: [0, -14, 16, -5, 0],
        scale: [1, 0.94, 1.07, 0.99, 1],
      },
      {
        duration: 0.85,
        ease: [0.22, 1, 0.36, 1],
        times: [0, 0.2, 0.52, 0.8, 1],
      },
    );

    // 2. Outer Orbital Tail Sweeps Around the Nucleus
    const orbitDrawAnim = animate(
      ".atsign-orbit",
      {
        pathLength: [0.35, 1],
      },
      {
        duration: 0.78,
        ease: [0.22, 1, 0.36, 1],
      },
    );

    // 3. Inner 'a' Bowl Subtle Pulse
    const coreAnim = animate(
      ".atsign-core",
      {
        scale: [1, 1.12, 0.96, 1],
      },
      {
        duration: 0.75,
        ease: "easeInOut",
      },
    );

    await Promise.all([masterAnim, orbitDrawAnim, coreAnim]);
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".atsign-master",
      { rotate: 0, scale: 1 },
      { type: "spring", stiffness: 340, damping: 22 },
    );
    animate(".atsign-orbit", { pathLength: 1 }, { duration: 0.2 });
    animate(
      ".atsign-core",
      { scale: 1 },
      { type: "spring", stiffness: 350, damping: 22 },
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
    const id = setInterval(() => start(), 2000);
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

  const isSolidDark = filled === "dark" || filled === true;
  const strokeCol = originalColor ? "#007AFF" : color;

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
        className="atsign-master"
        style={{
          transformBox: "view-box",
          originX: "12px", originY: "12px",
          willChange: "transform",
        }}
      >
        {/* Center Nucleus 'a' Bowl */}
        <motion.circle
          className="atsign-core"
          cx="12"
          cy="12"
          r="4"
          fill={filled || originalColor ? strokeCol : "none"}
          fillOpacity={isFullFill ? 1 : filled ? (isSolidDark ? 1 : 0.22) : originalColor ? 0.25 : 0}
          stroke={isSolidDark ? "none" : strokeCol}
          strokeWidth={isSolidDark ? 0 : strokeWidth}
          style={{
            transformBox: "view-box",
            originX: "12px", originY: "12px",
            willChange: "transform",
          }}
        />

        {/* Outer Orbital Tail Loop */}
        <motion.path
          className="atsign-orbit"
          d="M 16 8 V 13 A 3 3 0 0 0 22 13 V 12 A 10 10 0 1 0 18 20"
          initial={{ pathLength: 1 }}
        />
      </motion.g>
      </g>
    </motion.svg>
  );
});

AtSignIcon.displayName = "AtSignIcon";
export default AtSignIcon;