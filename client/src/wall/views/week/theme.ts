const key = 'burrow.wall.week.theme';

export function lightWeekSelected() {
  try {
    return window.localStorage.getItem(key) === 'light';
  } catch {
    return false;
  }
}

export function saveWeekTheme(light: boolean) {
  try {
    window.localStorage.setItem(key, light ? 'light' : 'burrow');
  } catch {
    // The current view still works when browser storage is disabled.
  }
}
