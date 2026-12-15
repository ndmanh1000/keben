import { route } from '@/lib/server/http';
import { shareData } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

export const GET = route<{ share: string }>(({ params }) => shareData(params.share));
