import { randomBytes } from 'node:crypto'
import { iso } from './_lib/db.js'
import { HttpError, adminLogins, hashPassword, json, logEvent, readJson, requireAdmin, route } from './_lib/http.js'
import { ACTIVE, LESSON_PRICE, MAX_BALANCE, PREMIUM_MAX_DAYS, isPremiumActive, premiumCoinsFor } from '../shared/rules.js'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const person = (prefix: string, r: Record<string, any>) => ({
  id: r[`${prefix}_id`],
  login: r[`${prefix}_login`],
  name: r[`${prefix}_first`] ? [r[`${prefix}_first`], r[`${prefix}_last`]].filter(Boolean).join(' ') : undefined,
  telegram: r[`${prefix}_tg`],
  whatsapp: r[`${prefix}_wa`],
})

/** Everything the admin page shows: totals, the confirmation queue, the audit log and users. */
export const GET = route(async (req, q) => {
  await requireAdmin(q, req)

  const [stats] = await q(
    `SELECT (SELECT count(*) FROM users) AS users,
            (SELECT count(*) FROM exchanges WHERE status = 'done') AS done,
            (SELECT count(*) FROM exchanges WHERE status = ANY($1)) AS active,
            (SELECT count(*) FROM exchanges WHERE status = 'disputed') AS disputed,
            (SELECT count(*) FROM exchanges WHERE status = 'confirming') AS confirming,
            (SELECT count(*) FROM events WHERE at > now() - interval '24 hours') AS events_24h`,
    [ACTIVE],
  )

  const queue = await q(
    `SELECT e.id, e.status, e.skill, e.date, e.updated_at,
            l.id AS l_id, l.login AS l_login, l.first_name AS l_first, l.last_name AS l_last, l.telegram AS l_tg, l.whatsapp AS l_wa,
            t.id AS t_id, t.login AS t_login, t.first_name AS t_first, t.last_name AS t_last, t.telegram AS t_tg, t.whatsapp AS t_wa,
            r.id AS r_id, r.rating, r.text, r.photo IS NOT NULL AS has_photo
     FROM exchanges e
     JOIN users l ON l.id = e.learner_id
     JOIN users t ON t.id = e.teacher_id
     LEFT JOIN reviews r ON r.exchange_id = e.id
     WHERE e.status IN ('disputed', 'confirming')
     ORDER BY e.status = 'disputed' DESC, e.updated_at ASC`,
  )

  const events = await q(
    `SELECT ev.id, ev.at, ev.type, ev.details, ev.exchange_id, ex.skill,
            a.id AS a_id, a.login AS a_login, a.first_name AS a_first, a.last_name AS a_last,
            tg.id AS g_id, tg.login AS g_login, tg.first_name AS g_first, tg.last_name AS g_last
     FROM events ev
     LEFT JOIN users a ON a.id = ev.actor_id
     LEFT JOIN users tg ON tg.id = ev.target_id
     LEFT JOIN exchanges ex ON ex.id = ev.exchange_id
     ORDER BY ev.at DESC, ev.id DESC
     LIMIT 500`,
  )

  const users = await q(
    `SELECT u.id, u.login, u.first_name, u.last_name, u.age, u.city, u.university, u.telegram, u.whatsapp, u.created_at, u.locked_until, u.granted, u.premium_until,
            count(e.id) FILTER (WHERE e.status = 'done' AND e.teacher_id = u.id) AS taught,
            count(e.id) FILTER (WHERE e.status = 'done' AND e.learner_id = u.id) AS learned,
            count(e.id) FILTER (WHERE e.learner_id = u.id AND e.status = ANY($1)) AS reserved
     FROM users u
     LEFT JOIN exchanges e ON e.learner_id = u.id OR e.teacher_id = u.id
     GROUP BY u.id
     ORDER BY u.created_at DESC`,
    [ACTIVE],
  )

  const admins = adminLogins()
  return json({
    stats: Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, Number(v)])),
    queue: queue.map((r) => ({
      id: r.id,
      status: r.status,
      skill: r.skill ?? undefined,
      date: iso(r.date),
      updatedAt: iso(r.updated_at),
      learner: person('l', r),
      teacher: person('t', r),
      review: r.r_id ? { id: r.r_id, rating: r.rating, text: r.text, hasPhoto: r.has_photo } : undefined,
    })),
    events: events.map((r) => ({
      id: String(r.id),
      at: iso(r.at),
      type: r.type,
      details: r.details ?? undefined,
      exchangeId: r.exchange_id ?? undefined,
      skill: r.skill ?? undefined,
      actor: r.a_id ? person('a', r) : undefined,
      target: r.g_id ? person('g', r) : undefined,
    })),
    users: users.map((u) => {
      const taught = Number(u.taught)
      const learned = Number(u.learned)
      return {
        id: u.id,
        login: u.login,
        admin: admins.includes(u.login),
        name: [u.first_name, u.last_name].filter(Boolean).join(' '),
        age: u.age ?? undefined,
        city: u.city,
        university: u.university ?? undefined,
        telegram: u.telegram ?? undefined,
        whatsapp: u.whatsapp ?? undefined,
        premiumUntil: isPremiumActive(u.premium_until) ? iso(u.premium_until) : undefined,
        createdAt: iso(u.created_at),
        locked: Boolean(u.locked_until && new Date(u.locked_until) > new Date()),
        taught,
        learned,
        balance: Number(u.granted) + LESSON_PRICE * (taught - learned),
        reserved: LESSON_PRICE * Number(u.reserved),
      }
    }),
  })
})

type Body = { action?: unknown; id?: unknown; ids?: unknown; decision?: unknown; note?: unknown; balance?: unknown; days?: unknown }

export const POST = route(async (req, q) => {
  const adminId = await requireAdmin(q, req)
  const b = await readJson<Body>(req)
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 300) || undefined : undefined

  /** Removes the accounts made by scripts/seed-demo.mjs, with their lessons and reviews. */
  if (b.action === 'purge_demo') {
    const removed = await q(`DELETE FROM users WHERE login LIKE 'demo\\_%' RETURNING id`)
    await logEvent(q, { type: 'admin_purge_demo', actorId: adminId, details: { removed: removed.length } })
    return json({ ok: true, removed: removed.length })
  }

  /**
   * Deletes accounts together with their ad, exchanges and reviews. Can't be undone.
   * Admin accounts (ADMIN_LOGINS) are never deleted, so the admin can't lock themselves out.
   */
  if (b.action === 'delete_users') {
    if (!Array.isArray(b.ids) || b.ids.length < 1 || b.ids.length > 1000 || !b.ids.every((id) => typeof id === 'string' && UUID_RE.test(id))) {
      throw new HttpError(400, 'Некорректный список пользователей')
    }
    const removed = await q(
      `DELETE FROM users WHERE id = ANY($1::uuid[]) AND NOT (login = ANY($2::text[])) RETURNING login`,
      [b.ids, adminLogins()],
    )
    // The accounts are gone, so the log keeps their logins rather than ids.
    await logEvent(q, { type: 'admin_delete_users', actorId: adminId, details: { logins: removed.map((r) => r.login), note } })
    return json({ ok: true, removed: removed.length, skipped: b.ids.length - removed.length })
  }

  if (typeof b.id !== 'string' || !UUID_RE.test(b.id)) throw new HttpError(400, 'Некорректный запрос')
  switch (b.action) {
    /** Settle a disputed or stuck lesson: "done" moves coins and publishes the review, "failed" cancels it. */
    case 'resolve': {
      if (b.decision !== 'done' && b.decision !== 'failed') throw new HttpError(400, 'Решение: done или failed')
      const [before] = await q(`SELECT status FROM exchanges WHERE id = $1`, [b.id])
      const [ex] = await q(
        `UPDATE exchanges SET status = $1, updated_at = now()
         WHERE id = $2 AND status IN ('disputed', 'confirming')
         RETURNING id, learner_id, teacher_id`,
        [b.decision, b.id],
      )
      if (!ex) throw new HttpError(409, 'Этот обмен уже решён. Обновите страницу.')
      await logEvent(q, {
        type: 'admin_resolve', actorId: adminId, exchangeId: ex.id, targetId: ex.teacher_id,
        details: { decision: b.decision, from: before?.status, note },
      })
      return json({ ok: true })
    }
    /** Password recovery by hand: a one-time temporary password the admin passes on to the user. */
    case 'reset_password': {
      const password = randomBytes(9).toString('base64url')
      const [user] = await q(
        `UPDATE users SET password_hash = $1, failed_logins = 0, locked_until = NULL WHERE id = $2 RETURNING id, login`,
        [await hashPassword(password), b.id],
      )
      if (!user) throw new HttpError(404, 'Пользователь не найден')
      await q(`DELETE FROM sessions WHERE user_id = $1`, [user.id])
      await logEvent(q, { type: 'admin_reset_password', actorId: adminId, targetId: user.id, details: { note } })
      return json({ ok: true, login: user.login, password })
    }
    /**
     * Sets a user's balance by hand. Lessons keep moving coins as usual afterwards:
     * what's stored is the part of the balance that didn't come from lessons.
     */
    case 'set_balance': {
      const balance = b.balance
      if (typeof balance !== 'number' || !Number.isInteger(balance) || balance < 0 || balance > MAX_BALANCE) {
        throw new HttpError(400, `Баланс: целое число от 0 до ${MAX_BALANCE}`)
      }
      const [user] = await q(
        `WITH lessons AS (
           SELECT count(*) FILTER (WHERE teacher_id = $2) - count(*) FILTER (WHERE learner_id = $2) AS net
           FROM exchanges WHERE status = 'done' AND (teacher_id = $2 OR learner_id = $2)
         ), before AS (SELECT granted FROM users WHERE id = $2)
         UPDATE users SET granted = $1 - $3 * (SELECT net FROM lessons)
         WHERE id = $2
         RETURNING (SELECT granted FROM before) + $3 * (SELECT net FROM lessons) AS old_balance`,
        [balance, b.id, LESSON_PRICE],
      )
      if (!user) throw new HttpError(404, 'Пользователь не найден')
      const oldBalance = Number(user.old_balance)
      await logEvent(q, { type: 'admin_set_balance', actorId: adminId, targetId: b.id, details: { balanceFrom: oldBalance, balanceTo: balance, note } })
      return json({ ok: true, balance })
    }
    /**
     * Premium is paid by hand through WhatsApp; after the payment the admin adds days here.
     * An active subscription is extended; days: 0 switches Premium off right away.
     */
    case 'premium': {
      const days = b.days
      if (typeof days !== 'number' || !Number.isInteger(days) || days < 0 || days > PREMIUM_MAX_DAYS) {
        throw new HttpError(400, `Дней Premium: целое число от 0 до ${PREMIUM_MAX_DAYS}`)
      }
      // Each paid month also credits PREMIUM_MONTHLY_COINS to the balance (stored in `granted`).
      const coins = premiumCoinsFor(days)
      const [user] = await q(
        days === 0
          ? `UPDATE users SET premium_until = NULL WHERE id = $1 RETURNING premium_until`
          : `UPDATE users SET premium_until = GREATEST(COALESCE(premium_until, now()), now()) + make_interval(days => $2),
                              granted = granted + $3
             WHERE id = $1 RETURNING premium_until`,
        days === 0 ? [b.id] : [b.id, days, coins],
      )
      if (!user) throw new HttpError(404, 'Пользователь не найден')
      await logEvent(q, { type: 'admin_premium', actorId: adminId, targetId: b.id, details: { days, coins, until: iso(user.premium_until), note } })
      return json({ ok: true, premiumUntil: iso(user.premium_until), coins })
    }
    default:
      throw new HttpError(400, 'Неизвестное действие')
  }
})
