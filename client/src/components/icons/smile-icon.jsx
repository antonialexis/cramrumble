"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const SmileIcon = forwardRef((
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
    // 1. Cheerful head bounce with playful tilt
    const headAnim = animate(
      ".smile-head",
      {
        rotate: [0, -12, 10, -3, 0],
        y: [0, -2.5, 0.6, 0],
        scale: [1, 1.05, 0.97, 1],
      },
      {
        duration: 0.75,
        ease: "easeInOut",
      },
    );

    // 2. Smile mouth curves wider into a beaming grin
    const mouthAnim = animate(
      ".smile-mouth",
      {
        scaleX: [1, 1.28, 0.94, 1],
        scaleY: [1, 1.35, 0.95, 1],
        y: [0, -0.5, 0],
      },
      {
        duration: 0.65,
        delay: 0.05,
        ease: "backOut",
      },
    );

    // 3. Right eye performs a playful wink
    const eyeWinkAnim = animate(
      ".smile-eye-right",
      {
        scaleY: [1, 0.1, 1],
      },
      {
        duration: 0.35,
        delay: 0.12,
        ease: "easeInOut",
      },
    );

    await Promise.all([headAnim, mouthAnim, eyeWinkAnim]);
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(".smile-head", { rotate: 0, y: 0, scale: 1 }, { duration: 0.25 });
    animate(".smile-mouth", { scaleX: 1, scaleY: 1, y: 0 }, { duration: 0.2 });
    animate(".smile-eye-right", { scaleY: 1 }, { duration: 0.15 });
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
      <motion.g
        className="smile-head"
        style={{
          transformBox: "view-box",
          originX: "12px", originY: "12px",
          willChange: "transform",
        }}
      >
        {/* Face Perimeter Outline */}
        <circle
          cx="12"
          cy="12"
          r="10"
          fill={filled ? color : "none"}
          fillOpacity={isFullFill ? 1 : filled && !isSolid ? 0.22 : undefined}
        />

        {/* Left Eye Dot */}
        <line
          x1="9"
          x2="9.01"
          y1="9"
          y2="9"
          stroke={cutoutColor}
          data-cutout={isSolid ? "stroke" : undefined}
          strokeWidth={strokeWidth * 1.5}
        />

        {/* Right Eye Dot (Winking Actuator) */}
        <motion.line
          className="smile-eye-right"
          x1="15"
          x2="15.01"
          y1="9"
          y2="9"
          stroke={cutoutColor}
          data-cutout={isSolid ? "stroke" : undefined}
          strokeWidth={strokeWidth * 1.5}
          style={{
            transformBox: "view-box",
            originX: "15px", originY: "9px",
            willChange: "transform",
          }}
        />

        {/* Happy Mouth Curve */}
        <motion.path
          className="smile-mouth"
          d="M8 14s1.5 2 4 2 4-2 4-2"
          stroke={cutoutColor}
          data-cutout={isSolid ? "stroke" : undefined}
          style={{
            transformBox: "view-box",
            originX: "12px", originY: "15px",
            willChange: "transform",
          }}
        />
      </motion.g>
      </g>
    </motion.svg>
  );
});

SmileIcon.displayName = "SmileIcon";
export default SmileIcon;
