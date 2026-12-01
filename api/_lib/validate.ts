import { HttpError } from './http.js'
import { PORTFOLIO_LIMIT, TELEGRAM_RE, isCity, isPhone, normalizePhone, type City } from '../../shared/rules.js'

/** Required, trimmed string no longer than `max`. */
export const text = (v: unknown, field: string, max = 60) => {
  if (typeof v !== 'string' || !v.trim()) throw new HttpError(400, `Заполните поле «${field}».`)
  if (v.trim().length > max) throw new HttpError(400, `Поле «${field}» длиннее ${max} символов.`)
  return v.trim()
}

/** Optional trimmed string: empty means null. */
const optionalText = (v: unknown, field: string, max: number) =>
  v == null || (typeof v === 'string' && !v.trim()) ? null : text(v, field, max)

/** 0–5 unique skills of up to 40 characters. */
export const skills = (v: unknown, field: string) => {
  if (v == null) return []
  if (!Array.isArray(v) || v.length > 5) throw new HttpError(400, `«${field}»: не больше 5 навыков.`)
  return [...new Set(v.map((s) => text(s, field, 40)))]
}

export type Contacts = {
  telegram: string | null // lowercase, without "@"
  whatsapp: string | null // digits, 7xxxxxxxxxx
}

/** Telegram and WhatsApp are each optional, but at least one is needed to arrange a lesson. */
export function parseContacts(b: Record<string, unknown>): Contacts {
  const tg = optionalText(b.telegram, 'Telegram', 33)
  if (tg && !TELEGRAM_RE.test(tg)) throw new HttpError(400, 'Ник в Telegram: латиница, цифры и _, от 5 символов.')
  const wa = optionalText(b.whatsapp, 'WhatsApp', 20)
  if (wa && !isPhone(wa)) throw new HttpError(400, 'Номер WhatsApp — например, +7 701 123 45 67.')
  if (!tg && !wa) throw new HttpError(400, 'Укажите Telegram или WhatsApp, чтобы с вами могли договориться.')
  return {
    telegram: tg ? tg.replace(/^@/, '').toLowerCase() : null,
    whatsapp: wa ? normalizePhone(wa) : null,
  }
}

/** Step 1, the account: a first name, a city and one contact. Skills come along if typed on the landing page. */
export type Account = Contacts & { firstName: string; city: City; teach: string[]; learn: string[] }

export function parseAccount(b: Record<string, unknown>): Account {
  if (!isCity(b.city)) throw new HttpError(400, 'Выберите город из списка.')
  return {
    firstName: text(b.firstName, 'Имя'),
    city: b.city,
    ...parseContacts(b),
    teach: skills(b.teach, 'Научу'),
    learn: skills(b.learn, 'Хочу научиться'),
  }
}

export type Profile = Account & {
  lastName: string
  age: number
  university: string
  about: string | null
}

/** Step 2, the profile: everything the pilot needs before a first request. Skills may still be empty. */
export function parseProfile(b: Record<string, unknown>): Profile {
  const age = Number(b.age)
  if (!Number.isInteger(age) || age < 14 || age > 35) throw new HttpError(400, 'Возраст — от 14 до 35 лет.')
  if (age < 18 && b.parentConsent !== true) throw new HttpError(400, 'До 18 лет нужно согласие родителей.')

  return {
    ...parseAccount(b),
    lastName: text(b.lastName, 'Фамилия'),
    age,
    university: text(b.university, 'Вуз или школа', 120),
    about: typeof b.about === 'string' && b.about.trim() ? b.about.trim().slice(0, 160) : null,
  }
}

export type Case = { title: string; text: string; url?: string }

/** Portfolio cases: up to PORTFOLIO_LIMIT items with a title, a description and an optional https link. */
export function parsePortfolio(v: unknown): Case[] {
  if (!Array.isArray(v) || v.length > PORTFOLIO_LIMIT) throw new HttpError(400, `Портфолио: не больше ${PORTFOLIO_LIMIT} кейсов.`)
  return v.map((item) => {
    const o = (item ?? {}) as Record<string, unknown>
    const url = optionalText(o.url, 'Ссылка', 300)
    if (url && !/^https:\/\/[^\s]+$/.test(url)) throw new HttpError(400, 'Ссылка в портфолио должна начинаться с https://')
    return { title: text(o.title, 'Название кейса', 80), text: text(o.text, 'Что получилось', 400), ...(url ? { url } : {}) }
  })
}
