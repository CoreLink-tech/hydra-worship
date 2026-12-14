import { describe, it, expect } from 'vitest';
import {
  parseLyrics,
  serializeLyrics,
  songSlides,
  scriptureSlides,
} from '../src/index.js';
import { addItem, createService, reorderItems } from '../src/node.js';

describe('modules', () => {
  it('round trips songs', () => {
    const s = parseLyrics('[Verse 1]\nOne\nTwo\n\n[Chorus]\nSing');
    expect(serializeLyrics(s)).toContain('[verse 1]');
    expect(
      songSlides(s, [{ type: 'verse' }, { type: 'chorus' }], 2),
    ).toHaveLength(2);
  });

  it('splits scripture respecting limits', () => {
    const slides = scriptureSlides(
      [
        {
          translationId: 'KJV',
          bookId: 'john',
          chapter: 3,
          verse: 16,
          text: 'For God so loved the world. This is a sentence.',
        },
      ],
      { maxChars: 20, maxLines: 2, bookNameById: { john: 'John' } },
    );
    expect(slides.length).toBeGreaterThan(1);
    for (const slide of slides) {
      expect(slide.footer).toBe('John 3:16 · KJV');
    }
  });

  it('orders service items', () => {
    let s = createService();
    s = addItem(s, { id: 'a', type: 'song', title: 'A', payload: null });
    s = addItem(s, { id: 'b', type: 'media', title: 'B', payload: null });
    expect(reorderItems(s, 0, 1).items[0].id).toBe('b');
  });
});
