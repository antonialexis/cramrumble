/** Standard stroke width for 24×24 outline icons */
export const DEFAULT_STROKE_WIDTH = 1.7;

/** Scale stroke to match DEFAULT_STROKE_WIDTH on non-24 viewBoxes */
export function scaledStrokeWidth(strokeWidth, viewBoxSize) {
  return strokeWidth * (viewBoxSize / 24);
}

/** Standard background cutout token for filled icons */
export const CUTOUT = "var(--snapicon-cutout, var(--card, #FFFFFF))";

/** Standard translucent fill opacity for light mode state */
export const LIGHT_FILL_OPACITY = 0.22;

/** Standard interval (ms) for trigger="loop" animations */
export const LOOP_INTERVAL_MS = 1800;

/** Helper to resolve fill styling tokens for an icon based on `filled` prop */
export function getFillTokens(filled, color = "currentColor") {
  const isLight = filled === "light";
  const isSolidDark = filled === "dark" || filled === true;
  const isFilled = Boolean(filled);
  return {
    isLight,
    isSolidDark,
    isFilled,
    fillOpacity: isLight ? LIGHT_FILL_OPACITY : 1,
    cutout: isSolidDark ? CUTOUT : color,
  };
}
