import { expect, test } from 'bun:test';
import { moduleById } from '../server/modules/index.ts';
import { templatesFor } from '../server/modules/scriptorium/content.ts';
import { generateVerseNote } from '../server/modules/scriptorium/generate.ts';

test('Bible lookup and draft generation are no longer registered', () => {
  const paths = moduleById('scriptorium')!.routes.map(route => route.path);
  for (const path of ['/passage', '/generate-set', '/draft/:id', '/draft/:id/approve']) {
    expect(paths).not.toContain(path);
  }
});

test('older multiline cards retain their exercises using only the stored text and initials', () => {
  const note = generateVerseNote({
    kind: 'ok', canonical: 'The walk',
    verses: [{ n: 4, text: 'The sun is rising.' }, { n: 5, text: 'We take the long road home.' }],
  });
  const stored = { ...note, masks: JSON.stringify(note.masks), extras: JSON.stringify(note.extras) };
  expect(templatesFor(stored)).toEqual(expect.arrayContaining(['fl:4', 'fl:5', 'chain:4']));
  expect(templatesFor({ ...stored, text: 'Different words.' })).not.toContain('chain:4');
});
