import type { DepositionKey, Exchange, LineSpan, Transcript } from './types';

const TURN = /^(Q|A|Question|Answer|QUESTION|ANSWER)(?:[.:]\s*|\s{2,}|\t)(.*)$/;
const WITNESS = /^THE WITNESS\s*:\s*(.*)$/;
// "MR. HALVORSEN:", "EXAMINATION BY MS. ADEYEMI:", "THE COURT:" and similar.
const OTHER_SPEAKER = /^(?:[A-Z][A-Z .'-]{2,40}|(?:Mr|Ms|Mrs|Dr)\.\s+[A-Z][A-Za-z'-]+)\s*:/;
const NOISE = /^(?:\(.*\)|-{3,}|page\s+\d+|\d+)$/i;
const LINE_NUMBER = /^\s*\d{1,2}\s+/;

interface Part {
  line: number;
  text: string;
}

interface Turn {
  kind: 'q' | 'a';
  parts: Part[];
}

const PREFIX: Record<DepositionKey, string> = { first: 'D1', second: 'D2' };

/**
 * Splits a deposition into question-and-answer exchanges and records which
 * lines each answer came from, so findings can be cited by line.
 */
export function parseTranscript(key: DepositionKey, text: string): Transcript {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const numbered = hasLineNumbers(lines);
  const exchanges: Exchange[] = [];

  let question: Turn | null = null;
  let current: Turn | null = null;

  const close = () => {
    if (!current) return;
    if (current.kind === 'q') {
      question = current;
    } else if (current.parts.length > 0) {
      exchanges.push(toExchange(`${PREFIX[key]}-${exchanges.length + 1}`, question, current));
      question = null;
    }
    current = null;
  };

  lines.forEach((raw, index) => {
    const content = (numbered ? raw.replace(LINE_NUMBER, '') : raw).trim();
    if (!content || NOISE.test(content)) return;

    const turn = TURN.exec(content);
    const witness = turn ? null : WITNESS.exec(content);
    if (turn || witness) {
      close();
      const kind = witness || turn![1][0].toUpperCase() === 'A' ? 'a' : 'q';
      const rest = (turn ? turn[2] : witness![1]).trim();
      current = { kind, parts: rest ? [{ line: index + 1, text: rest }] : [] };
      return;
    }
    if (OTHER_SPEAKER.test(content)) {
      // Objections and colloquy end the current turn but keep the pending question.
      close();
      return;
    }
    current?.parts.push({ line: index + 1, text: content });
  });
  close();

  if (exchanges.length > 0) return { key, exchanges };

  // No Q/A markers at all: treat every non-empty line as a statement.
  lines.forEach((raw, index) => {
    const content = raw.trim();
    if (!content) return;
    const turn: Turn = { kind: 'a', parts: [{ line: index + 1, text: content }] };
    exchanges.push(toExchange(`${PREFIX[key]}-${exchanges.length + 1}`, null, turn));
  });
  return { key, exchanges };
}

function toExchange(id: string, question: Turn | null, answer: Turn): Exchange {
  const answerLines: LineSpan[] = [];
  let text = '';
  for (const part of answer.parts) {
    if (text) text += ' ';
    answerLines.push({ line: part.line, from: text.length, to: text.length + part.text.length });
    text += part.text;
  }
  return {
    id,
    question: question ? question.parts.map((p) => p.text).join(' ') : '',
    answer: text,
    answerLines,
  };
}

/** Court-reporter transcripts number every line 1 to 25. Detect that so the numbers are not read as testimony. */
function hasLineNumbers(lines: string[]): boolean {
  const filled = lines.filter((l) => l.trim());
  if (filled.length < 4) return false;
  const numbered = filled.filter((l) => LINE_NUMBER.test(l)).length;
  return numbered / filled.length > 0.6;
}

/** The lines of the transcript that a character range of an answer covers. */
export function linesFor(exchange: Exchange, from: number, to: number): { startLine: number; endLine: number } {
  const touched = exchange.answerLines.filter((span) => span.from < to && span.to > from);
  const spans = touched.length > 0 ? touched : exchange.answerLines;
  return { startLine: spans[0].line, endLine: spans[spans.length - 1].line };
}

/** The transcript as the model sees it: every exchange tagged with the id it must cite. */
export function renderForModel(transcript: Transcript): string {
  return transcript.exchanges
    .map((e) => `[${e.id}]\n${e.question ? `Q: ${e.question}\n` : ''}A: ${e.answer}`)
    .join('\n\n');
}

const DEPOSITION: Record<string, string> = { D1: 'first', D2: 'second' };
const ID_RUN = /\bD[12]-\d+(?:(?:,\s*(?:and\s+)?|\s+and\s+)D[12]-\d+)*/g;

/**
 * The model sometimes points at other answers by exchange id ("as she accepted in D2-9").
 * The reader only ever sees line numbers, so ids in prose become line citations.
 */
export function citeLines(text: string, transcripts: Transcript[]): string {
  const lineOf = new Map<string, number>();
  for (const transcript of transcripts) {
    for (const exchange of transcript.exchanges) lineOf.set(exchange.id, exchange.answerLines[0].line);
  }

  return text.replace(ID_RUN, (run: string, offset: number) => {
    const ids = run.match(/D[12]-\d+/g) ?? [];
    if (!ids.every((id) => lineOf.has(id))) return run;

    const byDeposition = new Map<string, number[]>();
    for (const id of ids) {
      const key = id.slice(0, 2);
      byDeposition.set(key, [...(byDeposition.get(key) ?? []), lineOf.get(id)!]);
    }
    const cited = [...byDeposition]
      .map(([key, lines]) => `${DEPOSITION[key]} deposition, ${lines.length === 1 ? 'line' : 'lines'} ${list(lines)}`)
      .join('; ');
    const opensBracket = /(?:^|[([])\s*$/.test(text.slice(0, offset));
    return opensBracket ? cited : `the ${cited}`;
  });
}

const list = (lines: number[]) =>
  lines.length < 2 ? String(lines[0]) : `${lines.slice(0, -1).join(', ')} and ${lines[lines.length - 1]}`;
