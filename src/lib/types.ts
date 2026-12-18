export type DepositionKey = 'first' | 'second';

/** Where one transcript line sits inside an exchange's joined answer text. */
export interface LineSpan {
  line: number;
  from: number;
  to: number;
}

/** One question and the witness's answer to it. */
export interface Exchange {
  id: string;
  question: string;
  answer: string;
  answerLines: LineSpan[];
}

export interface Transcript {
  key: DepositionKey;
  exchanges: Exchange[];
}

export type Relation = 'opposite' | 'incompatible' | 'compatible';
export type SubjectMatch = 'certain' | 'probable' | 'uncertain';
export type ReadingStrength = 'none' | 'weak' | 'strong';

/** What the model returns for one side of a difference. Nothing here is trusted until verified. */
export interface CandidateSide {
  exchangeId: string;
  quote: string;
  pivot: string;
}

/** One difference as reported by the model: text and categorical judgements, never a number. */
export interface Candidate {
  topic: string;
  summary: string;
  first: CandidateSide;
  second: CandidateSide;
  relation: Relation;
  premises: string[];
  sameSubject: SubjectMatch;
  innocentReading: string;
  innocentReadingStrength: ReadingStrength;
}

export type QuoteMatch = 'exact' | 'approximate';

/** One side of a finding after its quote has been located in the transcript. */
export interface Statement {
  exchangeId: string;
  question: string;
  quote: string;
  pivot: string | null;
  match: QuoteMatch;
  startLine: number;
  endLine: number;
  /** Phrases that weaken the statement itself: "I think", "not certain". */
  hedges: string[];
  /** Phrases that only mark a figure as approximate: "around", "about". */
  approximators: string[];
  disclaimsMemory: boolean;
}

export type ContradictionKind = 'direct' | 'inferential';
export type FindingType = ContradictionKind | 'false_positive';

export interface ScoreStep {
  points: number;
  label: string;
  detail?: string;
  /** `code`: computed from the transcript text. `model`: a categorical answer from the model, weighted here. */
  source: 'code' | 'model';
}

export type DismissalRule = 'within_tolerance' | 'compatible' | 'low_score';

export interface Dismissal {
  rule: DismissalRule;
  reason: string;
}

export interface Finding {
  id: string;
  type: FindingType;
  /** What the finding would be if it were not dismissed. Null when the model itself called the statements compatible. */
  kind: ContradictionKind | null;
  topic: string;
  summary: string;
  first: Statement;
  second: Statement;
  premises: string[];
  innocentReading: string | null;
  /** Measured distance between the two pivots when both are times or amounts. */
  gap: string | null;
  confidence: number;
  steps: ScoreStep[];
  dismissal: Dismissal | null;
}

export interface AnalysisResult {
  findings: Finding[];
  /** Model findings dropped because a quote could not be found in the transcript. */
  unverified: number;
  exchanges: { first: number; second: number };
  mode: 'live' | 'demo';
  model: string;
}
