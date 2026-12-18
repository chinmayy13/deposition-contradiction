import { Workspace } from '@/components/Workspace';
import { hasApiKey } from '@/lib/config';

// The key is read when the page is requested, not when the app is built.
export const dynamic = 'force-dynamic';

export default function Page() {
  return <Workspace live={hasApiKey()} />;
}
