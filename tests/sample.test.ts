import { describe, expect, it } from 'vitest';
import { analyze } from '../src/lib/analyze';
import { DEMO_CANDIDATES } from '../src/lib/demo';
import { SAMPLE } from '../src/lib/sample';

const run = () => analyze({ first: SAMPLE.first.text, second: SAMPLE.second.text }, async () => DEMO_CANDIDATES);

describe('sample case', () => {
  it('produces these findings from the recorded model reply', async () => {
    const result = await run();

    expect(result.unverified).toBe(0);
    expect(result.findings.every((f) => f.first.match === 'exact' && f.second.match === 'exact')).toBe(true);
    expect(result.findings.map((f) => [f.topic, f.type, f.dismissal?.rule ?? f.confidence])).toEqual([
      ['Phone contact with Okafor', 'direct', 90],
      ['Review of pay stubs', 'direct', 90],
      ['Place of closing signing', 'direct', 75],
      ['Whereabouts on evening of June 3', 'inferential', 70],
      ['First sight of Exhibit 7', 'inferential', 40],
      ['Start time of June 9 meeting', 'false_positive', 'within_tolerance'],
      ['Size of loan file', 'false_positive', 'within_tolerance'],
      ['Underwriting portal access', 'false_positive', 'compatible'],
    ]);
  });

  it('cites the lines the quotes came from', async () => {
    const phone = (await run()).findings[0];
    expect([phone.first.startLine, phone.second.startLine]).toEqual([16, 14]);
  });
});
