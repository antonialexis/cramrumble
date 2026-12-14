"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const EmojiSmileIcon = forwardRef((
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

    // 1. Face tilts playfully
    const faceAnim = animate(
      ".emo-rig",
      { rotate: [0, -10, 6, 0] },
      { duration: 0.85, ease: "easeInOut" },
    );

    // 2. Right eye winks crisply
    const winkAnim = animate(
      ".emo-wink",
      { scaleY: [1, 0.15, 0.15, 1] },
      { duration: 0.55, delay: 0.12, ease: "easeInOut", times: [0, 0.35, 0.72, 1] },
    );

    await Promise.all([faceAnim, winkAnim]);
  }, [animate, scope]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".emo-rig, .emo-wink",
      { rotate: 0, scaleY: 1 },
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
  const isLight = filled === "light" && !originalColor;
  const activeCutout =
    cutoutColor ?? "var(--snapicon-cutout, var(--card, #FFFFFF))";

  const faceStroke = originalColor ? "#D97706" : color;
  const faceFill = originalColor ? "#FACC15" : filled ? color : "none";
  const inkColor = originalColor
    ? "#1E293B"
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
        <motion.g
          className="emo-rig"
          style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5, willChange: "transform" }}
        >
          {/* Golden Emoji Disc */}
          <circle
            cx="0"
            cy="0"
            r="9"
            stroke={isSolidDark ? "none" : faceStroke}
            strokeWidth={isSolidDark ? 0 : strokeWidth}
            fill={faceFill}
            fillOpacity={isFullFill ? 1 : originalColor ? 0.96 : isSolidDark ? 1 : isLight ? 0.24 : 0}
          />

          {/* Left Eye */}
          <circle cx="-3.2" cy="-2" r="1.15" fill={inkColor} stroke="none" data-cutout={isSolidDark ? "fill" : undefined} />

          {/* Winking Right Eye */}
          <g transform="translate(3.2, -2)">
            <motion.circle
              className="emo-wink"
              cx="0"
              cy="0"
              r="1.15"
              fill={inkColor}
              stroke="none"
              data-cutout={isSolidDark ? "fill" : undefined}
              style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5, willChange: "transform" }}
            />
          </g>

          {/* Warm Smile */}
          <path
            d="M -4 2.2 A 4.4 4.4 0 0 0 4 2.2"
            stroke={inkColor}
            strokeWidth={strokeWidth}
            fill="none"
            data-cutout={isSolidDark ? "stroke" : undefined}
          />
        </motion.g>
      </g>
      </g>
    </motion.svg>
  );
});

EmojiSmileIcon.displayName = "EmojiSmileIcon";
export default EmojiSmileIcon;
