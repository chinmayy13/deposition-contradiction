import { compareQuantities, TOLERANCE, type Gap } from './signals';
import type { Candidate, ContradictionKind, Dismissal, Finding, ScoreStep, Statement } from './types';

/**
 * Every number the lawyer sees comes from this table. A finding starts at 100
 * and loses points for each reason opposing counsel could use to explain it away.
 */
export const SCORE = {
  start: 100,
  /** The model's quote was not verbatim, so the nearest real passage was substituted. Per side. */
  approximateQuote: 15,
  /** Same event is the natural reading but the transcripts do not say so. */
  probableSubject: 15,
  /** The statements may be about different events, in which case there is nothing to contradict. */
  uncertainSubject: 35,
  /** Each premise an inferential contradiction depends on, up to three. */
  premise: 10,
  /** "I think", "maybe" in the sentence that matters. "Around" and "about" count only when the figures are what differ. Per side. */
  hedge: 15,
  /** "I don't recall" is barely an assertion at all. Per side, replaces the hedge deduction. */
  memoryDisclaimer: 25,
  /** The witness has an explanation, but it is strained. */
  weakInnocentReading: 10,
  /** A reasonable listener would accept the explanation. The conflict is still a lead, so it stays visible. */
  strongInnocentReading: 25,
  /** Two figures that differ, but by less than twice the tolerance. */
  closeFigures: 10,
  /** Below this a finding is not worth the lawyer's time and is set aside. */
  dismissBelow: 40,
} as const;

const MAX_PREMISES = 3;

export function band(confidence: number): 'Strong' | 'Moderate' | 'Weak' {
  if (confidence >= 80) return 'Strong';
  if (confidence >= 60) return 'Moderate';
  return 'Weak';
}

/**
 * Turns one verified candidate into a finding. The model supplies categories
 * (relation, premises, same subject, innocent reading); the type and the score
 * are decided here.
 */
export function assess(id: string, candidate: Candidate, first: Statement, second: Statement): Finding {
  const steps: ScoreStep[] = [];
  const deduct = (points: number, label: string, source: ScoreStep['source'], detail?: string) =>
    steps.push({ points: -points, label, source, detail });

  const sides = [
    ['first', first],
    ['second', second],
  ] as const;

  for (const [name, side] of sides) {
    if (side.match === 'approximate') {
      deduct(
        SCORE.approximateQuote,
        `Quote from the ${name} deposition was not word for word`,
        'code',
        'The closest passage in the transcript is shown instead of the model’s wording.',
      );
    }
  }

  if (candidate.sameSubject === 'probable') {
    deduct(SCORE.probableSubject, 'Probably the same event, but the transcripts do not say so', 'model');
  } else if (candidate.sameSubject === 'uncertain') {
    deduct(SCORE.uncertainSubject, 'The statements may be about different events', 'model');
  }

  const kind = kindOf(candidate);
  if (kind === 'inferential') {
    const count = Math.max(1, Math.min(candidate.premises.length, MAX_PREMISES));
    deduct(
      count * SCORE.premise,
      count === 1 ? 'Depends on one premise' : `Depends on ${count} premises`,
      'model',
      'Each premise is something opposing counsel can dispute.',
    );
  }

  const loose = (side: Statement) => side.hedges.length > 0 || side.approximators.length > 0;
  const gap =
    first.pivot && second.pivot ? compareQuantities(first.pivot, second.pivot, loose(first) || loose(second)) : null;

  for (const [name, side] of sides) {
    // "Around 7" weakens a figure, not the statement it sits in, so it only counts when the figures are what differ.
    const hedges = gap ? [...side.hedges, ...side.approximators] : side.hedges;
    if (side.disclaimsMemory) {
      deduct(SCORE.memoryDisclaimer, `The ${name} statement disclaims memory`, 'code');
    } else if (hedges.length > 0) {
      deduct(SCORE.hedge, `The ${name} statement is hedged`, 'code', hedges.map((h) => `“${h}”`).join(', '));
    }
  }

  if (candidate.innocentReadingStrength === 'weak') {
    deduct(SCORE.weakInnocentReading, 'The witness has a possible, if strained, explanation', 'model');
  } else if (candidate.innocentReadingStrength === 'strong') {
    deduct(SCORE.strongInnocentReading, 'The witness has a plausible explanation', 'model');
  }

  if (gap?.near) deduct(SCORE.closeFigures, `The two ${gap.kind}s are close: ${gap.description}`, 'code');

  const confidence = Math.max(0, SCORE.start + steps.reduce((sum, step) => sum + step.points, 0));

  let dismissal: Dismissal | null = null;
  if (gap?.within) {
    dismissal = { rule: 'within_tolerance', reason: toleranceReason(gap) };
  } else if (candidate.relation === 'compatible') {
    dismissal = { rule: 'compatible', reason: candidate.summary };
  } else if (confidence < SCORE.dismissBelow) {
    dismissal = {
      rule: 'low_score',
      reason: `Scored ${confidence} out of 100, below the cut-off of ${SCORE.dismissBelow}.`,
    };
  }

  return {
    id,
    type: dismissal || !kind ? 'false_positive' : kind,
    kind,
    topic: candidate.topic,
    summary: candidate.summary,
    first,
    second,
    premises: kind === 'inferential' ? candidate.premises : [],
    innocentReading: candidate.innocentReadingStrength === 'none' ? null : candidate.innocentReading,
    gap: gap?.description ?? null,
    confidence,
    steps,
    dismissal,
  };
}

function toleranceReason(gap: Gap): string {
  const limit = gap.kind === 'time' ? `${TOLERANCE.minutes} minutes` : `${TOLERANCE.relative * 100}%`;
  return `The two ${gap.kind}s are ${gap.description} and at least one of them is an approximation. Anything within ${limit} is treated as the same ${gap.kind}.`;
}

/**
 * Direct only when the model says the statements are opposite and lists no
 * premises. If the two answers disagree, the more cautious label wins.
 */
function kindOf(candidate: Candidate): ContradictionKind | null {
  if (candidate.relation === 'compatible') return null;
  return candidate.relation === 'opposite' && candidate.premises.length === 0 ? 'direct' : 'inferential';
}
