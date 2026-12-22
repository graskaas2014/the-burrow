import { useRef } from 'react';
import { useFitText, VERSE_SIZES } from './fit.ts';

export function VerseCard({ verse }: { verse: { reference: string; text: string } | null | undefined }) {
  const text = useRef<HTMLParagraphElement>(null);
  useFitText(text, VERSE_SIZES, verse?.text ?? '', '');
  return (
    <section className="wall-card wall-verse" data-wall-card="verse" aria-label="This week">
      <h2 className="wall-label">This week {verse?.reference ? <em>{verse.reference}</em> : null}</h2>
      <p ref={text} className={verse ? 'wall-v' : 'wall-v wall-v-none'}>
        {verse?.text ?? 'No text selected for this week'}
      </p>
    </section>
  );
}
