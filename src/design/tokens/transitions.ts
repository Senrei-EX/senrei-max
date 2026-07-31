/**
 * Senrei Design System — Animation & Transition Tokens (SSOT)
 */

export const transitions = {
  fast: "transition-all duration-150 ease-out",
  normal: "transition-all duration-200 ease-out",
  slow: "transition-all duration-300 ease-in-out",
  animations: {
    fadeIn: "animate-fadeIn",
    scaleIn: "animate-scaleIn",
    scaleUp: "animate-scaleUp",
    slideDown: "animate-slideDown",
    pulseSubtle: "animate-pulse-subtle",
  },
} as const;
