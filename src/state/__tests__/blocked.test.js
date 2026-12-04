// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { getBlocked, isBlocked, blockRecipe, unblockRecipe, subscribeBlocked, reloadBlocked } from '../blocked.js';
import { storage } from '../../api/storage.js';

afterEach(() => getBlocked().slice().forEach((i) => unblockRecipe(i.id)));

describe('blocked store', () => {
  it('blocks, reports, unblocks and persists', () => {
    const seen = [];
    const off = subscribeBlocked((items) => seen.push(items.length));

    blockRecipe({ id: 7, name: 'Salmon roast' }, 'lunch');
    blockRecipe({ id: 7, name: 'Salmon roast' }, 'lunch'); // no-op when already blocked
    expect(isBlocked(7)).toBe(true);
    expect(getBlocked()).toEqual([{ id: 7, name: 'Salmon roast', slotKey: 'lunch' }]);
    expect(storage.get('blockedRecipes')).toEqual(getBlocked());

    storage.set('blockedRecipes', [{ id: 9, name: 'Other', slotKey: 'snacks' }]);
    reloadBlocked();
    expect(isBlocked(7)).toBe(false);
    expect(isBlocked(9)).toBe(true);

    unblockRecipe(9);
    expect(isBlocked(9)).toBe(false);
    expect(storage.get('blockedRecipes')).toEqual([]);
    expect(seen.at(-1)).toBe(0);
    off();
  });
});
