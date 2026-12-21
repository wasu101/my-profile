'use client';
import { useSyncExternalStore } from 'react';

export type SiteTheme = 'swiss' | 'brutal';

export const THEME_STORAGE_KEY = 'site-theme';
/** theme for a first visit */
export const DEFAULT_THEME: SiteTheme = 'swiss';

/** runs in <head> before paint so the page never flashes the other theme */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t!=='swiss'&&t!=='brutal')t='${DEFAULT_THEME}';document.documentElement.setAttribute('data-theme',t)}catch(e){document.documentElement.setAttribute('data-theme','${DEFAULT_THEME}')}})()`;

export function getTheme(): SiteTheme {
  if (typeof document === 'undefined') return DEFAULT_THEME;
  return document.documentElement.getAttribute('data-theme') === 'brutal' ? 'brutal' : 'swiss';
}

export function setTheme(theme: SiteTheme) {
  document.documentElement.setAttribute('data-theme', theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
}

/** calls back whenever data-theme on <html> changes */
export function subscribeTheme(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

export function useTheme(): SiteTheme {
  return useSyncExternalStore(subscribeTheme, getTheme, () => DEFAULT_THEME);
}

/** a theme colour token as the page currently resolves it, e.g. themeColor('--c-yellow') */
export function themeColor(name: string, fallback: string) {
  if (typeof document === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}
