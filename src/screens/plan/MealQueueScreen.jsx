/**
 * MealQueueScreen - "Your week": the plan's day view. Every candidate recipe is
 * available unless the user X-ed it out on My Preferences; New meal plan builds
 * a week from the rest in one tap. The week card holds the day strip plus New
 * meal plan, Save week and Load week. Each day lists its meals with + (add a
 * recipe) and X (remove); Save day / Load day sit next to the day's calories
 * at the top of the day. My Preferences / My Meal Plan tabs on top.
 * No calendars, no shuffling, no regenerating.
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Printer, Share2, HelpCircle, CalendarPlus, Bookmark, ArrowRight, FolderOpen } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/shared/PageHeader.jsx';
import EmptyState from '../../components/shared/EmptyState.jsx';
import DataState, { SlowLoadingNote } from '../../components/shared/DataState.jsx';
import RequireEntitlement from '../../components/shared/RequireEntitlement.jsx';
import FoodDetailCard from '../../components/FoodDetailCard.jsx';
import { useSnackbar } from '../../context/SnackbarContext.jsx';
import { useSavedLists } from '../favorites/useSavedLists.js';
import { useRecipeDetail } from '../favorites/useRecipeDetail.js';
import { useOnline, planLoadState } from './usePlanLoadState.js';
import SlotSection from './SlotSection.jsx';
import DayStrip from './DayStrip.jsx';
import PlanTabs from './PlanTabs.jsx';
import HowToUseSheet from './HowToUseSheet.jsx';
import SuggestionsSheet from './SuggestionsSheet.jsx';
import CalorieGapSheet from './CalorieGapSheet.jsx';
import NewPlanSheet from './NewPlanSheet.jsx';
import NameSheet from './NameSheet.jsx';
import LoadSavedSheet from './LoadSavedSheet.jsx';
import AddFavoriteSheet from './AddFavoriteSheet.jsx';
import AddItemsSheet from '../favorites/AddItemsSheet.jsx';
import { subscribeAdded } from '../../state/added.js';
import { COPY, SHEET_Z } from './plannerCopy.js';
import { nextSevenDays, todayKey } from './planDates.js';
import {
  getProfile,
  ensurePlanForWeek,
  generateWeekFromFavorites,
  availableBySlot,
  getFavoriteCandidates,
  toPlanItem,
  saveCurrentPlan,
  updateSavedPlan,
  loadSavedPlan,
  planFingerprint,
  restoreActiveSavedPlan,
  saveDay,
  loadSavedDay,
  isFavoritesPrunePending,
} from '../../api/api.js';
import { planDayCalories, formatCalories } from '../../api/calorieNeeds.js';
import { formatWeekPlanText, buildPrintModel } from '../../api/planExport.js';
import { printPage, share } from '../../api/browser.js';
import { PLAN_SLOTS, MAX_SAVED_PLANS, MAX_SAVED_DAYS } from '../../api/config.js';
import { getPlan, setPlan, subscribePlan, addToSlot, removeFromSlot, insertIntoSlot } from '../../state/dailyPlan.js';
import { getBlocked, subscribeBlocked } from '../../state/blocked.js';
import { GHOST_PLAN } from '../../api/ghostData.js';

const calmSpring = { type: 'spring', stiffness: 120, damping: 22, mass: 1 };

// Direction-aware day-pager slide. `custom` (the pager direction, +-1) reaches
// these variant FUNCTIONS through AnimatePresence.
const daySlideVariants = {
  enter: (dir) => ({ x: dir >= 0 ? 36 : -36, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir) => ({ x: dir >= 0 ? -36 : 36, opacity: 0 }),
};

// Stable empty array for `displayPlan?.conditionNames ?? ...` (a fresh `[]`
// would change identity every render).
const EMPTY_CONDITION_NAMES = [];

// Fraction of the calorie target below which a freshly built week gets the gap sheet.
const CALORIE_GAP_RATIO = 0.8;

const ICON_BTN =
  'tap-target inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/40 hover:bg-white/60 ' +
  'text-blue-950/70 shadow-sm transition duration-fast active:scale-95';

// Lunch and dinner share one candidate pool, so the day shows them as one "Lunch & Dinner" meal.
const SECTIONS = PLAN_SLOTS.filter((slot) => slot.key !== 'dinner').map((slot) =>
  slot.key === 'lunch' ? { ...slot, label: COPY.lunchDinner, keys: ['lunch', 'dinner'] } : { ...slot, keys: [slot.key] }
);

/**
 * The plan-day calorie total (sits in the day action card): sourced numbers
 * only, hidden when no item has one, and says how many items it leaves out.
 */
function CalorieLine({ slots }) {
  const { total, counted, uncounted } = planDayCalories(slots);
  if (!counted) return null;

  return (
    <div className="pl-4">
      <p className="font-sans text-sm font-semibold text-blue-950/70">{`${formatCalories(total)} cal`}</p>
      {uncounted > 0 && <p className="font-sans text-xs text-blue-950/60">{COPY.caloriesMissing(uncounted)}</p>}
    </div>
  );
}

/** One section's cards: its slots' items together, a recipe held by two slots once. */
function sectionItems(daySlots, keys) {
  const seen = new Set();
  return keys.flatMap((key) => daySlots[key] ?? []).filter((i) => !seen.has(i.id) && seen.add(i.id));
}

export default function MealQueueScreen() {
  const { show } = useSnackbar();
  const [plan, setPlanState] = useState(getPlan);
  // Candidate recipes for the profile (null until loaded); `blocked` only re-renders on X/Unblock.
  const [candidates, setCandidates] = useState(null);
  const [, setBlocked] = useState(getBlocked);
  const { days: savedDays, weeks: savedWeeks, active: activeSavedPlan } = useSavedLists();
  const [building, setBuilding] = useState(() => getPlan() == null);
  const [loadError, setLoadError] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const online = useOnline();
  const [profile, setProfile] = useState(null);
  // `?day=` opens that day (Home's Today card links here); the activeDay guard below handles stale keys.
  const [searchParams] = useSearchParams();
  const [selectedDay, setSelectedDay] = useState(() => searchParams.get('day') ?? todayKey());
  const [pagerDirection, setPagerDirection] = useState(1);
  const [generating, setGenerating] = useState(false);
  const [gap, setGap] = useState(null);
  const [howToUseOpen, setHowToUseOpen] = useState(false);
  const [newPlanOpen, setNewPlanOpen] = useState(false);
  const [saveWeekOpen, setSaveWeekOpen] = useState(false);
  const [saveDayOpen, setSaveDayOpen] = useState(false);
  const [loadDayOpen, setLoadDayOpen] = useState(false);
  const [loadWeekOpen, setLoadWeekOpen] = useState(false);
  const [addSlotKey, setAddSlotKey] = useState(null);
  const [seeMoreSlot, setSeeMoreSlot] = useState(null); // the meal whose See more (Suggest browser) sheet is open
  const [, setAddedTick] = useState(0); // availableBySlot reads the added store; re-render when it changes
  useEffect(() => subscribeAdded(() => setAddedTick((n) => n + 1)), []);
  const [suggestionsSlot, setSuggestionsSlot] = useState(null);

  const days = nextSevenDays();
  const dayKeys = days.map((d) => d.key);

  // The toast lives in the app shell; this keeps the (message, canUndo, undoFn) call shape.
  const showSnackbar = useCallback(
    (message, canUndo = false, undoFn = null) =>
      show(message, canUndo ? { actionLabel: 'Undo', onAction: undoFn } : {}),
    [show]
  );

  useEffect(() => {
    const unsubP = subscribePlan(setPlanState);
    const unsubB = subscribeBlocked(setBlocked);
    return () => { unsubP(); unsubB(); };
  }, []);

  // Load the profile (real conditions only) and keep this week's window full.
  // A failure leaves the plan as-is rather than fabricating anything.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = await getProfile();
        const fullProfile = { ...(p ?? {}), conditions: p?.conditions ?? [] };
        if (cancelled) return;
        setProfile(fullProfile);
        getFavoriteCandidates(fullProfile)
          .then(({ recipes }) => { if (!cancelled) setCandidates(recipes); })
          .catch((err) => console.error('MealQueueScreen: failed to load candidates', err));
        await ensurePlanForWeek(fullProfile);
      } catch (err) {
        console.error('MealQueueScreen: failed to load plan', err);
        if (!cancelled) setLoadError(err || new Error('failed to load plan'));
      } finally {
        if (!cancelled) setBuilding(false);
      }
    })();
    return () => { cancelled = true; };
  }, [loadAttempt]);

  const handleRetryLoad = useCallback(() => {
    setLoadError(null);
    setBuilding(true);
    setLoadAttempt((n) => n + 1);
  }, []);

  // The window rolls forward at local midnight; a stale selection falls back to today.
  const activeDay = dayKeys.includes(selectedDay) ? selectedDay : todayKey();

  const handleSelectDay = useCallback((key) => {
    setPagerDirection(dayKeys.indexOf(key) >= dayKeys.indexOf(activeDay) ? 1 : -1);
    setSelectedDay(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDay]);

  const handleSwipeDay = useCallback((offsetX) => {
    const threshold = 60;
    const currentIndex = dayKeys.indexOf(activeDay);
    if (offsetX < -threshold && currentIndex < dayKeys.length - 1) {
      handleSelectDay(dayKeys[currentIndex + 1]);
    } else if (offsetX > threshold && currentIndex > 0) {
      handleSelectDay(dayKeys[currentIndex - 1]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDay]);

  // Ghost mode: only while there is genuinely no plan to show yet.
  const showGhost = building && !plan;
  const displayPlan = showGhost ? GHOST_PLAN : plan;
  const conditionNames = displayPlan?.conditionNames ?? EMPTY_CONDITION_NAMES;
  const daySlots = displayPlan?.days?.[activeDay]?.slots ?? {};

  // No plan once the profile has loaded: first-run empty state.
  const firstRunEmpty = !building && !plan;

  // Print view model from the REAL plan only, never ghost data.
  const printModel = plan ? buildPrintModel(plan, { conditionNames }) : null;

  const { detail, open: openRecipe, close: closeRecipe } = useRecipeDetail(conditionNames);

  // Remove a card from its meal, with Undo restoring it at the same index.
  const handleRemove = useCallback((slotKey, item) => {
    const dateKey = activeDay;
    // A "Lunch & Dinner" card may live in either slot; remove it from the one that holds it.
    if (slotKey === 'lunch' && !(plan?.days?.[dateKey]?.slots?.lunch ?? []).some((i) => i.id === item.id)) slotKey = 'dinner';
    const idx = removeFromSlot(dateKey, slotKey, item.id);
    showSnackbar(COPY.removed, true, () => insertIntoSlot(dateKey, slotKey, item, idx));
  }, [showSnackbar, activeDay, plan]);

  // The + tile: add one of the available recipes to the open meal.
  const handleAddFavorite = useCallback((item) => {
    const dateKey = activeDay;
    const slotKey = addSlotKey;
    const planItem = toPlanItem(item);
    setAddSlotKey(null);
    if (!addToSlot(dateKey, slotKey, planItem)) {
      showSnackbar(COPY.alreadyInDay);
      return;
    }
    showSnackbar(COPY.added(item.name), true, () => removeFromSlot(dateKey, slotKey, planItem.id));
  }, [showSnackbar, activeDay, addSlotKey]);

  // Suggestions (parked behind SHOW_SUGGESTIONS in SlotSection): swap a
  // substitute in for an item, or add a candidate to the open meal.
  const handleSwapSubstitute = useCallback((originalItem, substitute) => {
    const dateKey = activeDay;
    const slotKey = suggestionsSlot;
    if (!slotKey) return;

    const index = removeFromSlot(dateKey, slotKey, originalItem.id);
    const convertedItem = toPlanItem(substitute);
    insertIntoSlot(dateKey, slotKey, convertedItem, index);

    showSnackbar(`Swapped in - ${substitute.name}`, true, () => {
      removeFromSlot(dateKey, slotKey, convertedItem.id);
      insertIntoSlot(dateKey, slotKey, originalItem, index);
    });
  }, [showSnackbar, activeDay, suggestionsSlot]);

  const handleAddSuggestion = useCallback((candidate) => {
    const dateKey = activeDay;
    const slotKey = suggestionsSlot;
    if (!slotKey) return;

    const item = toPlanItem(candidate);
    if (!addToSlot(dateKey, slotKey, item)) {
      showSnackbar(COPY.alreadyInDay);
      return;
    }
    showSnackbar(COPY.added(candidate.name), true, () => removeFromSlot(dateKey, slotKey, item.id));
  }, [showSnackbar, activeDay, suggestionsSlot]);

  // ── Saved week ─────────────────────────────────────────────────────────────

  // Whether the live plan has drifted from the saved week it traces back to.
  const dirty = useMemo(
    () => !!activeSavedPlan && !!plan && planFingerprint(plan) !== activeSavedPlan.fingerprint,
    [plan, activeSavedPlan]
  );
  const activeSavedPlanName = activeSavedPlan
    ? savedWeeks.find((p) => p.id === activeSavedPlan.id)?.name ?? null
    : null;

  const handleSaveWeek = useCallback((name) => {
    const result = saveCurrentPlan(name);
    setSaveWeekOpen(false);
    if (result.ok) showSnackbar(COPY.weekSaved(result.entry.name));
    else showSnackbar(result.reason === 'at-cap' ? COPY.weekCap(MAX_SAVED_PLANS) : COPY.nothingToSave);
  }, [showSnackbar]);

  // Overwrite the saved week the live plan came from (sheet and unsaved-changes banner).
  const handleUpdateWeek = useCallback(() => {
    if (!activeSavedPlan) return;
    const result = updateSavedPlan(activeSavedPlan.id);
    setSaveWeekOpen(false);
    showSnackbar(result.ok ? COPY.weekUpdated : COPY.couldNotSave);
  }, [activeSavedPlan, showSnackbar]);

  // Loading a saved week REPLACES the live plan; Undo puts the old one back.
  const handleLoadWeek = useCallback((id) => {
    const previousPlan = plan;
    const previousActive = activeSavedPlan;
    const wasDirty = dirty;

    const ok = loadSavedPlan(id);
    setNewPlanOpen(false);
    setLoadWeekOpen(false);
    if (!ok) {
      // loadSavedPlan also returns false while a profile-change prune is pending.
      showSnackbar(isFavoritesPrunePending() ? COPY.prunePending : COPY.couldNotLoad);
      return;
    }
    setSelectedDay(todayKey());
    // Fill any day the saved week did not cover.
    if (profile) {
      ensurePlanForWeek(profile).catch((err) => {
        console.error('MealQueueScreen: failed to refresh plan after loading a week', err);
      });
    }
    showSnackbar(
      wasDirty ? COPY.weekLoadedReplaced : COPY.weekLoaded,
      !!previousPlan,
      () => {
        setPlan(previousPlan);
        restoreActiveSavedPlan(previousActive);
      }
    );
  }, [plan, activeSavedPlan, dirty, profile, showSnackbar]);

  // ── New meal plan: randomize from the available recipes ────────────────────

  // Builds a week, lands on today, and runs the calorie-gap check exactly once.
  const handleRandomize = useCallback(async () => {
    if (generating) return;
    const previousPlan = plan;
    const previousActive = activeSavedPlan;
    setGenerating(true);
    try {
      const { recipes } = await getFavoriteCandidates(profile);
      const result = await generateWeekFromFavorites(profile, availableBySlot(recipes));
      setNewPlanOpen(false); // sheets sit above the toast, so close first
      if (!result.ok) {
        showSnackbar(COPY.noFavorites);
        return;
      }
      setSelectedDay(todayKey());
      const announce = () => showSnackbar(COPY.planCreated, !!previousPlan, () => {
        setPlan(previousPlan);
        restoreActiveSavedPlan(previousActive);
      });

      // The gap sheet fires only here, once per creation, and only when every
      // item today has a sourced calorie number: a partial total always reads
      // short. Its toast waits for the sheet to close so the two never overlap.
      const need = profile.calorieTarget ?? 2000;
      const { total, counted, uncounted } = planDayCalories(result.plan.days[todayKey()]?.slots);
      if (counted && !uncounted && total < need * CALORIE_GAP_RATIO) setGap({ need, total, announce });
      else announce();
    } catch (err) {
      console.error('MealQueueScreen: randomize failed', err);
      setNewPlanOpen(false);
      showSnackbar(COPY.couldNotBuild);
    } finally {
      setGenerating(false);
    }
  }, [generating, plan, activeSavedPlan, profile, showSnackbar]);

  // ── Saved day ──────────────────────────────────────────────────────────────

  const handleSaveDay = useCallback((name) => {
    const result = saveDay(activeDay, name);
    setSaveDayOpen(false);
    if (result.ok) showSnackbar(COPY.daySaved(result.entry.name));
    else showSnackbar(result.reason === 'at-cap' ? COPY.dayCap(MAX_SAVED_DAYS) : COPY.nothingToSave);
  }, [activeDay, showSnackbar]);

  // Loading a saved day REPLACES the day being viewed; Undo puts it back.
  const handleLoadDay = useCallback((entry) => {
    const dateKey = activeDay;
    const previousDay = plan?.days?.[dateKey];
    const result = loadSavedDay(entry.id, dateKey);
    setLoadDayOpen(false);
    if (!result.ok) {
      showSnackbar(result.reason === 'prune-pending' ? COPY.prunePending : COPY.couldNotLoad);
      return;
    }
    showSnackbar(COPY.dayLoaded(entry.name), true, () => {
      const current = getPlan();
      if (current && previousDay) setPlan({ ...current, days: { ...current.days, [dateKey]: previousDay } });
    });
  }, [activeDay, plan, showSnackbar]);

  // ── Print & share the whole week (foods only, never a calorie tally) ──────

  const handleShare = useCallback(async () => {
    if (!plan) return;
    const text = formatWeekPlanText(plan, { conditionNames });
    const result = await share({ title: 'My Personal Remedies meal plan', text });
    if (!result.ok) showSnackbar(COPY.couldNotShare);
    else if (result.method === 'clipboard') showSnackbar(COPY.copied);
    // method === 'share': the native sheet is its own confirmation.
  }, [plan, conditionNames, showSnackbar]);

  // The + tile's sheet: this meal's available recipes minus what the day already has.
  const addSlot = PLAN_SLOTS.find((s) => s.key === addSlotKey) ?? null;
  const pool = candidates ? availableBySlot(candidates) : null;
  const addPool = addSlot && pool ? pool[addSlot.key] : [];
  const idsInDay = new Set(Object.values(daySlots).flat().map((i) => i.id));

  return (
    <div className="bg-forest-300 flex flex-col min-h-screen -mb-28 rm-plan-print-root">

      {/* Header zone. `rm-print-hide` hides it under @media print; only
          `.plan-print-view` (bottom of this file) renders on paper. */}
      <PageHeader
        title={COPY.planTitle}
        className="bg-forest-300 rm-print-hide"
        right={
          <div className="flex items-center gap-1 shrink-0 -mr-1">
            <button
              type="button"
              onClick={() => setHowToUseOpen(true)}
              aria-label="How to use this screen"
              className={ICON_BTN}
            >
              <HelpCircle size={18} aria-hidden="true" />
            </button>
            {plan && (
              <>
                <button type="button" onClick={() => printPage()} aria-label="Print meal plan" className={ICON_BTN}>
                  <Printer size={18} aria-hidden="true" />
                </button>
                <button type="button" onClick={handleShare} aria-label="Share meal plan" className={ICON_BTN}>
                  <Share2 size={18} aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        }
      />

      {/* White paper panel: full-bleed, rounded top corners; its pb-28 clears
          the floating TabBar and paints paper behind it. */}
      <div className="paper-panel flex flex-col gap-8 mt-4 rm-print-hide">
        <PlanTabs value="/app/plan" />

        {!firstRunEmpty && (
          <div className="flex flex-col gap-2 rounded-2xl bg-white p-2">
            <DayStrip days={days} selected={activeDay} onSelect={handleSelectDay} bgClassName="bg-white" />
            <div className="flex flex-col gap-2 border-t border-blue-950/[0.06] pt-2">
              <button
                type="button"
                onClick={() => setNewPlanOpen(true)}
                className="btn btn-primary w-full active:scale-[0.99]"
              >
                <CalendarPlus size={16} aria-hidden="true" />
                {COPY.newPlan}
              </button>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSaveWeekOpen(true)}
                  disabled={showGhost}
                  className={`btn btn-secondary btn-sm bg-paper-100 border-transparent flex-[1_1_9rem] active:scale-95
                    ${showGhost ? 'pointer-events-none opacity-40' : 'hover:bg-sand-100'}`}
                >
                  <Bookmark size={16} aria-hidden="true" />
                  {COPY.saveWeek}
                </button>
                <button
                  type="button"
                  onClick={() => setLoadWeekOpen(true)}
                  disabled={showGhost}
                  className={`btn btn-secondary btn-sm bg-paper-100 border-transparent flex-[1_1_9rem] active:scale-95
                    ${showGhost ? 'pointer-events-none opacity-40' : 'hover:bg-sand-100'}`}
                >
                  <FolderOpen size={16} aria-hidden="true" />
                  {COPY.loadWeekButton}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Offline with a plan on screen: the plan is local data and stays usable. */}
        {!online && plan && <DataState status="offline-cached" />}

        {firstRunEmpty && loadError ? (
          <DataState
            status={planLoadState({ loading: false, hasData: false, error: loadError, online })}
            onRetry={handleRetryLoad}
            screenName="meal plan"
          />
        ) : firstRunEmpty ? (
          <EmptyState
            icon="calendar"
            title={COPY.firstRunTitle}
            size="lg"
            iconBgClassName="bg-blue-50"
            iconClassName="text-blue-950"
            action={
              <div className="flex flex-col items-center gap-1">
                  <>
                    <button
                      type="button"
                      onClick={() => setNewPlanOpen(true)}
                      className="btn btn-primary min-h-[64px] gap-2.5 px-10 py-4 text-lg active:scale-[0.99]"
                    >
                      <CalendarPlus size={22} aria-hidden="true" />
                      {COPY.firstRunCta}
                    </button>
                    <Link
                      to="/app/favorites"
                      className="inline-flex min-h-[44px] items-center gap-1.5 font-sans text-sm font-semibold text-blue-950/70
                    transition-colors duration-fast hover:text-blue-950"
                    >
                      {COPY.stepPick}
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </>
              </div>
            }
          />
        ) : (
          <div className="flex flex-col gap-4">
            {/* Unsaved-changes banner: shown once the live week has drifted from the saved week it came from. */}
            {dirty && (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-white px-4 py-3">
                <p className="min-w-0 font-sans text-xs leading-snug text-blue-950/80">
                  {COPY.unsavedChanges(activeSavedPlanName ?? 'your plan')}
                </p>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    onClick={handleUpdateWeek}
                    className="btn btn-primary btn-sm active:scale-[0.99]"
                  >
                    {COPY.save}
                  </button>
                  <button
                    onClick={() => setSaveWeekOpen(true)}
                    className="min-h-[44px] px-2 font-sans text-xs font-semibold text-blue-950/70
                      transition-colors duration-fast hover:text-blue-950"
                  >
                    {COPY.saveAsNew}
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-2">
              <CalorieLine slots={daySlots} />
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSaveDayOpen(true)}
                  disabled={showGhost}
                  className={`tap-target inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-paper-100 px-4 font-sans text-xs
                    font-semibold text-blue-950 transition duration-fast active:scale-95
                    ${showGhost ? 'pointer-events-none opacity-40' : 'hover:bg-sand-100'}`}
                >
                  <Bookmark size={14} aria-hidden="true" />
                  {COPY.saveDay}
                </button>
                <button
                  type="button"
                  onClick={() => setLoadDayOpen(true)}
                  disabled={showGhost}
                  className={`tap-target inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-paper-100 px-4 font-sans text-xs
                    font-semibold text-blue-950 transition duration-fast active:scale-95
                    ${showGhost ? 'pointer-events-none opacity-40' : 'hover:bg-sand-100'}`}
                >
                  <FolderOpen size={14} aria-hidden="true" />
                  {COPY.loadDay}
                </button>
              </div>
            </div>

            <AnimatePresence mode="popLayout" custom={pagerDirection} initial={false}>
              <motion.div
                key={activeDay}
                custom={pagerDirection}
                variants={daySlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={calmSpring}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.12}
                onDragEnd={(_e, info) => handleSwipeDay(info.offset.x)}
                className="flex flex-col gap-8"
              >
                {SECTIONS.map((slot) => (
                  <SlotSection
                    key={slot.key}
                    slot={slot}
                    items={sectionItems(daySlots, slot.keys)}
                    onSelect={openRecipe}
                    onRemove={handleRemove}
                    onAdd={setAddSlotKey}
                    onOpenSuggestions={setSuggestionsSlot}
                    ghost={showGhost}
                  />
                ))}
              </motion.div>
            </AnimatePresence>

            {showGhost && <SlowLoadingNote />}
          </div>
        )}
      </div>

      <div data-print-hide>
        <FoodDetailCard item={detail} open={!!detail} onClose={closeRecipe} />

        <HowToUseSheet open={howToUseOpen} onClose={() => setHowToUseOpen(false)} />

        {newPlanOpen && (
          <NewPlanSheet
            noneFit={!!pool && PLAN_SLOTS.every((s) => pool[s.key].length === 0)}
            weeks={savedWeeks}
            ready={!!profile && !!candidates}
            generating={generating}
            onRandomize={handleRandomize}
            onLoadWeek={handleLoadWeek}
            onClose={() => setNewPlanOpen(false)}
          />
        )}

        {gap && (
          <CalorieGapSheet
            need={gap.need}
            total={gap.total}
            onClose={() => { gap.announce(); setGap(null); }}
            onAddMore={() => setGap(null)}
          />
        )}

        {addSlot && (
          <AddFavoriteSheet
            slot={addSlot}
            options={addPool.filter((item) => !idsInDay.has(item.id))}
            hasAny={addPool.length > 0}
            onAdd={handleAddFavorite}
            onSeeMore={() => { setSeeMoreSlot(addSlot); setAddSlotKey(null); }}
            onClose={() => setAddSlotKey(null)}
          />
        )}

        {seeMoreSlot && (
          <AddItemsSheet
            slot={seeMoreSlot}
            profile={profile}
            takenIds={new Set((pool?.[seeMoreSlot.key] ?? []).filter((i) => !i.added).map((i) => i.id))}
            zClass={SHEET_Z}
            // Back to the add sheet, now with whatever was just added.
            onClose={() => { setAddSlotKey(seeMoreSlot.key); setSeeMoreSlot(null); }}
          />
        )}

        {saveDayOpen && (
          <NameSheet
            title={COPY.nameDayTitle}
            placeholder={`Day ${savedDays.length + 1}`}
            onSubmit={handleSaveDay}
            onClose={() => setSaveDayOpen(false)}
          />
        )}

        {loadDayOpen && (
          <LoadSavedSheet kind="day" entries={savedDays} onPick={handleLoadDay} onClose={() => setLoadDayOpen(false)} />
        )}

        {loadWeekOpen && (
          <LoadSavedSheet
            kind="week"
            entries={savedWeeks}
            onPick={(entry) => handleLoadWeek(entry.id)}
            onClose={() => setLoadWeekOpen(false)}
          />
        )}

        {saveWeekOpen && (
          <RequireEntitlement feature="saved_plans" variant="sheet" open onClose={() => setSaveWeekOpen(false)}>
            <NameSheet
              title={COPY.nameWeekTitle}
              placeholder={`Plan ${savedWeeks.length + 1}`}
              onSubmit={handleSaveWeek}
              onClose={() => setSaveWeekOpen(false)}
              updateName={activeSavedPlanName ?? undefined}
              onUpdate={handleUpdateWeek}
            />
          </RequireEntitlement>
        )}

        {/* Suggestions: parked behind SHOW_SUGGESTIONS in SlotSection. */}
        <SuggestionsSheet
          open={!!suggestionsSlot}
          onClose={() => setSuggestionsSlot(null)}
          slot={PLAN_SLOTS.find((s) => s.key === suggestionsSlot) ?? null}
          sourceItems={daySlots[suggestionsSlot] ?? []}
          profile={profile}
          onSelect={openRecipe}
          onSwap={handleSwapSubstitute}
          onAdd={handleAddSuggestion}
        />
      </div>

      {/* Print view: always in the DOM so printed content never lags a stale
          render, invisible on screen (`.plan-print-view` in index.css), shown
          ONLY under @media print. Foods only, no calories, no images. */}
      <section className="plan-print-view" aria-hidden="true">
        {printModel && (
          <>
            <h1 className="plan-print-title">My Personal Remedies Meal Plan</h1>
            {printModel.rangeLabel && (
              <p className="plan-print-range">{printModel.rangeLabel}</p>
            )}
            {printModel.conditionLine && (
              <p className="plan-print-conditions">{printModel.conditionLine}</p>
            )}

            {printModel.days.map((day) => (
              <div className="plan-print-day" key={`${day.label}-${day.dateLabel}`}>
                <h2 className="plan-print-day-heading">{day.label} · {day.dateLabel}</h2>
                {day.slots.length === 0 ? (
                  <p className="plan-print-empty">Nothing planned</p>
                ) : (
                  day.slots.map((slot) => (
                    <p className="plan-print-slot" key={slot.label}>
                      <span className="plan-print-slot-label">{slot.label}:</span>{' '}
                      {slot.items.join(', ')}
                    </p>
                  ))
                )}
              </div>
            ))}

            <p className="plan-print-footer">Generated by Personal Remedies — not medical advice</p>
          </>
        )}
      </section>
    </div>
  );
}
