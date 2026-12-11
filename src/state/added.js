/**
 * added.js — items the user picked via "See more" on My Preferences to ADD to a
 * meal category's pool (mirror of blocked.js, local storage only: deliberately
 * not in profileSync/Supabase). Each item keeps the `slotKey` it was added to.
 *
 * API: getAdded, addItem(item, slotKey), removeAdded(id), isAdded(id), subscribeAdded(cb).
 */

import { storage } from '../api/storage.js';

const STORAGE_KEY = 'addedItems';

let _items = storage.get(STORAGE_KEY, []);
const _listeners = new Set();

function _commit(next) {
  _items = next;
  storage.set(STORAGE_KEY, _items);
  for (const cb of _listeners) {
    try { cb(_items); } catch { /* listener error — swallow */ }
  }
}

export const getAdded = () => _items;

export const isAdded = (id) => _items.some((i) => i.id === id);

/** Add an item to a category. No-op if already added. Dinner adds go to lunch (one shared pool). */
export function addItem(item, slotKey) {
  if (!item || item.id == null || isAdded(item.id)) return;
  _commit([..._items, { ...item, slotKey: slotKey === 'dinner' ? 'lunch' : slotKey }]);
}

export function removeAdded(id) {
  if (isAdded(id)) _commit(_items.filter((i) => i.id !== id));
}

/** Subscribe; the callback is invoked immediately, then on each change. */
export function subscribeAdded(callback) {
  _listeners.add(callback);
  try { callback(_items); } catch { /* swallow */ }
  return () => { _listeners.delete(callback); };
}
