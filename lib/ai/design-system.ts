/**
 * BRIGHT EDGE AI — Professional Design System.
 *
 * Embedded design primitives: industry colour palettes, typography scales,
 * spacing systems, and accessibility baselines. Used by design commands
 * and the website editor to improve AI-generated websites.
 *
 * Colours are in oklab format (compatible with Tailwind v4 color functions).
 * Typography uses system fonts with scale-appropriate line-heights.
 * All values are curated for FreeLLMAPI-generated HTML/CSS output.
 */

export type DesignSystem = {
  id: string;
  name: string;
  industry: string;
  colourPalette: ColourPalette;
  typography: Typography;
  spacing: SpacingSystem;
  accessibility: AccessibilityBaseline;
};

export type ColourPalette = {
  primary: string;     // Tailwind color func, e.g. "oklch(var(--primary))"
  primaryForeground: string;
  secondary: string;   // Tailwind color func
  secondaryForeground: string;
  accent: string;      // Tailwind color func
  background: string;  // Tailwind color func
  surface: string;     // Tailwind color func
  surfaceForeground: string;
  border: string;      // Tailwind color func
  danger: string;      // Tailwind color func
  success: string;     // Tailwind color func
};

export type Typography = {
  fontFamily: string;        // Tailwind font-sans or custom font
  headingFontFamily?: string; // Optional display font
  heading1: string;          // Tailwind text-5xl etc (as CSS clamp)
  heading2: string;
  heading3: string;
  body: string;              // Tailwind text-base etc
  caption: string;
  lineHeight: string;
  letterSpacing: string;
};

export type SpacingSystem = {
  1: string;   // e.g. "0.25rem"
  2: string;   // e.g. "0.5rem"
  3: string;   // e.g. "1rem"
  4: string;   // e.g. "1.5rem"
  5: string;   // e.g. "3rem"
  6: string;   // e.g. "4rem"
};

export type AccessibilityBaseline = {
  minContrastRatio: number;     // 4.5:1 AA, 3:1 AA large
  focusVisible: boolean;        // focus-visible Tailwind utility
  skipLink: boolean;            // skip-link support
  altTextRequired: boolean;     // prompt enforcement for images
};

export const INDUSTRY_PRESETS: Record<string, DesignSystem> = {
  technology: {
    id: "technology",
    name: "Technology",
    industry: "Technology & Software",
    colourPalette: {
      primary: "oklch(0.45 0.22 235)",       // royal blue
      primaryForeground: "oklch(1 0 0)",
      secondary: "oklch(0.65 0.18 245)",     // lavender accent
      secondaryForeground: "oklch(1 0 0)",
      accent: "oklch(0.77 0.2 250)",
      background: "oklch(0.98 0 0)",
      surface: "oklch(1 0 0)",
      surfaceForeground: "oklch(0.2 0 0)",
      border: "oklch(0.85 0 0)",
      danger: "oklch(0.65 0.18 27.3)",
      success: "oklch(0.52 0.33 155)",
    },
    typography: {
      fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, Helvetica Neue, sans-serif",
      heading1: "text-6xl sm:text-7xl lg:text-8xl font-black leading-none tracking-tight",
      heading2: "text-4xl sm:text-5xl lg:text-6xl font-black leading-tight tracking-tight",
      heading3: "text-3xl sm:text-4xl font-bold leading-snug",
      body: "text-base leading-relaxed",
      caption: "text-sm text-muted-foreground",
      lineHeight: "scale-150",
      letterSpacing: "tracking-tighter",
    },
    spacing: {
      1: "0.25rem",
      2: "0.5rem",
      3: "1rem",
      4: "1.5rem",
      5: "3rem",
      6: "4rem",
    },
    accessibility: {
      minContrastRatio: 4.5,
      focusVisible: true,
      skipLink: true,
      altTextRequired: true,
    },
  },
  healthcare: {
    id: "healthcare",
    name: "Healthcare",
    industry: "Healthcare & Wellness",
    colourPalette: {
      primary: "oklch(0.65 0.15 140)",       // sage green
      primaryForeground: "oklch(1 0 0)",
      secondary: "oklch(0.82 0.12 38)",      // soft coral accent
      secondaryForeground: "oklch(1 0 0)",
      accent: "oklch(0.72 0.18 40)",
      background: "oklch(0.97 0 0)",
      surface: "oklch(1 0 0)",
      surfaceForeground: "oklch(0.25 0 0)",
      border: "oklch(0.88 0 0)",
      danger: "oklch(0.65 0.18 21)",
      success: "oklch(0.52 0.33 145)",
    },
    typography: {
      fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Ubuntu, Cantarell, Noto Sans, Helvetica Neue, sans-serif",
      heading1: "text-5xl sm:text-6xl lg:text-7xl font-black leading-none tracking-tight",
      heading2: "text-3xl sm:text-4xl lg:text-5xl font-black leading-tight tracking-tight",
      heading3: "text-2xl sm:text-3xl font-bold leading-snug",
      body: "text-base leading-relaxed",
      caption: "text-sm text-muted-foreground",
      lineHeight: "scale-150",
      letterSpacing: "tracking-tighter",
    },
    spacing: {
      1: "0.25rem",
      2: "0.5rem",
      3: "1rem",
      4: "1.5rem",
      5: "3rem",
      6: "4rem",
    },
    accessibility: {
      minContrastRatio: 4.5,
      focusVisible: true,
      skipLink: true,
      altTextRequired: true,
    },
  },
  creative: {
    id: "creative",
    name: "Creative Portfolio",
    industry: "Creative & Portfolio",
    colourPalette: {
      primary: "oklch(0.35 0.25 45)",       // deep indigo
      primaryForeground: "oklch(1 0 0)",
      secondary: "oklch(0.8 0.15 30)",      // orange accent
      secondaryForeground: "oklch(1 0 0)",
      accent: "oklch(0.75 0.2 55)",
      background: "oklch(0.99 0 0)",
      surface: "oklch(1 0 0)",
      surfaceForeground: "oklch(0.2 0 0)",
      border: "oklch(0.9 0 0)",
      danger: "oklch(0.65 0.18 27.3)",
      success: "oklch(0.52 0.33 145)",
    },
    typography: {
      fontFamily: "ui-serif, ui-serif-variants, Georgia, Cambria, Times New Roman, Times, serif",
      heading1: "text-5xl sm:text-6xl lg:text-7xl font-extrabold leading-tight tracking-tight",
      heading2: "text-3xl sm:text-4xl lg:text-5xl font-bold leading-snug",
      heading3: "text-2xl sm:text-3xl font-semibold leading-snug",
      body: "text-base leading-relaxed",
      caption: "text-sm text-muted-foreground",
      lineHeight: "scale-150",
      letterSpacing: "tracking-tight",
    },
    spacing: {
      1: "0.25rem",
      2: "0.5rem",
      3: "1rem",
      4: "1.5rem",
      5: "3rem",
      6: "4rem",
    },
    accessibility: {
      minContrastRatio: 4.5,
      focusVisible: true,
      skipLink: true,
      altTextRequired: true,
    },
  },
};

/**
 * Apply a design system's CSS variables to the document root,
 * so Tailwind-generated sites inherit the palette.
 */
export function applyDesignSystem(system: DesignSystem): void {
  const root = document.documentElement;
  const p = system.colourPalette;
  const t = system.typography;

  root.style.setProperty("--primary", p.primary);
  root.style.setProperty("--primary-foreground", p.primaryForeground);
  root.style.setProperty("--secondary", p.secondary);
  root.style.setProperty("--secondary-foreground", p.secondaryForeground);
  root.style.setProperty("--accent", p.accent);
  root.style.setProperty("--background", p.background);
  root.style.setProperty("--surface", p.surface);
  root.style.setProperty("--surface-foreground", p.surfaceForeground);
  root.style.setProperty("--border", p.border);
  root.style.setProperty("--danger", p.danger);
  root.style.setProperty("--success", p.success);

  // Typography CSS — these are applied as inline <style> or injected via the
  // generated site <head> by the Phase 03 generator's HTML wrapper.
  root.style.setProperty(
    "--heading-font",
    t.headingFontFamily || system.colourPalette.primaryForeground
  );
  root.style.setProperty("--body-font", t.fontFamily);
  root.style.setProperty("--line-height", t.lineHeight);
  root.style.setProperty("--letter-spacing", t.letterSpacing);
}

/** Export a ready-to-use design system for the given industry. */
export function getIndustryDesignSystem(industry?: string): DesignSystem {
  const key = industry ? industry.toLowerCase().replace(/\s/g, "-") : "technology";
  return INDUSTRY_PRESETS[key] || INDUSTRY_PRESETS.technology;
}

/** Design-command-enhanced prompt injection for FreeLLMAPI generation. */
export function withDesignSystemPrompt(
  industry: string,
  instructions: string,
  overrides?: Partial<ColourPalette> & Partial<Typography>
): string {
  const system = getIndustryDesignSystem(industry);
  const overridesCSS = Object.entries(overrides ?? {})
    .map(
      ([key, value]) =>
        `--${key}: ${value as string};`
    )
    .join("\n");

  return [
    `Apply the ${system.name} design system (industry: ${system.industry}) to the following `,
    `website generation. Use the colour palette: ${JSON.stringify(
      system.colourPalette
    )}, typography: ${JSON.stringify(system.typography)}, `,
    `spacing: ${JSON.stringify(system.spacing)}. `,
    `Instructions: ${instructions}. `,
    `Output only HTML with inline Tailwind classes and a <style> block `,
    `where CSS vars from the palette are used. Do not output `,
    `analysis, conversation, or markdown.`.trim(),
  ].join("");
}