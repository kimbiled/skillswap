import { useEffect, useMemo } from 'react'
import { App, Button, Form, Input, Spin, Steps } from 'antd'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { Pin, vars } from '../components/Paper'
import AdCard, { formatPhone, useAction } from '../components/AdCard'
import ProfileFields from '../components/ProfileFields'
import { MentorPathCard, PortfolioEditor, PremiumCard } from '../components/Growth'
import { PASSWORD_MIN } from '../../shared/rules'
import { safeNext } from '../lib/next'
import { changePassword, currentUser, isAdmitted, setAdHidden, updateProfile, useDB, type ProfileInput, type User } from '../lib/store'

type PasswordValues = { current: string; next: string; next2: string }

function PasswordForm() {
  const [form] = Form.useForm<PasswordValues>()
  const [run, busy] = useAction()
  return (
    <Form<PasswordValues>
      form={form}
      layout="vertical"
      requiredMark={false}
      onFinish={(v) => run(async () => { await changePassword(v.current, v.next); form.resetFields() }, 'Пароль изменён. На других устройствах нужно войти заново.')}
      className="flyer w-full max-w-[560px] px-5 pt-12 pb-8 sm:px-8 [&_.ant-form-item-label>label]:font-semibold"
      style={vars({ '--tilt': '-0.3deg' })}
    >
      <Pin />
      <h2 className="h3 mb-4">Сменить пароль</h2>
      <Form.Item label="Текущий пароль" name="current" rules={[{ required: true, message: 'Введите текущий пароль.' }]}>
        <Input.Password variant="underlined" size="large" autoComplete="current-password" className="px-0 [&_input]:text-lg" />
      </Form.Item>
      <div className="grid gap-x-6 sm:grid-cols-2">
        <Form.Item label="Новый пароль" name="next" rules={[{ required: true, message: 'Придумайте пароль.' }, { min: PASSWORD_MIN, message: `Не короче ${PASSWORD_MIN} символов.` }]}>
          <Input.Password variant="underlined" size="large" autoComplete="new-password" className="px-0 [&_input]:text-lg" />
        </Form.Item>
        <Form.Item
          label="Ещё раз"
          name="next2"
          dependencies={['next']}
          rules={[
            { required: true, message: 'Повторите пароль.' },
            ({ getFieldValue }) => ({
              validator: (_, v) => (!v || v === getFieldValue('next') ? Promise.resolve() : Promise.reject(new Error('Пароли не совпадают.'))),
            }),
          ]}
        >
          <Input.Password variant="underlined" size="large" autoComplete="new-password" className="px-0 [&_input]:text-lg" />
        </Form.Item>
      </div>
      <Button htmlType="submit" size="large" loading={busy}>Сменить пароль</Button>
    </Form>
  )
}

/** Publishing is its own step, with a preview of the card as others will see it. */
function AdVisibility({ me }: { me: User }) {
  const { modal } = App.useApp()
  const [run, busy] = useAction()

  const remove = () =>
    modal.confirm({
      title: 'Снять объявление с доски?',
      content: 'Его перестанут видеть другие участники. Аккаунт, Skill Coins, обмены и отзывы останутся, а объявление можно вернуть в любой момент.',
      okText: 'Снять',
      okButtonProps: { danger: true },
      cancelText: 'Отмена',
      onOk: () => run(() => setAdHidden(true), 'Объявление снято с доски.'),
    })

  const admitted = isAdmitted(me)
  const canPublish = admitted && me.teach.length > 0

  return (
    <div className="flyer w-full max-w-[560px] px-5 pt-12 pb-8 sm:px-8" style={vars({ '--tilt': '0.2deg' })}>
      <Pin />
      <h2 className="h3">Объявление на доске</h2>
      {me.listed ? (
        <p className="mt-2 text-ink-2">Объявление видно всем на доске. Если вы больше не хотите получать заявки, снимите его.</p>
      ) : !admitted ? (
        <p className="mt-2 text-ink-2">Сначала заполните профиль выше. Учиться у других можно и без своего объявления.</p>
      ) : !canPublish ? (
        <p className="mt-2 text-ink-2">Добавьте в профиль хотя бы один навык в поле «Научу» — и сможете повесить объявление.</p>
      ) : (
        <p className="mt-2 text-ink-2">Так ваше объявление увидят другие. Проверьте и опубликуйте, когда будете готовы проводить занятия.</p>
      )}

      {canPublish && (
        <div className="mt-6 rounded-wall bg-wall p-4 sm:p-6">
          <AdCard owner={me} me={null} preview onNeedAuth={() => {}} />
        </div>
      )}

      {me.listed ? (
        <Button danger size="large" className="mt-5" loading={busy} onClick={remove}>Снять с доски</Button>
      ) : canPublish ? (
        <Button type="primary" size="large" className="mt-5" loading={busy} onClick={() => run(() => setAdHidden(false), 'Объявление на доске.')}>
          Опубликовать объявление
        </Button>
      ) : null}
    </div>
  )
}

export default function ProfilePage() {
  const db = useDB()
  const me = currentUser(db)
  const [form] = Form.useForm<ProfileInput>()
  const [run, busy] = useAction()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const welcome = params.get('welcome') === '1'
  const next = params.get('next') ? safeNext(params.get('next')) : null

  // Filled once per account: re-filling on every state refresh would wipe edits in progress.
  const initial = useMemo(
    () =>
      me && {
        firstName: me.firstName,
        lastName: me.lastName,
        age: me.age,
        city: me.city,
        university: me.university ?? '',
        telegram: me.telegram ? `@${me.telegram}` : '',
        whatsapp: me.whatsapp ? formatPhone(me.whatsapp) : '',
        teach: me.teach,
        learn: me.learn,
        about: me.about ?? '',
        // Someone under 18 already confirmed this when they saved the profile.
        parentConsent: me.age != null && me.age < 18,
      },
    [me?.id], // eslint-disable-line react-hooks/exhaustive-deps
  )

  // Links like /profile#premium arrive before the page has data; scroll once the section exists.
  const { hash } = useLocation()
  const ready = db.loaded && Boolean(me)
  useEffect(() => {
    if (ready && hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView()
  }, [ready, hash])

  if (!db.loaded) return <div className="grid min-h-[50vh] place-items-center"><Spin size="large" /></div>
  if (!me) return <Navigate to="/login?next=/profile" replace />

  const admitted = isAdmitted(me)
  const save = (v: ProfileInput) =>
    run(async () => {
      await updateProfile({ ...v, firstName: v.firstName.trim(), lastName: v.lastName.trim(), university: v.university.trim() })
      // Right after registration, go back to where the person was heading (usually the board).
      if (!admitted && next) navigate(next)
    }, me.listed ? 'Профиль сохранён. Изменения уже на доске.' : 'Профиль сохранён.')

  return (
    <section className="section-y bg-wall pt-[clamp(40px,6vw,72px)]" aria-labelledby="profile-title">
      <div className="container-page grid items-start gap-[clamp(40px,6vw,96px)] lg:grid-cols-[5fr_6fr]">
        <div className="lg:sticky lg:top-24">
          <h1 className="h2" id="profile-title">{welcome || !admitted ? 'Ещё один шаг' : 'Мой профиль'}</h1>
          {!admitted ? (
            <>
              <p className="lead mt-4">
                Аккаунт создан, доску уже можно смотреть. Перед первой заявкой укажите фамилию, возраст и вуз или школу: так
                наставники знают, с кем договариваются.
              </p>
              <Steps
                direction="vertical"
                size="small"
                current={1}
                className="mt-8"
                items={[
                  { title: 'Аккаунт', content: 'Готово' },
                  { title: 'Профиль', content: 'Фамилия, возраст, вуз, навыки' },
                  { title: 'Объявление', content: 'Когда будете готовы учить сами' },
                ]}
              />
            </>
          ) : (
            <p className="lead mt-4">
              Меняйте навыки, контакты и описание, публикуйте объявление и следите за своим путём наставника.
            </p>
          )}
          <p className="mt-6 text-ink-2">
            Логин: <span className="font-semibold text-ink">{me.login}</span> — его поменять нельзя.
          </p>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <Link to="/board" className="text-ink underline underline-offset-3">Найти наставника</Link>
            <Link to="/me" className="text-ink underline underline-offset-3">Мои обмены</Link>
            <Link to={`/u/${me.id}`} className="text-ink underline underline-offset-3">Моя страница наставника</Link>
          </div>
        </div>

        <div className="grid gap-10">
          <Form<ProfileInput>
            form={form}
            layout="vertical"
            requiredMark={false}
            initialValues={initial ?? undefined}
            onFinish={save}
            scrollToFirstError={{ block: 'center' }}
            className="flyer w-full max-w-[560px] px-5 pt-10 pb-8 sm:px-8 [&_.ant-form-item-label>label]:font-semibold"
            style={vars({ '--tilt': '0.4deg' })}
          >
            <Pin />
            <ProfileFields form={form} first />
            <Button type="primary" size="large" htmlType="submit" block loading={busy}>
              {admitted ? 'Сохранить изменения' : next ? 'Сохранить и перейти к доске' : 'Сохранить профиль'}
            </Button>
          </Form>

          <AdVisibility me={me} />
          <MentorPathCard me={me} />
          <PremiumCard me={me} />
          <PortfolioEditor me={me} />
          <PasswordForm />
        </div>
      </div>
    </section>
  )
}
