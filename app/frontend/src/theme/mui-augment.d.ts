/* Palette slots and the eyebrow variant the Crystalline theme adds. */
import type { CSSProperties } from 'react';
import '@mui/material/styles';
import '@mui/material/Typography';

interface SidebarPalette {
  background: string;
  thread: string;
  app: string;
  page: string;
  pageColor: string;
  activeBackground: string;
  hoverBackground: string;
  textActive: string;
  textInactive: string;
  textSection: string;
  textSectionInactive: string;
  divider: string;
  iconActive: string;
  iconInactive: string;
  chevronOpen: string;
  chevronClosed: string;
  scrollbarThumb: string;
  card: string;
  dot: string;
  accent: string;
  width: number;
}

interface HeaderPalette {
  background: string;
  backgroundOpaque: string;
  text: string;
  border: string;
  blur: string;
  height: number;
}

interface DhghPalette {
  gh: {
    red: string;
    gold: string;
    green: string;
    black: string;
    blue: string;
    cotton: string;
    star: string;
    kenteThread: string;
  };
  sidebar: Record<
    'bg' | 'thread' | 'text' | 'heading' | 'muted' | 'accent' | 'hover' | 'active' | 'border' | 'card' | 'dot',
    string
  >;
  term: Record<'bg' | 'bar' | 'text' | 'green' | 'red' | 'gold' | 'blue' | 'muted', string>;
  heat: { bg: string; text: string }[];
  code: { bg: string; text: string };
  live: string;
  gold: { bg: string; hover: string; text: string };
  user: { bg: string; text: string };
}

declare module '@mui/material/styles' {
  interface Palette {
    sidebar: SidebarPalette;
    header: HeaderPalette;
    dhgh: DhghPalette;
    crystalline: Record<string, string>;
  }
  interface PaletteOptions {
    sidebar?: Partial<SidebarPalette>;
    header?: Partial<HeaderPalette>;
    dhgh?: DhghPalette;
    crystalline?: Record<string, string>;
  }
  interface TypographyVariants {
    eyebrow: CSSProperties;
  }
  interface TypographyVariantsOptions {
    eyebrow?: CSSProperties;
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    eyebrow: true;
  }
}
