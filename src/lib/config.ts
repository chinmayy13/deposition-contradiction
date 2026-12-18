const DEFAULT_MODEL = 'claude-opus-5-5';

export const modelName = () => process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;

/** Without a key the app still starts, but can only run the bundled sample case. */
export const hasApiKey = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

/** Per transcript. A full-day deposition is roughly 400,000 characters. */
export const MAX_TRANSCRIPT_CHARS = 500_000;
