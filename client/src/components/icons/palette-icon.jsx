"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const PaletteIcon = forwardRef((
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
    // 1. Palette wood board tilts gently
    const boardAnim = animate(
      ".palette-board",
      {
        rotate: [0, -8, 6, -2, 0],
        scale: [1, 1.02, 0.99, 1],
      },
      {
        duration: 0.8,
        ease: "easeInOut",
      },
    );

    // 2. Color paint dab wells pop sequentially
    const p1 = animate(
      ".palette-dab-1",
      { scale: [1, 1.8, 1] },
      { duration: 0.4, ease: "easeInOut" },
    );
    const p2 = animate(
      ".palette-dab-2",
      { scale: [1, 1.8, 1] },
      { duration: 0.4, delay: 0.1, ease: "easeInOut" },
    );
    const p3 = animate(
      ".palette-dab-3",
      { scale: [1, 1.8, 1] },
      { duration: 0.4, delay: 0.2, ease: "easeInOut" },
    );
    const p4 = animate(
      ".palette-dab-4",
      { scale: [1, 1.8, 1] },
      { duration: 0.4, delay: 0.3, ease: "easeInOut" },
    );

    await Promise.all([boardAnim, p1, p2, p3, p4]);
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(".palette-board", { rotate: 0, scale: 1 }, { duration: 0.25 });
    animate(".palette-dab", { scale: 1 }, { duration: 0.2 });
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

  const isSolid = filled === "dark" || filled === true;
  const cutoutColor = isSolid ? "var(--snapicon-cutout, var(--card, #FFFFFF))" : color;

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
      {/* Tilting Palette Board Group */}
      <motion.g
        className="palette-board"
        style={{
          transformBox: "view-box",
          originX: "12px", originY: "12px",
          willChange: "transform",
        }}
      >
        {/* Main Artist Palette Frame */}
        <path
          d="M 12 2 C 6.5 2 2 6.5 2 12 S 6.5 22 12 22 C 12.93 22 13.65 21.25 13.65 20.31 C 13.65 19.88 13.47 19.48 13.21 19.19 C 12.92 18.9 12.77 18.54 12.77 18.06 A 1.64 1.64 0 0 1 14.44 16.4 H 16.44 C 19.49 16.4 22 13.89 22 10.84 C 22 6.01 17.46 2 12 2 Z"
          fill={filled ? color : "none"}
          fillOpacity={isFullFill ? 1 : filled ? (isSolid ? 1 : 0.22) : 0}
          stroke={isSolid ? "none" : color}
          strokeWidth={isSolid ? 0 : strokeWidth}
        />

        {/* Color Paint Dabs */}
        <motion.circle
          className="palette-dab palette-dab-1"
          data-cutout={isSolid ? "fill" : undefined}
          cx="8.5"
          cy="7.5"
          r="1"
          fill={cutoutColor}
          stroke="none"
          style={{
            transformBox: "view-box",
            originX: "8.5px", originY: "7.5px",
            willChange: "transform",
          }}
        />
        <motion.circle
          className="palette-dab palette-dab-2"
          data-cutout={isSolid ? "fill" : undefined}
          cx="13.5"
          cy="6.5"
          r="1"
          fill={cutoutColor}
          stroke="none"
          style={{
            transformBox: "view-box",
            originX: "13.5px", originY: "6.5px",
            willChange: "transform",
          }}
        />
        <motion.circle
          className="palette-dab palette-dab-3"
          data-cutout={isSolid ? "fill" : undefined}
          cx="17.5"
          cy="10.5"
          r="1"
          fill={cutoutColor}
          stroke="none"
          style={{
            transformBox: "view-box",
            originX: "17.5px", originY: "10.5px",
            willChange: "transform",
          }}
        />
        <motion.circle
          className="palette-dab palette-dab-4"
          data-cutout={isSolid ? "fill" : undefined}
          cx="6.5"
          cy="12.5"
          r="1"
          fill={cutoutColor}
          stroke="none"
          style={{
            transformBox: "view-box",
            originX: "6.5px", originY: "12.5px",
            willChange: "transform",
          }}
        />
      </motion.g>
      </g>
    </motion.svg>
  );
});

PaletteIcon.displayName = "PaletteIcon";
export default PaletteIcon;
