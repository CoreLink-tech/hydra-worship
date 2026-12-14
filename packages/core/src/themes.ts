/**
 * Theme and background defaults for scripture and songs.
 * Text must stay inside the screen (margins enforced by the display layer).
 */
export type ThemeStyle = {
  fontFamily: string;
  fontSizePx: number;
  color: string;
  align: 'left' | 'center' | 'right';
  marginPct: number;
  backgroundColor: string;
  backgroundImagePath?: string;
};

export type ThemePack = {
  id: string;
  name: string;
  scripture: ThemeStyle;
  song: ThemeStyle;
};

export const DEFAULT_THEME: ThemePack = {
  id: 'default',
  name: 'Default',
  scripture: {
    fontFamily: 'system-ui, sans-serif',
    fontSizePx: 48,
    color: '#ffffff',
    align: 'center',
    marginPct: 8,
    backgroundColor: '#000000',
  },
  song: {
    fontFamily: 'system-ui, sans-serif',
    fontSizePx: 42,
    color: '#ffffff',
    align: 'center',
    marginPct: 8,
    backgroundColor: '#000000',
  },
};

export function applyThemeToCss(
  theme: ThemeStyle,
): Record<string, string> {
  return {
    fontFamily: theme.fontFamily,
    fontSize: `${theme.fontSizePx}px`,
    color: theme.color,
    textAlign: theme.align,
    padding: `${theme.marginPct}%`,
    backgroundColor: theme.backgroundColor,
    backgroundImage: theme.backgroundImagePath
      ? `url(${theme.backgroundImagePath})`
      : 'none',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
}
