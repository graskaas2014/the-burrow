import { useLayoutEffect, useSyncExternalStore } from 'react';
import { dutch } from './wall/day-language.ts';

export const appearances = ['burrow', 'light', 'dark'] as const;
type Appearance = typeof appearances[number];
const labels = { burrow: 'Burrow', light: dutch ? 'Licht' : 'Light', dark: dutch ? 'Donker' : 'Dark' };
const listeners = new Set<() => void>();
const temporary = new Map<string, Appearance>();
const storageKey = (scope: string) => 'burrow.appearance.' + scope;
const notify = () => { for (const listener of listeners) listener(); };

export function readAppearance(scope: string): Appearance {
  const local = temporary.get(scope);
  if (local) return local;
  try {
    const saved = window.localStorage.getItem(storageKey(scope))
      ?? (scope === 'wall' ? window.localStorage.getItem('burrow.wall.week.theme') : null);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* Storage is optional on a kiosk. */ }
  return 'burrow';
}

export function selectAppearance(scope: string, value: Appearance) {
  try {
    window.localStorage.setItem(storageKey(scope), value);
    temporary.delete(scope);
  } catch {
    temporary.set(scope, value);
  }
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function useAppearance(scope: string) {
  return useSyncExternalStore(subscribe, () => readAppearance(scope), () => 'burrow' as const);
}

export function usePaintAppearance(scope: string) {
  const value = useAppearance(scope);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.appearance = value;
    return () => { delete root.dataset.appearance; };
  }, [value]);
}

export function WallThemeButton({ week = false }: { week?: boolean }) {
  const value = useAppearance('wall');
  const next = appearances[(appearances.indexOf(value) + 1) % appearances.length]!;
  const label = dutch ? 'Thema' : 'Theme';
  return (
    <button type="button" className={week ? 'week-theme' : 'wall-theme-choice'}
      data-light-week={week ? value !== 'burrow' : undefined}
      aria-label={`${label} · ${labels[value]} → ${labels[next]}`}
      onClick={() => selectAppearance('wall', next)}>
      {week ? labels[next] : <>{label}<br />{labels[value]}</>}
    </button>
  );
}

export function ProfileTheme({ id }: { id: string }) {
  const scope = 'profile.' + id;
  const value = useAppearance(scope);
  return (
    <section className="card fc-profile-card appearance" aria-labelledby="appearance-heading">
      <h2 id="appearance-heading">{dutch ? 'Uiterlijk' : 'Appearance'}</h2>
      <p>{dutch ? 'Kies een thema voor de hele app.' : 'Choose a theme for the entire app.'}</p>
      <div className="appearance-options">
        {appearances.map(item => (
          <button type="button" key={item} data-preview={item} aria-pressed={value === item}
            onClick={() => selectAppearance(scope, item)}>
            <span aria-hidden="true"><i /><i /><i /></span>
            {labels[item]}{value === item && <b aria-hidden="true">✓</b>}
          </button>
        ))}
      </div>
      <p>{dutch ? 'Voor jouw profiel op dit apparaat. Het wandbord heeft een eigen thema.'
        : 'For your profile on this device. The wall has its own theme.'}</p>
    </section>
  );
}
