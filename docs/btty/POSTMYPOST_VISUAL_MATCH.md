# Визуальная корректировка по PostMyPost

Прямое указание владельца после J1.3: повторить шрифт, цвета, поверхности, размеры/отступы и исходные SVG, а не предложенную самостоятельную палитру J0. Рабочая ветка btty/editorial-core, база9f90e4b. Эта задача не начинает функциональные J1.4/F/G.

## Измеренный источник

Авторизованная страница https://app.postmypost.io/ru/project/384225/home, версия кабинета40befcc6. Измерения выполнены read-only DOM/computed styles; обе темы проверены через штатную кнопку и исходная тёмная возвращена. В текущей сессии root/body16px (ранние J0 измерения12px относятся к другой плотности и не используются как текущая цель). Системный font stack: `-apple-system, system-ui, "system-ui", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`. В наблюдаемом inventory нет загружаемых font assets; закрытые файлы шрифтов не переносились.

| Параметр | Текущее значение источника |
| --- | --- |
| Базовый текст после уточнения владельца |14px/19.6px, weight400, normal tracking |
| Заголовок страницы |26px/31.2px, weight700 |
| Заголовок секции |22px/26.4px, weight700 |
| Вторичный текст |14px/19.6px |
| Поверхность/радиус/внутренний отступ |card radius10px, inset16px, без рамки/тени |
| Обычная кнопка после уточнения |42px,14px/19.6px, weight400, horizontal inset8px, radius10px |
| Light background/card/text/headings |hsl(0,0%,95%)/white/hsl(0,0%,27%)/black и hsl(0,0%,13%) |
| Dark background/bar/card/text |hsl(211,13%,12%)/15%/18%/84% lightness |
| Light/dark primary |hsl(210,100%,55%)/hsl(210,95%,55%) |

Файл `components/btty/postmypost.css` содержит scoped параметры и соответствия собственных компонентов. Общая дизайн-система Postiz за пределами Бэтти не переопределяется. Содержание/сущности/рабочие действия Бэтти сохраняются; исходные account/project данные PostMyPost не переносились. A/C остаются одной статьёй/редактором. Реальные интеграции и отправка не открываются.

## SVG

34 применяемых UI SVG извлечены из static symbol definitions страницы по прямому указанию владельца: arrows, home, folder, post-independent calendar/media, formatting, history, toolbar, settings, theme и bell. Сохранены viewBox/path/stroke исходника вместо перерисовки. Только собственный брендовый лист Бэтти сохранён как бренд. Файл `reference-icons.ts` содержит постоянный проверенный markup, не пользовательский HTML. XML whitelist/запрет scripts/events/foreignObject/external href/active URLs проверены при импорте. В приложение не переносились JS/CSS bundles сервиса, session/cookies, аккаунты, посты или AI-брендинг. Полный reference CSS использован только как локальный измерительный материал вне Git; импортированы численные параметры и выбранные SVG. Отдельная лицензия SVG в наблюдаемом ресурсе не указана; этот файл фиксирует происхождение, не приписывает им лицензию Postiz.

## Проверки и сохранность

43 целевых frontend tests PASS: shell/catalog/case-pages/master/article-editor. Исходные безопасные API, schema, Temporal, deps/lockfile и guards A–E не менялись. Успешные независимые proofs переиспользуются; полного повтора серверной матрицы нет. Backend/orchestrator не пересобираются. Working DB writes и миграций не было: перед запуском сняты read-only fingerprints17 таблиц и inventories17 медиафайлов для последующего сравнения. Проверенная копия предыдущего этапа остаётся; новая DB restore операция для visual-only изменений не выполняется.

Production frontend build/typecheck/prerender прошёл:Next179,7с, exit0. Browser/computed styles подтвердили точное совпадение базового stack/font16/22.4, H1 70026/31.2, section70022/26.4, light/dark background/card/text/heading RGB, card radius10/inset16/border0 и desktop42px controls с измеренным источником.40 комбинаций5 основных экранов ×4 ширины ×2 темы без горизонтальной прокрутки; дополнительно8 проверок review/calendar/channels/media на1440/390px. История/preview и режим C открываются через прежние компоненты.

Визуальная проверка выявила старую mobile CTA width132px, рассчитанную на14px font: с16px label переносился. Исправлены только width/nowrap CTA и заголовочных ссылок, выполняется необходимая CSS пересборка и целевая повторная проверка;43 успешных tests/14 security API и остальные независимые visual proofs не прогоняются заново. При первой auxiliary проверке был ошибочный test selector .b-panel на пустой review; заменён только этот шаг на фактический heading, страница работала нормально.

Runtime первого image:85 исходников совпали, private paths исключены, OPENAI_API_KEY отсутствует. Все17 таблиц и inventories17 медиафайлов до/после запуска идентичны; DB writes не выполнялись. Session/role/tenant/CSRF/native deny checks14/14 и public now/schedule canaries2/2 прошли. Окончательный image также сверён:85 source hashes, идентичные fingerprints всех750 строк17 таблиц и inventories17 файлов, private paths исключены.7 healthy, OOMKilled=false; приложение14007 на editorial-pmp-1. Public now/schedule canaries на окончательном image также403. После CSS поправки повторены только8 вариантов overview/CTA:4 ширины ×2 темы, button height42px/nowrap и overflow0 во всех8. Остальные успешные48 visual cases не повторялись. В консоли3 ошибки известного upstream CopilotKit runtime info, других ошибок в захваченном наборе не было; ИИ не подключался. Ресурсы40/25/60GiB, Docker4CPU/6GiB сохранены; оценка пика3GiB. Первая сборка45,34→44,98GiB, minimum44,07; CSS исправление43,73→43,38GiB, minimum43,38, pressure normal. Очисток нет. Артефакты сравнения/скриншоты находятся в `outputs/postmypost-match` задачи, приватные runtime proofs в исключённой `.local/reports/pmp-1`.


Основные снимки и SCREENSHOTS.md — outputs/postmypost-match задачи. Измерительные reference screenshots/JSON/raw CSS хранятся там же вне Git, без sessions/tokens. Финальные overview desktop/mobile обновлены после поправки CTA; остальные основные экраны относятся к тому же оформлению до независимой поправки ширины CTA. Старые пользовательские вкладки/материалы не перезагружались и не редактировались. Тема Бэтти/источника возвращена к исходной тёмной, viewport overrides сняты.

Сохранённые ссылки на самостоятельные native /launches,/media,/settings используют штатную оболочку Postiz; здесь переработаны собственные разделы Бэтти и общие UI primitives. Эти совместимые native окна не выдаются за копию PostMyPost. J1.4 и merge не выполнялись.


## Уточнение владельца: полоса календаря,14px и названия разделов

Фактическая открытая вкладка Chrome `/ru/project/384225/publications/all/month` измерена read-only: `.layout-desktop__menu-top`65,75px, SVG21×21px, системный шрифт14/19,6px400 и цветrgb(209,214,220). Именно эта плотность заменяет раннее измерение16px в IAB; исторические проверки выше относятся к предыдущей версии. Высота полосы Бэтти приведена к65,75px; базовый UI текст14/19,6, normal tracking, dark text#D1D6DC; SVG21×21 и соответствующие отступы header controls. Иерархия заголовков и читаемый светлый текст сохранены. Навигация, breadcrumbs, название каталога и metadata: «Главная»/«Посты». Доменная модель Case/API не переименовывается.

Это только представление, без миграций/новых данных/изменения backend/orchestrator/защиты A–E. Проверки этой корректировки приведены ниже для image editorial-pmp-2. Новых зависимостей/иконок/интеграций нет.


Проверено:19/19 целевых frontend tests (shell/catalog), одна frontend production сборка с typecheck exit0. Первый запуск тестов ошибочно унаследовал NODE_ENV=production от runtime и завершился React.act error; исправлена только команда NODE_ENV=test, исходники ради этого не менялись. В реальном Chrome проверены desktop1680px и mobile390px, обе темы:65,75px,14/19,6px400, normal, dark#D1D6DC, все видимые SVG в полосе21×21; overflow0. Каталог и metadata — «Посты», меню desktop/mobile — «Главная»/«Посты». JPEG: outputs/pmp-2/desktop-dark.jpg и mobile-dark.jpg в рабочем каталоге задачи; measurements.json содержит результаты DOM.

Public native now/schedule canaries оба403 BTTY_PUBLISHING_DISABLED.85 runtime source hashes совпали; все750 строк17 таблиц и inventories17 медиафайлов идентичны исходному baseline pmp-1. Backend/Prisma/Temporal/lockfile/guards не менялись, успешные14 security checks предыдущей корректировки переиспользуются без повторного полного прогона. Working DB writes не было. Семь сервисов healthy,14007/editorial-pmp-2; minimum42,96GiB, pressure normal, Docker4/6 и40/25/60 сохранены. Режим/размер браузера возвращены, пользовательские вкладки не перезагружались. J1.4/merge/интеграции не начинались.


## Уточнение панели и кнопки; «Контент»

Read-only измерение той же открытой страницы календаря Chrome: project sidebar226,5px, wrapper inset14px, nav link47,25px/padding5,25px/margin-bottom3,5px/radius8,75px, icon slot36,75px/text margin8,75px. Бэтти использует эти размеры для своей единственной панели с сохранением брендового блока/выбора рабочего пространства и адаптивного компактного режима. Mobile drawer ограничен226,5px. Кнопка создания в правом верхнем углу контента:36,75px,14/19,6px400, primary/white, inset7px/radius7,29167px. Убрана прежняя иконка «плюс»; обработчик создания и ограничения прав не менялись. У PostMyPost рядом отдельный dropdown с его собственными действиями; Бэтти сохраняет одно существующее действие, чужое меню не имитируется. Навигация, каталог, breadcrumbs/ссылки/metadata используют «Контент» вместо «Посты»; модель/API без переименования.

По прямому указанию владельца — только diff и необходимая frontend сборка, без повторных unit/API/browser checks. Серверные/DB/Temporal/dependency изменения отсутствуют; прежние proofs безопасности переиспользуются. Контроль ресурсов40/25/60 и Docker4/6 сохраняется.

Frontend сборка/typecheck editorial-pmp-4 завершилась exit0; повторных тестов и browser acceptance не было.


## Кнопка «Создать»: уточнённые отступы и hover

Read-only computed styles + наведение на исходную кнопку календаря: button inset7px, вложенный .button__text inset7px, суммарно14px с каждой стороны. Dark normal rgb(31,140,249), hover rgb(6,128,249)/#0680f9, без brightness/transform/shadow, transition background-color/color/border/box-shadow50ms ease-in-out. В Бэтти effective padding14px, hover dark#0680f9/light hsl(210,100%,50%), без старого brightness(.97). Общие !important размеры/padding кнопок перекрыты адресно для create CTA (36,75px); прежняя запись этих размеров без !important проигрывала общей кнопке. Надпись в header и форме — «Создать». Лишний create class у CTA открытия статьи убран. Механика формы/прав/отправки не менялась. По указанию владельца unit/API/browser acceptance не повторяются, нужна только одна frontend сборка для нового текста.

Уточнение кнопки собралось exit0 на editorial-pmp-5; повторных tests/browser acceptance нет.


## Общий стиль кнопок вместо исключения «Создать»

По замечанию владельца оформление перенесено на обе текстовые primitives .b-a-button/.b-button:14px horizontal inset, min-height36,75px, auto height/vertical7,875px для переноса длинного текста, radius7,29167px,14/19,6px400 и transition50ms. Primary hover использует согласованные значения, secondary сохраняет свою палитру с затемнением при наведении. Применяется в обзоре/карточках/формах/очереди/истории/диалогах, включая «Открыть основную статью» и «Обновить состояния». Disabled/loading и действия неизменны; icon-only controls редактора сохраняют компактный размер. Частный source override .b-create-object удалён. Развёртывание CSS layer поверх pmp-5: без Next rebuild/повторных тестов/browser acceptance; исходный CSS используется при следующей обычной сборке. Изменений API/БД/защиты нет.


## Общие поля ввода и выпадающие списки

Источник — открытая страница `/inbox/all/detail`: dropdown «Требуется ответ»36,75px/radius8,75px, inset7px на кнопке +7px у текста, dark normal#2f353d/hover#31383f, text#a9b2bc, arrow21px, transition50ms. Read-only открытие меню/поиска без выбора/применения фильтров: popup radius10,5px/inset10,5px; компактный search input12,25/17,15px с контейнером36,023px/radius7,65625px, border2px transparent, bg#2c333a, transition150ms. Базовые правила исходной формы: padding-top.5625rem/bottom.5rem/x.875rem, border2px, radius-base. При принятом в Бэтти14/19,6 это обычное поле38,5px/padding7,875px 12,25px 7px/radius8,75px. Исходная страница возвращена в исходное состояние фильтров, записей/сообщений/настроек не меняли.

Shared CSS распространяется на обычные inputs/selects/textarea во всех разделах/диалогах Бэтти, поиск/фильтры/выбор пространства и dropdown редактора. Select36,75px/inset14px/radius8,75px, статическая стрелка21px и измеренный dark hover. Поля получают общий hover/focus/disabled/readonly/aria-invalid; focus остаётся видимым с клавиатуры. Textarea сохраняет min110px/resize, rich article title и HTML source editor сохраняют особую типографику/высоту, file/checkbox/radio/range/color не переоформляются как текст. Native select сохраняет системное меню/клавиатуру и механизм выбора; кастомный JS dropdown не вводился. Light использует прежнюю scoped палитру. Рабочие API/права/данные/отправка не менялись.

CSS-only layer editorial-pmp-7 на pmp-6, без Next rebuild/повторных тестов/browser acceptance. До запуска внесены уточнения CSS cascade для search/textarea/multiple/toolbar; лёгкие CSS layers обновлены, функциональных прогонов нет. Ресурсный монитор и проверка секретов отправляемого diff сохраняются.

При просмотре CSS diff дополнительно исправлен приоритет metrics/background/border относительно старого общего :is(input:not(checkbox):not(radio),select,textarea): shared field правила явно перекрывают legacy declarations. Высота textarea остаётся auto без !important, чтобы сохранялось ручное изменение размера. Финальный CSS layer пересохранён на editorial-pmp-7 без функциональных тестов.


## Раскрывающиеся меню и нажатие

Измерен тот же inbox dropdown: menu#262b31/radius10,5px/padding10,5px/shadow0 0 14px black.3, отступ от trigger2px. Option36,75px/radius8,75px/outer padding5,25px плюс text margin8,75px =14px до текста. Hover и selected: bg#2f353d/text#c5ccd3; меню использует negative5,25px nav margins, это отражено в option margins без дополнительного DOM. Исходный CSS `.button:not([disabled]):active{transform:translateY(1px)}` подтверждает смещение только во время нажатия; после открытия source transform:none.

В Бэтти единый CSS для всех одиночных select/dropdown, включая selector workspace, формы/фильтры/редактор/диалоги. `appearance:base-select` и `::picker(select)` позволяют оформить реальное меню, сохранив select/value/onChange, клавиатуру, disabled/hidden options и отсутствие новых publish путей. Menu top-layer/scroll/max-height/mobile bound; checked/hover/focus и keyboard focus различимы. Press1px применяется к select и обычным кнопкам. Multiple/size>1 остаются списками; datalist/date/time используют свои системные pickers. Working DB/API/React/Temporal не менялись.

Подход — progressive enhancement через @supports. На локальном Chrome159 поддерживается; в браузерах без base-select сохраняется системное меню. HTML rich-content/parser изменения не вводятся, остаются прежние plain option. Ограничения/основа: https://developer.chrome.com/blog/a-customizable-select и https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Customizable_select. В этом режиме browser select больше не использует longest-option sizing и native mobile OS sheet; текущая компоновка форм задаёт ширину, picker ограничен viewport. Полная cross-browser/mobile приёмка не объявляется выполненной.

Лёгкий CSS layer editorial-pmp-8 на pmp-7 без Next rebuild/повтора матрицы тестов; ресурсные ограничения и secret scan сохранены.

Точечное наблюдение в реальном Chrome: после настоящего hard reload загружен base-select; открытый sort picker имеет bg#262b31/padding10,5/radius10,5/shadowblack.3/14px. Item36,75px/padding5,25px14px/radius8,75px, selected#2f353d/text#c5ccd3; меню фактически видно на экране. Полной визуальной матрицы нет. Первое DOM pressKey CmdShiftR не обновило CSS cache, настоящий app shortcut обновил; исходные пользовательские материалы не перезагружались. Автоматический Escape не дал подтверждённого closed state: фокус был на HTML, не select; попытка native focus прервана изменением Chrome пользователем. Дальнейшие UI действия прекращены, Escape не отмечен PASS; value оставался updated, выбор/working DB writes не выполнялись. Нет заявлений о пройденном keyboard/cross-browser acceptance.
