// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import NutritionFacts from '../NutritionFacts.jsx';

function html(props) {
  const el = document.createElement('div');
  act(() => createRoot(el).render(<NutritionFacts {...props} />));
  return el.textContent;
}

describe('NutritionFacts', () => {
  it('shows the sourced numbers', () => {
    expect(html({ per: { calories: 214, protein: 5 }, servingSize: '1 cup' })).toMatch(/Per serving \(1 cup\)Calories214Protein5 g/);
  });
  it('says so when there is nothing sourced, and hides when told to', () => {
    expect(html({ per: null })).toContain("aren't available");
    expect(html({ per: null, showEmpty: false })).toBe('');
  });
});
