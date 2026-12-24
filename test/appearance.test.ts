import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProfileTheme } from '../client/src/appearance.tsx';

test('the profile offers Burrow, light and dark with one selected theme', () => {
  const html = renderToStaticMarkup(createElement(ProfileTheme, { id: 'test' }));
  expect(html.match(/data-preview="(burrow|light|dark)"/g)).toHaveLength(3);
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
});

test('theme preferences survive blocked storage and are isolated by user and wall', () => {
  const result = Bun.spawnSync([process.execPath, '-e', `
    globalThis.window = { localStorage: new Map([['burrow.wall.week.theme', 'light']]) };
    const storage = window.localStorage;
    storage.getItem = storage.get.bind(storage);
    storage.setItem = storage.set.bind(storage);
    const { readAppearance, selectAppearance } = await import('./client/src/appearance.tsx');
    const before = readAppearance('wall');
    selectAppearance('wall', 'dark');
    selectAppearance('profile.1', 'light');
    storage.setItem = () => { throw Error('blocked'); };
    selectAppearance('profile.2', 'dark');
    console.log(JSON.stringify([before, readAppearance('wall'), readAppearance('profile.1'),
      readAppearance('profile.2'), readAppearance('profile.3'), storage.get('burrow.appearance.wall')]));
  `]);
  expect(result.exitCode).toBe(0);
  expect(JSON.parse(result.stdout.toString())).toEqual(['light', 'dark', 'light', 'dark', 'burrow', 'dark']);
});
