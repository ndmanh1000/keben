import { route } from '@/lib/server/http';
import { shareDataAnywhere } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

export const GET = route<{ share: string }>(({ params }) => shareDataAnywhere(params.share));
