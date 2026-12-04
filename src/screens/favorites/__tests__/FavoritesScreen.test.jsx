// @vitest-environment jsdom
/**
 * FavoritesScreen.test.jsx - My Preferences: candidates grouped by meal with an X
 * that blocks (Undo restores), a blocked section with Unblock, and saved days /
 * weeks that open a read-only peek whose Delete offers Undo.
 */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Keep DOM/a11y props (role, aria-*, ref, onClick…); drop framer-only motion props.
vi.mock('framer-motion', () => {
  const MOTION = new Set(['initial', 'animate', 'exit', 'transition', 'whileTap', 'whileHover', 'layout', 'layoutId']);
  const strip = (Tag) => ({ children, ...props }) => {
    const dom = Object.fromEntries(Object.entries(props).filter(([k]) => !MOTION.has(k)));
    return <Tag {...dom}>{children}</Tag>;
  };
  return {
    motion: { div: strip('div'), span: strip('span') },
    AnimatePresence: ({ children }) => <>{children}</>,
  };
});
vi.mock('../../../components/FoodDetailCard.jsx', () => ({ default: () => null }));
const RECIPES = [
  { id: 9001, title: 'Oatmeal bowl', photo: 'x.jpg', mealType: 'breakfast', alsoFits: [], numericId: 2 },
  { id: 9002, title: 'Salmon roast', photo: 'x.jpg', mealType: 'lunch', alsoFits: ['dinner'], numericId: 2 },
];
vi.mock('../../../api/api.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getProfile: async () => ({ conditions: [203] }),
  getFavoriteCandidates: async () => ({ recipes: RECIPES, unscorableReason: null }),
}));
const show = vi.fn();
vi.mock('../../../context/SnackbarContext.jsx', () => ({ useSnackbar: () => ({ show }) }));

import FavoritesScreen from '../FavoritesScreen.jsx';
import { getBlocked, unblockRecipe, isBlocked } from '../../../state/blocked.js';
import { storage } from '../../../api/storage.js';
import { getSavedDays, getSavedPlans } from '../../../api/api.js';

const recipe = (id, name) => ({ id, name, image: 'x.jpg', kind: 'recipe', numericId: 2, tier: 'Good', group: null, fineGroup: null });
const stub = [recipe(9001, 'Oatmeal bowl'), recipe(9002, 'Salmon roast')];
const day = { id: 'd1', name: 'Easy day', savedAt: '2026-10-01T00:00:00.000Z', slots: { breakfast: [stub[0]] } };
const week = {
  id: 'w1', name: 'Calm week', savedAt: '2026-10-02T00:00:00.000Z',
  plan: { version: 2, days: { '2026-10-05': { slots: { dinner: [stub[1]] }, eaten: [] }, '2026-10-06': { slots: {}, eaten: [] } } },
};

let container;
let root;
const mount = () => act(async () => {
  root.render(<MemoryRouter><FavoritesScreen /></MemoryRouter>);
});
const byText = (sel, text) => [...container.querySelectorAll(sel)].find((el) => el.textContent.includes(text));
const sheet = () => document.querySelector('[role="dialog"]');

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  show.mockClear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  getBlocked().slice().forEach((i) => unblockRecipe(i.id));
  storage.remove('savedDays');
  storage.remove('savedPlans');
});

describe('FavoritesScreen', () => {
  it('looks like the plan screen: Plan title, no back button, both tabs', async () => {
    await mount();
    expect(container.querySelector('button[aria-label="Go back"]')).toBeNull();
    expect(container.querySelector('h1').textContent).toBe('Plan');
    expect(byText('button', 'My Meal Plan')).toBeDefined();
    expect(byText('button', 'My Preferences')).toBeDefined();
  });

  it('shows the instruction and groups candidates by meal, lunch and dinner once', async () => {
    await mount();
    expect(container.textContent).toContain('Eliminate any recipes you dislike and never want to see in your meal plan.');
    expect([...container.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['Breakfast', 'Lunch & Dinner']);
    expect(container.querySelector('select')).toBeNull();
    expect(container.querySelector('a[href="/app/recipes"]')).toBeNull();
  });

  it('X blocks a recipe with Undo, and the blocked section can unblock it', async () => {
    await mount();
    const x = (name) => container.querySelector(`[aria-label="Remove ${name} from my meal plans"]`);
    expect(x('Oatmeal bowl').getAttribute('role')).toBe('button');
    expect(byText('button', 'Show blocked recipes')).toBeUndefined();

    await act(async () => { x('Oatmeal bowl').click(); });
    expect(isBlocked(9001)).toBe(true);
    expect(x('Oatmeal bowl')).toBeNull();
    const [message, opts] = show.mock.calls.at(-1);
    expect(message).toBe('Oatmeal bowl removed from your meal plans');

    await act(async () => { opts.onAction(); });
    expect(isBlocked(9001)).toBe(false);
    expect(x('Oatmeal bowl')).not.toBeNull();

    await act(async () => { x('Oatmeal bowl').click(); });
    await act(async () => { byText('button', 'Show blocked recipes (1)').click(); });
    await act(async () => { container.querySelector('[aria-label="Add Oatmeal bowl back to my meal plans"]').click(); });
    expect(isBlocked(9001)).toBe(false);
  });

  it('peeks at a saved day, then deletes it with Undo', async () => {
    storage.set('savedDays', [day]);
    await mount();
    await act(async () => { byText('button', 'Easy day').click(); });
    expect(sheet().textContent).toContain('Oatmeal bowl');
    expect(sheet().textContent).toContain('Load a day from the plan');

    await act(async () => { [...sheet().querySelectorAll('button')].find((b) => b.textContent.includes('Delete')).click(); });
    expect(getSavedDays()).toHaveLength(0);
    const [message, opts] = show.mock.calls.at(-1);
    expect(message).toBe('Deleted “Easy day”');
    await act(async () => { opts.onAction(); });
    expect(getSavedDays()).toHaveLength(1);
  });

  it('peeks at a saved week with Day 1 / Day 2 labels', async () => {
    storage.set('savedPlans', [week]);
    await mount();
    await act(async () => { byText('button', 'Calm week').click(); });
    expect(sheet().textContent).toContain('Day 1');
    expect(sheet().textContent).toContain('Day 2');
    expect(getSavedPlans()).toHaveLength(1);
  });
});
