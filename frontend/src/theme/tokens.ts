// Design tokens for Oloo+
// Follows the palette specified in problem_statement + design_guidelines.json.

export const colors = {
  primary: "#182B4D",
  primaryDark: "#0E1930",
  secondary: "#E4A227", // mustard
  accent: "#2F8F7E", // teal
  background: "#FCFAF5", // paper
  surface: "#FFFFFF",
  border: "#E1D8C2",
  muted: "#6B6459",
  danger: "#C1443B",
  ink: "#1B1B1B",

  // helper tints
  primaryTint: "#EEF1F7",
  secondaryTint: "#FBEED0",
  accentTint: "#E1F0EC",
  dangerTint: "#F8E3E1",
} as const;

export const fonts = {
  display: "ArchivoBlack",
  body: "Inter",
  bodyMed: "InterMed",
  bodyBold: "InterBold",
  mono: "JetBrainsMono",
  monoBold: "JetBrainsMonoBold",
} as const;

export const radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 20,
  pill: 999,
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const shadow = {
  card: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  floating: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 8,
  },
} as const;
