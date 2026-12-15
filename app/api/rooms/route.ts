import { route, jsonBody } from '@/lib/server/http';
import { createRoom, cleanProfile } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

export const POST = route(async ({ req }) => createRoom(cleanProfile(await jsonBody(req))));
