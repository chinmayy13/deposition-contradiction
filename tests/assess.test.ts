import { describe, expect, it } from 'vitest';
import { analyze } from '../src/lib/analyze';
import { SCORE } from '../src/lib/assess';
import type { Candidate, Finding } from '../src/lib/types';

/** Runs one model-reported difference through the real pipeline. */
async function assessPair(
  first: string,
  second: string,
  candidate: Partial<Candidate> & { pivots: [string, string] },
): Promise<Finding> {
  const { pivots, ...rest } = candidate;
  const result = await analyze({ first: `Q. Tell me.\nA. ${first}`, second: `Q. Tell me.\nA. ${second}` }, async () => [
    {
      topic: 'test',
      summary: 'summary from the model',
      first: { exchangeId: 'D1-1', quote: first, pivot: pivots[0] },
      second: { exchangeId: 'D2-1', quote: second, pivot: pivots[1] },
      relation: 'opposite',
      premises: [],
      sameSubject: 'certain',
      innocentReading: 'reading from the model',
      innocentReadingStrength: 'none',
      ...rest,
    },
  ]);
  return result.findings[0];
}

const total = (f: Finding) => SCORE.start + f.steps.reduce((sum, s) => sum + s.points, 0);

describe('the three types from the brief', () => {
  it('direct: "home all night" against "stepped out"', async () => {
    const f = await assessPair('I was home all night.', 'I stepped out around 7.', {
      pivots: ['home all night', 'I stepped out around 7'],
    });
    expect(f.type).toBe('direct');
    expect(f.confidence).toBe(100);
    expect(f.steps).toEqual([]);
  });

  it('inferential: "went to sleep at 10" against "up until midnight"', async () => {
    const f = await assessPair('I went to sleep at 10.', 'I was up until midnight.', {
      pivots: ['at 10', 'until midnight'],
      relation: 'incompatible',
      premises: ['Someone who went to sleep at 10 was not awake at midnight.'],
    });
    expect(f.type).toBe('inferential');
    expect(f.confidence).toBe(90);
    expect(f.gap).toBe('2 hours apart');
    expect(f.steps.map((s) => s.points)).toEqual([-SCORE.premise]);
  });

  it('false positive: "around 8" against "8:05", even when the model calls it a contradiction', async () => {
    const f = await assessPair('I got there around 8.', 'I arrived at 8:05.', {
      pivots: ['around 8', '8:05'],
      relation: 'opposite',
    });
    expect(f.type).toBe('false_positive');
    expect(f.dismissal?.rule).toBe('within_tolerance');
    expect(f.dismissal?.reason).toContain('5 minutes apart');
  });
});

describe('classification', () => {
  it('falls back to inferential when the model says "opposite" but still needs a premise', async () => {
    const f = await assessPair('I never drive at night.', 'I drove to the pharmacy after dinner.', {
      pivots: ['never drive at night', 'drove to the pharmacy after dinner'],
      relation: 'opposite',
      premises: ['Dinner was after dark.'],
    });
    expect(f.type).toBe('inferential');
  });

  it('sets aside what the model reads as compatible, with the model’s explanation', async () => {
    const f = await assessPair('Erik was there.', 'Erik and Priya were there.', {
      pivots: ['Erik', 'Erik and Priya'],
      relation: 'compatible',
    });
    expect(f.type).toBe('false_positive');
    expect(f.kind).toBeNull();
    expect(f.dismissal).toEqual({ rule: 'compatible', reason: 'summary from the model' });
  });

  it('keeps a conflict the witness can plausibly explain, at lower confidence', async () => {
    const f = await assessPair('That was the first time I saw it.', 'I scanned every document myself.', {
      pivots: ['first time I saw it', 'scanned every document'],
      relation: 'incompatible',
      premises: ['The letter was in the file when she scanned it.'],
      innocentReadingStrength: 'strong',
    });
    expect(f.type).toBe('inferential');
    expect(f.confidence).toBe(100 - SCORE.premise - SCORE.strongInnocentReading);
    expect(f.innocentReading).toBe('reading from the model');
  });

  it('does not dismiss a real difference in amounts', async () => {
    const f = await assessPair('I had two drinks.', 'I had five drinks.', { pivots: ['two drinks', 'five drinks'] });
    expect(f.type).toBe('direct');
  });
});

describe('scoring', () => {
  it('ignores "around" when the figure is not what differs', async () => {
    const f = await assessPair('I never left the house.', 'I went out around 7 for cigarettes.', {
      pivots: ['never left the house', 'went out around 7'],
    });
    expect(f.confidence).toBe(100);
  });

  it('counts "around" as a hedge when the two figures are what differ', async () => {
    const f = await assessPair('I left around 6.', 'I left at 9.', { pivots: ['around 6', 'at 9'] });
    expect(f.gap).toBe('3 hours apart');
    expect(f.confidence).toBe(100 - SCORE.hedge);
  });

  it('deducts for hedged wording on each side', async () => {
    const f = await assessPair('I think he signed at our office.', 'He probably signed at his house.', {
      pivots: ['at our office', 'at his house'],
    });
    expect(f.confidence).toBe(100 - 2 * SCORE.hedge);
    expect(f.steps.every((s) => s.source === 'code')).toBe(true);
  });

  it('deducts more when a statement only disclaims memory', async () => {
    const f = await assessPair("I don't recall signing anything.", 'I signed it on the 4th.', {
      pivots: ["don't recall signing", 'signed it'],
    });
    expect(f.confidence).toBe(100 - SCORE.memoryDisclaimer);
  });

  it('counts at most three premises', async () => {
    const f = await assessPair('I was in Leeds.', 'I was at the depot.', {
      pivots: ['in Leeds', 'at the depot'],
      relation: 'incompatible',
      premises: ['a', 'b', 'c', 'd', 'e'],
    });
    expect(f.confidence).toBe(100 - 3 * SCORE.premise);
  });

  it('adds up: the confidence is always the start minus the listed deductions', async () => {
    const f = await assessPair('I think I left at 6.', 'I left at 9.', {
      pivots: ['at 6', 'at 9'],
      relation: 'incompatible',
      premises: ['one', 'two'],
      sameSubject: 'probable',
      innocentReadingStrength: 'weak',
    });
    expect(f.confidence).toBe(100 - 15 - 20 - 15 - 10);
    expect(f.confidence).toBe(total(f));
  });

  it('sets aside anything that scores below the cut-off', async () => {
    const f = await assessPair('Maybe I left at 6.', 'I think I left at 9.', {
      pivots: ['at 6', 'at 9'],
      relation: 'incompatible',
      premises: ['one'],
      sameSubject: 'uncertain',
      innocentReadingStrength: 'weak',
    });
    expect(f.confidence).toBe(15);
    expect(f.type).toBe('false_positive');
    expect(f.dismissal?.rule).toBe('low_score');
  });

  it('penalises a paraphrased quote and shows the transcript’s wording instead', async () => {
    const result = await analyze(
      { first: 'Q. When?\nA. I left the office at around 5 that day.', second: 'Q. When?\nA. I stayed until 9.' },
      async () => [
        {
          topic: 't',
          summary: 's',
          first: { exchangeId: 'D1-1', quote: 'I left the office around 5 that day', pivot: 'around 5' },
          second: { exchangeId: 'D2-1', quote: 'I stayed until 9.', pivot: 'until 9' },
          relation: 'opposite',
          premises: [],
          sameSubject: 'certain',
          innocentReading: '',
          innocentReadingStrength: 'none',
        },
      ],
    );
    const f = result.findings[0];
    expect(f.first.quote).toBe('I left the office at around 5 that day.');
    expect(f.first.match).toBe('approximate');
    expect(f.confidence).toBe(100 - SCORE.approximateQuote - SCORE.hedge);
  });
});

describe('grounding', () => {
  it('drops a finding whose quote is not in the transcript and counts it', async () => {
    const result = await analyze({ first: 'Q. Where?\nA. At home.', second: 'Q. Where?\nA. At work.' }, async () => [
      {
        topic: 't',
        summary: 's',
        first: { exchangeId: 'D1-1', quote: 'I was in Paris with my sister.', pivot: 'Paris' },
        second: { exchangeId: 'D2-1', quote: 'At work.', pivot: 'work' },
        relation: 'opposite',
        premises: [],
        sameSubject: 'certain',
        innocentReading: '',
        innocentReadingStrength: 'none',
      },
    ]);
    expect(result.findings).toEqual([]);
    expect(result.unverified).toBe(1);
  });
});
