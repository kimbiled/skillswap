import { useState } from 'react'
import { Button, Checkbox, Form, Input, Segmented, Select, Spin, Steps } from 'antd'
import { Link, useNavigate } from 'react-router'
import { Pin, vars } from '../components/Paper'
import { useAction } from '../components/AdCard'
import { fieldClass, mustBeChecked } from '../components/ProfileFields'
import { CONTACT_EMAIL } from '../data'
import { CITIES, LOGIN_RE, PASSWORD_MIN, TELEGRAM_RE, isPhone } from '../../shared/rules'
import { currentUser, isAdmitted, register, useDB, type City } from '../lib/store'

type FormValues = {
  firstName: string
  city: City
  contact: string
  login: string
  password: string
  privacyConsent?: boolean
}

type Props = {
  /** Prefill from the hero flyer. */
  initialTeach?: string
  initialLearn?: string
  /** Where to go once the profile is filled in. */
  next?: string
  title?: string
}

const tags = (s?: string) => (s?.trim() ? [s.trim()] : [])
const cityOptions = CITIES.map((c) => ({ value: c, label: c }))

/** Step 1 of 2: the account only. The profile (surname, age, school, skills) comes next, on /profile. */
function RegisterForm({ initialTeach, initialLearn, next = '/board' }: Props) {
  const [form] = Form.useForm<FormValues>()
  const navigate = useNavigate()
  const [run, busy] = useAction()
  const [channel, setChannel] = useState<'telegram' | 'whatsapp'>('telegram')
  const teach = tags(initialTeach)
  const learn = tags(initialLearn)

  const onFinish = (v: FormValues) =>
    run(async () => {
      await register({
        login: v.login.trim().toLowerCase(),
        password: v.password,
        firstName: v.firstName.trim(),
        city: v.city,
        [channel]: v.contact.trim(),
        teach,
        learn,
        privacyConsent: v.privacyConsent === true,
      })
      navigate(`/profile?welcome=1&next=${encodeURIComponent(next)}`)
    }, 'Аккаунт создан. Осталось заполнить профиль.')

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      onFinish={onFinish}
      scrollToFirstError={{ block: 'center' }}
      className="flyer w-full max-w-[560px] px-5 pt-12 pb-8 sm:px-8 [&_.ant-form-item-label>label]:font-semibold"
      style={vars({ '--tilt': '0.4deg' })}
    >
      <Pin />
      <Steps
        size="small"
        responsive={false}
        current={0}
        className="mb-8"
        items={[{ title: 'Аккаунт', content: 'Минута' }, { title: 'Профиль', content: 'Перед первой заявкой' }]}
      />

      <div className="grid gap-x-6 sm:grid-cols-2">
        <Form.Item label="Имя" name="firstName" rules={[{ required: true, whitespace: true, message: 'Укажите имя.' }]}>
          <Input variant="underlined" size="large" autoComplete="given-name" className={fieldClass} />
        </Form.Item>
        <Form.Item label="Город" name="city" rules={[{ required: true, message: 'Выберите город.' }]}>
          <Select
            variant="underlined"
            size="large"
            showSearch
            options={cityOptions}
            placeholder="Выберите город"
            className="[&_.ant-select-selection-item]:text-lg [&_.ant-select-selection-item]:font-medium"
          />
        </Form.Item>
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-3">
        <span className="font-semibold" id="contact-choice">Как с вами связаться</span>
        <Segmented
          size="small"
          aria-labelledby="contact-choice"
          value={channel}
          onChange={(v) => {
            setChannel(v as 'telegram' | 'whatsapp')
            form.setFieldValue('contact', '')
          }}
          options={[{ value: 'telegram', label: 'Telegram' }, { value: 'whatsapp', label: 'WhatsApp' }]}
        />
      </div>
      <Form.Item
        label={channel === 'telegram' ? 'Ник в Telegram' : 'Номер WhatsApp'}
        name="contact"
        extra="Увидят только те, с кем вы договоритесь об уроке. Второй контакт можно добавить в профиле."
        rules={[
          { required: true, whitespace: true, message: channel === 'telegram' ? 'Укажите ник в Telegram.' : 'Укажите номер WhatsApp.' },
          {
            validator: (_, v: string) =>
              !v || (channel === 'telegram' ? TELEGRAM_RE.test(v.trim()) : isPhone(v))
                ? Promise.resolve()
                : Promise.reject(new Error(channel === 'telegram' ? 'Латиница, цифры и _, от 5 символов.' : 'Например, +7 701 123 45 67.')),
          },
        ]}
      >
        {channel === 'telegram' ? (
          <Input variant="underlined" size="large" placeholder="@username" autoCapitalize="none" className={fieldClass} />
        ) : (
          <Input variant="underlined" size="large" type="tel" inputMode="tel" autoComplete="tel" placeholder="+7 701 123 45 67" className={fieldClass} />
        )}
      </Form.Item>

      <div className="grid gap-x-6 sm:grid-cols-2">
        <Form.Item
          label="Логин"
          name="login"
          extra="Латиница, цифры, точка и _"
          rules={[
            { required: true, whitespace: true, message: 'Придумайте логин.' },
            { validator: (_, v: string) => (!v || LOGIN_RE.test(v.trim().toLowerCase()) ? Promise.resolve() : Promise.reject(new Error('Латиница, цифры, точка и _, от 3 символов.'))) },
          ]}
        >
          <Input variant="underlined" size="large" autoComplete="username" autoCapitalize="none" className={fieldClass} />
        </Form.Item>
        <Form.Item
          label="Пароль"
          name="password"
          extra={`Не короче ${PASSWORD_MIN} символов`}
          rules={[{ required: true, message: 'Придумайте пароль.' }, { min: PASSWORD_MIN, message: `Не короче ${PASSWORD_MIN} символов.` }]}
        >
          <Input.Password variant="underlined" size="large" autoComplete="new-password" className="px-0 [&_input]:text-lg" />
        </Form.Item>
      </div>

      {(teach.length > 0 || learn.length > 0) && (
        <p className="mb-4 rounded-control bg-wall px-4 py-3 text-sm text-ink-2">
          Сохраним навыки с первого экрана{teach.length ? `: научу — ${teach.join(', ')}` : ''}
          {learn.length ? `${teach.length ? ';' : ':'} хочу — ${learn.join(', ')}` : ''}. Поменять их можно в профиле.
        </p>
      )}

      <Form.Item name="privacyConsent" valuePropName="checked" rules={[mustBeChecked('Без согласия мы не можем создать аккаунт.')]}>
        <Checkbox>Согласен на обработку персональных данных</Checkbox>
      </Form.Item>

      <Button type="primary" size="large" htmlType="submit" block loading={busy}>
        Создать аккаунт
      </Button>
      <p className="mt-4 text-center text-ink-2">
        Уже есть аккаунт? <Link to={`/login?next=${encodeURIComponent(next)}`} className="text-ink underline underline-offset-3">Войти</Link>
      </p>
    </Form>
  )
}

export default function Join({ title = 'Присоединяйтесь', ...props }: Props) {
  const db = useDB()
  const me = currentUser(db)
  const navigate = useNavigate()

  return (
    <section className="section-y bg-wall" id="join" aria-labelledby="join-title">
      <div className="container-page grid items-start gap-[clamp(40px,6vw,96px)] lg:grid-cols-[5fr_6fr]">
        <div>
          <h2 className="h2" id="join-title">{title}</h2>
          <p className="lead mt-4">
            Сначала только аккаунт: имя, город и один контакт. Смотреть доску можно сразу. Фамилию, возраст и вуз спросим перед
            первой заявкой, а объявление вы опубликуете сами, когда будете готовы учить.
          </p>
          <p className="mt-6 text-ink-2">
            Вопросы:{' '}
            <a className="text-ink underline underline-offset-3 hover:decoration-2" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
          </p>
        </div>

        {!db.loaded ? (
          <div className="grid min-h-60 place-items-center"><Spin /></div>
        ) : me ? (
          <div className="flyer max-w-[560px] px-8 pt-12 pb-8" style={vars({ '--tilt': '0.4deg' })}>
            <Pin />
            {me.listed ? (
              <>
                <p className="h3">{me.firstName}, ваше объявление уже висит</p>
                <p className="mt-2 text-ink-2">Научу: {me.teach.join(', ')}. Хочу: {me.learn.join(', ') || '—'}.</p>
              </>
            ) : (
              <>
                <p className="h3">{me.firstName}, аккаунт готов</p>
                <p className="mt-2 text-ink-2">
                  {isAdmitted(me)
                    ? 'Объявление пока не на доске. Опубликуйте его в профиле, когда будете готовы учить.'
                    : 'Осталось заполнить профиль: фамилию, возраст и вуз. Без этого нельзя открыть контакты наставника.'}
                </p>
              </>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              <Button type="primary" onClick={() => navigate('/board')}>Найти наставника</Button>
              <Button onClick={() => navigate('/profile')}>{isAdmitted(me) ? 'Профиль' : 'Заполнить профиль'}</Button>
              <Button onClick={() => navigate('/me')}>Мои обмены</Button>
            </div>
          </div>
        ) : (
          <RegisterForm {...props} />
        )}
      </div>
    </section>
  )
}
