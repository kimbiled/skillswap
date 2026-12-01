import { HttpError, clientIp, createSession, hashPassword, json, logEvent, readJson, requireUser, route, verifyPassword } from './_lib/http.js'
import { parsePortfolio, parseProfile, type Profile } from './_lib/validate.js'
import { ADMITTED_SQL } from './_lib/db.js'
import { PASSWORD_MIN, isPremiumActive, mentorPath } from '../shared/rules.js'

const COLUMNS: Record<keyof Profile, string> = {
  firstName: 'first_name',
  lastName: 'last_name',
  age: 'age',
  city: 'city',
  university: 'university',
  telegram: 'telegram',
  whatsapp: 'whatsapp',
  teach: 'teach',
  learn: 'learn',
  about: 'about',
}

/**
 * Edit your own profile, publish or take down the ad, change your password,
 * activate Premium days earned on the mentor path, or edit the portfolio. The login itself can't be changed.
 */
export const POST = route(async (req, q) => {
  const me = await requireUser(q, req)
  const b = await readJson<Record<string, unknown>>(req)

  if (b.action === 'update') {
    const p = parseProfile(b)
    const [before] = await q(`SELECT ${Object.values(COLUMNS).join(', ')} FROM users WHERE id = $1`, [me])
    const rows = await q(
      `UPDATE users SET first_name = $2, last_name = $3, age = $4, university = $5, telegram = $6, whatsapp = $7,
                        teach = $8, learn = $9, about = $10, city = $11
       WHERE id = $1 AND ($6::text IS NULL OR NOT EXISTS (SELECT 1 FROM users WHERE telegram = $6 AND id <> $1))
       RETURNING id`,
      [me, p.firstName, p.lastName, p.age, p.university, p.telegram, p.whatsapp, p.teach, p.learn, p.about, p.city],
    )
    if (!rows[0]) throw new HttpError(409, 'Этот Telegram уже указан у другого участника.')

    const changed = (Object.keys(COLUMNS) as (keyof Profile)[]).filter(
      (k) => JSON.stringify(before?.[COLUMNS[k]] ?? null) !== JSON.stringify(p[k]),
    )
    if (changed.length) await logEvent(q, { type: 'profile_update', actorId: me, details: { changed } })
    return json({ ok: true })
  }

  if (b.action === 'hide') {
    const rows = await q(`UPDATE users SET ad_hidden = true WHERE id = $1 AND NOT ad_hidden RETURNING id`, [me])
    if (rows[0]) await logEvent(q, { type: 'ad_hide', actorId: me })
    return json({ ok: true })
  }

  // Publishing is its own step: the profile must be complete and list at least one skill to teach.
  if (b.action === 'show') {
    const rows = await q(
      `UPDATE users SET ad_hidden = false, listed_at = now()
       WHERE id = $1 AND ad_hidden AND ${ADMITTED_SQL} AND cardinality(teach) > 0
       RETURNING id`,
      [me],
    )
    if (rows[0]) {
      await logEvent(q, { type: 'ad_show', actorId: me })
      return json({ ok: true })
    }
    const [u] = await q(`SELECT ad_hidden, ${ADMITTED_SQL} AS admitted, cardinality(teach) AS teach FROM users WHERE id = $1`, [me])
    if (u && !u.ad_hidden) return json({ ok: true })
    if (!u?.admitted) throw new HttpError(400, 'Сначала заполните профиль: фамилию, возраст и вуз.')
    throw new HttpError(400, 'Добавьте в профиль хотя бы один навык, которому научите.')
  }

  if (b.action === 'password') {
    const { current, next } = b
    if (typeof current !== 'string' || typeof next !== 'string') throw new HttpError(400, 'Некорректный запрос')
    if (next.length < PASSWORD_MIN || next.length > 200) throw new HttpError(400, `Новый пароль — от ${PASSWORD_MIN} символов.`)
    const [user] = await q(`SELECT password_hash FROM users WHERE id = $1`, [me])
    if (!user || !(await verifyPassword(current, user.password_hash))) throw new HttpError(400, 'Текущий пароль указан неверно.')
    await q(`UPDATE users SET password_hash = $2, failed_logins = 0, locked_until = NULL WHERE id = $1`, [me, await hashPassword(next)])
    // Sign out every other device, then give this one a fresh session.
    await q(`DELETE FROM sessions WHERE user_id = $1`, [me])
    await logEvent(q, { type: 'password_change', actorId: me, details: { ip: clientIp(req) } })
    return json({ ok: true }, 200, { 'Set-Cookie': await createSession(q, me) })
  }

  // Premium days from mentor levels are activated when the user wants; an active subscription is extended.
  if (b.action === 'activate_reward') {
    const [u] = await q(
      `SELECT premium_reward_days,
              (SELECT count(*) FROM exchanges WHERE teacher_id = $1 AND status = 'done') AS taught
       FROM users WHERE id = $1`,
      [me],
    )
    const used = Number(u?.premium_reward_days ?? 0)
    const earned = mentorPath(Number(u?.taught ?? 0)).premiumDaysEarned
    const days = earned - used
    if (days <= 0) throw new HttpError(400, 'Новых дней Premium пока нет. Они открываются на уровнях «Проводник» и «Шебер».')
    // Guarded by the old value, so a double click can't activate the same days twice.
    const [row] = await q(
      `UPDATE users SET premium_until = GREATEST(COALESCE(premium_until, now()), now()) + make_interval(days => $2),
                        premium_reward_days = $3
       WHERE id = $1 AND premium_reward_days = $4
       RETURNING premium_until`,
      [me, days, earned, used],
    )
    if (!row) throw new HttpError(409, 'Награда уже активирована. Обновите страницу.')
    await logEvent(q, { type: 'premium_reward', actorId: me, details: { days } })
    return json({ ok: true, days })
  }

  // Portfolio editing: Premium gets every case, the "Навигатор" level gets one for free.
  if (b.action === 'portfolio') {
    const cases = parsePortfolio(b.portfolio)
    const [u] = await q(
      `SELECT premium_until, (SELECT count(*) FROM exchanges WHERE teacher_id = $1 AND status = 'done') AS taught
       FROM users WHERE id = $1`,
      [me],
    )
    const premium = isPremiumActive(u?.premium_until)
    const allowed = premium ? cases.length : mentorPath(Number(u?.taught ?? 0)).freeCase ? 1 : 0
    if (cases.length > allowed) {
      throw new HttpError(402, allowed ? 'Без Premium в портфолио помещается один кейс.' : 'Портфолио доступно с Premium или с уровня «Навигатор».')
    }
    await q(`UPDATE users SET portfolio = $2::jsonb WHERE id = $1`, [me, JSON.stringify(cases)])
    await logEvent(q, { type: 'portfolio_update', actorId: me, details: { cases: cases.length } })
    return json({ ok: true })
  }

  throw new HttpError(400, 'Неизвестное действие')
})
