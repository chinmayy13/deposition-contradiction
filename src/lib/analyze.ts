import { assess } from './assess';
import { findExact, locateQuote } from './grounding';
import { disclaimsMemory, findApproximators, findHedges, pivotSentence } from './signals';
import { citeLines, linesFor, parseTranscript } from './transcript';
import type { Candidate, CandidateSide, Finding, FindingType, Statement, Transcript } from './types';

/** Reads both transcripts and reports every difference it sees. Claude in production, a recorded reply in sample mode, fixed lists in tests. */
export type Detector = (first: Transcript, second: Transcript) => Promise<Candidate[]>;

export class InputError extends Error {}

export interface Analysis {
  findings: Finding[];
  unverified: number;
  exchanges: { first: number; second: number };
}

const ORDER: Record<FindingType, number> = { direct: 0, inferential: 1, false_positive: 2 };

/**
 * The whole pipeline: parse, let the detector propose differences, verify each
 * quote against the transcript, then classify and score in code.
 */
export async function analyze(input: { first: string; second: string }, detect: Detector): Promise<Analysis> {
  const first = parseTranscript('first', input.first);
  const second = parseTranscript('second', input.second);
  if (first.exchanges.length === 0) throw new InputError('The first deposition has no testimony in it.');
  if (second.exchanges.length === 0) throw new InputError('The second deposition has no testimony in it.');

  const candidates = await detect(first, second);
  const cite = (text: string) => citeLines(text, [first, second]);

  const findings: Finding[] = [];
  const seen = new Set<string>();
  let unverified = 0;

  candidates.forEach((candidate, index) => {
    const a = toStatement(first, candidate.first);
    const b = toStatement(second, candidate.second);
    if (!a || !b) {
      unverified++;
      return;
    }
    const key = `${a.exchangeId}|${a.quote}|${b.exchangeId}|${b.quote}`;
    if (seen.has(key)) return;
    seen.add(key);
    const readable = {
      ...candidate,
      summary: cite(candidate.summary),
      premises: candidate.premises.map(cite),
      innocentReading: cite(candidate.innocentReading),
    };
    findings.push(assess(`f${index + 1}`, readable, a, b));
  });

  // Contradictions first, strongest at the top. Dismissed items keep the order they were reported in.
  findings.sort(
    (x, y) => ORDER[x.type] - ORDER[y.type] || (x.type === 'false_positive' ? 0 : y.confidence - x.confidence),
  );

  return {
    findings,
    unverified,
    exchanges: { first: first.exchanges.length, second: second.exchanges.length },
  };
}

function toStatement(transcript: Transcript, side: CandidateSide): Statement | null {
  const located = locateQuote(transcript, side.exchangeId, side.quote);
  if (!located) return null;

  // The pivot is only kept if it really is part of the verified quote.
  const pivotAt = side.pivot ? findExact(located.text, side.pivot) : null;
  const pivot = pivotAt ? located.text.slice(pivotAt.from, pivotAt.to).replace(/[.!?]+$/, '') : null;
  const scope = pivotSentence(located.text, pivot);

  return {
    exchangeId: located.exchange.id,
    question: located.exchange.question,
    quote: located.text,
    pivot,
    match: located.match,
    ...linesFor(located.exchange, located.from, located.to),
    hedges: findHedges(scope),
    approximators: findApproximators(scope),
    disclaimsMemory: disclaimsMemory(scope),
  };
}
