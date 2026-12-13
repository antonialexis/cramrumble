"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const FileStackIcon = forwardRef((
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

  const start = useCallback(async () => {
    if (!scope.current) return;

    // 1. Front Sheet: Anticipation dip -> lifts up-left -> settles
    const frontAnim = animate(
      ".file-stack-front",
      {
        x: [0, 0.4, -2.2, -1.6, 0],
        y: [0, 0.5, -1.8, -1.2, 0],
        rotate: [0, 1.2, -5, -3, 0],
      },
      { duration: 0.85, ease: [0.22, 1, 0.36, 1], times: [0, 0.16, 0.48, 0.74, 1] },
    );

    // 2. Back Sheet: Counter-fans up-right to show stack depth
    const backAnim = animate(
      ".file-stack-back",
      {
        x: [0, -0.3, 1.8, 1.3, 0],
        y: [0, 0.3, -1, -0.7, 0],
        rotate: [0, -1, 4.5, 2.5, 0],
      },
      { duration: 0.85, ease: [0.22, 1, 0.36, 1], times: [0, 0.16, 0.48, 0.74, 1] },
    );

    // 3. Content Lines: Crisp staggered draw ripple
    const l1 = animate(
      ".file-line-1",
      { scaleX: [1, 0.5, 1.08, 1] },
      { duration: 0.55, delay: 0.12, ease: "easeOut" },
    );
    const l2 = animate(
      ".file-line-2",
      { scaleX: [1, 0.4, 1.08, 1] },
      { duration: 0.55, delay: 0.2, ease: "easeOut" },
    );

    await Promise.all([frontAnim, backAnim, l1, l2]);
  }, [animate, scope]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".file-stack-front, .file-stack-back",
      { x: 0, y: 0, rotate: 0 },
      { type: "spring", stiffness: 360, damping: 24, mass: 0.6 },
    );
    animate(
      ".file-line-1, .file-line-2",
      { scaleX: 1 },
      { type: "spring", stiffness: 380, damping: 24, mass: 0.5 },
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
    const id = setInterval(() => start(), 2000);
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

  const frontStroke = originalColor ? "#1D4ED8" : color;
  const backStroke = originalColor ? "#94A3B8" : color;
  const detailColor = originalColor
    ? "#DBEAFE"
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
      {/* Back Stacked Sheet (Stops cleanly at front sheet boundary -> zero crossing lines) */}
      <motion.path
        className="file-stack-back"
        d="M 8 5 V 4 A 1.5 1.5 0 0 1 9.5 2.5 H 16.5 L 20.5 6.5 V 17 A 1.5 1.5 0 0 1 19 18.5 H 17.5"
        stroke={backStroke}
        fill="none"
        style={{
          transformBox: "view-box",
          originX: "14px", originY: "12px",
          willChange: "transform",
        }}
      />

      {/* Front Featured Document */}
      <motion.g
        className="file-stack-front"
        style={{
          transformBox: "view-box",
          originX: "9.5px", originY: "14px",
          willChange: "transform",
        }}
      >
        <path
          d="M 5 5.5 H 12.2 L 16.5 9.8 V 19.5 A 1.8 1.8 0 0 1 14.7 21.3 H 5.3 A 1.8 1.8 0 0 1 3.5 19.5 V 7.3 A 1.8 1.8 0 0 1 5.3 5.5 Z"
          stroke={isSolidDark ? "none" : frontStroke}
          strokeWidth={isSolidDark ? 0 : strokeWidth}
          fill={originalColor ? "#2563EB" : filled ? color : "none"}
          fillOpacity={isFullFill ? 1 : originalColor ? 0.95 : isSolidDark ? 1 : isLight ? 0.22 : 0}
        />
        {/* Dog-Ear Fold */}
        <path
          d="M 12 5.7 V 9.8 H 16.3"
          stroke={detailColor}
          data-cutout={isSolidDark ? "stroke" : undefined}
        />
        {/* Content Lines */}
        <motion.line
          className="file-line-1"
          x1="6.8"
          y1="13.5"
          x2="13.2"
          y2="13.5"
          stroke={detailColor}
          data-cutout={isSolidDark ? "stroke" : undefined}
          style={{ transformBox: "view-box", originX: "6.8px", originY: "13.5px" }}
        />
        <motion.line
          className="file-line-2"
          x1="6.8"
          y1="17"
          x2="11.2"
          y2="17"
          stroke={detailColor}
          data-cutout={isSolidDark ? "stroke" : undefined}
          style={{ transformBox: "view-box", originX: "6.8px", originY: "17px" }}
        />
      </motion.g>
      </g>
    </motion.svg>
  );
});

FileStackIcon.displayName = "FileStackIcon";
export default FileStackIcon;