/**
 * plannerCopy.js - every user-facing string of the My Preferences + New Meal Plan
 * flow (checklist 1.24), in one file so the copy review is a one-file job.
 * Health wording stays on the neutral "ranked low for your profile" form.
 */

/** Layer for this flow's sheets: above the app-shell toast (z-50), so a toast never covers a sheet's title. */
export const SHEET_Z = 'z-[60]';

export const COPY = {
  // Step labels: one instruction at the top of each page (checklist 1.24).
  // DRAFT pending copy review (C13).
  stepFavorites: 'Eliminate any recipes you dislike in My Preferences. Everything we recommend for your health profile is otherwise included.',
  stepGenerate: "We'll suggest a meal plan for each day of the week using the recipes you haven't eliminated.",
  stepDay: 'Keep or remove items for each day to build your plan.',
  stepSave: 'Save a day or week you like so you can reuse it later.',

  stepPick: 'Review my preferences',
  // How to use page (Home), the interim stand-in for the 9.10 slideshow. DRAFT (C13).
  howToUseNote:
    "Important note: if you change your health profile, we'll remove any recipes and meal plans that are no longer recommended for you, and show you which ones first.",
  planTitle: 'Plan',

  // My Preferences page (the Choose recipes screen)
  favoritesTitle: 'My Preferences',
  sectionRecipes: 'Choose recipes',
  chooseInstruction: 'Eliminate any recipes you dislike and never want to see in your meal plan.',
  lunchDinner: 'Lunch & Dinner',
  removeFromPlans: (name) => `Remove ${name} from my meal plans`,
  removedFromPlans: (name) => `${name} removed from your meal plans`,
  showBlocked: (n) => `Show blocked recipes (${n})`,
  hideBlocked: (n) => `Hide blocked recipes (${n})`,
  unblock: 'Unblock',
  seeMore: 'See more',
  seeMoreLabel: (label) => `See more options for ${label}`,
  noOptions: 'No options yet. Use See more to add some.',
  removeAdded: (name) => `Remove ${name} from my added items`,
  addFoodTitle: (label) => `Add to ${label}`,
  addFoodIntro: 'Browse any food group, ranked for your health conditions. Tap an item to add it.',
  addToLabel: (name, label) => `Add ${name} to ${label}`,
  removeFromLabel: (name, label) => `Remove ${name} from ${label}`,
  addFoodRecipes: 'Recipes',
  addFoodLoading: 'Loading food groups…',
  addFoodFinding: 'Finding options…',
  addFoodEmpty: 'No good options in this group for your conditions.',
  unblockLabel: (name) => `Add ${name} back to my meal plans`,
  sectionDays: 'Favorite Daily Meal Plans',
  sectionWeeks: 'Favorite Weekly Meal Plans',
  emptyTitle: 'No recipes yet',
  emptyBody: 'Set up your health profile to get condition-matched recipes.',
  noSavedDays: 'No Favorite Daily Meal Plans yet. Use Save day on any day of your plan.',
  noSavedWeeks: 'No Favorite Weekly Meal Plans yet. Use Save week on your plan.',
  savedOn: (date) => `Saved ${date}`,
  peekHint: 'Load a day from the plan. Load a week with Load week on the plan.',
  meals: 'Meals',
  dayN: (n) => `Day ${n}`,
  delete: 'Delete',
  deleted: (name) => `Deleted “${name}”`,

  // Plan screen
  caloriesMissing: (n) => `Doesn't include ${n} ${n === 1 ? 'item' : 'items'} without calorie data.`,
  tabPlan: 'My Meal Plan',
  newPlan: 'New meal plan',
  firstRunTitle: 'No meal plan yet',
  firstRunCta: 'Build my meal plan',
  saveWeek: 'Save week',
  saveDay: 'Save day',
  loadDay: 'Load day',
  loadWeekButton: 'Load week',
  addFromFavorites: 'Add a recipe',
  removed: 'Removed from plan',
  unsavedChanges: (name) => `Unsaved changes to “${name}”`,
  save: 'Save',
  saveAsNew: 'Save as new',
  planCreated: 'Meal plan created',
  weekLoaded: 'Week loaded',
  weekLoadedReplaced: 'Week loaded. Unsaved changes were replaced.',
  weekSaved: (name) => `Saved as “${name}”`,
  weekUpdated: 'Saved',
  weekCap: (max) => `You can save up to ${max} weeks. Delete one in My Preferences first.`,
  daySaved: (name) => `Saved “${name}”`,
  dayCap: (max) => `You can save up to ${max} days. Delete one in My Preferences first.`,
  dayLoaded: (name) => `Loaded “${name}” into this day`,
  nothingToSave: 'Nothing to save yet. Build a plan first.',
  couldNotSave: 'Could not save. Try again.',
  couldNotLoad: 'Could not load that. Try again.',
  couldNotBuild: 'Could not build a plan. Try again.',
  couldNotShare: 'Could not share. Try again.',
  copied: 'Copied to clipboard',
  prunePending: 'Still updating your saved meal plans for your new profile. Try again in a moment.',

  // Add-from-favorites sheet (the + tile)
  addTitle: (slotLabel) => `Add to ${slotLabel}`,
  addNone: (slotLabel) => `No ${slotLabel} recipes available. Unblock some in My Preferences.`,
  addAllUsed: (slotLabel) => `All available ${slotLabel} recipes are already in this day.`,
  alreadyInDay: 'Already in this day',
  added: (name) => `Added ${name}`,
  goToFavorites: 'Go to My Preferences',

  // Name sheets
  nameDayTitle: 'Save this day',
  nameWeekTitle: 'Save this week',
  nameLabel: 'Name (optional)',
  update: (name) => `Update “${name}”`,
  orSaveNew: 'Or save as a new week',

  // Load day sheet
  loadDayTitle: 'Load a favorite day',
  loadDayHint: 'This replaces the meals on the day you are viewing.',

  // New Meal Plan sheet
  newPlanTitle: 'New meal plan',
  randomize: 'Randomize my meal plan',
  building: 'Building…',
  loadWeek: 'Load a favorite week',
  loadWeekHint: (n) => `${n} saved`,
  loadWeekNone: 'No Favorite Weekly Meal Plans yet',
  loadWeekTitle: 'Load a favorite week',
  loadWeekSheetHint: 'This replaces your whole week. You can undo right after.',
  noFavorites: 'No recipes are available for a meal plan yet. Unblock some in My Preferences, then come back.',
  backToOptions: 'Back to new meal plan options',

  // Calorie gap sheet (fires once, right after a week is created)
  gapTitle: "My meal plan doesn't reach enough calories",
  gapQuestion: 'What would you like to do?',
  gapPlanned: (planned, need) => `${planned} cal planned today, target ${need} cal`,
  gapShort: (n) => `About ${n} cal short.`,
  gapContinue: 'Continue',
  gapAddMore: 'Review my preferences',

  // Condition-change notice
  noticeTitle: 'Your favorites changed',
  noticeBody:
    'Your health profile changed. These favorites now rank low for your profile and will be removed from Favorite Daily Meal Plans and Favorite Weekly Meal Plans:',
  noticeOk: 'OK',
};

/** How to Use entries. `key` picks the icon in HowToUseSheet. */
export const HELP_ITEMS = [
  { key: 'add', title: 'Add (+)', body: 'The Add a recipe tile at the end of each meal adds one of your available recipes for that meal.' },
  { key: 'remove', title: 'Remove (X)', body: 'The X on a recipe in your plan takes it off that day. Undo is right there if you tap it by mistake.' },
  { key: 'day', title: 'Save day / Load day', body: 'Save day keeps the meals of the day you are viewing under a name. Load day replaces that day with one you saved.' },
  { key: 'week', title: 'Save week / Load week', body: 'Save week keeps your whole week under a name; Load week brings one back. If you loaded one of your Favorite Weekly Meal Plans, you can update it or save a new copy.' },
  { key: 'new', title: 'New meal plan', body: 'Builds a fresh week from your available recipes in one tap, or loads a week you saved.' },
  { key: 'favorites', title: 'My Preferences', body: 'The My Preferences tab at the top is where you eliminate recipes you never want to see in your meal plan. It also holds your Favorite Daily Meal Plans and Favorite Weekly Meal Plans.' },
  { key: 'print', title: 'Print & Share', body: 'The icons in the top-right corner print or share a plain, ink-friendly summary of your week.' },
];
