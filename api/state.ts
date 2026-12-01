import { LISTED_SQL, iso } from './_lib/db.js'
import { isAdmin, json, route, sessionUserId } from './_lib/http.js'
import { isPremiumActive, visibleCases } from '../shared/rules.js'

/**
 * Everything the site needs in one response: ads, the viewer's exchanges and reviews.
 * Contacts are only included for the viewer and for people they share an exchange with.
 */
export const GET = route(async (req, q) => {
  const me = await sessionUserId(q, req)

  const users = await q(
    `SELECT id, login, first_name, last_name, age, city, university, telegram, whatsapp, teach, learn, about, ad_hidden, granted,
            created_at, listed_at, premium_until, premium_reward_days, portfolio, ${LISTED_SQL} AS listed,
            (SELECT count(*) FROM exchanges e WHERE e.teacher_id = users.id AND e.status = 'done') AS taught
     FROM users ORDER BY created_at DESC LIMIT 1000`,
  )
  // Confirmed lessons per teacher and skill: "12 занятий, из них 8 по Figma".
  const skillRows = await q(
    `SELECT teacher_id, skill, count(*) AS n FROM exchanges WHERE status = 'done' AND skill IS NOT NULL GROUP BY teacher_id, skill`,
  )
  const taughtSkills = new Map<string, Record<string, number>>()
  for (const r of skillRows) {
    const m = taughtSkills.get(r.teacher_id) ?? {}
    m[r.skill] = Number(r.n)
    taughtSkills.set(r.teacher_id, m)
  }

  const exchanges = me
    ? await q(`SELECT * FROM exchanges WHERE learner_id = $1 OR teacher_id = $1`, [me])
    : []
  const counterparts = new Set(exchanges.flatMap((e) => [e.learner_id, e.teacher_id]))

  const reviews = await q(
    `SELECT r.id, r.exchange_id, r.author_id, r.target_id, r.rating, r.text, r.photo IS NOT NULL AS has_photo,
            r.created_at, e.status = 'done' AS published
     FROM reviews r JOIN exchanges e ON e.id = r.exchange_id
     WHERE e.status = 'done' OR e.learner_id = $1 OR e.teacher_id = $1`,
    [me],
  )

  const searches = me
    ? await q(`SELECT id, query, mode, city, seen_at, created_at FROM saved_searches WHERE user_id = $1 ORDER BY created_at`, [me])
    : []

  return json({
    currentUserId: me,
    isAdmin: await isAdmin(q, me),
    users: users.map((u) => {
      const isMe = u.id === me
      const reveal = isMe || counterparts.has(u.id)
      const taught = Number(u.taught)
      const premium = isPremiumActive(u.premium_until)
      const portfolio = Array.isArray(u.portfolio) ? u.portfolio : []
      return {
        id: u.id,
        login: isMe ? u.login : undefined,
        firstName: u.first_name,
        lastName: isMe ? (u.last_name ?? '') : (u.last_name ?? '').charAt(0),
        age: u.age ?? undefined,
        city: u.city,
        university: u.university ?? undefined,
        teach: u.teach,
        learn: u.learn,
        about: u.about ?? undefined,
        hidden: u.ad_hidden || undefined,
        listed: Boolean(u.listed),
        granted: isMe ? Number(u.granted) : undefined,
        telegram: reveal ? (u.telegram ?? undefined) : undefined,
        whatsapp: reveal ? (u.whatsapp ?? undefined) : undefined,
        createdAt: iso(u.created_at),
        listedAt: iso(u.listed_at ?? u.created_at),
        taught,
        taughtSkills: taughtSkills.get(u.id) ?? {},
        premium,
        premiumUntil: isMe ? iso(u.premium_until) : undefined,
        premiumRewardDays: isMe ? Number(u.premium_reward_days) : undefined,
        // Others only see the cases the owner's plan or level allows; the owner sees everything they saved.
        portfolio: isMe ? portfolio : portfolio.slice(0, visibleCases(taught, premium)),
      }
    }),
    exchanges: exchanges.map((e) => ({
      id: e.id,
      learnerId: e.learner_id,
      teacherId: e.teacher_id,
      status: e.status,
      skill: e.skill ?? undefined,
      date: iso(e.date),
      createdAt: iso(e.created_at),
      updatedAt: iso(e.updated_at),
    })),
    reviews: reviews.map((r) => ({
      id: r.id,
      exchangeId: r.exchange_id,
      authorId: r.author_id,
      targetId: r.target_id,
      rating: r.rating,
      text: r.text,
      hasPhoto: r.has_photo,
      published: r.published,
      createdAt: iso(r.created_at),
    })),
    searches: searches.map((s) => ({
      id: s.id,
      query: s.query,
      mode: s.mode,
      city: s.city ?? undefined,
      seenAt: iso(s.seen_at),
      createdAt: iso(s.created_at),
    })),
  })
})
