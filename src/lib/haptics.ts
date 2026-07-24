/**
 * Web Haptics helper for Android / iOS PWA
 * Safely triggers vibration patterns on touch devices if supported.
 */
export function triggerHaptic(type: "light" | "medium" | "heavy" | "success" | "warning" = "light") {
  if (typeof window === "undefined" || !("vibrate" in navigator)) return;

  try {
    switch (type) {
      case "light":
        navigator.vibrate(10);
        break;
      case "medium":
        navigator.vibrate(20);
        break;
      case "heavy":
        navigator.vibrate(35);
        break;
      case "success":
        navigator.vibrate([10, 30, 20]);
        break;
      case "warning":
        navigator.vibrate([25, 40, 25]);
        break;
      default:
        navigator.vibrate(10);
    }
  } catch (_) {
    /* ignore if user preference or device blocks vibration */
  }
}
