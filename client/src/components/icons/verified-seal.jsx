"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect, useRef } from "react";
import { motion, useAnimate } from "motion/react";

export const VerifiedSealIcon = forwardRef((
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
  // Solid and Light fill fully; Colour keeps the artwork's own tones.
  const isFullFill = (filled === "dark" || filled === true) && !originalColor;
  const [scope, animate] = useAnimate();
  const runIdRef = useRef(0);

  const start = useCallback(async () => {
    if (!scope.current) return;
    const runId = ++runIdRef.current;

    // 1. Rosette Seal spins smoothly and pops
    const sealAnim = animate(
      ".ver-seal",
      { rotate: [0, 360], scale: [1, 1.08, 1] },
      { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
    );

    // 2. Checkmark traces cleanly inside
    const checkAnim = animate(
      ".ver-check",
      { pathLength: [0, 1] },
      { duration: 0.55, delay: 0.14, ease: "easeOut" },
    );

    await Promise.all([sealAnim, checkAnim]);
    if (scope.current && runIdRef.current === runId) {
      await animate(".ver-seal", { rotate: 0 }, { duration: 0 });
    }
  }, [animate, scope]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     runIdRef.current++;
    animate(".ver-seal", { rotate: 0, scale: 1 }, { type: "spring", stiffness: 360, damping: 24, mass: 0.5 });
    animate(".ver-check", { pathLength: 1 }, { duration: 0.2 });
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
  const isLight = filled === "light" && !originalColor;
  const activeCutout =
    cutoutColor ?? "var(--snapicon-cutout, var(--card, #FFFFFF))";

  const badgeStroke = originalColor ? "#0284C7" : color;
  const badgeFill = originalColor ? "#0EA5E9" : filled ? color : "none";
  const checkColor = originalColor
    ? "#FFFFFF"
    : isSolidDark
      ? activeCutout
      : color;

  return (
    <motion.svg
      ref={scope}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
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
      <g transform="translate(12, 12)">
        {/* Scalloped Rosette */}
        <motion.path
          className="ver-seal"
          d="M 0 -9.2 L 2.5 -7.5 L 5.5 -7.8 L 6.8 -5.1 L 9.2 -3.4 L 8.5 -0.4 L 9.2 2.6 L 6.8 4.4 L 5.5 7.2 L 2.5 7 L 0 9.2 L -2.5 7 L -5.5 7.2 L -6.8 4.4 L -9.2 2.6 L -8.5 -0.4 L -9.2 -3.4 L -6.8 -5.1 L -5.5 -7.8 L -2.5 -7.5 Z"
          stroke={isSolidDark ? "none" : badgeStroke}
          strokeWidth={isSolidDark ? 0 : strokeWidth * 0.95}
          fill={badgeFill}
          fillOpacity={isFullFill ? 1 : originalColor ? 0.96 : isSolidDark ? 1 : isLight ? 0.24 : 0}
          style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5, willChange: "transform" }}
        />

        {/* Traced Verification Checkmark */}
        <motion.path
          className="ver-check"
          d="M -3.5 0.2 L -1 2.7 L 3.8 -2.5"
          stroke={checkColor}
          strokeWidth={strokeWidth * 1.15}
          fill="none"
          data-cutout={isSolidDark ? "stroke" : undefined}
        />
      </g>
      </g>
    </motion.svg>
  );
});

VerifiedSealIcon.displayName = "VerifiedSealIcon";
export default VerifiedSealIcon;
