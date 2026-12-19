import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Capacitor, SystemBars, SystemBarsStyle, registerPlugin } from '@capacitor/core';

export type ThemeMode = 'light' | 'dark' | 'system';

interface SystemBarThemePlugin {
  setTheme(options: { color: string; isDark: boolean }): Promise<{ handlesInsets?: boolean } | void>;
}

const SystemBarTheme = registerPlugin<SystemBarThemePlugin>('SystemBarTheme');

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly STORAGE_KEY = 'discipline_theme';
  private readonly DARK_BAR_COLOR = '#0f172a';
  private readonly LIGHT_BAR_COLOR = '#ffffff';
  
  theme$ = new BehaviorSubject<ThemeMode>('dark');
  isDark$ = new BehaviorSubject<boolean>(true);

  constructor() {
    this.initTheme();
  }

  private initTheme() {
    const saved = (localStorage.getItem(this.STORAGE_KEY) as ThemeMode) || 'dark';
    this.setTheme(saved);

    // Listen for OS system theme changes if set to system
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
        if (this.theme$.value === 'system') {
          this.applyTheme(e.matches);
        }
      });
    }
  }

  setTheme(theme: ThemeMode) {
    this.theme$.next(theme);
    localStorage.setItem(this.STORAGE_KEY, theme);

    let isDark = false;
    if (theme === 'dark') {
      isDark = true;
    } else if (theme === 'light') {
      isDark = false;
    } else if (theme === 'system') {
      isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    this.applyTheme(isDark);
  }

  toggleTheme() {
    const nextTheme: ThemeMode = this.isDark$.value ? 'light' : 'dark';
    this.setTheme(nextTheme);
  }

  private applyTheme(isDark: boolean) {
    this.isDark$.next(isDark);
    const barColor = isDark ? this.DARK_BAR_COLOR : this.LIGHT_BAR_COLOR;

    if (isDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.documentElement.style.colorScheme = 'dark';
      document.documentElement.classList.add('dark-theme');
      document.documentElement.classList.remove('light-theme');
      document.body.classList.add('dark-theme');
      document.body.classList.remove('light-theme');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
      document.documentElement.style.colorScheme = 'light';
      document.documentElement.classList.add('light-theme');
      document.documentElement.classList.remove('dark-theme');
      document.body.classList.add('light-theme');
      document.body.classList.remove('dark-theme');
    }

    this.syncSystemBars(barColor, isDark);
  }

  private syncSystemBars(color: string, isDark: boolean) {
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', color);
    }

    if (!Capacitor.isNativePlatform()) {
      return;
    }

    if (Capacitor.isPluginAvailable('SystemBarTheme')) {
      SystemBarTheme.setTheme({ color, isDark })
        .then(res => {
          if (res && res.handlesInsets) {
            // Native MainActivity pads DecorView with exact system bar insets; zero CSS insets to prevent double gaps.
            document.documentElement.style.setProperty('--safe-area-inset-top', '0px');
            document.documentElement.style.setProperty('--safe-area-inset-bottom', '0px');
            document.documentElement.style.setProperty('--app-safe-top', '0px');
            document.documentElement.style.setProperty('--app-safe-bottom', '0px');
          }
        })
        .catch(() => {});
      return;
    }

    // Fallback for existing APKs running via OTA (Capacitor 8 built-in SystemBars plugin)
    SystemBars.setStyle({
      style: isDark ? SystemBarsStyle.Dark : SystemBarsStyle.Light
    }).catch(() => {});
  }
}
