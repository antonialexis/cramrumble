"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect, useRef } from "react";
import { motion, useAnimate } from "motion/react";

export const ToggleIcon = forwardRef((
  {
    size = 24,
    color = "currentColor",
    strokeWidth = 1.25,
    className = "",
    trigger = "hover",
    isOn,
    filled: filledProp,
    originalColor,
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
  const isControlled = isOn !== undefined;
  const isFirstRender = useRef(true);

  const start = useCallback(() => {
    if (!scope.current) return;
    // 1. Thumb knob slides smoothly from left (OFF) to right (ON) along track
    animate(
      ".toggle-knob",
      { x: 8 },
      {
        type: "spring",
        stiffness: 420,
        damping: 28,
        mass: 0.7,
      },
    );

    // 2. Track capsule illuminates with soft active state tint
    animate(
      ".toggle-track-fill",
      { fillOpacity: 0.18 },
      { duration: 0.22, ease: "easeOut" },
    );
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     // If controlled and isOn is true, don't reset to off
    if (isControlled && isOn) return;

    animate(
      ".toggle-knob",
      { x: 0 },
      {
        type: "spring",
        stiffness: 450,
        damping: 30,
        mass: 0.7,
      },
    );
    animate(
      ".toggle-track-fill",
      { fillOpacity: 0 },
      { duration: 0.18, ease: "easeOut" },
    );
    } catch {}
  }, [animate, isControlled, isOn]);

  // Handle controlled state changes
  useEffect(() => {
    if (!isControlled) return;

    if (isFirstRender.current) {
      isFirstRender.current = false;
      // Set initial position without animation on mount
      animate(".toggle-knob", { x: isOn ? 8 : 0 }, { duration: 0 });
      animate(".toggle-track-fill", { fillOpacity: isOn ? 0.18 : 0 }, { duration: 0 });
      return;
    }

    if (isOn) {
      start();
    } else {
      animate(".toggle-knob", { x: 0 }, { type: "spring", stiffness: 450, damping: 30, mass: 0.7 });
      animate(".toggle-track-fill", { fillOpacity: 0 }, { duration: 0.18, ease: "easeOut" });
    }
  }, [isOn, isControlled, start, animate]);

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

  const handleClick = (e) => {
    if (trigger === "click" && !isControlled) {
      start();
    }
    onClick?.(e);
  };

  const isSolidDark = filled === "dark" || filled === true;
  const isLight = filled === "light";
  const isFilled = Boolean(filled);
  const knobFill = isSolidDark ? "var(--snapicon-cutout, var(--card, #FFFFFF))" : color;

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
      onHoverStart={trigger === "hover" && (!isControlled || !isOn) ? start : undefined}
      onHoverEnd={trigger === "hover" && (!isControlled || !isOn) ? stop : undefined}
      onClick={handleClick}
      {...props}
    >
      <g opacity={isLightTone ? 0.28 : undefined}>
      {/* Track Active State Luminous Fill */}
      <motion.rect
        className="toggle-track-fill"
        x="2"
        y="6"
        width="20"
        height="12"
        rx="6"
        fill={color}
        stroke="none"
        initial={{ fillOpacity: isControlled && isOn ? 0.18 : 0 }}
      />

      {/* Outer Capsule Slider Track */}
      <rect
        x="2"
        y="6"
        width="20"
        height="12"
        rx="6"
        fill={isFilled ? color : "none"}
        fillOpacity={isFullFill ? 1 : isFilled ? (isSolidDark ? 1 : 0.22) : 0}
        stroke={isSolidDark ? "none" : color}
        strokeWidth={isSolidDark ? 0 : strokeWidth}
      />

      {/* Hardware Toggle Thumb Knob (Glides along track) */}
      <motion.circle
        className="toggle-knob"
        data-cutout={isSolidDark ? "fill" : isLight ? "fill" : undefined}
        cx="8"
        cy="12"
        r="3.5"
        fill={knobFill}
        stroke="none"
        initial={{ x: isControlled && isOn ? 8 : 0 }}
      />
      </g>
    </motion.svg>
  );
});

ToggleIcon.displayName = "ToggleIcon";
export default ToggleIcon;
