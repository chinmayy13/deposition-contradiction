import reply from './sample-reply.json';
import { Detection } from './schema';

/**
 * The model's reply for the bundled sample case, recorded once and replayed when no API key is set.
 * A Claude Opus model wrote it from the prompt and schema this app sends, in a Claude Code session
 * and not through the API. It is parsed with the same schema as a live reply, then verified and scored as usual.
 */
export const DEMO_CANDIDATES = Detection.parse(reply).differences;
