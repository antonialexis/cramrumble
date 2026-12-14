"use client";;
import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { motion, useAnimate } from "motion/react";

export const FolderOpenIcon = forwardRef((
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
  const folderBackStroke = originalColor ? "#D97706" : color;
  const folderPocketStroke = originalColor ? "#F59E0B" : color;
  const folderPocketFill = originalColor ? "#FBBF24" : (filled ? color : "none");
  const paperStroke = originalColor ? "#94A3B8" : color;
  const paperFill = originalColor ? "#F8FAFC" : (filled ? color : "none");

  const start = useCallback(async () => {
    if (!scope.current) return;

    // 1. Folder opens forward on its bottom hinge with an expansive accordion tilt
    await animate(
      ".folder-pocket",
      {
        y: [0, -2, 0.6, 0],
        skewX: [0, -8, 2, 0],
        scaleY: [1, 1.08, 0.96, 1],
        scaleX: [1, 1.04, 0.98, 1],
      },
      {
        duration: 0.8,
        ease: "easeInOut",
        times: [0, 0.3, 0.6, 1],
      },
    );
  }, [animate, scope]);

  const stop = useCallback(() => {
    if (!scope.current) return;

    try {
     animate(
      ".folder-pocket",
      { y: 0, skewX: 0, scaleY: 1, scaleX: 1 },
      { type: "spring", stiffness: 350, damping: 25 },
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
      {/* Open Folder Pocket and Tab */}
      <motion.path
        className="folder-pocket"
        d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"
        stroke={folderPocketStroke}
        fill={folderPocketFill}
        fillOpacity={isFullFill ? 1 : originalColor ? 0.4 : 0.15}
        style={{
          transformBox: "view-box",
          originX: "4px", originY: "20px",
          willChange: "transform",
        }}
      />
      </g>
    </motion.svg>
  );
});

FolderOpenIcon.displayName = "FolderOpenIcon";
export default FolderOpenIcon;
