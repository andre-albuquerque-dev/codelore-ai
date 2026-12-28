import { useState } from 'react';
import { load, save } from './stored.ts';

export type Theme = 'system' | 'light' | 'dark';

const apply = (theme: Theme) => {
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
};
const stored = (): Theme => {
  const theme = load('theme');
  return theme === 'light' || theme === 'dark' ? theme : 'system';
};
apply(stored());

export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setTheme] = useState(stored);
  return [
    theme,
    (next) => {
      setTheme(next);
      apply(next);
      save('theme', next === 'system' ? undefined : next);
    },
  ];
}
