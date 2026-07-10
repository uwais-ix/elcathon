import { THEMES, AppTheme } from './themes';

export function initTheme(): void {
  const key = 'elcathon-theme';
  const saved = localStorage.getItem(key);
  const theme = THEMES.find(t => t.id === saved) || THEMES[0];
  applyThemeToDOM(theme);
}

export function applyThemeToDOM(theme: AppTheme): void {
  const root = document.documentElement;

  Object.entries(theme.variables).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });

  root.setAttribute('data-theme', theme.id);
  root.setAttribute('data-theme-mode', theme.type);

  document.body.style.backgroundColor = theme.variables['--app-bg'] || theme.variables['--color-base'];
  document.body.style.color = theme.variables['--app-text'] || theme.variables['--color-text'];
}
