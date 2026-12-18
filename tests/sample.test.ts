import { describe, expect, it } from 'vitest';
import { analyze } from '../src/lib/analyze';
import { DEMO_CANDIDATES } from '../src/lib/demo';
import { SAMPLE } from '../src/lib/sample';

describe('sample case', () => {
  it('produces the expected findings from the stored detector output', async () => {
    const result = await analyze({ first: SAMPLE.first.text, second: SAMPLE.second.text }, async () => DEMO_CANDIDATES);

    expect(result.unverified).toBe(0);
    expect(result.findings.every((f) => f.first.match === 'exact' && f.second.match === 'exact')).toBe(true);
    expect(result.findings.map((f) => [f.topic, f.type, f.dismissal?.rule ?? f.confidence])).toEqual([
      ['Phone contact with Mr. Okafor', 'direct', 100],
      ['Review of pay stubs before submission', 'direct', 100],
      ['Where the closing documents were signed', 'direct', 75],
      ['Whereabouts on the evening of June 3rd', 'inferential', 70],
      ['When she first saw Exhibit 7', 'inferential', 55],
      ['Start time of the June 9th meeting', 'false_positive', 'within_tolerance'],
      ['Size of the loan file', 'false_positive', 'within_tolerance'],
      ['Who attended the June 9th meeting', 'false_positive', 'compatible'],
      ['Access to the underwriting portal', 'false_positive', 'compatible'],
    ]);
  });

  it('cites the lines the quotes came from', async () => {
    const result = await analyze({ first: SAMPLE.first.text, second: SAMPLE.second.text }, async () => DEMO_CANDIDATES);
    const phone = result.findings[0];
    expect([phone.first.startLine, phone.second.startLine]).toEqual([16, 14]);
  });
});
