"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const UserCheckIcon = forwardRef((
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
    // 1. Subtle affirmative user nod
    const userAnim = animate(
      ".user-avatar-group",
      {
        y: [0, -1.5, 0.5, 0],
        scale: [1, 1.02, 0.98, 1],
      },
      {
        duration: 0.65,
        ease: "easeInOut",
      },
    );

    // 2. Checkmark draw-in and celebratory pop
    const checkAnim = animate(
      ".user-check-mark",
      {
        pathLength: [0, 1],
        scale: [0.85, 1.2, 1],
        opacity: [0.4, 1, 1],
      },
      {
        duration: 0.55,
        ease: "easeOut",
      },
    );

    await Promise.all([userAnim, checkAnim]);
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(".user-avatar-group", { y: 0, scale: 1 }, { duration: 0.25 });
    animate(".user-check-mark", { pathLength: 1, scale: 1, opacity: 1 }, { duration: 0.2 });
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
      {/* User Avatar Group */}
      <motion.g
        className="user-avatar-group"
        style={{
          transformBox: "view-box",
          originX: "9px", originY: "12px",
          willChange: "transform",
        }}
      >
        {/* User Head */}
        <circle
          cx="9"
          cy="7"
          r="4"
          fill={filled ? color : "none"}
          fillOpacity={isFullFill ? 1 : filled === "light" ? 0.22 : filled ? 1 : 0}
          stroke={color}
          strokeWidth={strokeWidth}
        />
        {/* User Torso */}
        <path
          d="M 16 21 V 19 C 16 16.79 14.21 15 12 15 H 6 C 3.79 15 2 16.79 2 19 V 21"
          fill={filled ? color : "none"}
          fillOpacity={isFullFill ? 1 : filled === "light" ? 0.22 : filled ? 1 : 0}
          stroke={color}
          strokeWidth={strokeWidth}
        />
      </motion.g>

      {/* Checkmark Polyline */}
      <motion.polyline
        className="user-check-mark"
        points="16 11 18 13 22 9"
        stroke={color}
        strokeWidth={strokeWidth}
        initial={{ pathLength: 1 }}
        style={{
          transformBox: "view-box",
          originX: "19px", originY: "11px",
          willChange: "transform, opacity",
        }}
      />
      </g>
    </motion.svg>
  );
});

UserCheckIcon.displayName = "UserCheckIcon";
export default UserCheckIcon;
