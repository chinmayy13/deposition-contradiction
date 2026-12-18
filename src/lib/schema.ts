import { z } from 'zod';

const Side = z.object({
  exchangeId: z.string().describe('Id of the exchange the quote comes from, for example D1-7'),
  quote: z.string().describe('The witness’s words from that answer, copied exactly'),
  pivot: z.string().describe('The shortest span inside the quote that carries the difference'),
});

/** What the model must return. It reports text and categories; there is deliberately no field for a score. */
export const Detection = z.object({
  differences: z.array(
    z.object({
      topic: z.string().describe('A label of a few words'),
      summary: z.string().describe('One or two plain sentences telling the lawyer what changed'),
      first: Side,
      second: Side,
      relation: z.enum(['opposite', 'incompatible', 'compatible']),
      premises: z.array(z.string()).describe('What must be established beyond the two quotes for an "incompatible" relation; empty otherwise'),
      sameSubject: z.enum(['certain', 'probable', 'uncertain']),
      innocentReading: z.string().describe('Best argument that the witness told the truth both times'),
      innocentReadingStrength: z.enum(['none', 'weak', 'strong']),
    }),
  ),
});
