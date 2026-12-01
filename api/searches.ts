import { HttpError, json, logEvent, readJson, requireUser, route } from './_lib/http.js'
import { text } from './_lib/validate.js'
import { SAVED_SEARCH_LIMIT, isCity, isPremiumActive, isSearchMode } from '../shared/rules.js'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Saved searches (Premium): the board shows how many new ads match each one since the last visit.
 * "demand" is for everyone: an empty search leaves a request the team sees in the admin log.
 */
export const POST = route(async (req, q) => {
  const me = await requireUser(q, req)
  const b = await readJson<Record<string, unknown>>(req)

  if (b.action === 'demand') {
    const query = text(b.query, 'Навык', 60)
    const note = typeof b.note === 'string' ? b.note.trim().slice(0, 200) || undefined : undefined
    await logEvent(q, { type: 'demand', actorId: me, details: { query, note } })
    return json({ ok: true })
  }

  if (b.action === 'add') {
    const [u] = await q(`SELECT premium_until FROM users WHERE id = $1`, [me])
    if (!isPremiumActive(u?.premium_until)) throw new HttpError(402, 'Сохранённые подборки доступны с Premium.')
    const query = text(b.query, 'Навык', 60)
    if (!isSearchMode(b.mode)) throw new HttpError(400, 'Некорректный режим поиска')
    const city = b.city == null ? null : isCity(b.city) ? b.city : null
    // The limit is checked in the same statement, so two quick clicks can't go over it.
    const rows = await q(
      `INSERT INTO saved_searches (user_id, query, mode, city)
       SELECT $1::uuid, $2::text, $3::text, $4::text
       WHERE (SELECT count(*) FROM saved_searches WHERE user_id = $1) < $5::int
         AND NOT EXISTS (SELECT 1 FROM saved_searches WHERE user_id = $1 AND lower(query) = lower($2) AND mode = $3 AND city IS NOT DISTINCT FROM $4)
       RETURNING id`,
      [me, query, b.mode, city, SAVED_SEARCH_LIMIT],
    )
    if (!rows[0]) throw new HttpError(409, `Такая подборка уже есть, или их уже ${SAVED_SEARCH_LIMIT} — удалите ненужную.`)
    await logEvent(q, { type: 'search_save', actorId: me, details: { query, mode: b.mode, city } })
    return json({ ok: true })
  }

  if (typeof b.id !== 'string' || !UUID_RE.test(b.id)) throw new HttpError(400, 'Некорректный запрос')

  if (b.action === 'seen') {
    await q(`UPDATE saved_searches SET seen_at = now() WHERE id = $1 AND user_id = $2`, [b.id, me])
    return json({ ok: true })
  }

  if (b.action === 'delete') {
    await q(`DELETE FROM saved_searches WHERE id = $1 AND user_id = $2`, [b.id, me])
    return json({ ok: true })
  }

  throw new HttpError(400, 'Неизвестное действие')
})
