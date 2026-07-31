/**
 * Senrei Design System — Color Tokens (SSOT)
 * Centralized color palette matching CSS custom properties in index.css.
 */

export const colors = {
  // Brand & Theme
  brand: {
    primary: "var(--accent)",
    hover: "var(--accent-hover)",
    light: "var(--accent-light)",
    text: "var(--accent-text)",
  },
  
  // Backgrounds & Surfaces
  bg: {
    base: "var(--bg)",
    card: "var(--card)",
    surface: "var(--bg-surface)",
    tabBar: "var(--tab-bar)",
  },
  
  // Text Colors
  text: {
    primary: "var(--text-primary)",
    secondary: "var(--text-secondary)",
    muted: "var(--text-muted)",
    danger: "var(--danger-text-color)",
  },
  
  // Borders
  border: {
    default: "var(--border)",
    light: "var(--border-light)",
    tabBar: "var(--tab-bar-border)",
  },
  
  // Financial Categories (Semantic)
  category: {
    kebutuhan: {
      bg: "bg-emerald-500/10 dark:bg-emerald-500/20",
      text: "text-emerald-700 dark:text-emerald-300",
      border: "border-emerald-500/30",
    },
    keinginan: {
      bg: "bg-amber-500/10 dark:bg-amber-500/20",
      text: "text-amber-700 dark:text-amber-300",
      border: "border-amber-500/30",
    },
    tabungan: {
      bg: "bg-blue-500/10 dark:bg-blue-500/20",
      text: "text-blue-700 dark:text-blue-300",
      border: "border-blue-500/30",
    },
    tetap: {
      bg: "bg-purple-500/10 dark:bg-purple-500/20",
      text: "text-purple-700 dark:text-purple-300",
      border: "border-purple-500/30",
    },
  },
  
  // Status Colors
  status: {
    success: {
      bg: "bg-emerald-500/10",
      text: "var(--success-text)",
      border: "border-emerald-500/30",
    },
    warning: {
      bg: "bg-amber-500/10",
      text: "var(--warning-text)",
      border: "border-amber-500/30",
    },
    danger: {
      bg: "var(--danger-bg)",
      text: "var(--danger-text)",
      border: "var(--danger-border)",
    },
  },
} as const;
