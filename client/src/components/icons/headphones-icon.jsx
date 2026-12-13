"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const HeadphonesIcon = forwardRef((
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
  const headbandStroke = originalColor ? "#475569" : color;
  const earcupStroke = originalColor ? "#3B82F6" : color;
  const earcupFill = originalColor ? "#60A5FA" : (filled ? color : "none");

  const start = useCallback(async () => {
    if (!scope.current) return;
    // 1. Clean Stereo Left -> Right -> Center Head-Bob
    const rigAnim = animate(
      ".headphones-rig",
      {
        x: [0, -1.2, 1.2, -0.4, 0],
        y: [0, 0.5, 0.5, -1, 0],
        rotate: [0, -7, 7, -2, 0],
      },
      {
        duration: 0.85,
        ease: "easeInOut",
        times: [0, 0.28, 0.6, 0.84, 1],
      },
    );

    // 2. Left Earcup: Hinged at top joint (4, 13) so it never leaks or detaches from the headband
    const leftCupAnim = animate(
      ".headphones-cup-l",
      {
        rotate: [0, 8, -3, 4, 0],
        scaleX: [1, 1.14, 0.96, 1.06, 1],
        scaleY: [1, 0.92, 1.04, 0.96, 1],
      },
      {
        duration: 0.85,
        ease: "easeInOut",
        times: [0, 0.26, 0.58, 0.82, 1],
      },
    );

    // 3. Right Earcup: Hinged at top joint (20, 13), answers on the right stereo pan
    const rightCupAnim = animate(
      ".headphones-cup-r",
      {
        rotate: [0, 3, -8, -4, 0],
        scaleX: [1, 0.96, 1.14, 1.06, 1],
        scaleY: [1, 1.04, 0.92, 0.96, 1],
      },
      {
        duration: 0.85,
        ease: "easeInOut",
        times: [0, 0.26, 0.58, 0.82, 1],
      },
    );

    // 4. Inner Cushion Pads: Subtle alternating stereo pulse
    const padLeftAnim = animate(
      ".headphones-pad-l",
      {
        x: [0, 0.8, 0, 0.4, 0],
      },
      {
        duration: 0.85,
        ease: "easeInOut",
        times: [0, 0.26, 0.58, 0.82, 1],
      },
    );

    const padRightAnim = animate(
      ".headphones-pad-r",
      {
        x: [0, 0, -0.8, -0.4, 0],
      },
      {
        duration: 0.85,
        ease: "easeInOut",
        times: [0, 0.26, 0.58, 0.82, 1],
      },
    );

    await Promise.all([
      rigAnim,
      leftCupAnim,
      rightCupAnim,
      padLeftAnim,
      padRightAnim,
    ]);
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".headphones-rig",
      { x: 0, y: 0, rotate: 0 },
      { type: "spring", stiffness: 360, damping: 24, mass: 0.5 },
    );
    animate(
      ".headphones-cup-l, .headphones-cup-r",
      { rotate: 0, scaleX: 1, scaleY: 1 },
      { type: "spring", stiffness: 380, damping: 22, mass: 0.5 },
    );
    animate(
      ".headphones-pad-l, .headphones-pad-r",
      { x: 0 },
      { type: "spring", stiffness: 380, damping: 22, mass: 0.5 },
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
      stroke={headbandStroke}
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
        className="headphones-rig"
        style={{
          transformBox: "view-box",
          originX: "12px", originY: "12px",
          willChange: "transform",
        }}
      >
        {/* Main Headband Arc - Terminates cleanly at top of earcups (4,13) & (20,13) with zero overlap */}
        <path
          d="M 4 13 V 11 A 8 8 0 0 1 20 11 V 13"
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
        />

        {/* Left Earcup Assembly - Hinged directly at (4, 13) */}
        <motion.g
          className="headphones-cup-l"
          style={{
            transformBox: "view-box",
            originX: "4px", originY: "13px",
            willChange: "transform",
          }}
        >
          {/* Left Outer Cup */}
          <rect
            x="2"
            y="13"
            width="4.5"
            height="7"
            rx="2"
            fill={filled ? color : "none"} fillOpacity={isFullFill ? 1 : filled === "light" ? 0.22 : 1}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          {/* Left Inward Stereo Cushion Line */}
          <motion.line
            className="headphones-pad-l"
            x1="8.2"
            y1="14.5"
            x2="8.2"
            y2="18.5"
            stroke={color}
            strokeWidth={strokeWidth}
          />
        </motion.g>

        {/* Right Earcup Assembly - Hinged directly at (20, 13) */}
        <motion.g
          className="headphones-cup-r"
          style={{
            transformBox: "view-box",
            originX: "20px", originY: "13px",
            willChange: "transform",
          }}
        >
          {/* Right Outer Cup */}
          <rect
            x="17.5"
            y="13"
            width="4.5"
            height="7"
            rx="2"
            fill={filled ? color : "none"} fillOpacity={isFullFill ? 1 : filled === "light" ? 0.22 : 1}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          {/* Right Inward Stereo Cushion Line */}
          <motion.line
            className="headphones-pad-r"
            x1="15.8"
            y1="14.5"
            x2="15.8"
            y2="18.5"
            stroke={color}
            strokeWidth={strokeWidth}
          />
        </motion.g>
      </motion.g>
      </g>
    </motion.svg>
  );
});

HeadphonesIcon.displayName = "HeadphonesIcon";
export default HeadphonesIcon;
