import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type {
  BrowserNote,
  NoteKind,
  NoteMedia,
  Person,
} from '../client/src/api.ts';
import {
  illustrationButtonState,
  illustrationFailureMessage,
  illustrationRequest,
  NoteEditor,
  withMediaItem,
} from '../client/src/screens/NoteEditor.tsx';

const admin: Person = {
  id: 'sam',
  name: 'Sam',
  username: 'sam',
  glyph: '🌿',
  role: 'admin',
  auth_kind: 'password',
};

const member: Person = {
  id: 'nora',
  name: 'Nora',
  username: 'nora',
  glyph: '🌙',
  role: 'member',
  auth_kind: 'password',
};

function editor(me: Person, note: BrowserNote | null = null) {
  return renderToStaticMarkup(
    createElement(NoteEditor, {
      slug: 'family-verses',
      note,
      me,
      onDone: () => {},
      onCancel: () => {},
    }),
  );
}

describe('Illuminator editor UI', () => {
  test('generation is absent for members and offered on both faces to admins', () => {
    const memberMarkup = editor(member);

    expect(memberMarkup).not.toContain('✦ Generate');

    for (const kind of ['basic', 'basic_reversed', 'cloze', 'verse'] as NoteKind[]) {
      const adminMarkup = editor(admin, {
        id: `note-${kind}`,
        kind,
        reference: kind === 'verse' ? 'Psalm 46:10' : null,
        text: kind === 'cloze' ? 'Be {{c1::still}}.' : 'Be still.',
        prompt: kind.startsWith('basic') ? 'What should I do?' : null,
        tags: null,
        media: null,
        cards: 1,
      });
      expect(adminMarkup.match(/✦ Generate/g)).toHaveLength(2);
      expect(adminMarkup).toContain('aria-label="Generate a front illustration"');
      expect(adminMarkup).toContain('aria-label="Generate a back illustration"');
    }
  });

  test('painting state disables its action and names the in-flight work', () => {
    expect(illustrationButtonState('idle')).toEqual({
      disabled: false,
      label: 'Generate',
    });
    expect(illustrationButtonState('painting')).toEqual({
      disabled: true,
      label: 'painting…',
    });
  });

  test('generated art uses the same face slot update as an uploaded image', () => {
    const media: NoteMedia = {
      front: { image: 'old-front', audio: 'front-voice' },
      back: { image: 'old-back' },
    };

    expect(withMediaItem(media, 'front', 'image', 'generated-front')).toEqual({
      front: { image: 'generated-front', audio: 'front-voice' },
      back: { image: 'old-back' },
    });
    expect(withMediaItem(media, 'back', 'image', 'generated-back')).toEqual({
      front: { image: 'old-front', audio: 'front-voice' },
      back: { image: 'generated-back' },
    });
  });

  test('provider outcomes stay in house voice', () => {
    expect(illustrationFailureMessage('unavailable')).toBe(
      "The paints aren't out today.",
    );
    expect(illustrationFailureMessage('cap')).toBe(
      "That's enough painting for today — the dial is on the Keeper's Desk.",
    );
    expect(illustrationFailureMessage('failed')).toBe(
      "The paint didn't take — try a different prompt.",
    );
  });

  test('the house-style toggle round-trips as the raw provider flag', () => {
    expect(
      illustrationRequest('a lamp beside an open Bible', 'nano-banana-2', true),
    ).toEqual({
      prompt: 'a lamp beside an open Bible',
      model: 'nano-banana-2',
      raw: false,
    });
    expect(
      illustrationRequest('plain geometric shapes', 'gpt-image-2.6-sunburst', false),
    ).toEqual({
      prompt: 'plain geometric shapes',
      model: 'gpt-image-2.6-sunburst',
      raw: true,
    });
  });
});
