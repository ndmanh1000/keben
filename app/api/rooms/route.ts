import { route, jsonBody } from '@/lib/server/http';
import { createRoomAnywhere, cleanProfile } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

export const POST = route(async ({ req }) => createRoomAnywhere(cleanProfile(await jsonBody(req))));
