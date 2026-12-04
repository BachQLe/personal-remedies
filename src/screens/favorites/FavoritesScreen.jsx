/**
 * FavoritesScreen - /app/favorites, the second Plan tab ("My Preferences", same header as the plan).
 * The Choose recipes screen: every candidate recipe is in the meal plan unless the user X-es it out
 * here (the only place to do it), grouped by meal, with the blocked ones restorable below. Also the
 * user's saved days and saved weeks; those open a read-only peek, loading happens on the plan.
 */
import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, RotateCcw, ChevronDown } from 'lucide-react';
import PageHeader from '../../components/shared/PageHeader.jsx';
import DataState from '../../components/shared/DataState.jsx';
import FoodImageCard from '../../components/shared/FoodImageCard.jsx';
import FoodDetailCard from '../../components/FoodDetailCard.jsx';
import { useSnackbar } from '../../context/SnackbarContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { staggerDelay } from '../../lib/motion.js';
import { getProfile, getFavoriteCandidates, availableBySlot, deleteSavedDay, restoreSavedDay, deleteSavedPlan, restoreSavedPlan, restoreActiveSavedPlan } from '../../api/api.js';
import { PLAN_SLOTS } from '../../api/config.js';
import { getBlocked, subscribeBlocked, blockRecipe, unblockRecipe } from '../../state/blocked.js';
import { COPY } from '../plan/plannerCopy.js';
import PlanTabs from '../plan/PlanTabs.jsx';
import SavedList from './SavedList.jsx';
import SavedPeekSheet from './SavedPeekSheet.jsx';
import { useSavedLists } from './useSavedLists.js';
import { useRecipeDetail } from './useRecipeDetail.js';

const LABEL = 'eyebrow';
const calmSpring = { type: 'spring', stiffness: 120, damping: 22, mass: 1 };

// Lunch and dinner share one candidate pool (adapter.js), so they show once, as "Lunch & Dinner".
const GROUPS = PLAN_SLOTS.filter((slot) => slot.key !== 'dinner').map((slot) =>
  slot.key === 'lunch' ? { ...slot, label: COPY.lunchDinner } : slot
);

/** A 2-col grid of recipe cards, each with one round overlay button (`action`): X to block, undo-arrow to restore. */
function RecipeGrid({ items, onSelect, Icon, label, onAction }) {
  return (
    <div className="flex flex-wrap gap-3">
      <AnimatePresence mode="popLayout">
        {items.map((item, i) => (
          <motion.div
            key={item.id}
            className="w-[calc(50%-0.375rem)] min-w-[min(9rem,100%)]"
            layout
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.88 }}
            // Cards behind a removed one slide into place one after another.
            transition={{ ...calmSpring, layout: { ...calmSpring, delay: staggerDelay(i) } }}
          >
            <FoodImageCard
              id={item.id}
              image={item.image}
              numericId={item.numericId}
              title={item.name}
              subtitle={item.sourceName}
              aspectRatio="4/5"
              onClick={() => onSelect(item)}
              action={() => (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => { e.stopPropagation(); onAction(item); }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      onAction(item);
                    }
                  }}
                  aria-label={label(item.name)}
                  className="tap-target flex h-8 w-8 cursor-pointer items-center justify-center rounded-full
                    bg-white/90 shadow-sm transition duration-fast hover:bg-white hover:shadow-md active:scale-95"
                >
                  <Icon size={16} className="text-char-500" aria-hidden="true" />
                </span>
              )}
              className="w-full"
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export default function FavoritesScreen() {
  const { show } = useSnackbar();
  const [blocked, setBlocked] = useState(getBlocked);
  const [showBlocked, setShowBlocked] = useState(false);
  const [peek, setPeek] = useState(null); // { kind: 'day' | 'week', id }
  const { days, weeks, active } = useSavedLists();
  const { detail, open: openRecipe, close: closeRecipe } = useRecipeDetail();

  useEffect(() => subscribeBlocked(setBlocked), []);

  const fetcher = useCallback(async () => getFavoriteCandidates(await getProfile()), []);
  const { status, data, retry } = useAsyncData(fetcher, [], { isEmpty: (d) => !d?.recipes?.length });
  // Candidates minus the blocked ones; re-derived on every block/unblock (the store is read inside).
  const bySlot = availableBySlot(data?.recipes);

  // X-ing a recipe blocks it everywhere; Undo restores it.
  const handleBlock = (slotKey) => (item) => {
    blockRecipe(item, slotKey);
    show(COPY.removedFromPlans(item.name), { actionLabel: 'Undo', onAction: () => unblockRecipe(item.id) });
  };

  const peekEntry = peek ? (peek.kind === 'day' ? days : weeks).find((e) => e.id === peek.id) : null;

  // Delete with Undo; a deleted active week gets its pointer back on Undo.
  const handleDelete = () => {
    const entry = peekEntry;
    const wasActive = peek.kind === 'week' && active?.id === entry.id;
    const previousActive = active;
    const deleted = peek.kind === 'day' ? deleteSavedDay(entry.id) : deleteSavedPlan(entry.id);
    setPeek(null);
    if (!deleted) return;
    show(COPY.deleted(entry.name), {
      actionLabel: 'Undo',
      onAction: () => {
        if (peek.kind === 'day') restoreSavedDay(entry);
        else {
          restoreSavedPlan(entry);
          if (wasActive) restoreActiveSavedPlan(previousActive);
        }
      },
    });
  };

  const blockedIn = (key) => blocked.filter((item) => (item.slotKey === 'dinner' ? 'lunch' : item.slotKey) === key);

  return (
    <div className="bg-forest-300 flex flex-col min-h-screen -mb-28">
      <PageHeader title={COPY.planTitle} className="bg-forest-300" />

      <div className="paper-panel mt-4 flex flex-col gap-8">
        <PlanTabs value="/app/favorites" />
        <section aria-labelledby="fav-recipes" className="flex flex-col gap-4">
          <h2 id="fav-recipes" className={LABEL}>{COPY.sectionRecipes}</h2>
          <p className="font-sans text-sm text-char-500">{COPY.chooseInstruction}</p>

          <DataState
            status={status}
            onRetry={retry}
            emptyTitle={COPY.emptyTitle}
            emptyBody={data?.unscorableReason || COPY.emptyBody}
            screenName="recipes"
          >
            <div className="flex flex-col gap-6">
              {GROUPS.filter((group) => bySlot[group.key].length > 0).map((group) => (
                <div key={group.key} className="flex flex-col gap-3">
                  <h3 className={LABEL}>{group.label}</h3>
                  <RecipeGrid items={bySlot[group.key]} onSelect={openRecipe} Icon={X} label={COPY.removeFromPlans} onAction={handleBlock(group.key)} />
                </div>
              ))}
            </div>
          </DataState>

          {blocked.length > 0 && (
            <div className="flex flex-col gap-4">
              <button
                type="button"
                onClick={() => setShowBlocked((open) => !open)}
                aria-expanded={showBlocked}
                className="btn btn-secondary w-full active:scale-[0.99]"
              >
                {(showBlocked ? COPY.hideBlocked : COPY.showBlocked)(blocked.length)}
                <ChevronDown size={16} className={showBlocked ? 'rotate-180' : ''} aria-hidden="true" />
              </button>
              {showBlocked && (
                <div className="flex flex-col gap-6">
                  {GROUPS.filter((group) => blockedIn(group.key).length > 0).map((group) => (
                    <div key={group.key} className="flex flex-col gap-3">
                      <h3 className={LABEL}>{group.label}</h3>
                      <RecipeGrid items={blockedIn(group.key)} onSelect={openRecipe} Icon={RotateCcw} label={COPY.unblockLabel} onAction={(item) => unblockRecipe(item.id)} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <section aria-labelledby="fav-days" className="flex flex-col gap-3">
          <h2 id="fav-days" className={LABEL}>{COPY.sectionDays}</h2>
          <SavedList entries={days} onPick={(e) => setPeek({ kind: 'day', id: e.id })} emptyText={COPY.noSavedDays} />
        </section>

        <section aria-labelledby="fav-weeks" className="flex flex-col gap-3">
          <h2 id="fav-weeks" className={LABEL}>{COPY.sectionWeeks}</h2>
          <SavedList entries={weeks} onPick={(e) => setPeek({ kind: 'week', id: e.id })} emptyText={COPY.noSavedWeeks} />
        </section>
      </div>

      {peekEntry && (
        <SavedPeekSheet
          kind={peek.kind}
          entry={peekEntry}
          hidden={!!detail}
          onSelectItem={openRecipe}
          onDelete={handleDelete}
          onClose={() => setPeek(null)}
        />
      )}

      <FoodDetailCard item={detail} open={!!detail} onClose={closeRecipe} />
    </div>
  );
}
