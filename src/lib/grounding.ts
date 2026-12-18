import type { Exchange, QuoteMatch, Transcript } from './types';

export interface Located {
  exchange: Exchange;
  /** The text as it appears in the transcript, which is what the lawyer is shown. */
  text: string;
  from: number;
  to: number;
  match: QuoteMatch;
}

/** A paraphrase must share this much of its wording with a real passage to be accepted. */
const MIN_SIMILARITY = 0.75;

/**
 * Finds a model-supplied quote in the transcript. The model's own wording is
 * never shown: either the quote is found and replaced with the transcript's
 * text, or the finding is dropped.
 */
export function locateQuote(transcript: Transcript, exchangeId: string, quote: string): Located | null {
  const cited = transcript.exchanges.find((e) => e.id === exchangeId);
  // Try the cited exchange first, then the rest in case the model cited the wrong id.
  const order = cited ? [cited, ...transcript.exchanges.filter((e) => e !== cited)] : transcript.exchanges;

  for (const exchange of order) {
    const range = findExact(exchange.answer, quote);
    if (range) return { exchange, ...range, text: exchange.answer.slice(range.from, range.to), match: 'exact' };
  }
  if (!cited) return null;

  const range = findClosest(cited.answer, quote);
  if (!range) return null;
  return { exchange: cited, ...range, text: cited.answer.slice(range.from, range.to), match: 'approximate' };
}

/** Case, whitespace and typographic quotes are ignored; everything else must match. */
export function findExact(haystack: string, needle: string): { from: number; to: number } | null {
  const hay = fold(haystack);
  const wanted = fold(needle.replace(/^[\s"'\u201C\u201D\u2018\u2019]+|[\s"'\u201C\u201D\u2018\u2019.,;!?]+$/g, '')).text;
  if (!wanted) return null;
  const at = hay.text.indexOf(wanted);
  if (at === -1) return null;
  let to = hay.map[at + wanted.length - 1] + 1;
  // The needle was matched without its closing punctuation; give the sentence its full stop back.
  while (to < haystack.length && '.!?'.includes(haystack[to])) to++;
  return { from: hay.map[at], to };
}

function fold(input: string): { text: string; map: number[] } {
  let text = '';
  const map: number[] = [];
  let lastWasSpace = true;
  for (let i = 0; i < input.length; i++) {
    let ch = input[i];
    if (/\s/.test(ch)) {
      if (!lastWasSpace) {
        text += ' ';
        map.push(i);
        lastWasSpace = true;
      }
      continue;
    }
    if ('‘’ʼ'.includes(ch)) ch = "'";
    else if ('“”'.includes(ch)) ch = '"';
    else if ('–—'.includes(ch)) ch = '-';
    const lower = ch.toLowerCase();
    text += lower.length === 1 ? lower : ch;
    map.push(i);
    lastWasSpace = false;
  }
  return { text, map };
}

/** Best run of one to three sentences by shared wording, if it is close enough. */
function findClosest(answer: string, quote: string): { from: number; to: number } | null {
  const sentences = splitSentences(answer);
  const wanted = words(quote);
  if (wanted.length === 0) return null;

  let best: { from: number; to: number; score: number } | null = null;
  for (let i = 0; i < sentences.length; i++) {
    for (let j = i; j < Math.min(i + 3, sentences.length); j++) {
      const from = sentences[i].from;
      const to = sentences[j].to;
      const score = similarity(wanted, words(answer.slice(from, to)));
      if (!best || score > best.score) best = { from, to, score };
    }
  }
  return best && best.score >= MIN_SIMILARITY ? { from: best.from, to: best.to } : null;
}

export function splitSentences(text: string): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  const pattern = /[^.!?]+(?:[.!?]+["')\]]*|$)/g;
  for (const m of text.matchAll(pattern)) {
    const raw = m[0];
    const lead = raw.length - raw.trimStart().length;
    const body = raw.trim();
    if (body) out.push({ from: m.index + lead, to: m.index + lead + body.length });
  }
  return out;
}

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
}

/** Dice coefficient over words: 1 when both use the same words, 0 when they share none. */
function similarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const w of a) counts.set(w, (counts.get(w) ?? 0) + 1);
  let shared = 0;
  for (const w of b) {
    const left = counts.get(w) ?? 0;
    if (left > 0) {
      shared++;
      counts.set(w, left - 1);
    }
  }
  return (2 * shared) / (a.length + b.length);
}
