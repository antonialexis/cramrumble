"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const TextBoldIcon = forwardRef((
  {
    size = 24,
    color = "currentColor",
    strokeWidth = 1.55,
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
  void cutoutColor;
  const [scope, animate] = useAnimate();

  const start = useCallback(async () => {
    if (!scope.current) return;

    // Tactile bold weight emphasis punch
    await animate(
      ".bld-glyph",
      {
        scale: [1, 1.16, 1.12, 1],
        rotateY: [0, -16, 10, 0],
      },
      { duration: 0.78, ease: [0.22, 1, 0.36, 1] },
    );
  }, [animate, scope]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".bld-glyph",
      { scale: 1, rotateY: 0 },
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

  const glyphColor = originalColor ? "#1E293B" : color;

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
      style={{ overflow: "visible", perspective: "360px" }}
      {...props}
    >
      <g opacity={isLightTone ? 0.28 : undefined}>
      <g transform="translate(12, 12)">
        <motion.path
          className="bld-glyph"
          d="M -5.5 -7.5 H 1.2 A 3.6 3.6 0 0 1 1.2 -0.3 H -5.5 Z M -5.5 -0.3 H 2.2 A 3.9 3.9 0 0 1 2.2 7.5 H -5.5 Z"
          stroke={glyphColor}
          fill="none"
          style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5, willChange: "transform" }}
        />
      </g>
      </g>
    </motion.svg>
  );
});

TextBoldIcon.displayName = "TextBoldIcon";
export default TextBoldIcon;
