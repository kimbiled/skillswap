// Business rules shared by the site (src/) and the API (api/), so both enforce the same numbers.

/** Launch pricing: every lesson costs the learner 10 SC and pays the teacher 10 SC. */
export const LESSON_PRICE = 10
/**
 * Given at registration so a newcomer can take a few lessons before teaching one.
 * Only new accounts get it; an admin can set anyone's balance by hand on the admin page.
 */
export const WELCOME_BONUS = 50
/** Upper bound for a balance an admin sets by hand, to catch a typo with extra zeros. */
export const MAX_BALANCE = 100_000

/**
 * opened     — contacts revealed, waiting for "связались" / "не вышло"
 * contacted  — they talked, no date yet (learner's coins are reserved from here)
 * scheduled  — date agreed
 * met        — they met, waiting for the learner's review
 * confirming — learner left a review, waiting for the ad owner to confirm
 * done       — owner confirmed: coins moved, review published
 * failed     — nothing came of it, reservation released
 * disputed   — owner says the lesson didn't happen; goes to moderation
 */
export type ExchangeStatus = 'opened' | 'contacted' | 'scheduled' | 'met' | 'confirming' | 'done' | 'failed' | 'disputed'
export const ACTIVE: ExchangeStatus[] = ['contacted', 'scheduled', 'met', 'confirming']

export const LOGIN_RE = /^[a-z0-9_.]{3,32}$/
export const TELEGRAM_RE = /^@?[A-Za-z0-9_]{5,32}$/
export const PASSWORD_MIN = 8

/** Keeps digits only and turns a local "8 701…" into "7701…", the form wa.me expects. */
export function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, '')
  return digits.length === 11 && digits.startsWith('8') ? `7${digits.slice(1)}` : digits
}
export const isPhone = (raw: string) => /^\d{10,15}$/.test(normalizePhone(raw))

/**
 * Cities a participant can pick at registration; the board filters by them.
 * Republic-level cities first, then regional centres A–Я, "Другой город" last.
 */
export const CITIES = [
  'Астана', 'Алматы', 'Шымкент',
  'Актау', 'Актобе', 'Атырау', 'Жезказган', 'Караганда', 'Кокшетау', 'Конаев', 'Костанай', 'Кызылорда',
  'Павлодар', 'Петропавловск', 'Семей', 'Талдыкорган', 'Тараз', 'Туркестан', 'Уральск', 'Усть-Каменогорск',
  'Другой город',
] as const
export const OTHER_CITY = 'Другой город' satisfies (typeof CITIES)[number]
export type City = (typeof CITIES)[number]
export const isCity = (v: unknown): v is City => typeof v === 'string' && (CITIES as readonly string[]).includes(v)

/** One lesson for 10 SC is 45 minutes, so both sides know what they agree to. */
export const LESSON_MINUTES = 45

/* ---------- Premium ---------- */

/** Monthly price shown on the site; paid by hand through WhatsApp, then an admin switches Premium on. */
export const PREMIUM_PRICE = 1990
/** Skill Coins a Premium subscriber gets for each paid month (credited when an admin adds 30 days). */
export const PREMIUM_MONTHLY_COINS = 100
export const PREMIUM_MONTH_DAYS = 30
/** Coins for a paid Premium period: 100 SC per full 30 days; reward days from levels give none. */
export const premiumCoinsFor = (days: number) => Math.floor(days / PREMIUM_MONTH_DAYS) * PREMIUM_MONTHLY_COINS
/** The most days an admin can add in one go (a year), to catch a typo with extra zeros. */
export const PREMIUM_MAX_DAYS = 366
/** Saved searches per Premium account. */
export const SAVED_SEARCH_LIMIT = 10
/** Portfolio cases: Premium shows up to this many, the "Навигатор" level shows the first one for free. */
export const PORTFOLIO_LIMIT = 5

export const isPremiumActive = (until: string | Date | null | undefined, now = Date.now()) =>
  until != null && new Date(until).getTime() > now

/* ---------- Mentor path ---------- */

/**
 * Levels for confirmed lessons taught. Only rewards the site actually gives are listed:
 * the level badge, a card frame, Premium days (activated by the user when they want) and
 * one free portfolio case. Coins are never minted for a level.
 */
export type MentorLevel = {
  lessons: number
  name: string
  reward: string
  premiumDays?: number
  frame?: 'bronze' | 'silver'
  freeCase?: boolean
}

export const MENTOR_LEVELS: MentorLevel[] = [
  { lessons: 1, name: 'Искра', reward: 'Значок первого занятия на объявлении' },
  { lessons: 5, name: 'В деле', reward: 'Бронзовая рамка объявления', frame: 'bronze' },
  { lessons: 10, name: 'Проводник', reward: '3 дня Premium', premiumDays: 3 },
  { lessons: 20, name: 'Навигатор', reward: 'Один кейс в портфолио без Premium', freeCase: true },
  { lessons: 30, name: 'Наставник', reward: 'Серебряная рамка объявления', frame: 'silver' },
  { lessons: 50, name: 'Шебер', reward: '7 дней Premium', premiumDays: 7 },
]

/** Current level (null before the first lesson), the next one, and what has been unlocked so far. */
export function mentorPath(taught: number) {
  const reached = MENTOR_LEVELS.filter((l) => taught >= l.lessons)
  return {
    level: reached.at(-1) ?? null,
    next: MENTOR_LEVELS.find((l) => taught < l.lessons) ?? null,
    frame: [...reached].reverse().find((l) => l.frame)?.frame ?? null,
    freeCase: reached.some((l) => l.freeCase),
    premiumDaysEarned: reached.reduce((s, l) => s + (l.premiumDays ?? 0), 0),
  }
}

/** How many portfolio cases other people see: all with Premium, one from "Навигатор", none otherwise. */
export const visibleCases = (taught: number, premium: boolean) =>
  premium ? PORTFOLIO_LIMIT : mentorPath(taught).freeCase ? 1 : 0

/* ---------- Search ---------- */

/** "learn": I want to learn X, so search what people teach. "teach": I look for students, so search what people want. */
export type SearchMode = 'learn' | 'teach'
export const isSearchMode = (v: unknown): v is SearchMode => v === 'learn' || v === 'teach'
