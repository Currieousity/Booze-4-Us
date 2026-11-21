import { RoomError } from './rooms.js';

// Only imported by server-side code. Neither key is shipped to browser assets.
export class CloudRoomStore {
  constructor({ url, publishableKey, storeKey, fetcher = fetch }) {
    if (!url || !publishableKey || !storeKey) throw new RoomError('Online rooms are still being configured. Please try the screen demo.', 503);
    this.base = `${url.replace(/\/$/, '')}/rest/v1`;
    this.headers = { apikey: publishableKey, 'x-khaotic-store-key': storeKey, 'Content-Type': 'application/json', Prefer: 'return=representation' };
    this.fetcher = fetcher;
  }
  async call(path, method = 'GET', body) {
    let response;
    try { response = await this.fetcher(this.base + path, { method, headers: { ...this.headers, Prefer: method === 'DELETE' ? 'return=minimal' : 'return=representation' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(8000) }); }
    catch { throw new RoomError('The shared room store is temporarily unavailable. Please try again.', 503); }
    if (response.status === 409 && method === 'POST' && path === '/khaotic_rooms') return null;
    if (!response.ok) throw new RoomError('The shared room store could not complete this request.', 503);
    if (response.status === 204) return [];
    return response.json();
  }
  row(room) { return { code: room.code, revision: room.revision, payload: room, expires_at: new Date(room.updatedAt + 12 * 60 * 60 * 1000).toISOString() }; }
  async get(code) { return (await this.call(`/khaotic_rooms?code=eq.${encodeURIComponent(code)}&select=revision,payload&limit=1`))[0] || null; }
  async insert(room) { return await this.call('/khaotic_rooms', 'POST', this.row(room)) !== null; }
  async replace(room, previous) { return (await this.call(`/khaotic_rooms?code=eq.${encodeURIComponent(room.code)}&revision=eq.${previous}`, 'PATCH', this.row(room))).length === 1; }
  async remove(code, revision) { await this.call(`/khaotic_rooms?code=eq.${encodeURIComponent(code)}&revision=eq.${revision}`, 'DELETE'); }
  async cleanup(time) {
    const cutoff = encodeURIComponent(new Date(time).toISOString());
    await this.call(`/khaotic_rooms?expires_at=lt.${cutoff}`, 'DELETE');
    await this.call(`/khaotic_limits?expires_at=lt.${cutoff}`, 'DELETE');
  }
  async countRooms() { return (await this.call('/khaotic_rooms?select=code&limit=100')).length; }
  async hitLimit(key, bucket) { return await this.call('/rpc/khaotic_hit_limit', 'POST', { p_key: key, p_bucket: bucket }); }
}
