import { band } from './assess';
import { findExact } from './grounding';
import type { ContradictionKind, DismissalRule, Finding, Statement } from './types';

export interface Deposition {
  label: string;
  text: string;
}

/** How a finding is shown: one of the two contradiction types, or set aside. */
export type ViewType = ContradictionKind | 'aside';

export const TYPE_NAME: Record<ViewType, string> = {
  direct: 'Direct',
  inferential: 'Inferential',
  aside: 'Not a contradiction',
};

export const RULE_NAME: Record<DismissalRule, string> = {
  within_tolerance: 'Approximation',
  compatible: 'Both can be true',
  innocent_reading: 'Innocent explanation',
  low_score: 'Too weak to rely on',
};

export function cite(statement: Statement): string {
  return statement.startLine === statement.endLine
    ? `line ${statement.startLine}`
    : `lines ${statement.startLine}–${statement.endLine}`;
}

/** Splits a quote around its pivot so the pivot can be emphasised. */
export function aroundPivot(statement: Statement): [string, string, string] {
  const at = statement.pivot ? findExact(statement.quote, statement.pivot) : null;
  if (!at) return [statement.quote, '', ''];
  const end = at.from + statement.pivot!.length;
  return [statement.quote.slice(0, at.from), statement.quote.slice(at.from, end), statement.quote.slice(end)];
}

function depositionName(which: 'first' | 'second', deposition: Deposition): string {
  const base = which === 'first' ? 'First deposition' : 'Second deposition';
  return deposition.label.trim() ? `${base} (${deposition.label.trim()})` : base;
}

/** Plain text a lawyer can paste into an outline or an email. */
export function asPlainText(finding: Finding, type: ViewType, first: Deposition, second: Deposition): string {
  const heading =
    type === 'aside'
      ? `${finding.topic}\nNot a contradiction`
      : `${finding.topic}\n${TYPE_NAME[type]} contradiction, confidence ${finding.confidence}/100 (${band(finding.confidence)})`;
  const side = (name: string, s: Statement) =>
    [`${name}, ${cite(s)}`, s.question ? `Q. ${s.question}` : null, `A. "${s.quote}"`].filter(Boolean).join('\n');
  const premises =
    finding.premises.length > 0
      ? `Conflict depends on:\n${finding.premises.map((p, i) => `${i + 1}. ${p}`).join('\n')}`
      : null;
  return [
    heading,
    finding.summary,
    side(depositionName('first', first), finding.first),
    side(depositionName('second', second), finding.second),
    premises,
  ]
    .filter(Boolean)
    .join('\n\n');
}
