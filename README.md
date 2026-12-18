# Deposition Contradiction Review

Compares two depositions of the same witness and shows where the testimony changed, sorted into direct contradictions, inferential contradictions, and differences that are not contradictions.

![Results for the bundled sample case: findings with type, confidence and quotes on the left, both transcripts with the cited lines marked on the right](docs/screenshot.png)

## Run

```bash
npm start
```

Needs Node 20.9 or newer. The command installs dependencies, builds, and serves on http://localhost:3000 (the next free port if 3000 is taken).

Without an API key the app runs in sample mode. "Load sample case" works; the model's step is replaced by a recorded reply (`src/lib/sample-reply.json`, see [Prompt test](#prompt-test)), and quote verification and scoring run as normal.

To analyze your own transcripts, copy `.env.example` to `.env.local` and put an Anthropic API key in it, or pass the key inline:

```bash
ANTHROPIC_API_KEY=sk-ant-... npm start
```

`npm test` runs the unit tests. `npm run dev` starts the dev server.

## Pipeline

| Step | File | What happens |
| --- | --- | --- |
| Parse | `src/lib/transcript.ts` | Each transcript is split into question-and-answer exchanges with line numbers. |
| Detect | `src/lib/detect.ts` | Claude lists every difference between the two accounts: verbatim quotes plus categorical answers. It is never asked for a score. |
| Verify | `src/lib/grounding.ts` | Each quote is located in the transcript. If it is not there, the finding is dropped. |
| Measure | `src/lib/signals.ts` | Code checks the witness's wording: hedges, approximations, memory disclaimers, and the gap between two times or amounts. |
| Decide | `src/lib/assess.ts` | Code picks the type and computes the confidence score. |

`src/lib/analyze.ts` runs the five steps in order.

For each difference Claude answers four questions: how the statements relate (opposite, incompatible or compatible), which premises a conflict depends on, whether both statements concern the same event, and how strong the innocent explanation is. The output schema has no score field. Every step after Detect is plain code with unit tests.

## The three types

- **Direct.** The model reads the statements as opposite and lists no premises.
- **Inferential.** Any other conflict. If the model says "opposite" but still lists a premise, the finding is inferential.
- **Not a contradiction.** The first rule that applies:
  1. Two times within 15 minutes, or two amounts within 10%, where one side is hedged, approximate ("around", "about") or a round figure. Code checks this before the model's answer is used.
  2. The model reads the statements as compatible.
  3. The confidence is below 40.

Differences that are not contradictions go into a collapsed section, each with its reason. A reviewer can set any finding aside by hand, and can restore one that the model read as a conflict but a rule dismissed.

The brief's example sentences are in a short pair of test transcripts (`tests/fixtures/`), next to four differences that are harmless. This is the result for the model reply recorded in the [prompt test](#prompt-test), asserted in `tests/brief.test.ts`:

| First deposition | Second deposition | Model's answer | Result |
| --- | --- | --- | --- |
| I was home all night. | I stepped out around 7 to get cigarettes. | opposite, no premises, strained explanation | Direct, 90 |
| I went to sleep at 10. | I was up until midnight watching the game. | incompatible, one premise, same night probable, strained explanation | Inferential, 65 |
| I got there around 8. | 8:05. I remember looking at the clock by the dock door. | compatible | Not a contradiction: 5 minutes apart, one side approximate |

The tolerance rule holds when the model's answer is wrong. In `tests/assess.test.ts`, "around 8" against "8:05" is set aside even if the model calls the pair opposite, and "8:05" against "8:12" is a direct contradiction at 90 because both times are precise.

## Confidence

Every finding starts at 100 and loses points for each argument opposing counsel could use to explain it away. The table is `SCORE` at the top of `src/lib/assess.ts`.

| Deduction | Points | Source | Reason |
| --- | --- | --- | --- |
| Quote not word for word, per side | 15 | code | The model paraphrased. The transcript's wording is shown, but the model judged its own version. |
| Same event probable, not stated | 15 | model's category | The witness can say she meant a different occasion. |
| May be different events | 35 | model's category | If so, there is no contradiction. This is the largest single deduction. |
| Each premise, up to 3 | 10 | model's list, counted in code | Each premise can be disputed. An inferential finding has at least one, so it tops out at 90. |
| Hedged wording, per side | 15 | code | "I think" and "not certain" are easy to walk back. "Around" and "about" count only when two figures are what differ. Only the sentence that carries the difference is checked. |
| Memory disclaimer, per side | 25 | code | "I don't recall" asserts almost nothing. Replaces the hedge deduction for that side. |
| Strained innocent explanation | 10 | model's category | The witness has an answer, but a listener would not readily accept it. |
| Plausible innocent explanation | 25 | model's category | A reasonable listener would accept it. The finding stays visible so the lawyer sees both the conflict and the answer to it. |
| Close figures | 10 | code | Times under 30 minutes apart, or amounts under 20% apart, that the tolerance rule did not dismiss. |

80 and above is shown as Strong, 60 to 79 as Moderate, 40 to 59 as Weak. Below 40 the finding is set aside.

The values are judgment calls, ordered by how much each weakness hurts an impeachment. They have not been calibrated against transcripts labelled by lawyers. Each finding lists its deductions and whether each came from code or from the model's reading, and a test asserts that the score always equals 100 minus the listed deductions.

## Decisions

The original is a Claude artifact, which runs inside claude.ai. The brief asks for a repository that starts with one command, so this is a standalone Next.js app with the model call and the API key on the server.

Changed from the app the brief describes:

- The three types are separated. The tolerance rule for approximations runs in code, so it holds when the model gets it wrong.
- Confidence is computed in code from a fixed table. The model cannot return a number.
- Every quote is checked against the transcript. A quote that cannot be found is dropped and counted, because a quote that is not in the transcript cannot be used to impeach a witness.
- Each API failure (rejected key, no access to the model, rate limit, refusal, cut-off reply, unreadable reply) shows a sentence that says what to do next.
- The results screen puts the findings next to both transcripts with the cited lines marked, and shows how each score was reached. A reviewer can set findings aside, restore them, copy one with citations, and print.

Kept: two transcripts in, Claude reads them, and each finding carries a colour-coded chip for its type.

Left out:

- Database, accounts and saved cases. The brief does not need them, and the app stores no transcript text.
- PDF and Word parsing.
- Splitting long transcripts across several requests.
- Comparing dates in code.
- A second model pass to check the first. Verification is done in code.
- Falling back to another model after a refusal. A refusal shows a message instead.

## Prompt test

A Claude Opus model inside Claude Code was given the system prompt, user message and JSON schema that the app sends, for two cases: the bundled sample, and the short case built from the brief's sentences. Each reply was replayed through the app. The first run led to these changes:

- A plausible innocent explanation used to set a finding aside. In the sample that hid two conflicts, the first sight of Exhibit 7 and the place where the closing documents were signed. It is now a 25-point deduction.
- "Around 7" cost "I stepped out around 7" 15 points, although the time is not what conflicts with "home all night". Approximating words now count only when two figures differ.
- The model listed truisms as premises and reported a reworded but consistent answer as a difference. The prompt now excludes both.
- The model pointed at other answers by internal id ("as the witness accepted in D2-9"). The app now rewrites those ids as line citations ("the second deposition, line 24").

The replies from the second run are in the repository (`src/lib/sample-reply.json`, `tests/fixtures/brief-reply.json`) and the tests assert the findings they produce. In both, every quote matched the transcript word for word.

Two cases caught mistakes in the rules. They are too few to say how often the model is right on other transcripts.

## Limits

- The request code was run against a local stand-in for the Messages API, for a normal reply and for each failure listed under Decisions. It has not yet been run against api.anthropic.com with a real key, so structured output from the live API is untested.
- Transcripts are read as plain text. PDF and Word files have to be pasted.
- Citations use the line numbers of the pasted text, not the reporter's page:line.
- Both transcripts go to the model in one request. Past roughly a full day of testimony each, the input should be split by topic first; that is not built.
- Dates are not compared in code, only times of day and amounts.
