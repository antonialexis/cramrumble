"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const MegaphoneIcon = forwardRef((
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
  const hornStroke = originalColor ? "#DC2626" : color;
  const hornFill = originalColor ? "#EF4444" : (filled ? color : "none");
  const handleColor = originalColor ? "#334155" : color;
  const waveColor = originalColor ? "#F59E0B" : color;

  const start = useCallback(async () => {
    if (!scope.current) return;
    // 1. Master Bullhorn Rig: Inhale pullback -> Double announcement blast -> Settle
    const rigAnim = animate(
      ".megaphone-rig",
      {
        x: [0, -1, 1.4, 0.2, 1.6, 0],
        y: [0, 0.4, -0.8, 0, -1, 0],
        rotate: [0, -5, 8, 2, 9.5, 0],
      },
      {
        duration: 0.88,
        ease: "easeInOut",
        times: [0, 0.16, 0.42, 0.62, 0.82, 1],
      },
    );

    // 2. Flared Horn Cone: Acoustic bell expansion on each blast, hinged at (5.5, 10.5)
    const bellAnim = animate(
      ".megaphone-bell",
      {
        scaleX: [1, 0.94, 1.07, 0.98, 1.09, 1],
        scaleY: [1, 0.96, 1.08, 0.97, 1.1, 1],
      },
      {
        duration: 0.88,
        ease: "easeInOut",
        times: [0, 0.16, 0.42, 0.62, 0.82, 1],
      },
    );

    // 3. Speaker Driver Dome: High-pressure diaphragm excursion out of the mouth
    const domeAnim = animate(
      ".megaphone-dome",
      {
        x: [0, -0.3, 0.7, 0.1, 0.85, 0],
        scaleY: [1, 0.9, 1.14, 0.95, 1.16, 1],
      },
      {
        duration: 0.88,
        ease: "easeInOut",
        times: [0, 0.16, 0.42, 0.62, 0.82, 1],
      },
    );

    // 4. Inner Acoustic Wave: Punches outward on both beats
    const ray1Anim = animate(
      ".mega-ray-1",
      {
        x: [0, -0.4, 1.6, 0.4, 2, 0],
        scale: [1, 0.85, 1.18, 0.95, 1.24, 1],
        opacity: [1, 0.6, 1, 0.75, 1, 1],
      },
      {
        duration: 0.88,
        ease: "easeInOut",
        times: [0, 0.16, 0.44, 0.64, 0.84, 1],
      },
    );

    // 5. Outer Acoustic Wave: Staggered shockwave follow-through
    const ray2Anim = animate(
      ".mega-ray-2",
      {
        x: [0, -0.3, 2, 0.6, 2.5, 0],
        scale: [1, 0.85, 1.22, 0.96, 1.28, 1],
        opacity: [0.85, 0.4, 1, 0.65, 1, 0.85],
      },
      {
        duration: 0.88,
        ease: "easeInOut",
        times: [0, 0.2, 0.48, 0.68, 0.88, 1],
      },
    );

    await Promise.all([rigAnim, bellAnim, domeAnim, ray1Anim, ray2Anim]);
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".megaphone-rig",
      { x: 0, y: 0, rotate: 0 },
      { type: "spring", stiffness: 360, damping: 24, mass: 0.5 },
    );
    animate(
      ".megaphone-bell",
      { scaleX: 1, scaleY: 1 },
      { type: "spring", stiffness: 380, damping: 22, mass: 0.5 },
    );
    animate(
      ".megaphone-dome",
      { x: 0, scaleY: 1 },
      { type: "spring", stiffness: 380, damping: 22, mass: 0.5 },
    );
    animate(
      ".mega-ray-1",
      { x: 0, scale: 1, opacity: 1 },
      { type: "spring", stiffness: 360, damping: 24, mass: 0.5 },
    );
    animate(
      ".mega-ray-2",
      { x: 0, scale: 1, opacity: 0.85 },
      { type: "spring", stiffness: 360, damping: 24, mass: 0.5 },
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
      stroke={hornStroke}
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
      {/* Master Bullhorn Assembly - Pivoted at the ergonomic pistol grip */}
      <motion.g
        className="megaphone-rig"
        style={{
          transformBox: "view-box",
          originX: "7.5px", originY: "16px",
          willChange: "transform",
        }}
      >
        {/* Angled Pistol Grip Handle - Joins cleanly at the lower cone edge without overlapping */}
        <path
          d="M 6 13.2 L 7.2 18.8 A 1.4 1.4 0 0 0 10 18.3 L 9.1 14.5"
          fill={filled ? color : "none"} fillOpacity={isFullFill ? 1 : filled === "light" ? 0.22 : 1}
          stroke={color}
          strokeWidth={strokeWidth}
        />

        {/* Rear Microphone Cap - Shares clean vertical seam at x=5.5 */}
        <path
          d="M 5.5 8 H 4 A 1.5 1.5 0 0 0 2.5 9.5 V 11.5 A 1.5 1.5 0 0 0 4 13 H 5.5"
          fill={filled ? color : "none"} fillOpacity={isFullFill ? 1 : filled === "light" ? 0.22 : 1}
          stroke={color}
          strokeWidth={strokeWidth}
        />

        {/* Flared Acoustic Horn Cone - Hinged cleanly at (5.5, 10.5) */}
        <motion.g
          className="megaphone-bell"
          style={{
            transformBox: "view-box",
            originX: "5.5px", originY: "10.5px",
            willChange: "transform",
          }}
        >
          <path
            d="M 5.5 8 L 15 4 V 17 L 5.5 13 Z"
            fill={filled ? color : "none"} fillOpacity={isFullFill ? 1 : filled === "light" ? 0.22 : 1}
            stroke={color}
            strokeWidth={strokeWidth}
          />

          {/* Front Protruding Acoustic Driver Dome - Zero stroke overlap on x=15 */}
          <motion.path
            className="megaphone-dome"
            d="M 15 8.2 A 2.2 2.3 0 0 1 15 12.8"
            fill={filled ? color : "none"} fillOpacity={isFullFill ? 1 : filled === "light" ? 0.22 : 1}
            stroke={color}
            strokeWidth={strokeWidth}
            style={{
              transformBox: "view-box",
              originX: "15px", originY: "10.5px",
              willChange: "transform",
            }}
          />
        </motion.g>
      </motion.g>

      {/* Inner Acoustic Sound Wave Arc */}
      <motion.path
        className="mega-ray-1"
        d="M 18.5 7.5 A 4.5 4.5 0 0 1 18.5 13.5"
        stroke={color}
        strokeWidth={strokeWidth}
        style={{
          transformBox: "view-box",
          originX: "15px", originY: "10.5px",
          willChange: "transform, opacity",
        }}
      />

      {/* Outer Acoustic Sound Wave Arc */}
      <motion.path
        className="mega-ray-2"
        d="M 21 5.2 A 7.5 7.5 0 0 1 21 15.8"
        stroke={color}
        strokeWidth={strokeWidth}
        initial={{ opacity: 0.85 }}
        style={{
          transformBox: "view-box",
          originX: "15px", originY: "10.5px",
          willChange: "transform, opacity",
        }}
      />
      </g>
    </motion.svg>
  );
});

MegaphoneIcon.displayName = "MegaphoneIcon";
export default MegaphoneIcon;
