import { THEMES } from './themes';

export function initTheme(): void {
  const key = 'elcathon-theme';
  const saved = localStorage.getItem(key);
  const theme = THEMES.find(t => t.id === saved) || THEMES[0];

  const root = document.documentElement;
  Object.entries(theme.variables).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
  root.setAttribute('data-theme', theme.id);

  if (theme.type === 'dark') {
    root.classList.add('app-dark');
  } else {
    root.classList.remove('app-dark');
  }

  document.body.style.backgroundColor = theme.variables['--app-bg'];
  document.body.style.color = theme.variables['--app-text'];
}
