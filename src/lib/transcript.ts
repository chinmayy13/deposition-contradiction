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
