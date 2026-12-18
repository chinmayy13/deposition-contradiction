import { describe, expect, it } from 'vitest';
import {
  compareQuantities,
  disclaimsMemory,
  findApproximators,
  findHedges,
  parseQuantity,
  pivotSentence,
} from '../src/lib/signals';

describe('findHedges', () => {
  it('finds phrases that weaken the statement', () => {
    expect(findHedges("I think he signed them at our office, but I'm not certain.")).toEqual(['I think', 'not certain']);
    expect(findHedges('Maybe half an hour, give or take.')).toEqual(['Maybe']);
  });

  it('finds nothing in a flat statement', () => {
    expect(findHedges('I was home all night.')).toEqual([]);
    expect(findHedges('I stepped out around 7.')).toEqual([]);
  });
});

describe('findApproximators', () => {
  it('finds phrases that mark a figure as approximate', () => {
    expect(findApproximators('Around 2 in the afternoon.')).toEqual(['Around']);
    expect(findApproximators('Maybe half an hour, give or take.')).toEqual(['give or take']);
    expect(findApproximators('I stepped out around 7.')).toEqual(['around']);
  });

  it('ignores "about" and "around" unless an amount follows', () => {
    expect(findApproximators('We talked about the contract and walked around the building.')).toEqual([]);
  });
});

describe('disclaimsMemory', () => {
  it('recognises a failure of memory', () => {
    expect(disclaimsMemory("I don't recall who was there.")).toBe(true);
    expect(disclaimsMemory('I recall it clearly.')).toBe(false);
  });
});

describe('pivotSentence', () => {
  it('limits the wording checks to the sentence that carries the conflict', () => {
    const quote = 'I called him on June 10th. We talked for about ten minutes.';
    expect(findApproximators(pivotSentence(quote, 'I called him'))).toEqual([]);
    expect(findApproximators(pivotSentence(quote, 'ten minutes'))).toEqual(['about']);
  });
});

describe('parseQuantity', () => {
  it('reads clock times', () => {
    expect(parseQuantity('8:05')).toEqual({ kind: 'time', minutes: 485, meridiemKnown: false });
    expect(parseQuantity('6:42 p.m.')).toEqual({ kind: 'time', minutes: 1122, meridiemKnown: true });
    expect(parseQuantity('around 8')).toEqual({ kind: 'time', minutes: 480, meridiemKnown: false });
    expect(parseQuantity('until midnight')).toEqual({ kind: 'time', minutes: 0, meridiemKnown: true });
    expect(parseQuantity('half past nine')).toEqual({ kind: 'time', minutes: 570, meridiemKnown: false });
  });

  it('reads amounts with their unit', () => {
    expect(parseQuantity('About 200 pages')).toEqual({ kind: 'number', value: 200, unit: 'page' });
    expect(parseQuantity('two drinks')).toEqual({ kind: 'number', value: 2, unit: 'drink' });
    expect(parseQuantity('$5,200')).toEqual({ kind: 'number', value: 5200, unit: '$' });
    expect(parseQuantity('thirty-five minutes')).toEqual({ kind: 'number', value: 35, unit: 'minute' });
  });

  it('returns null when there is no quantity', () => {
    expect(parseQuantity('at my desk')).toBeNull();
  });
});

describe('compareQuantities', () => {
  it('treats "around 8" and "8:05" as the same time', () => {
    expect(compareQuantities('around 8', '8:05', true)).toMatchObject({ within: true, description: '5 minutes apart' });
  });

  it('treats a round hour and a nearby exact time as the same even without a hedge word', () => {
    expect(compareQuantities('at 8', '8:05', false)).toMatchObject({ within: true });
  });

  it('measures "at 10" against "until midnight" as two hours', () => {
    expect(compareQuantities('at 10', 'until midnight', false)).toMatchObject({
      within: false,
      near: false,
      description: '2 hours apart',
    });
  });

  it('does not excuse two exact times that are close but different', () => {
    expect(compareQuantities('8:02', '8:07', false)).toMatchObject({ within: false, near: true });
  });

  it('respects a.m. and p.m.', () => {
    expect(compareQuantities('8 a.m.', '8:05 p.m.', true)).toMatchObject({ within: false });
  });

  it('treats an estimate and a nearby exact count as the same amount', () => {
    expect(compareQuantities('About 200 pages', '212', true)).toMatchObject({ within: true });
  });

  it('keeps a material difference in small counts', () => {
    expect(compareQuantities('two drinks', 'three drinks', true)).toMatchObject({ within: false, near: false });
  });

  it('refuses to compare different units', () => {
    expect(compareQuantities('30 miles', '35 minutes', false)).toBeNull();
  });
});
