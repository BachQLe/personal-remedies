// @vitest-environment jsdom
/**
 * NewPlanSheet.test.jsx - the one New Meal Plan sheet: the two choices, the
 * nothing-available nudge, and the saved-weeks view.
 */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import NewPlanSheet from '../NewPlanSheet.jsx';

const week = { id: 'w1', name: 'Calm week', savedAt: '2026-10-01T00:00:00.000Z' };

let container;
let root;
const mount = (props) => act(async () => {
  root.render(
    <MemoryRouter>
      <NewPlanSheet noneFit={false} weeks={[]} ready generating={false} onRandomize={vi.fn()} onLoadWeek={vi.fn()} onClose={vi.fn()} {...props} />
    </MemoryRouter>
  );
});
const button = (text) => [...container.querySelectorAll('button')].find((b) => b.textContent.includes(text));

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

describe('NewPlanSheet', () => {
  it('explains and disables randomizing when no recipe is available for any meal', async () => {
    await mount({ noneFit: true });
    expect(container.textContent).toContain('No recipes are available for a meal plan yet');
    expect(button('Randomize my meal plan').disabled).toBe(true);
  });

  it('randomizes on tap while a short pool still runs', async () => {
    const onRandomize = vi.fn();
    await mount({ onRandomize });
    await act(async () => { button('Randomize my meal plan').click(); });
    expect(onRandomize).toHaveBeenCalledTimes(1);
  });

  it('disables Load a favorite week when there are none, and lists them when there are', async () => {
    await mount({});
    expect(button('Load a favorite week').disabled).toBe(true);
    expect(container.textContent).toContain('No Favorite Weekly Meal Plans yet');

    const onLoadWeek = vi.fn();
    await mount({ weeks: [week], onLoadWeek });
    await act(async () => { button('Load a favorite week').click(); });
    await act(async () => { button('Calm week').click(); });
    expect(onLoadWeek).toHaveBeenCalledWith('w1');
  });
});
