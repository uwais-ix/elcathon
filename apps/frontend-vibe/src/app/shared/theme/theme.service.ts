import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { isPlatformBrowser } from '@angular/common';
import { AppTheme, THEMES } from './themes';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly STORAGE_KEY = 'elcathon-theme';
  private themeSubject: BehaviorSubject<AppTheme>;
  currentTheme$;

  constructor(@Inject(PLATFORM_ID) private platformId: object) {
    const initial = this.getSavedTheme();
    this.themeSubject = new BehaviorSubject<AppTheme>(initial);
    this.currentTheme$ = this.themeSubject.asObservable();
  }

  private getSavedTheme(): AppTheme {
    if (!isPlatformBrowser(this.platformId)) return THEMES[0];
    const saved = localStorage.getItem(this.STORAGE_KEY);
    if (saved) {
      const found = THEMES.find(t => t.id === saved);
      if (found) return found;
    }
    return THEMES[0];
  }

  applyTheme(theme: AppTheme, persist = true): void {
    if (!isPlatformBrowser(this.platformId)) return;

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

    this.themeSubject.next(theme);

    if (persist) {
      localStorage.setItem(this.STORAGE_KEY, theme.id);
    }

    window.dispatchEvent(new CustomEvent('theme-changed', { detail: { theme } }));
  }

  getCurrentTheme(): AppTheme {
    return this.themeSubject.value;
  }

  getThemes(): AppTheme[] {
    return THEMES;
  }

  setTheme(id: string): void {
    const theme = THEMES.find(t => t.id === id);
    if (theme) this.applyTheme(theme);
  }

  toggleTheme(): void {
    const current = this.getCurrentTheme();
    const themes = THEMES.filter(t => t.type !== current.type);
    if (themes.length > 0) this.applyTheme(themes[0]);
  }
}
