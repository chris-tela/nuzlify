import type { CardColor } from './cardLayout';

export type CardTheme = 'dark' | 'light';
type Palette = Record<Exclude<CardColor, `type-${string}`>, string>;

const DARK: Palette = {
  background: '#1A1A1A',
  text: '#F1F5F9',
  secondary: '#94A3B8',
  card: '#212026',
  gold: '#FFD700',
  fainted: '#F87171',
  title: '#C084FC',
  titleShadow: '#581C87',
  titleBox: '#261A33',
  titleRing: '#A855F7',
};

const LIGHT: Palette = {
  background: '#F0EEF5',
  text: '#1A1A1A',
  secondary: '#5A6070',
  card: '#FFFFFF',
  gold: '#8A5A00',
  fainted: '#991B1B',
  title: '#7E22CE',
  titleShadow: '#E0CFF5',
  titleBox: '#FAFAFE',
  titleRing: '#9333EA',
};

const GAME_OVER: Record<CardTheme, Partial<Palette>> = {
  dark: { title: '#F87171', titleShadow: '#7F1D1D', titleBox: '#2A1618', titleRing: '#EF4444' },
  light: { title: '#991B1B', titleShadow: '#F5CFCF', titleRing: '#DC2626' },
};

export const cardPalette = (theme: CardTheme, wiped: boolean): Palette => ({
  ...(theme === 'dark' ? DARK : LIGHT),
  ...(wiped ? GAME_OVER[theme] : {}),
});
