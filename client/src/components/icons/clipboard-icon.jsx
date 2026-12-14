"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const ClipboardIcon = forwardRef((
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
    // 1. Spring-loaded clip lifts open with tension, then snaps shut onto the board
    const clipAnim = animate(
      ".clipboard-clamp",
      {
        y: [0, -4, 0.6, 0],
        scaleY: [1, 1.25, 0.92, 1],
      },
      {
        duration: 0.7,
        ease: "easeInOut",
      },
    );

    // 2. Clipboard board chassis absorbs document insertion with a subtle baseline squash
    const boardAnim = animate(
      ".clipboard-board",
      {
        scaleY: [1, 0.96, 1.04, 0.98, 1],
      },
      {
        duration: 0.7,
        ease: "easeInOut",
      },
    );

    await Promise.all([clipAnim, boardAnim]);
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(".clipboard-clamp", { y: 0, scaleY: 1 }, { duration: 0.25 });
    animate(".clipboard-board", { scaleY: 1 }, { duration: 0.25 });
    } catch {}
  }, [animate]);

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
    if (trigger === "click") {
      start();
    }
    onClick?.(e);
  };

  const isSolidDark = (filled === "dark" || filled === true) && !originalColor;
  const isSolid = isSolidDark || Boolean(originalColor);
  const isLight = filled === "light";
  const clampFill = isSolidDark ? "var(--snapicon-cutout, var(--color-card, #FFFFFF))" : "none";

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
      {/* Main Board Base */}
      <motion.path
        className="clipboard-board"
        d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"
        fill={isSolid ? color : "none"} fillOpacity={isFullFill ? 1 : isLight ? 0.22 : 1}
        style={{
          transformBox: "view-box",
          originX: "12px", originY: "22px",
          willChange: "transform",
        }}
      />

      {/* Spring Clamp Latch */}
      <motion.rect
        className="clipboard-clamp"
        width="8"
        height="4"
        x="8"
        y="2"
        rx="1"
        ry="1"
        fill={clampFill}
        stroke={color}
        strokeWidth={strokeWidth}
        style={{
          transformBox: "view-box",
          originX: "12px", originY: "2px",
          willChange: "transform",
        }}
      />
      </g>
    </motion.svg>
  );
});

ClipboardIcon.displayName = "ClipboardIcon";
export default ClipboardIcon;
