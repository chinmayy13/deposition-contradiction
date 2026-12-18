import { describe, expect, it } from 'vitest';
import { citeLines, parseTranscript, renderForModel } from '../src/lib/transcript';

describe('parseTranscript', () => {
  it('pairs each answer with its question and records the line it came from', () => {
    const t = parseTranscript('first', 'Q. Where were you?\nA. At home.\nQ. All night?\nA. Yes.');
    expect(t.exchanges.map((e) => [e.id, e.question, e.answer, e.answerLines[0].line])).toEqual([
      ['D1-1', 'Where were you?', 'At home.', 2],
      ['D1-2', 'All night?', 'Yes.', 4],
    ]);
  });

  it('joins answers that run over several lines', () => {
    const t = parseTranscript('second', 'Q: What happened?\nA: I left the office\nand drove home.\n\nQ: Then?\nA: Nothing.');
    expect(t.exchanges[0].answer).toBe('I left the office and drove home.');
    expect(t.exchanges[0].answerLines.map((s) => s.line)).toEqual([2, 3]);
    expect(t.exchanges[1].id).toBe('D2-2');
  });

  it('keeps the question when counsel objects before the answer', () => {
    const t = parseTranscript('first', 'Q. Did you sign it?\nMR. COLE: Objection, form.\nTHE WITNESS: I did.');
    expect(t.exchanges).toHaveLength(1);
    expect(t.exchanges[0].question).toBe('Did you sign it?');
    expect(t.exchanges[0].answer).toBe('I did.');
  });

  it('ignores court-reporter line numbers and headings', () => {
    const t = parseTranscript(
      'first',
      ' 1  EXAMINATION BY MR. COLE:\n 2  Q.  Your name?\n 3  A.  Dana Ruiz.\n 4  Q.  Your job?\n 5  A.  Nurse.',
    );
    expect(t.exchanges.map((e) => e.answer)).toEqual(['Dana Ruiz.', 'Nurse.']);
  });

  it('falls back to one statement per line when there are no Q/A markers', () => {
    const t = parseTranscript('first', 'I was home all night.\n\nI went to bed at 10.');
    expect(t.exchanges.map((e) => e.answer)).toEqual(['I was home all night.', 'I went to bed at 10.']);
  });

  it('labels every exchange with its id for the model', () => {
    const t = parseTranscript('first', 'Q. Where?\nA. Home.');
    expect(renderForModel(t)).toBe('[D1-1]\nQ: Where?\nA: Home.');
  });
});

describe('citeLines', () => {
  const first = parseTranscript('first', 'Q. When did you leave?\nA. I left at 5.\nQ. Did you go back?\nA. No.');
  const second = parseTranscript('second', 'Q. What does the header say?\nA. 6:42 p.m.');
  const cite = (text: string) => citeLines(text, [first, second]);

  it('replaces exchange ids in prose with line citations', () => {
    expect(cite('She accepted the header in D2-1.')).toBe('She accepted the header in the second deposition, line 2.');
    expect(cite('She left and did not return (D1-1, D1-2).')).toBe(
      'She left and did not return (first deposition, lines 2 and 4).',
    );
  });

  it('leaves an id that matches no exchange alone', () => {
    expect(cite('See D1-9.')).toBe('See D1-9.');
  });
});
