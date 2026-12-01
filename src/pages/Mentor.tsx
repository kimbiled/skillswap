import { Button, Empty, Rate, Spin } from 'antd'
import dayjs from 'dayjs'
import { Link, useNavigate, useParams } from 'react-router'
import { Pin, vars } from '../components/Paper'
import { LevelTag, bio, formatRating, lessons } from '../components/AdCard'
import { currentUser, hasPremium, levelOf, photoUrl, ratingOf, reviewsFor, shortName, useDB, userById, OTHER_CITY } from '../lib/store'

/**
 * A mentor's public page: level, confirmed lessons per skill, reviews — open to everyone.
 * Portfolio cases show as the owner's plan allows (Premium: all, "Навигатор": one).
 * With Premium the owner can print it to PDF for a résumé.
 */
export default function MentorPage() {
  const { id = '' } = useParams()
  const db = useDB()
  const navigate = useNavigate()
  const me = currentUser(db)

  if (!db.loaded) return <div className="grid min-h-[50vh] place-items-center"><Spin size="large" /></div>
  const user = userById(db, id)
  if (!user) {
    return (
      <div className="section-y container-page">
        <Empty description="Такой страницы нет">
          <Button type="primary" onClick={() => navigate('/board')}>К доске</Button>
        </Empty>
      </div>
    )
  }

  const isMe = me?.id === user.id
  const { level, next } = levelOf(user)
  const reviews = reviewsFor(db, user.id).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const skills = Object.entries(user.taughtSkills).sort((a, b) => b[1] - a[1])
  const premium = hasPremium(user)

  return (
    <section className="section-y bg-wall pt-[clamp(40px,6vw,72px)]" aria-labelledby="mentor-title">
      <div className="container-page max-w-[880px]">
        <div className="no-print mb-6 flex flex-wrap gap-3">
          <Button onClick={() => navigate(-1)}>Назад</Button>
          {isMe && premium && <Button type="primary" onClick={() => window.print()}>Сохранить в PDF для резюме</Button>}
          {isMe && !premium && (
            <p className="self-center text-sm text-ink-3">
              Сохранить страницу в PDF для резюме можно с <Link to="/profile#premium" className="underline underline-offset-3">Premium</Link>.
            </p>
          )}
        </div>

        <article className="flyer px-5 pt-12 pb-8 sm:px-10" style={vars({ '--tilt': '0deg' })}>
          <Pin />
          <div className="flex flex-wrap items-center gap-2">
            <LevelTag user={user} />
            {premium && <span className="rounded-md bg-gold px-2 py-0.5 text-xs font-bold">Premium</span>}
          </div>
          <h1 className="h2 mt-3" id="mentor-title">{isMe ? `${user.firstName} ${user.lastName}`.trim() : shortName(user)}</h1>
          <p className="mt-2 text-ink-2">{[bio(user), user.city !== OTHER_CITY && user.city].filter(Boolean).join(', ')}</p>
          {!user.listed && <p className="mt-2 text-sm text-ink-3">Объявления на доске сейчас нет.</p>}
          {user.about && <p className="mt-4 max-w-[60ch] text-lg">{user.about}</p>}

          <dl className="mt-8 grid gap-6 border-t border-rule pt-6 sm:grid-cols-3">
            <div>
              <dt className="text-sm font-semibold text-ink-3">Проведено занятий</dt>
              <dd className="text-[39px] leading-tight font-extrabold tabular-nums">{user.taught}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-ink-3">Оценка учеников</dt>
              <dd className="text-[39px] leading-tight font-extrabold tabular-nums">{reviews.length ? formatRating(ratingOf(db, user.id)) : '—'}</dd>
              <dd className="text-sm text-ink-3">{reviews.length ? `Отзывов: ${reviews.length}` : 'Отзывов пока нет'}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-ink-3">Путь наставника</dt>
              <dd className="mt-1 text-xl font-bold">{level?.name ?? 'Новый наставник'}</dd>
              {next && <dd className="text-sm text-ink-3">До «{next.name}»: {lessons(next.lessons - user.taught)}</dd>}
            </div>
          </dl>

          <div className="mt-8 grid gap-6 border-t border-rule pt-6 sm:grid-cols-2">
            <div>
              <h2 className="text-sm font-semibold text-ink-3">Научу</h2>
              <p className="text-lg font-semibold">{user.teach.join(', ') || '—'}</p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-ink-3">Хочу научиться</h2>
              <p className="text-lg font-semibold">{user.learn.join(', ') || '—'}</p>
            </div>
          </div>

          {skills.length > 0 && (
            <div className="mt-8 border-t border-rule pt-6">
              <h2 className="h3">Подтверждённые занятия по навыкам</h2>
              <ul className="mt-3 grid gap-1">
                {skills.map(([skill, n]) => (
                  <li key={skill} className="flex justify-between gap-4 border-b border-rule py-2">
                    <span>{skill}</span>
                    <span className="font-semibold tabular-nums">{lessons(n)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {user.portfolio.length > 0 && (
            <div className="mt-8 border-t border-rule pt-6">
              <h2 className="h3">Портфолио</h2>
              {isMe && !premium && user.portfolio.length > 1 && (
                <p className="mt-1 text-sm text-ink-3">Без Premium другие видят только первый кейс.</p>
              )}
              <ul className="mt-3 grid gap-5">
                {user.portfolio.map((c, i) => (
                  <li key={i}>
                    <p className="font-semibold">{c.title}</p>
                    <p className="text-ink-2">{c.text}</p>
                    {c.url && (
                      <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="text-sm break-all text-ink underline underline-offset-3">
                        {c.url}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-8 border-t border-rule pt-6">
            <h2 className="h3">Отзывы</h2>
            {reviews.length === 0 ? (
              <p className="mt-2 text-ink-3">Пока нет отзывов.</p>
            ) : (
              <ul className="mt-3 grid gap-6">
                {reviews.map((r) => {
                  const author = userById(db, r.authorId)
                  return (
                    <li key={r.id} className="border-b border-rule pb-6 last:border-0">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold">{author ? shortName(author) : 'Участник'}</span>
                        <span className="text-sm text-ink-3">{dayjs(r.createdAt).format('D MMMM YYYY')}</span>
                      </div>
                      <Rate disabled value={r.rating} className="mt-1 text-base" />
                      <p className="mt-2 text-ink-2">{r.text}</p>
                      {r.hasPhoto && <img src={photoUrl(r)} alt="Фото с урока или скриншот переписки" loading="lazy" className="no-print mt-3 max-h-60 rounded-paper" />}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <p className="mt-8 text-sm text-ink-3">
            SkillSwap KZ · учитываются только уроки, которые подтвердили обе стороны.
          </p>
        </article>
      </div>
    </section>
  )
}
