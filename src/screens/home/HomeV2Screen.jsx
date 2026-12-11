import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ChevronRight, HelpCircle, Info, Search } from 'lucide-react';
import { ease, dur, staggerDelay } from '../../lib/motion.js';
import { storage } from '../../api/storage.js';
import { PLAN_SLOTS } from '../../api/config.js';
import { getConditionNames, getTopDosAndDonts } from '../../api/api.js';
import { ensurePlanForWeek } from '../../api/planBuilder.js';
import { getPlan, subscribePlan } from '../../state/dailyPlan.js';
import { todayKey } from '../plan/planDates.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { resolveProfileWithConditions } from '../suggestions/profileFallback.js';
import PageHeader from '../../components/shared/PageHeader.jsx';
import ConditionTag from '../../components/shared/ConditionTag.jsx';
import RankedRow from '../../components/shared/RankedRow.jsx';
import calendarArt from '../../assets/home-calendar-graphic.png';
import searchArt from '../../assets/home-search-graphic.png';
import guideArt from '../../assets/home-guide-graphic.png';

const QUICK_SEARCHES = ['Blueberries', 'Salmon', 'Spinach', 'Almonds', 'Green tea', 'Oatmeal'];
const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-forest-800';
const CARD = `flex items-center gap-3 rounded-2xl bg-white p-4 shadow-xs text-blue-950 transition duration-fast hover:bg-sand-100 active:scale-[0.99] ${FOCUS}`;
const PILL = `tap-target inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-white px-3 font-sans text-xs font-semibold text-blue-950 shadow-xs transition duration-fast hover:bg-sand-100 active:scale-95 ${FOCUS}`;
const SEE_ALL = `tap-target inline-flex items-center gap-0.5 font-sans text-sm font-semibold text-forest-800 underline-offset-2 hover:underline ${FOCUS}`;

const FEATURES = [
  { to: '/app/plan', title: 'Meal planner', body: 'A week of meals built around your conditions.', art: calendarArt, tile: 'bg-forest-100' },
  { to: '/app/suggestions', title: 'Top Choices', body: 'See the foods that help most, and the ones to skip.', art: guideArt, tile: 'bg-lavender-100' },
  { to: '/app/search', title: 'Food lookup', body: 'Search any food and see how it fits your health.', art: searchArt, tile: 'bg-yellow-200' },
];

function Section({ title, action, children }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold leading-tight text-blue-950">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function SearchBox() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const go = (term) => { const t = term.trim(); navigate(t ? `/app/search?q=${encodeURIComponent(t)}` : '/app/search'); };
  return (
    <div className="flex flex-col gap-3">
      <form role="search" onSubmit={(e) => { e.preventDefault(); go(q); }} className="relative">
        <label htmlFor="home-search" className="sr-only">Search any food</label>
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-char-500" aria-hidden="true" />
        <input
          id="home-search" type="search" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Search any food…" enterKeyHint="search" autoComplete="off"
          className={`min-h-[52px] w-full rounded-full bg-white py-3 pl-11 pr-24 font-sans text-base text-blue-950 shadow-xs placeholder:text-char-500 focus:outline-none ${FOCUS}`}
        />
        <button type="submit" className={`tap-target absolute right-1.5 top-1/2 min-h-[40px] -translate-y-1/2 rounded-full bg-blue-950 px-4 font-sans text-sm font-semibold text-white ${FOCUS}`}>
          Search
        </button>
      </form>
      <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Quick searches">
        {QUICK_SEARCHES.map((term) => (
          <li key={term} className="shrink-0">
            <button type="button" onClick={() => go(term)} className={`tap-target min-h-[36px] rounded-full bg-white/70 px-3.5 font-sans text-sm font-medium text-blue-950 transition duration-fast hover:bg-white active:scale-95 ${FOCUS}`}>
              {term}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function fetchTop() {
  const profile = await resolveProfileWithConditions();
  return getTopDosAndDonts(profile, 'consume');
}

function TopChoices({ hasConditions }) {
  const navigate = useNavigate();
  const { status, data } = useAsyncData(fetchTop, [], { requiresProfile: true });
  const items = data?.items?.slice(0, 4) ?? [];

  const fallback = (
    <Link to={hasConditions ? '/app/suggestions' : '/app/profile'} className={`${CARD} bg-lavender-100`}>
      <span className="min-w-0 flex-1 font-sans text-sm font-semibold">
        {hasConditions ? 'See the foods that help your conditions most' : 'Create your health profile to see your top foods'}
      </span>
      <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
    </Link>
  );

  let body = fallback;
  if (status === 'loading') {
    body = (
      <div className="flex flex-col gap-2.5" aria-busy="true" aria-label="Loading your top choices">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-[88px] animate-pulse rounded-sm border border-sand-200 bg-white" />)}
      </div>
    );
  } else if (items.length) {
    body = (
      <div className="flex flex-col gap-2.5">
        {items.map((food) => (
          <RankedRow key={food.id} food={food} thumbnail onSelect={(f) => navigate(`/app/search?q=${encodeURIComponent(f.name)}`)} />
        ))}
      </div>
    );
  }

  return (
    <Section title="Your top choices" action={<Link to="/app/suggestions" className={SEE_ALL}>See all<ChevronRight size={16} aria-hidden="true" /></Link>}>
      {body}
    </Section>
  );
}

function TodayMeals({ profile }) {
  const [plan, setPlanState] = useState(getPlan);
  useEffect(() => subscribePlan(setPlanState), []);
  const hasProfile = profile?.conditions?.length > 0;
  useEffect(() => { if (hasProfile) ensurePlanForWeek(profile); }, [profile, hasProfile]);

  const day = todayKey();
  const slots = plan?.days?.[day]?.slots;
  const rows = PLAN_SLOTS.map((slot) => ({ slot, first: slots?.[slot.key]?.[0] })).filter((r) => r.first);

  if (!hasProfile || !rows.length) {
    const [to, text] = hasProfile
      ? ['/app/favorites', 'Set your preferences to build your week']
      : ['/app/profile', 'Create your health profile to get meal suggestions'];
    return (
      <Section title="Today’s meals">
        <Link to={to} className={`${CARD} bg-forest-100`}>
          <span className="min-w-0 flex-1 font-sans text-sm font-semibold">{text}</span>
          <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
        </Link>
      </Section>
    );
  }

  return (
    <Section title="Today’s meals" action={<Link to={`/app/plan?day=${day}`} className={SEE_ALL}>Open plan<ChevronRight size={16} aria-hidden="true" /></Link>}>
      <Link to={`/app/plan?day=${day}`} className={`${CARD} bg-forest-100`}>
        <dl className="flex min-w-0 flex-1 flex-col divide-y divide-blue-950/10 font-sans text-sm">
          {rows.map(({ slot, first }) => (
            <div key={slot.key} className="flex items-baseline gap-3 py-2 first:pt-0 last:pb-0">
              <dt className="w-20 shrink-0 font-label text-xs uppercase tracking-widest text-blue-950/70">{slot.label}</dt>
              <dd className="min-w-0 break-words font-semibold">{first.name}</dd>
            </div>
          ))}
        </dl>
        <ChevronRight size={18} className="shrink-0 text-blue-950/50" aria-hidden="true" />
      </Link>
    </Section>
  );
}

export default function HomeV2Screen() {
  const reduce = useReducedMotion();
  const [profile, setProfile] = useState(() => storage.get('profile', null));
  const [names, setNames] = useState([]);
  const firstName = typeof profile?.firstName === 'string' ? profile.firstName.trim() : '';
  const conditions = profile?.conditions;
  const hasConditions = conditions?.length > 0;

  useEffect(() => storage.onWrite((key) => {
    if (key === 'profile') setProfile(storage.get('profile', null));
  }), []);

  useEffect(() => {
    let alive = true;
    if (!conditions?.length) { setNames([]); return undefined; }
    getConditionNames(conditions).then((n) => { if (alive) setNames(n); }).catch(() => { if (alive) setNames([]); });
    return () => { alive = false; };
  }, [conditions]);

  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const enter = (i) => ({
    initial: reduce ? false : { opacity: 0 },
    animate: { opacity: 1 },
    transition: { duration: dur.base, ease: ease.out, delay: staggerDelay(i) },
  });

  return (
    <div className="-mb-[min(7rem,30vw)] flex min-h-dvh flex-col overflow-x-clip bg-forest-300">
      <PageHeader label={today} title={firstName ? `Hey, ${firstName}` : 'Hey there'} description="Here’s what’s good for you today." className="pb-5">
        {names.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Your conditions">
            {names.map((n) => <li key={n}><ConditionTag condition={n} solid /></li>)}
          </ul>
        )}
        <div className="mt-4"><SearchBox /></div>
      </PageHeader>

      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-7 rounded-t-[2.25rem] bg-paper-100 px-5 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] pt-6 md:max-w-3xl">
        <motion.div className="flex flex-col gap-7" {...enter(0)}>
          <TopChoices hasConditions={hasConditions} />
          <TodayMeals profile={profile} />
        </motion.div>

        <Section title="Everything in one place">
          <nav aria-label="Explore Personal Remedies" className="grid gap-3 sm:grid-cols-3">
            {FEATURES.map(({ to, title, body, art, tile }, i) => (
              <motion.div key={to} {...enter(i + 1)}>
                <Link to={to} className={`group relative flex min-h-[132px] items-center gap-3 overflow-hidden rounded-2xl p-4 pr-3 text-blue-950 shadow-xs transition duration-fast active:scale-[0.99] sm:min-h-[220px] sm:flex-col-reverse sm:items-start sm:justify-between ${tile} ${FOCUS}`}>
                  <span className="min-w-0 flex-1 sm:flex-none">
                    <span className="block font-display text-lg font-semibold leading-tight">{title}</span>
                    <span className="mt-1 block font-sans text-sm text-blue-950/80">{body}</span>
                    <span className="mt-2 inline-flex items-center gap-1 font-sans text-sm font-semibold">Open<ArrowRight size={14} aria-hidden="true" /></span>
                  </span>
                  <img src={art} alt="" aria-hidden="true" className="h-28 w-28 shrink-0 object-contain sm:h-24 sm:w-24 sm:self-end" loading="lazy" />
                </Link>
              </motion.div>
            ))}
          </nav>
        </Section>

        <nav className="flex flex-wrap justify-center gap-2" aria-label="About the app">
          <Link to="/app/how-to-use" className={PILL}><HelpCircle size={14} aria-hidden="true" />How to use</Link>
          <Link to="/app/profile/important-notes" className={PILL}><Info size={14} aria-hidden="true" />Important Notes</Link>
        </nav>
      </div>
    </div>
  );
}
