import { useMemo, useState } from 'react'
import { Badge, Button, Checkbox, Empty, Input, Modal, Segmented, Select, Spin, Tag } from 'antd'
import { Link, useNavigate } from 'react-router'
import AdCard, { useAction } from '../components/AdCard'
import {
  CITIES, OTHER_CITY, currentUser, deleteSearch, exchangeWith, hasPremium, markSearchSeen, matchesSearch, newForSearch, norm,
  ratingOf, recommendationsFor, requestSkill, reviewsFor, saveSearch, useDB, type SavedSearch, type SearchMode,
} from '../lib/store'

const TILTS = [-1.2, 0.8, -0.4, 1.2, -0.8, 0.5]

type Sort = 'new' | 'rating'
const ALL = 'all'
const MODE_LABEL: Record<SearchMode, string> = { learn: 'Хочу учиться', teach: 'Ищу учеников' }

export default function BoardPage() {
  const db = useDB()
  const me = currentUser(db)
  const navigate = useNavigate()
  const [run, busy] = useAction()
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<SearchMode>('learn')
  const [onlyMine, setOnlyMine] = useState(false)
  const [sort, setSort] = useState<Sort>('new')
  const [city, setCity] = useState<string>(ALL)
  const [authOpen, setAuthOpen] = useState(false)
  const premium = me ? hasPremium(me) : false

  const recommended = useMemo(
    () => (me ? recommendationsFor(db, me, Infinity).filter((r) => city === ALL || r.user.city === city).slice(0, 3) : []),
    [db, me, city],
  )
  const showRecommended = mode === 'learn' && !query && recommended.length > 0

  // How many ads each city has, so the filter shows where people are.
  const cityOptions = useMemo(() => {
    const count = new Map<string, number>()
    for (const u of db.users) if (u.listed && u.id !== me?.id) count.set(u.city, (count.get(u.city) ?? 0) + 1)
    return [
      { value: ALL, label: 'Все города' },
      ...CITIES.map((c) => ({ value: c, label: count.get(c) ? `${c} · ${count.get(c)}` : c })),
    ]
  }, [db, me])

  const ads = useMemo(() => {
    const mine = new Set((mode === 'learn' ? me?.learn : me?.teach)?.map(norm) ?? [])
    const featured = new Set(showRecommended ? recommended.map((r) => r.user.id) : [])
    const list = db.users.filter((u) => {
      if (!u.listed || u.id === me?.id || featured.has(u.id)) return false
      // Once the visitor picked "связались" or "не вышло", the ad leaves their board for history.
      const ex = me ? exchangeWith(db, me.id, u.id) : undefined
      if (ex && ex.status !== 'opened') return false
      if (onlyMine && !(mode === 'learn' ? u.teach : u.learn).some((s) => mine.has(norm(s)))) return false
      return matchesSearch(u, query, mode, city === ALL ? undefined : city)
    })
    return sort === 'rating'
      ? list.sort((a, b) => ratingOf(db, b.id) - ratingOf(db, a.id) || reviewsFor(db, b.id).length - reviewsFor(db, a.id).length)
      : list // the API already returns newest first
  }, [db, me, query, mode, onlyMine, sort, city, recommended, showRecommended])

  const applySearch = (s: SavedSearch) => {
    setQuery(s.query)
    setMode(s.mode)
    setCity(s.city ?? ALL)
    setOnlyMine(false)
    void run(() => markSearchSeen(s.id))
  }

  const trimmed = query.trim()
  const alreadySaved = db.searches.some((s) => norm(s.query) === norm(trimmed) && s.mode === mode && (s.city ?? ALL) === city)

  const card = (u: (typeof ads)[number], i: number, note?: string) => (
    <AdCard
      key={u.id}
      owner={u}
      me={me}
      note={note}
      exchange={me ? exchangeWith(db, me.id, u.id) : undefined}
      tilt={TILTS[i % TILTS.length]}
      onNeedAuth={() => setAuthOpen(true)}
    />
  )

  return (
    <div className="section-y pt-[clamp(40px,6vw,72px)]">
      <div className="container-page">
        <h1 className="h2">Найти наставника</h1>
        <p className="lead mt-3">
          Выберите, чему хотите научиться. Откройте контакты наставника, договоритесь о {mode === 'learn' ? 'занятии' : 'встрече'} и отметьте, как прошло.
        </p>

        {!db.loaded ? (
          <div className="grid min-h-60 place-items-center"><Spin size="large" /></div>
        ) : (
          <>
            {db.error && <p className="mt-6 rounded-control bg-err/10 p-4 text-err">{db.error}</p>}

            {me && db.searches.length > 0 && (
              <section className="mt-8" aria-labelledby="saved-title">
                <h2 className="text-sm font-semibold text-ink-3" id="saved-title">Мои подборки</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {db.searches.map((s) => {
                    const fresh = newForSearch(db, s).length
                    return (
                      <Badge key={s.id} count={fresh} size="small" color="#1B2A6B" title={fresh ? `Новых: ${fresh}` : undefined}>
                        <Tag
                          closable
                          onClose={(e) => { e.preventDefault(); void run(() => deleteSearch(s.id), 'Подборка удалена.') }}
                          className="m-0 inline-flex min-h-9 items-center px-3 text-sm"
                        >
                          <button type="button" className="cursor-pointer" onClick={() => applySearch(s)}>
                            {s.query} · {MODE_LABEL[s.mode]}{s.city ? ` · ${s.city}` : ''}
                          </button>
                        </Tag>
                      </Badge>
                    )
                  })}
                </div>
                {!premium && <p className="mt-2 text-sm text-ink-3">Premium закончился: подборки сохранены, но новые не добавить.</p>}
              </section>
            )}

            {showRecommended && (
              <section className="mt-10" aria-labelledby="rec-title">
                <h2 className="h3" id="rec-title">Подходят вам</h2>
                <p className="mt-1 text-ink-2">Учат тому, что вы хотите. Сначала те, кто сам хочет научиться вашему, и те, кто из вашего города.</p>
                <div className="mt-6 grid items-start gap-6 rounded-wall bg-wall p-4 sm:grid-cols-2 sm:p-8 lg:grid-cols-3">
                  {recommended.map((r, i) => card(r.user, i, r.mutual ? 'Взаимный обмен' : r.sameCity && city === ALL ? 'Ваш город' : undefined))}
                </div>
              </section>
            )}

            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Segmented
                size="large"
                value={mode}
                onChange={(v) => setMode(v as SearchMode)}
                options={[
                  { value: 'learn', label: MODE_LABEL.learn },
                  { value: 'teach', label: MODE_LABEL.teach },
                ]}
                aria-label="Что вы ищете"
              />
              <Input.Search
                allowClear
                size="large"
                placeholder={mode === 'learn' ? 'Чему научиться, например «английский»' : 'Чему вы учите, например «Excel»'}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="max-w-md"
                aria-label={mode === 'learn' ? 'Чему хотите научиться' : 'Чему вы можете научить'}
              />
              <Select<string>
                size="large"
                showSearch
                value={city}
                onChange={setCity}
                aria-label="Город"
                className="min-w-52"
                options={cityOptions}
                // Labels carry a count ("Алматы · 3"), so match the search against the city name only.
                filterOption={(input, o) => norm(String(o?.value === ALL ? o.label : o?.value)).includes(norm(input))}
              />
              <Select<Sort>
                size="large"
                value={sort}
                onChange={setSort}
                aria-label="Сортировка"
                className="min-w-48"
                options={[
                  { value: 'new', label: 'Сначала новые' },
                  { value: 'rating', label: 'Высокий рейтинг' },
                ]}
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
              {me && (
                <Checkbox checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)}>
                  {mode === 'learn' ? 'Только то, чему я хочу научиться' : 'Только те, кто хочет того, чему я учу'}
                </Checkbox>
              )}
              {me && trimmed && !alreadySaved && (
                premium ? (
                  <Button type="link" className="px-0" disabled={busy} onClick={() => run(() => saveSearch(trimmed, mode, city === ALL ? undefined : city), 'Подборка сохранена. Новые совпадения покажем здесь и в меню.')}>
                    Сохранить подборку «{trimmed}»
                  </Button>
                ) : (
                  <span className="text-sm text-ink-3">
                    Сохранять поиск и видеть новых наставников — с <Link to="/profile#premium" className="underline underline-offset-3">Premium</Link>
                  </span>
                )
              )}
            </div>

            <div className="mt-6 rounded-wall bg-wall p-4 sm:p-8">
              {ads.length === 0 ? (
                <Empty
                  className="py-12"
                  description={
                    !db.users.some((u) => u.listed && u.id !== me?.id)
                      ? 'Здесь пока пусто. Повесьте своё объявление первым и позовите однокурсников.'
                      : trimmed
                        ? mode === 'learn'
                          ? `Пока никто не учит «${trimmed}». Оставьте запрос — команда поищет наставника.`
                          : `Пока никто не ищет «${trimmed}».`
                        : city !== ALL
                          ? `${city === OTHER_CITY ? 'Из других городов' : `В городе ${city}`} пока нет подходящих объявлений. Выберите другой город или «Все города».`
                          : 'Ничего не нашли. Попробуйте другой навык.'
                  }
                >
                  <div className="flex flex-wrap justify-center gap-3">
                    {trimmed && mode === 'learn' && (
                      <Button
                        type="primary"
                        disabled={busy}
                        onClick={() => (me ? run(() => requestSkill(trimmed), 'Запрос отправлен. Напишем, когда найдём наставника.') : setAuthOpen(true))}
                      >
                        Оставить запрос на «{trimmed}»
                      </Button>
                    )}
                    {!me && <Button onClick={() => navigate('/register')}>Создать аккаунт</Button>}
                  </div>
                </Empty>
              ) : (
                <div className="grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">{ads.map((u, i) => card(u, i))}</div>
              )}
            </div>
          </>
        )}
      </div>

      <Modal
        open={authOpen}
        onCancel={() => setAuthOpen(false)}
        title="Нужен аккаунт"
        footer={[
          <Button key="login" onClick={() => navigate('/login?next=/board')}>Войти</Button>,
          <Button key="register" type="primary" onClick={() => navigate('/register?next=/board')}>Создать аккаунт</Button>,
        ]}
      >
        <p className="text-ink-2">
          Контакты наставников видны только участникам, чтобы Telegram и WhatsApp не попадали к случайным людям. Аккаунт — за
          минуту: имя, город и один контакт.
        </p>
      </Modal>
    </div>
  )
}
