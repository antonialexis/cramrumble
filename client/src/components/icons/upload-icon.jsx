"use client";;
import { forwardRef, useImperativeHandle, useCallback, useId, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const UploadIcon = forwardRef((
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
  const [scope, animate] = useAnimate();
  const clipId = useId();

  const start = useCallback(async () => {
    if (!scope.current) return;
    // 1. Arrow: Wind-up, rockets UP out of tray cavity, vanishes, loops below tray floor, and rises out from INSIDE
    const arrowAnim = animate(
      ".upload-arrow",
      {
        y: [0, 1.5, -18, 10, -1, 0],
        opacity: [1, 1, 0, 0, 1, 1],
      },
      {
        duration: 0.85,
        ease: "easeInOut",
        times: [0, 0.14, 0.45, 0.52, 0.82, 1],
      },
    );

    // 2. Tray: Physical launch recoil at the exact instant the arrow blasts off (t = 0.45)
    const trayAnim = animate(
      ".upload-tray",
      {
        y: [0, 0.4, 1.4, -0.6, 0.2, 0],
        scaleX: [1, 1.02, 1.05, 0.98, 1.01, 1],
      },
      {
        duration: 0.85,
        ease: "easeInOut",
        times: [0, 0.14, 0.45, 0.65, 0.85, 1],
      },
    );

    await Promise.all([arrowAnim, trayAnim]);
  }, [animate]);

  const stop = useCallback(() => {
    if (!scope.current) return;
    try {
     animate(
      ".upload-arrow",
      { y: 0, opacity: 1 },
      { type: "spring", stiffness: 320, damping: 24, mass: 0.6 },
    );
    animate(
      ".upload-tray",
      { y: 0, scaleX: 1 },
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
      style={{ overflow: "hidden" }}
      {...props}
    >
      <g opacity={isLightTone ? 0.28 : undefined}>
      <defs>
        {/* Clip path terminates at tray floor (y = 19) so arrow strictly emerges from INSIDE the tray */}
        <clipPath id={clipId}>
          <rect x="0" y="-30" width="24" height="49" />
        </clipPath>
      </defs>

      {/* Arrow rendered first with tray cavity clip */}
      <g clipPath={`url(#${clipId})`}>
        <motion.g
          className="upload-arrow"
          style={{
            transformBox: "view-box", originX: "12px", originY: "10px",
            willChange: "transform, opacity",
          }}
        >
          <path d="M12 3v13" />
          <path d="m17 8-5-5-5 5" />
        </motion.g>
      </g>

      {/* Tray rendered second (higher z-order) so bottom border is never overlapped */}
      <motion.path
        className="upload-tray"
        d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"
        style={{
          transformBox: "view-box", originX: "12px", originY: "21px",
          willChange: "transform",
        }}
      />
      </g>
    </motion.svg>
  );
});

UploadIcon.displayName = "UploadIcon";
export default UploadIcon;
