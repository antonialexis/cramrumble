"use client";;
import { forwardRef, useImperativeHandle, useCallback, useId, useEffect } from "react";
import { CUTOUT, LIGHT_FILL_OPACITY } from "./types";
import { motion, useAnimate } from "motion/react";

const FLAME_PATH =
  "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z";

export const FlameIcon = forwardRef((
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
  const rawId = useId().replace(/:/g, "");
  const gradId = `flame-grad-${rawId}`;

  const isSolid = (filled === "dark" || filled === true) && !originalColor;
  const isLight = filled === "light";
  const cutoutColor = CUTOUT;

  const flameStroke = originalColor ? "#F97316" : color;
  const innerColor = originalColor ? "#FEF08A" : isSolid ? cutoutColor : color;
  const emberColor = originalColor ? "#FBBF24" : color;

  const start = useCallback(async () => {
    if (!scope.current) return;
    // 1. Outer Flame: Organic thermal convection (buoyant lift + gentle flickers)
    const outerAnim = animate(
      ".flame-outer",
      {
        scaleY: [1, 1.12, 0.96, 1.05, 1],
        y: [0, -1.5, 0.5, -0.5, 0],
        rotate: [0, -3.5, 3, -1.5, 0],
      },
      {
        duration: 0.75,
        ease: "easeInOut",
      },
    );

    // 2. Inner Core: Rapid combustion heart pulse with upward stretch
    const innerAnim = animate(
      ".flame-inner",
      {
        scale: [1, 1.28, 0.86, 1.12, 1],
        y: [0, -2.2, 0.6, -0.8, 0],
        stroke: originalColor ? "#FEF08A" : isSolid ? cutoutColor : color,
      },
      {
        duration: 0.65,
        ease: "easeInOut",
      },
    );

    // 3. Rising Fire Spark 1: Floating upward ember from the flame tip
    const spark1Anim = animate(
      ".flame-spark-1",
      {
        y: [0, -4, -8],
        x: [0, -1.5, -3],
        scale: [0, 1.3, 0],
        opacity: [0, 1, 0],
      },
      {
        duration: 0.6,
        delay: 0.08,
        ease: "easeOut",
      },
    );

    // 4. Rising Fire Spark 2: Staggered secondary ember drift
    const spark2Anim = animate(
      ".flame-spark-2",
      {
        y: [0, -3.5, -7],
        x: [0, 1.8, 2.5],
        scale: [0, 1.1, 0],
        opacity: [0, 0.9, 0],
      },
      {
        duration: 0.65,
        delay: 0.16,
        ease: "easeOut",
      },
    );

    await Promise.all([outerAnim, innerAnim, spark1Anim, spark2Anim]);
  }, [animate, originalColor, isSolid, cutoutColor, color]);

  const stop = useCallback(async () => {
    if (!scope.current) return;
    try {
     animate(
      ".flame-outer",
      { scaleY: 1, y: 0, rotate: 0 },
      { duration: 0.25, ease: "easeOut" },
    );
    animate(
      ".flame-inner",
      { scale: 1, y: 0, stroke: innerColor },
      { duration: 0.2, ease: "easeOut" },
    );
    animate(
      ".flame-spark-1, .flame-spark-2",
      { opacity: 0, scale: 0 },
      { duration: 0.15 },
    );
    } catch {}
  }, [animate, innerColor]);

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

  return (
    <motion.svg
      ref={scope}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={flameStroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`select-none transition-colors ${className}`}
      onHoverStart={trigger === "hover" ? start : undefined}
      onHoverEnd={trigger === "hover" ? stop : undefined}
      onClick={handleClick}
      style={{ overflow: "visible" }}
      {...props}
    >
      <g opacity={isLightTone ? 0.28 : undefined}>
      {originalColor && (
        <defs>
          <linearGradient
            id={gradId}
            x1="12"
            y1="2"
            x2="12"
            y2="22"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="45%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#EF4444" />
          </linearGradient>
        </defs>
      )}

      {/* Floating Thermal Embers */}
      <motion.circle
        className="flame-spark-1"
        cx="12"
        cy="4"
        r="0.8"
        fill={emberColor}
        stroke="none"
        initial={{ opacity: 0, scale: 0 }}
      />
      <motion.circle
        className="flame-spark-2"
        cx="14"
        cy="6"
        r="0.75"
        fill={emberColor}
        stroke="none"
        initial={{ opacity: 0, scale: 0 }}
      />

      {/* Outer Flame Envelope */}
      <motion.path
        className="flame-outer"
        d={FLAME_PATH}
        fill={originalColor ? `url(#${gradId})` : isSolid ? color : isLight ? color : "none"}
        fillOpacity={isFullFill ? 1 : isLight ? LIGHT_FILL_OPACITY : 1}
        stroke={flameStroke}
        strokeWidth={strokeWidth}
        style={{ transformBox: "view-box", originX: "12px", originY: "22px" }}
      />

      {/* Inner Core Ember */}
      <motion.path
        className="flame-inner"
        d="M12 18a2.5 2.5 0 0 0 2.5-2.5c0-1.25-1-2-1.5-3-.5 1-1 1.75-1 3z"
        fill={originalColor ? "#FEF08A" : isLight ? color : isSolid ? cutoutColor : "none"}
        stroke={innerColor}
        strokeWidth={strokeWidth}
        data-cutout={isSolid ? "stroke" : undefined}
        style={{ transformBox: "view-box", originX: "12px", originY: "18px" }}
      />
      </g>
    </motion.svg>
  );
});

FlameIcon.displayName = "FlameIcon";
export default FlameIcon;
