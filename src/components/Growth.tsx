import { Button, Form, Input, Progress } from 'antd'
import dayjs from 'dayjs'
import { Pin, vars } from './Paper'
import { useAction } from './AdCard'
import { premiumFeatures, waLink } from '../data'
import { MENTOR_LEVELS, PORTFOLIO_LIMIT, PREMIUM_MONTHLY_COINS, PREMIUM_PRICE } from '../../shared/rules'
import { activateReward, hasPremium, levelOf, savePortfolio, unusedRewardDays, type PortfolioCase, type User } from '../lib/store'

const price = `${PREMIUM_PRICE.toLocaleString('ru-RU')} ₸`

/** Marks a Premium feature that's promised but not on the site yet. */
export const SoonTag = () => (
  <span className="shrink-0 rounded-md bg-wall px-2 py-0.5 text-xs font-bold text-ink-3">скоро</span>
)
const flyer = 'flyer w-full max-w-[560px] px-5 pt-12 pb-8 sm:px-8'

/** "Путь наставника": current level, the next step and what it brings. Coins and level are separate. */
export function MentorPathCard({ me }: { me: User }) {
  const [run, busy] = useAction()
  const { level, next } = levelOf(me)
  const unused = unusedRewardDays(me)
  const from = level?.lessons ?? 0
  const percent = next ? Math.round(((me.taught - from) / (next.lessons - from)) * 100) : 100

  return (
    <div className={flyer} style={vars({ '--tilt': '-0.2deg' })}>
      <Pin />
      <h2 className="h3">Путь наставника</h2>
      <p className="mt-2 text-ink-2">
        {level ? (
          <>Уровень: <span className="font-bold text-ink">{level.name}</span>. </>
        ) : (
          'Пока без уровня: первый откроется после первого подтверждённого урока. '
        )}
        Проведено занятий: <span className="font-bold text-ink tabular-nums">{me.taught}</span>.
      </p>
      {next ? (
        <>
          <Progress percent={percent} showInfo={false} strokeColor="#1B2A6B" className="m-0 mt-4" aria-label="Прогресс до следующего уровня" />
          <p className="mt-2 text-ink-2">
            До уровня «{next.name}» осталось {next.lessons - me.taught}. Следующая награда: <span className="font-semibold text-ink">{next.reward}</span>.
          </p>
        </>
      ) : (
        <p className="mt-2 text-ink-2">Вы прошли все уровни пилота. Спасибо за вклад в сообщество!</p>
      )}
      {unused > 0 && (
        <div className="mt-5 rounded-control bg-gold/30 p-4">
          <p className="font-semibold">Награда ждёт: {unused} дн. Premium</p>
          <p className="mt-1 text-sm text-ink-2">Включите, когда удобно. Если Premium уже есть, срок продлится.</p>
          <Button type="primary" className="mt-3" loading={busy} onClick={() => run(activateReward, `Premium продлён на ${unused} дн.`)}>
            Активировать
          </Button>
        </div>
      )}
      <p className="mt-4 text-sm text-ink-3">
        Уровень растёт только за уроки, которые подтвердили обе стороны. Skill Coins при этом не начисляются дополнительно, а
        уровень сохраняется, даже когда вы потратили баллы.
      </p>
    </div>
  )
}

/** Premium status, what it adds, and how to get it (WhatsApp invoice, switched on by hand). */
export function PremiumCard({ me }: { me: User }) {
  const active = hasPremium(me)
  return (
    <div id="premium" className={flyer} style={vars({ '--tilt': '0.3deg' })}>
      <Pin />
      <h2 className="h3">Premium</h2>
      <p className="mt-2 text-ink-2">
        {active
          ? <>Активен до <span className="font-bold text-ink">{dayjs(me.premiumUntil).format('D MMMM YYYY')}</span>.</>
          : `${price} в месяц. Весь обмен остаётся бесплатным, а Premium добавляет ${PREMIUM_MONTHLY_COINS} SC каждый месяц и инструменты для учёбы и карьеры.`}
      </p>
      <ul className="mt-4">
        {premiumFeatures.map((f) => (
          <li key={f.title} className="border-t border-rule py-3">
            <p className="flex items-baseline justify-between gap-3 font-semibold">{f.title}{f.soon && <SoonTag />}</p>
            <p className="text-ink-2">{f.text}</p>
          </li>
        ))}
      </ul>
      <Button
        type={active ? 'default' : 'primary'}
        size="large"
        className="mt-2"
        href={waLink(`Здравствуйте! Хочу ${active ? 'продлить' : 'оформить'} Premium в SkillSwap KZ. Мой логин: ${me.login ?? ''}`)}
        target="_blank"
        rel="noopener noreferrer"
      >
        {active ? 'Продлить через WhatsApp' : 'Оформить через WhatsApp'}
      </Button>
      <p className="mt-3 text-sm text-ink-3">
        Пришлём счёт в WhatsApp. После оплаты включим Premium и начислим {PREMIUM_MONTHLY_COINS} SC в течение дня, он появится
        здесь. Дни Premium также даются за
        уровни «Проводник» и «Шебер».
      </p>
    </div>
  )
}

type PortfolioValues = { cases: PortfolioCase[] }

/** Portfolio cases: up to five with Premium, one from the "Навигатор" level, locked otherwise. */
export function PortfolioEditor({ me }: { me: User }) {
  const [run, busy] = useAction()
  const premium = hasPremium(me)
  const limit = premium ? PORTFOLIO_LIMIT : levelOf(me).freeCase ? 1 : 0

  if (!limit) {
    return (
      <div className={flyer} style={vars({ '--tilt': '0.2deg' })}>
        <Pin />
        <h2 className="h3">Портфолио</h2>
        <p className="mt-2 text-ink-2">
          Соберите кейсы: чему научили, что получилось у ученика, ссылка на работу. Портфолио открывается с Premium или
          бесплатно с уровня «Навигатор» (один кейс). Отзывы, число занятий и уровень видны на вашей странице всем и так.
        </p>
        <Button className="mt-4" href="#premium">Что даёт Premium</Button>
      </div>
    )
  }

  return (
    <Form<PortfolioValues>
      layout="vertical"
      requiredMark={false}
      initialValues={{ cases: me.portfolio.length ? me.portfolio : [{ title: '', text: '' }] }}
      onFinish={(v) => run(() => savePortfolio(v.cases.filter((c) => c.title?.trim() || c.text?.trim())), 'Портфолио сохранено.')}
      className={`${flyer} [&_.ant-form-item-label>label]:font-semibold`}
      style={vars({ '--tilt': '0.2deg' })}
    >
      <Pin />
      <h2 className="h3">Портфолио</h2>
      <p className="mt-2 mb-4 text-ink-2">
        {premium ? `До ${PORTFOLIO_LIMIT} кейсов.` : 'Без Premium — один кейс, награда уровня «Навигатор».'} Они видны на вашей
        странице наставника; её можно сохранить в PDF для резюме.
      </p>
      <Form.List name="cases">
        {(fields, { add, remove }) => (
          <>
            {fields.map((f, i) => (
              <fieldset key={f.key} className="mb-4 border-t border-rule pt-4">
                <legend className="sr-only">Кейс {i + 1}</legend>
                <Form.Item label={`Кейс ${i + 1}`} name={[f.name, 'title']} rules={[{ required: true, whitespace: true, message: 'Название кейса.' }, { max: 80 }]}>
                  <Input placeholder="Figma: первый экран приложения" maxLength={80} />
                </Form.Item>
                <Form.Item label="Что получилось" name={[f.name, 'text']} rules={[{ required: true, whitespace: true, message: 'Пара слов о результате.' }, { max: 400 }]}>
                  <Input.TextArea rows={2} maxLength={400} showCount placeholder="За 3 занятия ученица собрала экран с компонентами и Auto Layout" />
                </Form.Item>
                <Form.Item
                  label="Ссылка (необязательно)"
                  name={[f.name, 'url']}
                  rules={[{ pattern: /^https:\/\/\S+$/, message: 'Ссылка начинается с https://' }]}
                >
                  <Input placeholder="https://…" maxLength={300} inputMode="url" />
                </Form.Item>
                <Button size="small" type="text" danger onClick={() => remove(f.name)}>Убрать кейс</Button>
              </fieldset>
            ))}
            {fields.length < limit && (
              <Button className="mb-4" onClick={() => add({ title: '', text: '' })}>Добавить кейс</Button>
            )}
          </>
        )}
      </Form.List>
      <Button type="primary" htmlType="submit" size="large" block loading={busy}>Сохранить портфолио</Button>
    </Form>
  )
}

/** Landing: the level ladder, so newcomers see what teaching leads to. */
export function LevelsTable() {
  return (
    <ol className="mt-10 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
      {MENTOR_LEVELS.map((l) => (
        <li key={l.name} className="border-t-2 border-ink py-5">
          <p className="text-sm font-semibold text-ink-3 tabular-nums">{l.lessons} {l.lessons === 1 ? 'занятие' : 'занятий'}</p>
          <h3 className="h3 mt-1">{l.name}</h3>
          <p className="mt-1 text-ink-2">{l.reward}</p>
        </li>
      ))}
    </ol>
  )
}
