/**
 * blocked.js — Shared state store for recipes the user X-ed out on the
 * Preferences page ("never put this in my meal plan"). Opt-out model: every
 * candidate is available unless it is in here.
 *
 * Stores the full item (with the `slotKey` it was blocked from) so the
 * "Show blocked recipes" section can render it and group it by meal.
 *
 * API: getBlocked, blockRecipe(item, slotKey), unblockRecipe(id),
 * isBlocked(id), subscribeBlocked(cb), reloadBlocked() (after a remote pull).
 */

import { storage } from '../api/storage.js';
import { schedulePush } from '../api/profileSync.js';

const STORAGE_KEY = 'blockedRecipes';

let _items = storage.get(STORAGE_KEY, []);
const _listeners = new Set();

function _commit(next) {
  _items = next;
  storage.set(STORAGE_KEY, _items);
  schedulePush();
  _notify();
}

function _notify() {
  for (const cb of _listeners) {
    try { cb(_items); } catch { /* listener error — swallow */ }
  }
}

/** @returns {Array<Object>} blocked items, each with `slotKey` */
export const getBlocked = () => _items;

export const isBlocked = (id) => _items.some((i) => i.id === id);

/** Block a recipe. No-op if already blocked. */
export function blockRecipe(item, slotKey) {
  if (!item || item.id == null || isBlocked(item.id)) return;
  _commit([..._items, { ...item, slotKey }]);
}

export function unblockRecipe(id) {
  if (isBlocked(id)) _commit(_items.filter((i) => i.id !== id));
}

/** Subscribe; the callback is invoked immediately, then on each change. */
export function subscribeBlocked(callback) {
  _listeners.add(callback);
  try { callback(_items); } catch { /* swallow */ }
  return () => { _listeners.delete(callback); };
}

/** Re-read from storage and notify (profileSync, after a remote pull). */
export function reloadBlocked() {
  _items = storage.get(STORAGE_KEY, []);
  _notify();
}
