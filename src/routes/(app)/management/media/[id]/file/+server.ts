import { fileResponse } from '#lib/server/media/pages.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = (event) => fileResponse(event);
