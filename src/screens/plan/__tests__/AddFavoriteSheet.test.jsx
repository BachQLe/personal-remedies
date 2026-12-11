// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AddFavoriteSheet from '../AddFavoriteSheet.jsx';

let container;
let root;
const link = () => document.querySelector('[role="dialog"] a');
const mount = (props) => act(() => root.render(
  <MemoryRouter>
    <AddFavoriteSheet options={[]} onAdd={vi.fn()} onClose={vi.fn()} {...props} />
  </MemoryRouter>
));

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('AddFavoriteSheet with nothing to add (8.1)', () => {
  it('says nothing is available and links to My Preferences when the meal has no recipes', () => {
    mount({ slot: { key: 'beverages', label: 'Beverages', recipeMealType: 'beverage' }, hasAny: false });
    expect(document.body.textContent).toContain('No Beverages recipes available.');
    expect(link().getAttribute('href')).toBe('/app/favorites');
    expect(link().textContent).toBe('Go to My Preferences');
  });

  it('says they are all in the day when the meal has recipes already in the day', () => {
    mount({ slot: { key: 'lunch', label: 'Lunch', recipeMealType: 'lunch' }, hasAny: true });
    expect(document.body.textContent).toContain('All available Lunch recipes are already in this day.');
    expect(link().getAttribute('href')).toBe('/app/favorites');
  });
});

describe('AddFavoriteSheet See more', () => {
  it('is always there and opens the Suggest browser', () => {
    const onSeeMore = vi.fn();
    mount({ slot: { key: 'lunch', label: 'Lunch & Dinner' }, options: [{ id: 1, name: 'Soup' }], hasAny: true, onSeeMore });
    const btn = [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent === 'See more');
    act(() => btn.click());
    expect(onSeeMore).toHaveBeenCalledTimes(1);
  });
});
