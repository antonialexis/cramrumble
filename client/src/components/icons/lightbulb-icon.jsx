"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const LightbulbIcon = forwardRef((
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
  const bulbStroke = originalColor ? "#D97706" : color;
  const bulbFill = originalColor ? "#FEF08A" : (filled ? color : "none");
  const rayColor = originalColor ? "#F59E0B" : color;
  const baseColor = originalColor ? "#64748B" : color;

  const start = useCallback(async () => {
    if (!scope.current) return;
    // 1. Master Bulb Assembly: Downward anticipation -> "Eureka!" idea pop -> Settle
    const rigAnim = animate(
      ".lightbulb-rig",
      {
        y: [0, 0.8, -1.8, 0.3, 0],
        rotate: [0, -5, 5, -2, 0],
        scaleX: [1, 1.04, 0.96, 1.01, 1],
        scaleY: [1, 0.95, 1.05, 0.99, 1],
      },
      {
        duration: 0.86,
        ease: "easeInOut",
        times: [0, 0.2, 0.5, 0.78, 1],
      },
    );

    // 2. Inner Filament / Specular Arc: High-intensity ignition flash
    const filamentAnim = animate(
      ".lightbulb-filament",
      {
        scale: [1, 0.85, 1.22, 0.96, 1],
        opacity: [0.85, 0.4, 1, 0.9, 0.85],
      },
      {
        duration: 0.86,
        ease: "easeInOut",
        times: [0, 0.2, 0.5, 0.78, 1],
      },
    );

    // 3. Screw Base Cap: Subtle secondary follow-through bounce
    const baseAnim = animate(
      ".lightbulb-base",
      {
        y: [0, 0.4, -1.2, 0.2, 0],
      },
      {
        duration: 0.86,
        ease: "easeInOut",
        times: [0, 0.24, 0.54, 0.82, 1],
      },
    );

    // 4. Exterior Radial Idea Rays: Shoot outward along individual vectors (Zero overlap with globe)
    const rayTopAnim = animate(
      ".lightbulb-ray-t",
      {
        y: [0, -1.4, -2.2],
        scaleY: [0.5, 1.15, 0.7],
        opacity: [0, 1, 0],
      },
      { duration: 0.62, delay: 0.14, ease: "easeOut", times: [0, 0.45, 1] },
    );

    const rayTLAnim = animate(
      ".lightbulb-ray-tl",
      {
        x: [0, -1.1, -1.8],
        y: [0, -1.1, -1.8],
        scale: [0.5, 1.15, 0.7],
        opacity: [0, 1, 0],
      },
      { duration: 0.62, delay: 0.16, ease: "easeOut", times: [0, 0.45, 1] },
    );

    const rayTRAnim = animate(
      ".lightbulb-ray-tr",
      {
        x: [0, 1.1, 1.8],
        y: [0, -1.1, -1.8],
        scale: [0.5, 1.15, 0.7],
        opacity: [0, 1, 0],
      },
      { duration: 0.62, delay: 0.16, ease: "easeOut", times: [0, 0.45, 1] },
    );

    const rayLAnim = animate(
      ".lightbulb-ray-l",
      {
        x: [0, -1.4, -2.2],
        scaleX: [0.5, 1.15, 0.7],
        opacity: [0, 1, 0],
      },
      { duration: 0.62, delay: 0.18, ease: "easeOut", times: [0, 0.45, 1] },
    );

    const rayRAnim = animate(
      ".lightbulb-ray-r",
      {
        x: [0, 1.4, 2.2],
        scaleX: [0.5, 1.15, 0.7],
        opacity: [0, 1, 0],
      },
      { duration: 0.62, delay: 0.18, ease: "easeOut", times: [0, 0.45, 1] },
    );

    await Promise.all([
      rigAnim,
      filamentAnim,
      baseAnim,
      rayTopAnim,
      rayTLAnim,
      rayTRAnim,
      rayLAnim,
      rayRAnim,
    ]);
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".lightbulb-rig",
      { y: 0, rotate: 0, scaleX: 1, scaleY: 1 },
      { type: "spring", stiffness: 360, damping: 24, mass: 0.5 },
    );
    animate(
      ".lightbulb-filament",
      { scale: 1, opacity: 0.85 },
      { type: "spring", stiffness: 380, damping: 22, mass: 0.5 },
    );
    animate(
      ".lightbulb-base",
      { y: 0 },
      { type: "spring", stiffness: 360, damping: 24, mass: 0.5 },
    );
    animate(
      ".lightbulb-ray-t, .lightbulb-ray-tl, .lightbulb-ray-tr, .lightbulb-ray-l, .lightbulb-ray-r",
      { x: 0, y: 0, scale: 0.5, scaleX: 1, scaleY: 1, opacity: 0 },
      { duration: 0.15 },
    );
    } catch {}
  }, [animate]);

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
      {/* Exterior Radial Idea Rays (Positioned outside the r=6 bulb so they never cross the glass) */}
      <motion.line
        className="lightbulb-ray-t" stroke={rayColor}
        x1="12"
        y1="1.2"
        x2="12"
        y2="2.4"
        strokeWidth={strokeWidth * 0.85}
        initial={{ opacity: 0 }}
        style={{
          transformBox: "view-box",
          originX: "12px", originY: "2.4px",
          willChange: "transform, opacity",
        }}
      />
      <motion.line
        className="lightbulb-ray-tl" stroke={rayColor}
        x1="4.4"
        y1="3.4"
        x2="5.4"
        y2="4.4"
        strokeWidth={strokeWidth * 0.85}
        initial={{ opacity: 0 }}
        style={{
          transformBox: "view-box",
          originX: "5.4px", originY: "4.4px",
          willChange: "transform, opacity",
        }}
      />
      <motion.line
        className="lightbulb-ray-tr" stroke={rayColor}
        x1="19.6"
        y1="3.4"
        x2="18.6"
        y2="4.4"
        strokeWidth={strokeWidth * 0.85}
        initial={{ opacity: 0 }}
        style={{
          transformBox: "view-box",
          originX: "18.6px", originY: "4.4px",
          willChange: "transform, opacity",
        }}
      />
      <motion.line
        className="lightbulb-ray-l" stroke={rayColor}
        x1="2"
        y1="10"
        x2="3.2"
        y2="10"
        strokeWidth={strokeWidth * 0.85}
        initial={{ opacity: 0 }}
        style={{
          transformBox: "view-box",
          originX: "3.2px", originY: "10px",
          willChange: "transform, opacity",
        }}
      />
      <motion.line
        className="lightbulb-ray-r" stroke={rayColor}
        x1="22"
        y1="10"
        x2="20.8"
        y2="10"
        strokeWidth={strokeWidth * 0.85}
        initial={{ opacity: 0 }}
        style={{
          transformBox: "view-box",
          originX: "20.8px", originY: "10px",
          willChange: "transform, opacity",
        }}
      />

      {/* Glass Bulb Envelope & Inner Filament Assembly */}
      <motion.g
        className="lightbulb-rig"
        style={{
          transformBox: "view-box",
          originX: "12px", originY: "15px",
          willChange: "transform",
        }}
      >
        {/* Classic Edison Glass Envelope */}
        <path
          d="M 15 14 c .2 -1 .7 -1.7 1.5 -2.5 c 1 -.9 1.5 -2.2 1.5 -3.5 A 6 6 0 0 0 6 8 c 0 1 .2 2.2 1.5 3.5 c .7 .7 1.3 1.5 1.5 2.5"
          fill={filled ? color : "none"}
          fillOpacity={isFullFill ? 1 : filled ? 0.16 : 0}
          stroke={color}
          strokeWidth={strokeWidth}
        />

        {/* Inner Tungsten Crown Arc (Spaced 3.5px inside glass dome for zero overlap) */}
        <motion.path
          className="lightbulb-filament"
          d="M 10 8.8 a 2.4 2.4 0 0 1 4 0"
          fill="none"
          stroke={rayColor}
          strokeWidth={strokeWidth * 0.9}
          initial={{ opacity: 0.85 }}
          style={{
            transformBox: "view-box",
            originX: "12px", originY: "8.5px",
            willChange: "transform, opacity",
          }}
        />
      </motion.g>

      {/* Threaded Screw Base Cap (Spaced cleanly at y=18 and y=21.5) */}
      <motion.g
        className="lightbulb-base"
        style={{
          transformBox: "view-box",
          originX: "12px", originY: "19.5px",
          willChange: "transform",
        }}
      >
        <line x1="9" y1="18" x2="15" y2="18" stroke={color} strokeWidth={strokeWidth} />
        <line x1="10" y1="21.5" x2="14" y2="21.5" stroke={color} strokeWidth={strokeWidth} />
      </motion.g>
      </g>
    </motion.svg>
  );
});

LightbulbIcon.displayName = "LightbulbIcon";
export default LightbulbIcon;