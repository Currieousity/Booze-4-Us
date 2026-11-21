import { CloudRoomStore } from '../server/cloud-store.js';
import { createCloudHandler } from '../server/cloud-handler.js';

export default async function game(request, response) {
  try {
    const store = new CloudRoomStore({ url: process.env.SUPABASE_URL, publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY, storeKey: process.env.KHAOTIC_STORE_KEY });
    return await createCloudHandler({ store, storeKey: process.env.KHAOTIC_STORE_KEY })(request, response);
  } catch {
    response.statusCode = 503;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store');
    response.end(JSON.stringify({ error: 'Online rooms are still being configured. Please try the screen demo.' }));
  }
}
