/**
 * AddItemsSheet - "See more" on My Preferences. The Suggest food-group browser (all fine groups,
 * then one group's items ranked for the user's conditions) in a sheet; tapping an item adds it to
 * the category (tap again removes). Only helpful/neutral items (numericId 1-4) are ever offered.
 */
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Check } from 'lucide-react';
import BottomSheet from '../../components/shared/BottomSheet.jsx';
import DataState from '../../components/shared/DataState.jsx';
import FoodImageCard from '../../components/shared/FoodImageCard.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { getFineFoodGroups, getFineGroupSuggestions } from '../../api/api.js';
import { FINE_GROUP_IMAGES } from '../../assets/food-groups/index.js';
import { getAdded, addItem, removeAdded, subscribeAdded } from '../../state/added.js';
import { COPY } from '../plan/plannerCopy.js';

const FAR = []; // stable deps
const RECIPES = { code: 'l', label: COPY.addFoodRecipes }; // the recipe fine group (adapter RECIPE_FINE_GROUP), first in the list
const loadGroups = async () => [RECIPES, ...(await getFineFoodGroups())];

export default function AddItemsSheet({ slot, profile, takenIds, zClass, onClose }) {
  const [group, setGroup] = useState(null); // { code, label }
  const [added, setAdded] = useState(getAdded);
  useEffect(() => subscribeAdded(setAdded), []);

  const groups = useAsyncData(loadGroups, FAR);
  const items = useAsyncData(
    async () => {
      if (!group) return [];
      const { items } = await getFineGroupSuggestions(profile, group.code);
      return items.filter((i) => i.numericId >= 1 && i.numericId <= 4).map((i) => ({ ...i, kind: group.code === RECIPES.code ? 'recipe' : 'food' }));
    },
    [group, profile],
    { isEmpty: (d) => !d?.length }
  );

  const isIn = (id) => added.some((i) => i.id === id);
  const visible = (items.data || []).filter((i) => isIn(i.id) || !takenIds.has(i.id));

  return (
    <BottomSheet open onClose={onClose} title={COPY.addFoodTitle(slot.label)} zClass={zClass}>
      {!group ? (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-char-500">{COPY.addFoodIntro}</p>
          <DataState status={groups.status} onRetry={groups.retry} screenName="food groups">
            {(groups.data || []).map((fg) => (
              <button
                key={fg.code}
                type="button"
                onClick={() => setGroup(fg)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-sm bg-white border border-sand-200 shadow-xs text-left
                  transition-all duration-fast hover:border-forest-300 hover:shadow-card active:scale-[0.99]"
              >
                <img src={FINE_GROUP_IMAGES[fg.code] ?? FINE_GROUP_IMAGES.l} alt="" loading="lazy" className="w-16 h-16 rounded-lg object-cover shrink-0" />
                <span className="min-w-0 flex-1 font-sans text-base font-semibold text-char-900 leading-snug">{fg.label}</span>
                <ChevronRight size={16} className="text-char-400 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </DataState>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <button
            type="button"
            onClick={() => setGroup(null)}
            className="tap-target inline-flex items-center gap-1 self-start text-sm font-semibold font-sans text-blue-950/70 hover:text-blue-950"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            {group.label}
          </button>
          <DataState status={items.status} onRetry={items.retry} emptyTitle={null} emptyBody={COPY.addFoodEmpty} screenName="options">
            <div className="grid grid-cols-2 gap-3">
              {visible.map((item) => {
                const on = isIn(item.id);
                const toggle = () => (on ? removeAdded(item.id) : addItem(item, slot.key));
                return (
                  <FoodImageCard
                    key={item.id}
                    id={item.id}
                    image={item.image}
                    numericId={item.numericId}
                    title={item.name}
                    aspectRatio="4/5"
                    onClick={toggle}
                    action={() => (
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full shadow-sm ${on ? 'bg-forest-300' : 'bg-white/90'}`}
                      >
                        {on ? <Check size={16} className="text-char-900" aria-hidden="true" /> : <Plus size={16} className="text-char-500" aria-hidden="true" />}
                        {/* The card is one <button>: this text joins its accessible name (FoodImageCard takes no aria props). */}
                        <span className="sr-only">{(on ? COPY.removeFromLabel : COPY.addToLabel)(item.name, slot.label)}</span>
                      </span>
                    )}
                    className="w-full"
                  />
                );
              })}
            </div>
          </DataState>
        </div>
      )}
    </BottomSheet>
  );
}
