// M-190: the seat this phone comes back to: the room's code and the token the server gave it. localStorage survives closing the tab or the
// Home Screen app. Where a browser stores nothing (private, full) the page's own memory has it, for as long as the page is open.
export function createSeat(storage: () => Storage = () => localStorage) {
  const mine = new Map<string, string>();
  let room = '';
  const read = (key: string) => { try { return storage().getItem(key); } catch { return null; } };
  return {
    room: () => room || read('room') || '',
    token: (of: string) => mine.get(of) ?? read('token-' + of),
    /** False: only this page knows it; closed or loaded again, the seat is lost. */
    keep(code: string, token: string) {
      room = code;
      mine.clear();
      mine.set(code, token);
      try {
        const store = storage();
        for (const key of Object.keys(store)) if (key.startsWith('token-') && key !== 'token-' + code) store.removeItem(key);
        // The token first: a code without one would only be told that the round has begun.
        store.setItem('token-' + code, token);
        store.setItem('room', code);
        return true;
      } catch {
        try { storage().removeItem('room'); } catch { /* Nothing there. */ }
        return false;
      }
    },
    forget() { room = ''; try { storage().removeItem('room'); } catch { /* Nothing there. */ } },
  };
}
