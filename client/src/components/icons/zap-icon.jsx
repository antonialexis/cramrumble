"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const ZapIcon = forwardRef((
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
  const isLight = filled === "light" && !originalColor;
  const boltStroke = originalColor ? "#D97706" : color;
  const boltFill = originalColor ? "#F59E0B" : (filled ? color : "none");
  const sparkColor = originalColor ? "#FBBF24" : color;

  const start = useCallback(async () => {
    if (!scope.current) return;
    // 1. High-Frequency Ionization Vibration (Charge Buildup)
    await animate(
      ".zap-bolt",
      {
        x: [0, -1, 1.2, -0.8, 0.8, 0],
        y: [0, -1.5, -0.5, -2, -1],
        scale: [1, 0.94, 0.96],
      },
      {
        duration: 0.18,
        ease: "linear",
      },
    );

    // 2. High-Voltage Discharge: Violent downward thunderstrike with electrical fill illumination
    animate(
      ".zap-bolt",
      {
        y: [-1, 4, -1.2, 0.4, 0],
        x: [0, 1.5, -0.8, 0],
        scale: [0.96, 1.14, 0.98, 1],
        fill: [
          "transparent",
          color === "currentColor" ? "currentColor" : color,
          color === "currentColor" ? "rgba(184, 166, 137, 0.35)" : `${color}40`,
          "transparent",
        ],
        filter: [
          "drop-shadow(0 0 0px transparent)",
          "drop-shadow(0 0 8px currentColor)",
          "drop-shadow(0 0 2px currentColor)",
          "drop-shadow(0 0 0px transparent)",
        ],
      },
      {
        duration: 0.52,
        times: [0, 0.22, 0.55, 0.8, 1],
        ease: [0.16, 1, 0.3, 1],
      },
    );

    // 3. Electric Spark Particles Arc
    animate(
      ".zap-sparks",
      {
        opacity: [0, 1, 0],
        scale: [0.6, 1.35, 1.5],
      },
      {
        duration: 0.4,
        delay: 0.05,
        ease: "easeOut",
      },
    );
  }, [animate, color]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".zap-bolt",
      {
        y: 0,
        x: 0,
        scale: 1,
        fill: filled ? (color === "currentColor" ? "currentColor" : color) : "transparent",
        filter: "drop-shadow(0 0 0px transparent)",
      },
      { duration: 0.2, ease: "easeOut" },
    );
    animate(
      ".zap-sparks",
      { opacity: 0, scale: 0.8 },
      { duration: 0.2, ease: "easeOut" },
    );
    } catch {}
  }, [animate, color, filled]);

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
      {/* Core High-Voltage Lightning Bolt */}
      <motion.polygon
        className="zap-bolt"
        points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"
        fill={filled ? color : "none"}
        fillOpacity={isFullFill ? 1 : isLight ? 0.22 : 1}
        stroke={color}
        style={{ transformBox: "view-box", originX: "12px", originY: "12px" }}
      />

      {/* Dynamic Ionization Sparks at Strike Nexus */}
      <motion.g
        className="zap-sparks"
        initial={{ opacity: 0, scale: 0.8 }}
        style={{ transformBox: "view-box", originX: "11px", originY: "22px" }}
      >
        <circle cx="11" cy="22" r="1" fill={sparkColor} />
        <line x1="7" y1="21" x2="5" y2="22" strokeWidth={1.5} />
        <line x1="15" y1="21" x2="17" y2="22" strokeWidth={1.5} />
      </motion.g>
      </g>
    </motion.svg>
  );
});

ZapIcon.displayName = "ZapIcon";
export default ZapIcon;
