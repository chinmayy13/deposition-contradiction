import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyze } from '../src/lib/analyze';
import { Detection } from '../src/lib/schema';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

/**
 * Two short transcripts built from the example sentences in the brief, plus four harmless differences.
 * brief-reply.json is what a Claude Opus model returned for them, given this app's prompt and schema.
 */
describe('the examples from the brief, with a recorded model reply', () => {
  it('sorts them into direct, inferential and not a contradiction', async () => {
    const reply = Detection.parse(JSON.parse(fixture('brief-reply.json')));
    const result = await analyze(
      { first: fixture('brief-first.txt'), second: fixture('brief-second.txt') },
      async () => reply.differences,
    );

    expect(result.unverified).toBe(0);
    expect(result.findings.map((f) => [f.first.quote, f.type, f.dismissal?.rule ?? f.confidence])).toEqual([
      ['I was home all night.', 'direct', 90],
      ['I went to sleep at 10.', 'inferential', 65],
      ['I got there around 8.', 'false_positive', 'within_tolerance'],
      ['Just Dale, the night guard.', 'false_positive', 'compatible'],
      ['About forty.', 'false_positive', 'within_tolerance'],
      ['No, never.', 'false_positive', 'compatible'],
    ]);
  });
});
