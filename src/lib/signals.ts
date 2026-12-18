import { findExact, splitSentences } from './grounding';

/**
 * Checks that run on the witness's own words without the model: hedged and
 * approximate wording, memory disclaimers, and how far apart two quantities are.
 */

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, hundred: 100, thousand: 1000, dozen: 12,
};
const WORD = Object.keys(NUMBER_WORDS).join('|');
const NUM = `(?:\\d{1,2}|${WORD})`;

/** Words that weaken a figure only: "around 8", "about forty", "an hour or so". */
const APPROXIMATORS: RegExp[] = [
  // "about" and "around" only approximate when an amount follows: "about the contract" does not.
  new RegExp(`\\b(?:about|around|approximately|roughly|nearly|almost|close to)(?=\\s+(?:\\$?\\d|an?\\b|half\\b|noon\\b|midnight\\b|(?:${WORD})\\b))`, 'gi'),
  /\b(?:or so|more or less|give or take|or thereabouts)\b/gi,
  /\b(?:sometime|somewhere) (?:around|about|between|in)\b/gi,
];

/** Words that weaken the statement itself: "I think", "maybe", "not certain". */
const DOUBTS: RegExp[] = [
  /\b(?:i think|i believe|i guess|i suppose|i assume|i would say|i'd say|i want to say)\b/gi,
  /\b(?:maybe|probably|possibly|perhaps|presumably)\b/gi,
  /\b(?:might have|may have|could have|must have)\b/gi,
  /\bnot (?:entirely |totally |completely |really |exactly )?(?:sure|certain|positive)\b/gi,
  /\b(?:as far as i (?:can )?(?:recall|remember|know)|to the best of my (?:recollection|memory|knowledge)|if i (?:recall|remember) (?:correctly|right)|if memory serves)\b/gi,
  /\b(?:sort of|kind of)\b/gi,
];

const MEMORY_DISCLAIMER =
  /\b(?:i (?:do not|don't|can't|cannot|couldn't|could not) (?:recall|remember)|i have no (?:recollection|memory)|no (?:recollection|memory) of|not that i (?:recall|remember))\b/i;

const plain = (text: string) => text.replace(/[‘’]/g, "'");

function phrases(text: string, patterns: RegExp[]): string[] {
  const found = new Map<string, string>();
  for (const pattern of patterns) {
    for (const m of plain(text).matchAll(pattern)) {
      if (!found.has(m[0].toLowerCase())) found.set(m[0].toLowerCase(), m[0]);
    }
  }
  return [...found.values()];
}

/** Phrases that hedge the statement, in the witness's wording. */
export const findHedges = (text: string) => phrases(text, DOUBTS);

/** Phrases that mark a figure as approximate, in the witness's wording. */
export const findApproximators = (text: string) => phrases(text, APPROXIMATORS);

export function disclaimsMemory(text: string): boolean {
  return MEMORY_DISCLAIMER.test(plain(text));
}

/**
 * The sentence of the quote that holds the pivot. Wording elsewhere in the
 * quote ("we talked for about ten minutes") should not weaken an unhedged claim.
 */
export function pivotSentence(quote: string, pivot: string | null): string {
  if (!pivot) return quote;
  const at = findExact(quote, pivot);
  if (!at) return quote;
  const sentence = splitSentences(quote).find((s) => s.from <= at.from && s.to >= at.to);
  return sentence ? quote.slice(sentence.from, sentence.to) : quote;
}

interface TimeOfDay {
  kind: 'time';
  /** Minutes after midnight, read as a.m. when `meridiemKnown` is false. */
  minutes: number;
  meridiemKnown: boolean;
}

interface Amount {
  kind: 'number';
  value: number;
  unit: string | null;
}

export type Quantity = TimeOfDay | Amount;

function toNumber(token: string): number {
  return /^\d/.test(token) ? Number(token.replace(/,/g, '')) : NUMBER_WORDS[token];
}

function meridiem(text: string): 'am' | 'pm' | null {
  if (/(?<![a-z])p\.?\s?m\.?(?![a-z])|\bin the (?:afternoon|evening)\b|\bat night\b|\btonight\b/.test(text)) return 'pm';
  if (/(?<![a-z])a\.?\s?m\.?(?![a-z])|\bin the morning\b/.test(text)) return 'am';
  return null;
}

function clock(hour: number, minute: number, half: 'am' | 'pm' | null): TimeOfDay | null {
  if (hour > 23 || minute > 59) return null;
  if (hour > 12) return { kind: 'time', minutes: hour * 60 + minute, meridiemKnown: true };
  const base = (hour % 12) * 60 + minute;
  return { kind: 'time', minutes: half === 'pm' ? base + 720 : base, meridiemKnown: half !== null };
}

export function parseQuantity(input: string): Quantity | null {
  const text = plain(input).toLowerCase();
  const half = meridiem(text);

  if (/\b(?:noon|midday)\b/.test(text)) return { kind: 'time', minutes: 720, meridiemKnown: true };
  if (/\bmidnight\b/.test(text)) return { kind: 'time', minutes: 0, meridiemKnown: true };

  let m = /\b(\d{1,2})[:.](\d{2})\b/.exec(text);
  if (m) return clock(Number(m[1]), Number(m[2]), half);

  m = new RegExp(`\\bhalf past (${NUM})\\b`).exec(text);
  if (m) return clock(toNumber(m[1]), 30, half);

  m = new RegExp(`\\b(${NUM})\\s*(?:o'?clock|[ap]\\.?\\s?m\\b)`).exec(text);
  if (m) return clock(toNumber(m[1]), 0, half);

  // "at 5", "around 2 in the afternoon", "until 10": a bare hour, as long as no unit follows it.
  m = new RegExp(
    `\\b(?:at|by|until|till|til|before|after|past|around|about|approximately)\\s+(${NUM})(?=\\s*(?:$|[.,;!?]|in the|at night|that|this|on|or|and|when)\\b|\\s*$|\\s*[.,;!?])`,
  ).exec(text);
  if (m && toNumber(m[1]) >= 1 && toNumber(m[1]) <= 12) return clock(toNumber(m[1]), 0, half);

  m = /\$\s?(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|million)?\b/.exec(text);
  if (m) {
    const scale = m[2] === 'million' ? 1_000_000 : m[2] ? 1000 : 1;
    return { kind: 'number', value: toNumber(m[1]) * scale, unit: '$' };
  }

  m = /(\d[\d,]*(?:\.\d+)?)\s*(%|[a-z]+)?/.exec(text);
  if (m) return { kind: 'number', value: toNumber(m[1]), unit: unitOf(m[2]) };

  m = new RegExp(`\\b(${WORD})(?:[- ](${WORD}))?\\b\\s*([a-z]+)?`).exec(text);
  if (m) {
    const first = NUMBER_WORDS[m[1]];
    const second = m[2] ? NUMBER_WORDS[m[2]] : null;
    // "thirty-five" adds, "two hundred" multiplies.
    const value = second === null ? first : second >= 100 ? first * second : first + second;
    return { kind: 'number', value, unit: unitOf(m[3]) };
  }
  return null;
}

const NOT_UNITS = new Set(['in', 'at', 'on', 'or', 'and', 'of', 'to', 'the', 'that', 'this', 'when', 'so', 'a', 'i', 'we', 'it']);

function unitOf(word: string | undefined): string | null {
  if (!word || NOT_UNITS.has(word)) return null;
  if (word === 'percent') return '%';
  return word.length > 3 ? word.replace(/s$/, '') : word;
}

export const TOLERANCE = {
  /** Clock times this close are treated as the same time when one of them is approximate. */
  minutes: 15,
  /** Amounts this close, as a share of the larger one, are treated as the same amount when one is approximate. */
  relative: 0.1,
};

export interface Gap {
  kind: 'time' | 'amount';
  /** The measured distance in words, for example "10 minutes apart". */
  description: string;
  /** Inside the tolerance, and at least one side is hedged, approximate or a round figure. */
  within: boolean;
  /** Not within, but less than twice the tolerance apart. */
  near: boolean;
}

/** How far apart the two pivots are, when both of them are quantities of the same kind. */
export function compareQuantities(first: string, second: string, hedged: boolean): Gap | null {
  let a = parseQuantity(first);
  let b = parseQuantity(second);
  if (!a || !b) return null;

  // "8" next to "8:05" is a time, not a count.
  if (a.kind === 'time' && b.kind === 'number') b = asHour(b);
  if (b?.kind === 'time' && a.kind === 'number') a = asHour(a);
  if (!a || !b) return null;

  if (a.kind === 'time' && b.kind === 'time') {
    const gap = minutesApart(a, b);
    const round = a.minutes % 15 === 0 || b.minutes % 15 === 0;
    const within = gap === 0 || (gap <= TOLERANCE.minutes && (hedged || round));
    return {
      kind: 'time',
      description: gap === 0 ? 'identical' : `${duration(gap)} apart`,
      within,
      near: !within && gap <= TOLERANCE.minutes * 2,
    };
  }

  if (a.kind === 'number' && b.kind === 'number') {
    if (a.unit && b.unit && a.unit !== b.unit) return null;
    const larger = Math.max(Math.abs(a.value), Math.abs(b.value));
    const share = larger === 0 ? 0 : Math.abs(a.value - b.value) / larger;
    const round = isRound(a.value) || isRound(b.value);
    const within = share === 0 || (share <= TOLERANCE.relative && (hedged || round));
    return {
      kind: 'amount',
      description: share === 0 ? 'identical' : `${Math.round(share * 100)}% apart (${format(a)} and ${format(b)})`,
      within,
      near: !within && share <= TOLERANCE.relative * 2,
    };
  }
  return null;
}

function asHour(amount: Amount): TimeOfDay | null {
  if (amount.unit || !Number.isInteger(amount.value) || amount.value < 1 || amount.value > 12) return null;
  return clock(amount.value, 0, null);
}

/** When a.m./p.m. is missing, take the reading that puts the two times closest together. */
function minutesApart(a: TimeOfDay, b: TimeOfDay): number {
  const readings = (t: TimeOfDay) => (t.meridiemKnown ? [t.minutes] : [t.minutes, (t.minutes + 720) % 1440]);
  let best = Infinity;
  for (const x of readings(a)) {
    for (const y of readings(b)) {
      const diff = Math.abs(x - y);
      best = Math.min(best, diff, 1440 - diff);
    }
  }
  return best;
}

const isRound = (value: number) => value >= 10 && value % 5 === 0;

function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const parts = [];
  if (h) parts.push(`${h} hour${h === 1 ? '' : 's'}`);
  if (m) parts.push(`${m} minute${m === 1 ? '' : 's'}`);
  return parts.join(' ');
}

function format(amount: Amount): string {
  const value = amount.value.toLocaleString('en-US');
  return amount.unit === '$' ? `$${value}` : value;
}
