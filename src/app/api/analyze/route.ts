import Anthropic from '@anthropic-ai/sdk';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { analyze, InputError, type Detector } from '@/lib/analyze';
import { hasApiKey, MAX_TRANSCRIPT_CHARS, modelName } from '@/lib/config';
import { DEMO_CANDIDATES } from '@/lib/demo';
import { DetectionError, detectWithClaude, type DetectionFailure } from '@/lib/detect';
import { SAMPLE } from '@/lib/sample';
import type { AnalysisResult } from '@/lib/types';

export const maxDuration = 300;

const transcript = z.string().trim().min(1).max(MAX_TRANSCRIPT_CHARS);
const Body = z.object({ first: transcript, second: transcript });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return fail(400, `Both depositions are required, each under ${MAX_TRANSCRIPT_CHARS.toLocaleString('en-US')} characters.`);
  }

  const live = hasApiKey();
  if (!live && !isSample(body.data)) {
    return fail(
      503,
      'No Anthropic API key is configured, so only the sample case can be analyzed. Set ANTHROPIC_API_KEY and restart the app.',
    );
  }

  const detect: Detector = live
    ? (first, second) => detectWithClaude(first, second, request.signal)
    : async () => DEMO_CANDIDATES;

  try {
    const analysis = await analyze(body.data, detect);
    const result: AnalysisResult = { ...analysis, mode: live ? 'live' : 'demo', model: modelName() };
    return NextResponse.json(result);
  } catch (error) {
    const { status, message } = describe(error);
    return fail(status, message);
  }
}

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

const same = (a: string, b: string) => a.replace(/\r\n?/g, '\n').trim() === b.trim();
const isSample = (body: { first: string; second: string }) =>
  same(body.first, SAMPLE.first.text) && same(body.second, SAMPLE.second.text);

const DETECTION_FAILURES: Record<DetectionFailure, string> = {
  refused: 'The model declined to analyze these transcripts. Nothing was returned.',
  truncated: 'The analysis ran past the output limit before it finished. Try shorter excerpts of the transcripts.',
  unreadable: 'The model returned a response that could not be read. Try again.',
};

/** Turns a failure into something a person at the keyboard can act on. */
function describe(error: unknown): { status: number; message: string } {
  if (error instanceof InputError) return { status: 400, message: error.message };
  if (error instanceof DetectionError) return { status: 502, message: DETECTION_FAILURES[error.reason] };
  if (error instanceof Anthropic.APIUserAbortError) return { status: 499, message: 'The analysis was cancelled.' };
  if (error instanceof Anthropic.AuthenticationError) {
    return { status: 502, message: 'Anthropic rejected the API key. Check ANTHROPIC_API_KEY and restart the app.' };
  }
  if (error instanceof Anthropic.PermissionDeniedError || error instanceof Anthropic.NotFoundError) {
    return {
      status: 502,
      message: `This API key cannot use the model "${modelName()}". Set ANTHROPIC_MODEL to one it has access to.`,
    };
  }
  if (error instanceof Anthropic.RateLimitError) {
    return { status: 429, message: 'Anthropic is rate-limiting this API key. Wait a minute and try again.' };
  }
  if (error instanceof Anthropic.BadRequestError) {
    return { status: 502, message: `Anthropic rejected the request: ${error.message}` };
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return { status: 504, message: 'Could not reach Anthropic. Check the network connection and try again.' };
  }
  if (error instanceof Anthropic.APIError) {
    return { status: 502, message: 'Anthropic is having trouble right now. Try again in a moment.' };
  }
  console.error(error);
  return { status: 500, message: 'Something went wrong on the server. The details are in the server log.' };
}
