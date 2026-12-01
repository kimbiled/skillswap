// All page copy in one place, so wording can change without touching layout.
import { LESSON_MINUTES, LESSON_PRICE, PORTFOLIO_LIMIT, PREMIUM_MONTHLY_COINS, PREMIUM_PRICE, WELCOME_BONUS } from '../shared/rules'

// Number for Premium payments in international format without "+": 8 701 012 08 06 → 7 701 012 08 06.
export const WHATSAPP_PHONE = '77010120806'
export const waLink = (text: string) => `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(text)}`

// Team inbox for questions, universities and password resets (the admin answers resets from /admin).
export const CONTACT_EMAIL = 'aluakhamzina06@gmail.com'
export const RESET_EMAIL = CONTACT_EMAIL
export const resetMailto = (login = '') =>
  `mailto:${RESET_EMAIL}?subject=${encodeURIComponent('Сброс пароля SkillSwap KZ')}&body=${encodeURIComponent(
    `Здравствуйте! Не могу войти в аккаунт.\nЛогин: ${login}\nTelegram: \n`,
  )}`

// Anchors on the landing page; Nav prefixes them with "/" when used from other pages.
export const navLinks = [
  { href: '#how', label: 'Как работает обмен' },
  { href: '#levels', label: 'Уровни' },
  { href: '#pricing', label: 'Premium' },
  { href: '#faq', label: 'Вопросы' },
]

export const skillOptions = [
  'Английский', 'Казахский язык', 'Корейский', 'Турецкий', 'Python', 'Веб-разработка', 'Figma', 'Canva', 'Портфолио',
  'Excel', 'Математика (ЕНТ)', 'Физика (ЕНТ)', 'IELTS', 'Гитара', 'Домбыра', 'Вокал', 'Монтаж видео', 'SMM',
  'Фотография', 'Публичные выступления',
]

export const steps = [
  { title: 'Создайте аккаунт', text: 'Имя, город, Telegram или WhatsApp, логин и пароль. Перед первой заявкой добавите фамилию, возраст и вуз.' },
  { title: 'Найдите наставника', text: `Ищите по навыку, который хотите освоить. Урок — ${LESSON_MINUTES} минут за ${LESSON_PRICE} SC. Откройте контакты и договоритесь сами.` },
  { title: 'Отметьте, как прошло', text: 'Связались или не вышло. Дальше по шагам: назначили дату, встретились, урок прошёл.' },
  { title: 'Подтвердите урок', text: 'Ученик оставляет отзыв с фото или скриншотом переписки, автор подтверждает урок. После этого 10 SC переходят к автору.' },
]

// Examples only, not real participants: tabs show first names, never real Telegram handles.
export const exampleFlyers = [
  { title: 'Научу Figma', text: 'Макеты, автолейаут, портфолио. Взамен хочу основы Python.', meta: 'Мадина, 3 курс, дизайн', name: 'Мадина', tilt: -1.5 },
  { title: 'Подготовлю к ЕНТ по математике', text: 'Профильная математика, разбор вариантов. Хочу научиться монтажу для Reels.', meta: 'Аружан, 11 класс', name: 'Аружан', tilt: 1 },
  { title: 'Сыграем на домбыре?', text: 'Учу с нуля, инструмент дам на первое занятие. Хочу разобраться в Excel.', meta: 'Нурлан, 4 курс, музыка', name: 'Нурлан', tilt: -0.5 },
  { title: 'Разговорный английский', text: 'IELTS 7.5, могу просто поболтать час в неделю. Взамен\u00A0— гитара.', meta: 'Данияр, 3 курс, международные отношения', name: 'Данияр', tilt: 1.5 },
]

export const coinLessons = {
  taught: ['Презентации для Айгерим', 'Excel для Тимура', 'Гитара для Данияра', 'Математика для Аружан'],
  learned: ['Английский у Ерлана', 'Figma у Мадины', 'Домбыра у Нурлана', 'Монтаж у Ерасыла'],
}

export const sources = [
  'GOV.KZ, численность молодёжи, I квартал 2025',
  'Всемирный банк, по данным OECD за 2019 год',
  'Бюро национальной статистики, доля NEET, 2024',
  'DataReportal, Digital 2025: Kazakhstan',
]

/**
 * What Premium adds (pitch deck, "Business model" slide). The whole exchange — search, requests, lessons,
 * coins, reviews, levels — stays free. `soon` marks features that aren't on the site yet.
 */
export const premiumFeatures: { title: string; text: string; soon?: boolean }[] = [
  {
    title: `${PREMIUM_MONTHLY_COINS} Skill Coins каждый месяц`,
    text: `Начисляем ${PREMIUM_MONTHLY_COINS} SC на баланс за каждый оплаченный месяц — это ещё ${PREMIUM_MONTHLY_COINS / LESSON_PRICE} уроков.`,
  },
  {
    title: 'AI-ассистент по обучению',
    text: 'Поможет составить план занятий, подобрать наставника и подготовиться к уроку.',
    soon: true,
  },
  {
    title: 'Сертификация',
    text: 'Возможность подтвердить навык сертификатом для резюме и стажировок.',
    soon: true,
  },
  {
    title: 'Карьерные воркшопы',
    text: 'Встречи и мастер-классы о карьере, резюме и первой работе.',
    soon: true,
  },
  {
    title: 'Сохранённые подборки',
    text: 'Сохраните поиск — например, «Python», «Хочу учиться», Астана — и доска покажет, сколько новых подходящих наставников появилось с прошлого визита.',
  },
  {
    title: 'Портфолио наставника',
    text: `До ${PORTFOLIO_LIMIT} кейсов с результатами учеников и ссылками на вашей странице наставника. Её можно сохранить в PDF для резюме.`,
  },
]

export const plans: {
  title: string
  price: string
  unit?: string
  items: { text: string; soon?: boolean }[]
  cta: { label: string; href: string; primary: boolean; external?: boolean }
  note?: string
}[] = [
  {
    title: 'Бесплатно',
    price: '0 ₸',
    unit: 'навсегда',
    items: [
      { text: 'Доступ к платформе обмена навыками' },
      { text: `${WELCOME_BONUS} Skill Coins при регистрации` },
      { text: `Учите других и получайте ${LESSON_PRICE} SC за каждый урок` },
      { text: 'Учитесь новому у сверстников' },
      { text: 'Отзывы, уровни наставника и страница с опытом' },
    ],
    cta: { label: 'Создать аккаунт', href: '/register', primary: true },
  },
  {
    title: 'Premium',
    price: `${PREMIUM_PRICE.toLocaleString('ru-RU')} ₸`,
    unit: 'в месяц',
    items: [
      { text: 'Всё из бесплатного' },
      ...premiumFeatures.map((f) => ({ text: f.title, soon: f.soon })),
      { text: 'Дни Premium в подарок за уровни «Проводник» и «Шебер»' },
    ],
    cta: { label: 'Оформить через WhatsApp', href: waLink('Здравствуйте! Хочу оформить Premium в SkillSwap KZ.'), primary: false, external: true },
    note: `Пришлём счёт в WhatsApp, после оплаты включим Premium и начислим ${PREMIUM_MONTHLY_COINS} SC в течение дня.`,
  },
]

export const safety = [
  { title: 'Без анонимов', text: 'Перед первой заявкой участник указывает фамилию, возраст и вуз или школу. Сейчас эти данные проверяет команда пилота вручную.' },
  { title: 'До 18 лет\u00A0— с согласия родителей', text: 'Школьники подключаются только после подтверждения родителей.' },
  { title: 'Встречи в публичных местах', text: 'Кампус, библиотека, коворкинг. Не дома и не в машине.' },
  { title: 'Жалоба в один шаг', text: 'Любое занятие можно оспорить. Баллы за фиктивные обмены списываются.' },
]

export const roadmap = [
  { when: 'Сейчас', title: 'Пилот в одном вузе', text: 'Подбираем пары вручную и проверяем, что обмен работает.', current: true },
  { when: 'Затем', title: 'Веб-платформа', text: 'Профили, поиск, баллы, расписание, отзывы и жалобы.' },
  { when: 'После', title: 'Уведомления и партнёры', text: 'Уведомления о новых наставниках в Telegram, программы для университетов.' },
  { when: 'Дальше', title: 'Другие города', text: 'Интерфейс на казахском, русском и английском, стажировки у работодателей.' },
]

export const faq = [
  { q: 'Это правда бесплатно?', a: `Да. Обмен навыками бесплатный всегда: поиск, заявки, уроки, Skill Coins, отзывы и уровни. Платный только Premium: ${PREMIUM_MONTHLY_COINS} SC каждый месяц, сохранённые подборки, портфолио, а скоро — AI-ассистент, сертификация и карьерные воркшопы.` },
  { q: 'А если мне нечему учить?', a: 'Подойдёт всё, что вы знаете лучше сверстников: школьный предмет, язык, программа, хобби. Напишите как есть, мы поможем сформулировать.' },
  { q: 'Кто может участвовать?', a: 'Сейчас\u00A0— студенты вузов Астаны. Потом подключим старшеклассников (до 18 лет с согласия родителей) и другие города.' },
  { q: 'Почему контакты видны только после регистрации?', a: 'Чтобы Telegram и WhatsApp авторов не собирали случайные люди. Контакты видит только тот, кто вошёл в аккаунт и открыл объявление.' },
  { q: 'Как подтверждается, что урок был?', a: 'После урока вы ставите оценку и пишете пару слов. Если можете, прикрепите фото с занятия или скриншот переписки — так отзыву больше доверия.' },
  { q: 'Как оплатить Premium?', a: `Нажмите «Оформить через WhatsApp» в профиле или в тарифах. Мы пришлём счёт, а после оплаты в течение дня включим Premium и начислим ${PREMIUM_MONTHLY_COINS} SC. Каждый следующий оплаченный месяц — ещё ${PREMIUM_MONTHLY_COINS} SC. Срок виден в профиле.` },
  { q: 'Что такое уровни наставника?', a: 'За каждый урок, который подтвердили обе стороны, растёт ваш путь наставника: Искра, В деле, Проводник, Навигатор, Наставник, Шебер. За уровни дают значок и рамку объявления, дни Premium и кейс в портфолио. Уровень не тратится вместе с Skill Coins.' },
  { q: 'Сколько стоит урок в Skill Coins?', a: `Урок — это ${LESSON_MINUTES} минут за ${LESSON_PRICE} SC, а за каждый проведённый урок вы получаете ${LESSON_PRICE} SC. При регистрации дарим ${WELCOME_BONUS} SC, чтобы хватило на первые уроки.` },
  { q: 'Что мешает накрутить баллы?', a: 'Баллы переходят, только когда ученик отметил урок и автор объявления его подтвердил. Если автор говорит, что урока не было, обмен проверяет модератор.' },
  { q: 'На каком языке занятия?', a: 'На казахском, русском или английском. Укажите в объявлении, на каких языках вам удобно.' },
]
