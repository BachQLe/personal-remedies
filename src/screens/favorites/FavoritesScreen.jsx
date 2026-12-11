/**
 * FavoritesScreen - /app/favorites, the second Plan tab ("My Preferences", same header as the plan).
 * The Choose recipes screen: every candidate recipe is in the meal plan unless the user X-es it out
 * here (the only place to do it), grouped by meal in horizontal rails (See more adds foods from the
 * Suggest groups to a meal), with the blocked ones restorable below. Also the
 * user's saved days and saved weeks; those open a read-only peek, loading happens on the plan.
 */
import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, RotateCcw, ChevronDown, ChevronRight } from 'lucide-react';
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
import { removeAdded, subscribeAdded } from '../../state/added.js';
import { dragScrollProps } from '../../components/shared/dragScroll.js';
import { COPY } from '../plan/plannerCopy.js';
import PlanTabs from '../plan/PlanTabs.jsx';
import AddItemsSheet from './AddItemsSheet.jsx';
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

const PAGE = 6; // cards rendered up front (4 visible + 2 ahead), then this many more near the end

/**
 * A horizontal snap rail of food cards (~2.5 visible, the half card shows it scrolls), each with one round overlay button: X to block /
 * remove, undo-arrow to restore. Renders PAGE cards and the next PAGE whenever the end sentinel
 * scrolls into view, so a long pool never loads all its photos at once. No IntersectionObserver
 * (old browsers, jsdom) = render everything.
 */
function Rail({ items, onSelect, Icon, label, onAction }) {
  const [count, setCount] = useState(typeof IntersectionObserver === 'undefined' ? Infinity : PAGE);
  const [sentinel, setSentinel] = useState(null);
  const more = count < items.length;

  useEffect(() => {
    if (!sentinel || !more) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setCount((c) => c + PAGE),
      { root: sentinel.parentElement, rootMargin: '0px 150px 0px 0px' }
    );
    io.observe(sentinel);
    return () => io.disconnect();
  }, [sentinel, more, count]);

  return (
    <div
      {...dragScrollProps}
      className="flex gap-2 overflow-x-auto snap-x snap-proximity pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {items.slice(0, count).map((item, i) => (
          <motion.div
            key={item.id}
            // Same size for every card (40% wide, 4/5); titles clamp to 3 lines and never break inside a word.
            className="snap-start shrink-0 w-[40%] aspect-[4/5]
              [&_.font-display]:text-sm [&_.font-display]:line-clamp-3 [&_.font-display]:break-normal [&_.font-display]:hyphens-none
              [&>button>div:last-child]:p-3 [&>button>div:last-child]:pt-10"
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
                  aria-label={label(item)}
                  className="tap-target flex h-6 w-6 cursor-pointer items-center justify-center rounded-full
                    bg-white/90 shadow-sm transition duration-fast hover:bg-white hover:shadow-md active:scale-95"
                >
                  <Icon size={14} className="text-char-500" aria-hidden="true" />
                </span>
              )}
              className="w-full h-full"
            />
          </motion.div>
        ))}
      </AnimatePresence>
      {more && <div ref={setSentinel} className="w-px shrink-0" aria-hidden="true" />}
    </div>
  );
}

export default function FavoritesScreen() {
  const { show } = useSnackbar();
  const [blocked, setBlocked] = useState(getBlocked);
  const [showBlocked, setShowBlocked] = useState(false);
  const [adding, setAdding] = useState(null); // the group whose See more sheet is open
  const [profile, setProfile] = useState(null);
  const [peek, setPeek] = useState(null); // { kind: 'day' | 'week', id }
  const { days, weeks, active } = useSavedLists();
  const { detail, open: openRecipe, close: closeRecipe } = useRecipeDetail();

  const [, setAddedTick] = useState(0); // availableBySlot reads the added store; re-render when it changes
  useEffect(() => subscribeBlocked(setBlocked), []);
  useEffect(() => subscribeAdded(() => setAddedTick((n) => n + 1)), []);

  const fetcher = useCallback(async () => {
    const p = await getProfile();
    setProfile(p);
    return getFavoriteCandidates(p);
  }, []);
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
            status={status === 'empty' ? 'success' : status}
            onRetry={retry}
            emptyTitle={COPY.emptyTitle}
            emptyBody={data?.unscorableReason || COPY.emptyBody}
            screenName="recipes"
          >
            <div className="flex flex-col gap-6">
              {/* Empty is just a line: the headings and See more stay reachable (few options is exactly when you need them). */}
              {status === 'empty' && <p className="font-sans text-sm text-char-500">{data?.unscorableReason || COPY.emptyBody}</p>}
              {GROUPS.map((group) => (
                <div key={group.key} className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h3 className={LABEL}>{group.label}</h3>
                    <button
                      type="button"
                      onClick={() => setAdding(group)}
                      aria-label={COPY.seeMoreLabel(group.label)}
                      className="tap-target inline-flex items-center gap-0.5 text-xs font-semibold font-sans text-blue-950/70 hover:text-blue-950 transition-colors duration-fast"
                    >
                      {COPY.seeMore}
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                  {bySlot[group.key].length === 0 ? (
                    <p className="text-xs font-sans text-char-500">{COPY.noOptions}</p>
                  ) : (
                    <Rail
                      items={bySlot[group.key]}
                      onSelect={openRecipe}
                      Icon={X}
                      label={(item) => (item.added ? COPY.removeAdded : COPY.removeFromPlans)(item.name)}
                      onAction={(item) => (item.added ? removeAdded(item.id) : handleBlock(group.key)(item))}
                    />
                  )}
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
                      <Rail items={blockedIn(group.key)} onSelect={openRecipe} Icon={RotateCcw} label={(item) => COPY.unblockLabel(item.name)} onAction={(item) => unblockRecipe(item.id)} />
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

      {adding && (
        <AddItemsSheet
          slot={adding}
          profile={profile}
          takenIds={new Set(bySlot[adding.key].filter((i) => !i.added).map((i) => i.id))}
          onClose={() => setAdding(null)}
        />
      )}

      <FoodDetailCard item={detail} open={!!detail} onClose={closeRecipe} />
    </div>
  );
}
