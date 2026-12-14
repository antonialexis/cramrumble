"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const WandIcon = forwardRef((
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
  const wandStroke = originalColor ? "#64748B" : color;
  const wandSpark = originalColor ? "#0EA5E9" : color;

  const start = useCallback(async () => {
    if (!scope.current) return;
    // 1. Wand: Ergonomic wrist-hinged cast swish with back-swing anticipation and damped follow-through
    const wandAnim = animate(
      ".wand-shaft-group",
      {
        rotate: [0, -10, 14, -4, 0],
      },
      {
        duration: 0.7,
        ease: "easeInOut",
        times: [0, 0.16, 0.44, 0.72, 1],
      },
    );

    // 2. Cascading magical sparkle twinkles in harmonious negative space
    const starTopAnim = animate(
      ".wand-star-top",
      {
        scale: [0.4, 0.4, 1.35, 0.9, 1],
        opacity: [0.2, 0.2, 1, 0.7, 1],
      },
      {
        duration: 0.7,
        ease: "easeInOut",
        times: [0, 0.18, 0.45, 0.7, 1],
      },
    );

    const starLeftAnim = animate(
      ".wand-star-left",
      {
        scale: [0.4, 1.35, 0.9, 1, 1],
        opacity: [0.2, 1, 0.7, 1, 1],
      },
      {
        duration: 0.7,
        ease: "easeInOut",
        times: [0, 0.3, 0.55, 0.78, 1],
      },
    );

    const starRightAnim = animate(
      ".wand-star-right",
      {
        scale: [0.4, 0.4, 0.4, 1.35, 1],
        opacity: [0.2, 0.2, 0.2, 1, 1],
      },
      {
        duration: 0.7,
        ease: "easeInOut",
        times: [0, 0.3, 0.5, 0.75, 1],
      },
    );

    await Promise.all([wandAnim, starTopAnim, starLeftAnim, starRightAnim]);
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".wand-shaft-group",
      { rotate: 0 },
      { type: "spring", stiffness: 320, damping: 24, mass: 0.6 },
    );
    animate(
      ".wand-star-top, .wand-star-left, .wand-star-right",
      { scale: 1, opacity: 1 },
      { type: "spring", stiffness: 320, damping: 24, mass: 0.6 },
    );
    } catch {}
  }, [animate]);

  useImperativeHandle(ref, () => ({
    startAnimation: start,
    stopAnimation: stop,
  }));

  // trigger="loop": replay continuously until unmounted or trigger changes
  useEffect(() => {
    if (trigger !== "loop") return;
    start();
    const id = setInterval(() => start(), 1800);
    return () => {
      clearInterval(id);
      stop();
    };
  }, [trigger, start, stop]);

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
      onClick={(e) => {
        if (trigger === "click") start();
        onClick?.(e);
      }}
      style={{ overflow: "visible" }}
      {...props}
    >
      <g opacity={isLightTone ? 0.28 : undefined}>
      {/* Magic Wand (Anchored at grip 3.5px, 20px) */}
      <motion.g
        className="wand-shaft-group"
        style={{ transformBox: "view-box", originX: "3.5px", originY: "20px", willChange: "transform" }}
      >
        <path
          d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72"
          fill={filled ? color : "none"}
          fillOpacity={isFullFill ? 1 : filled === "light" ? 0.22 : 1}
        />
        <path d="m14 7 3 3" />
      </motion.g>

      {/* Top Star Sparkle (Centered at 10px, 3px) */}
      <motion.g
        className="wand-star-top"
        style={{ transformBox: "view-box", originX: "10px", originY: "3px", willChange: "transform, opacity" }}
      >
        <path d="M10 2v2" />
        <path d="M11 3H9" />
      </motion.g>

      {/* Left Star Sparkle (Centered at 5px, 8px) */}
      <motion.g
        className="wand-star-left"
        style={{ transformBox: "view-box", originX: "5px", originY: "8px", willChange: "transform, opacity" }}
      >
        <path d="M5 6v4" />
        <path d="M7 8H3" />
      </motion.g>

      {/* Right Star Sparkle (Centered at 19px, 16px) */}
      <motion.g
        className="wand-star-right"
        style={{ transformBox: "view-box", originX: "19px", originY: "16px", willChange: "transform, opacity" }}
      >
        <path d="M19 14v4" />
        <path d="M21 16h-4" />
      </motion.g>
      </g>
    </motion.svg>
  );
});

WandIcon.displayName = "WandIcon";
export default WandIcon;
