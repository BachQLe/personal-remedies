// @vitest-environment jsdom
/** availableBySlot merges the user's added items (state/added.js): lunch feeds dinner, dedupe, blocked wins. */
import { afterEach, describe, expect, it } from 'vitest';
import { availableBySlot } from '../planBuilder.js';
import { addItem, removeAdded, getAdded, isAdded } from '../../state/added.js';
import { blockRecipe, unblockRecipe } from '../../state/blocked.js';

const food = (id) => ({ id, name: `Food ${id}`, kind: 'food', numericId: 1 });
const recipes = [{ id: 1, title: 'Soup', photo: 'x.jpg', mealType: 'lunch', alsoFits: ['dinner'] }];

afterEach(() => {
  getAdded().slice().forEach((i) => removeAdded(i.id));
  unblockRecipe(2);
});

describe('added store + availableBySlot', () => {
  it('store: add is idempotent and removable', () => {
    addItem(food(2), 'snacks');
    addItem(food(2), 'snacks');
    expect(getAdded()).toHaveLength(1);
    removeAdded(2);
    expect(isAdded(2)).toBe(false);
  });

  it('adds land in their slot; lunch adds also reach dinner; candidates win dupes', () => {
    addItem(food(2), 'lunch');
    addItem(food(3), 'breakfast');
    addItem(food(1), 'lunch'); // same id as the Soup candidate
    const b = availableBySlot(recipes);
    expect(b.lunch.map((i) => i.id)).toEqual([2, 1]); // the add leads; 1 stays the candidate
    expect(b.dinner.map((i) => i.id)).toEqual([2, 1]);
    expect(b.breakfast.map((i) => i.id)).toEqual([3]);
    expect(b.lunch[1].added).toBeUndefined();
  });

  it('puts adds first, newest first, ahead of every candidate', () => {
    addItem(food(2), 'lunch');
    addItem(food(3), 'lunch');
    const b = availableBySlot([...recipes, { id: 4, title: 'Stew', mealType: 'lunch', alsoFits: [] }]);
    expect(b.lunch.map((i) => i.id)).toEqual([3, 2, 1, 4]);
    expect(b.dinner.map((i) => i.id)).toEqual([3, 2, 1]);
  });

  it('keeps a candidate\'s own kind, defaulting to recipe', () => {
    const b = availableBySlot([
      { id: 5, title: 'Egg white', mealType: 'breakfast', kind: 'food' },
      { id: 6, title: 'Toast', mealType: 'breakfast' },
    ]);
    expect(b.breakfast.map((i) => i.kind)).toEqual(['food', 'recipe']);
  });

  it('blocked wins over added', () => {
    addItem(food(2), 'breakfast');
    blockRecipe(food(2), 'breakfast');
    expect(availableBySlot([]).breakfast).toEqual([]);
  });
});
