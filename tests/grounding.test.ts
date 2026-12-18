import { describe, expect, it } from 'vitest';
import { locateQuote } from '../src/lib/grounding';
import { parseTranscript } from '../src/lib/transcript';

const transcript = parseTranscript(
  'first',
  "Q. When did you leave?\nA. I left the office at around 5 that day. I didn't go back.\nQ. Who was there?\nA. Just Erik.",
);

describe('locateQuote', () => {
  it('accepts a verbatim quote and returns the transcript text', () => {
    const found = locateQuote(transcript, 'D1-1', "I didn't go back.");
    expect(found).toMatchObject({ match: 'exact', text: "I didn't go back." });
  });

  it('ignores case, spacing and typographic apostrophes', () => {
    const found = locateQuote(transcript, 'D1-1', '“i didn’t   go back”');
    expect(found).toMatchObject({ match: 'exact', text: "I didn't go back." });
  });

  it('corrects a wrong exchange id when the words are found elsewhere', () => {
    const found = locateQuote(transcript, 'D1-1', 'Just Erik.');
    expect(found?.exchange.id).toBe('D1-2');
    expect(found?.match).toBe('exact');
  });

  it('swaps a close paraphrase for the real sentence and marks it approximate', () => {
    const found = locateQuote(transcript, 'D1-1', 'I left the office around 5 that day');
    expect(found).toMatchObject({ match: 'approximate', text: 'I left the office at around 5 that day.' });
  });

  it('rejects a quote the witness never said', () => {
    expect(locateQuote(transcript, 'D1-1', 'I stayed until midnight and locked up.')).toBeNull();
  });
});
