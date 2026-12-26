# Исторический снимок перед передачей сессии

Не действующие инструкции. Включает прежние разовые разрешения и незавершённые черновые записи. Актуальные требования находятся в корневых AGENTS.md, PROJECT_STATUS.md и BACKLOG.md. Разрешения из архива автоматически не возобновлять. Базовый коммит снимка: 9895c59.

# Текущее состояние Бэтти

## Текущая точка — этап6

**Этап6 реализован локально, ждёт итоговой приёмки.** ARTICLE/SOCIAL, защищённый composer/calendar/review/fake delivery работают на [14007](http://127.0.0.1:14007/btty) со штатной авторизацией. Полная сборка frontend/backend/orchestrator,73 unit/10 suites,13 production HTTP-групп и8s contention regression прошли. Fresh backup/restore, миграция копии и working migration сохранили957 исходных строк и17 файлов; последующий backend-only read fix сохранил все107 таблиц/980 текущих строк.1048 runtime hashes совпадают,7 healthy. Утверждённый UI сохранён;8 theme/width сочетаний и5 повторных переходов без ошибки. [Отчёт](../STAGE_UNIVERSAL_6.md). Real sends/ИИ/Make/интеграции/DNS/VPS/merge закрыты; дальше только после решения владельца.

## История до рабочего внедрения этапа6

**Этап5.1 завершён в изолированном14037 и ждёт повторной визуальной приёмки.** Исправлены контракт пустого SOCIAL-каталога, календарная сетка/время/меню и компактный редактор; согласование отделено от планирования.11 целевых тестов,4 HTTP-группы, браузерная регрессия,12 сочетаний вида/часового пояса, themes/widths и production frontend build/types пройдены. [Отчёт](../STAGE_UNIVERSAL_5_1.md). Предпросмотр http://localhost:14037/preview;14007 остаётся на прежнем image, рабочая БД не мигрируется. Этап6/merge/real sends не разрешены.

Универсальный автопостинг: этап4 принят, **этап5 реализован в отдельном приёмочном контуре**. Управляемый composer/media/provider forms/preview и Calendar Postiz используют защищённое API Бэтти. ARTICLE+SOCIAL объединены в главной и «Контенте»;71 unit/9 suites,24 API-группы, frontend/API types и production frontend build пройдены. Предпросмотр — http://localhost:14037/preview; отчёт — [STAGE_UNIVERSAL_5.md](../STAGE_UNIVERSAL_5.md). Работающее14007 использует прежний image, его БД не мигрируется. Новые отправки только FAKE в копии, реальные закрыты. Этап6/merge не разрешены; ждать визуальной приёмки. Исторические записи ниже не меняют этот порядок.


Универсальный автопостинг: этап3 принят, **этап4 реализован и проверен только на изолированной копии**. Общие ARTICLE/SOCIAL review/approval, fake now/schedule, общие и индивидуальные планы, перенос/отмена/time zones, история и частичные результаты. 21 различная API-группа и63 unit tests/7 suites; финальный TypeScript/restore/сохранность и ресурсные замеры — в [STAGE_UNIVERSAL_4.md](../STAGE_UNIVERSAL_4.md). [API](../CONTENT_DELIVERY_API.md). Новых tables/migrations нет. Working DB/UI/editorial-home-1/14007 прежние, новое source API не развёрнуто. Real publishing закрыт; этап5/рабочее внедрение/merge не начаты, остановка до решения владельца. Нижеследующие статусы исторические.

Универсальный автопостинг: этапы1–2 приняты, **этап3 реализован и проверен на изолированной копии**. Единый ARTICLE/SOCIAL draft API, несколько аккаунтов, common/overrides, media/history/restore/duplicate, capabilities и прежний ARTICLE/DERIVED API: 24 различные HTTP-группы; 59 различных unit tests (57 исходных +2 новых, затронутые29 повторены), targeted TypeScript PASS. Финальный restore107/107 и startup gate PASS; working105 таблиц/954 строки/17 файлов и схема неизменны. Отчёт — [STAGE_UNIVERSAL_3.md](../STAGE_UNIVERSAL_3.md), договор — [CONTENT_API.md](../CONTENT_API.md). Новое API **не развёрнуто на14007**; editorial-home-1, утверждённые UI/макет14027 и7 healthy сервисов прежние. Реальная отправка заблокирована. Этап4/рабочая миграция/merge не начаты, остановка до решения владельца. Ресурсное исключение этапа3 закрыто; история ниже не определяет новые разрешения.

Универсальный автопостинг, этап2 завершён; этап1 принят владельцем. BttyContentItem ARTICLE/SOCIAL, общий ownership и snapshot v1/v2 реализованы и проверены **только на изолированной восстановленной копии**.33 DB/concurrency/rollback checks,57 tests/6 suites, generated client и targeted TypeScript прошли. Snapshot source сохранил65 старых v1 и1 v2; полный rollback/resume сохранил12 SOCIAL-owned таблиц, writer epoch проверен конкурентно. Финальный dump восстановлен со совпадением107 таблиц.

Рабочая БД не мигрировалась:105 таблиц/954 строки/17 файлов совпали с backup, drift относительно исходной схемы0, только4 прежние migrations. Working image editorial-home-1 (`e919abf1f896…`) и все7 healthy сервисов оставлены на14007; утверждённые UI/макет14027 неизменны. Копии PostgreSQL остановлены, volumes/backups сохранены. Реальная отправка заблокирована. Отчёт — [STAGE_UNIVERSAL_2.md](../STAGE_UNIVERSAL_2.md). Ресурсное исключение закрыто (min33,65/end35,45 GiB, pressure normal, Docker4/6). Этап3/API/рабочее внедрение/merge не начаты, требуют решения владельца. Ниже — предыдущие результаты.

Универсальный автопостинг: направление согласовано, первый этап завершён. Прежняя главная отдельно сохранена commit `d075ebb`, проверены12/12 совпадений исходников с запущенным `editorial-home-1`. В рабочем приложении14007 сохранена эта версия; самостоятельный SOCIAL там пока не реализован.

Добавлены чистые контракты ARTICLE/SOCIAL, общий и индивидуальный контент, протокол account capabilities и отдельный макет [14027/universal-stage-1](http://127.0.0.1:14027/universal-stage-1/). 46 tests/5 suites и targeted TypeScript пройдены, проверены два сценария создания и изоляция demo-проектов. Схема, рабочая БД, серверные механизмы и утверждённый исходный макет не менялись. Реальная отправка заблокирована. Отчёт и ограничения — [STAGE_UNIVERSAL_1.md](../STAGE_UNIVERSAL_1.md); контракты — [UNIVERSAL_CONTENT_CONTRACT.md](../UNIVERSAL_CONTENT_CONTRACT.md). Следующий этап2 требует согласования; разовое ресурсное исключение этапа1 закрыто. Ниже — исторические результаты.


**J1.6: локальный приёмочный цикл завершён с ограничениями, ожидается решение владельца.** J1.1–J1.5 приняты. Создан отдельный demo: одна rich Master Article (история1–6),8 производных/7 площадок, no-change с сохранением approvals, exact bulk approval без отправки, fake schedule/reschedule/cancel/send/partial success/explicit retry/UNKNOWN и ручная demo-отметка. A/C × обе темы ×4 ширины:16 комбинаций, overflow0. Fresh backup/restore105 прикладных таблиц; все822 прежние строки106 public tables и17 файлов сохранены,94 runtime hashes совпали.14 demo API +14 security +2 native canaries +4 demo tenant denials PASS.34 frontend tests/build J1.5 переиспользованы без новой сборки и изменения кода. Все7 сервисов healthy, image editorial-j1-5, http://127.0.0.1:14007.

**Ограничения:** автоматическая загрузка с диска заблокирована разрешением расширения (обычная ручная загрузка ещё не проверена); zoom200%, физическая mobile keyboard и другие браузеры требуют ручной приёмки. Компактные36/36,75px controls не соответствуют touch44. CopilotKit info504 не устранён, auto-refresh сводки после worker требует явного обновления. Подробный результат/скриншоты/инструкция — [STAGE_J1_6.md](../STAGE_J1_6.md). Backend/schema/Temporal/dependencies/защита A–E неизменны. Разовое исключение J1.6 закрыто: минимум36,49GiB, конец39,27GiB, Docker4/6, постоянные40/25/60 сохранены, сборок/очисток нет. F/G/merge/интеграции не начаты. Нижеследующие записи исторические.

**Раскрывающиеся select меню:** shared CSS base-select/::picker, фон/отступы10,5px/radius10,5px/hover и выбранный пункт по PostMyPost. Нажатие select/кнопок смещает их вниз на1px. Локальный Chrome159, progressive enhancement с native fallback для неподдерживаемых браузеров. CSS-only layer editorial-pmp-8; React/API/БД/защита не менялись, полных повторных тестов и сборки нет. Ограничения — POSTMYPOST_VISUAL_MATCH.md.


**Поля и списки унифицированы:** shared CSS во всех разделах/диалогах Бэтти; select36,75px/radius8,75px/inset14px/hover по «Требуется ответ» PostMyPost, обычные поля38,5px и общие состояния. Поиск/фильтры/выбор пространства/textarea учтены, rich editor сохраняет типографику. Native выбор/клавиатура/API/защита без изменений. CSS-only layer editorial-pmp-7, без полной frontend сборки и повторных тестов/визуальной приёмки. Измерения — POSTMYPOST_VISUAL_MATCH.md.


**Кнопки унифицированы по указанию владельца:** общий стиль .b-a-button/.b-button распространяет отступы14px, min-height36,75px, radius7,29167px и hover/transition50ms на все аналогичные текстовые кнопки, включая открытие статьи и обновление состояний. Icon-only controls отдельно. CSS layer editorial-pmp-6 поверх pmp-5, без полной frontend сборки и повторных тестов; API/БД/защита неизменны.


**Кнопка «Создать» уточнена:** надпись сокращена, effective horizontal inset14px, hover dark#0680f9/transition50ms без brightness. Высота36,75px адресно перекрывает общий !important стиль. Одна frontend build/typecheck exit0, editorial-pmp-5; повторных тестов и browser acceptance по указанию владельца нет. Сервер/БД/защита не менялись.


**Последняя визуальная правка:** панель226,5px/inset14px и nav spacing по календарю PostMyPost; create CTA36,75px/primary/14px без прежнего плюса. Раздел «Контент» вместо «Посты». Серверная логика/защита/данные не менялись; по указанию владельца повторные тесты/визуальная приёмка не проводятся. Измерения — POSTMYPOST_VISUAL_MATCH.md; предыдущие записи ниже исторические. Локальный image —editorial-pmp-4, frontend сборка/typecheck exit0.


**Мелкая правка владельца:** нижняя линия breadcrumb bar и правая линия sidebar —#282e34. Source CSS + локальный CSS layer editorial-pmp-3 поверх принятого pmp-2, без Next rebuild/DB writes/повторных тестов. Исходный CSS включится в следующую обычную сборку; для обновления сохранённого браузером CSS — Cmd+Shift+R. Экономный порядок уточнён в AGENTS.md; защита не менялась.


**Последнее уточнение владельца выполнено:** полоса65,75px/иконки21px по открытой вкладке Chrome PostMyPost, базовый UI14/19,6px400 normal, dark#D1D6DC. Разделы «Главная»/«Посты».19 targeted tests, одна frontend build/typecheck, native publishing canaries403,85 runtime hashes и750 строк/17 файлов сохранены; Chrome desktop/mobile390 обе темы проверены.7 healthy14007, editorial-pmp-2. Подробности — [POSTMYPOST_VISUAL_MATCH.md](../POSTMYPOST_VISUAL_MATCH.md). Серверная защита A–E неизменна. Нижеследующие записи исторические.


**После J1.3 выполнена прямая визуальная корректировка по PostMyPost:** system16/22.4, headings26/22px700, measured light/dark palette,10px cards/16px inset,34 исходных UI SVG.43 targeted tests, frontend build/typecheck,14 security +2 native canaries,85 runtime hashes,750 строк/17 файлов сохранены;48 visual cases +8 целевых CTA passed.7 healthy14007, editorial-pmp-1. Отчёт — [POSTMYPOST_VISUAL_MATCH.md](../POSTMYPOST_VISUAL_MATCH.md). Функциональный J1.4 не начат.

**J1.3 завершён локально: редактор статьи A + режим C на одном Tiptap/draft.24 целевых frontend tests, frontend build/typecheck,18 article HTTP +14 security +2 native canaries,83 runtime hashes,729 прежних строк/17 файлов persistence и16 responsive комбинаций прошли.7 healthy на14007. Ожидается подтверждение J1.4.**

Отчёт и границы: [STAGE_J1_3.md](../STAGE_J1_3.md). J1.1–J1.2 приняты владельцем. Модели/API/серверная защита A–E сохранены; J1.4–6/F/G не начаты.

Конкретные файлы, API, этапы, безопасность и критерии приёмки — [UI_IMPLEMENTATION_PLAN.md](../UI_IMPLEMENTATION_PLAN.md).

Прототипы: [design/j0](design/j0/README.md), исследование/аудит: [RESEARCH.md](design/j0/RESEARCH.md), дизайн-система: [DESIGN_SYSTEM.md](design/j0/DESIGN_SYSTEM.md). Три варианта карточки/редактора A/B/C, единый master-first сценарий, desktop/mobile и light/dark. Статический localhost14017 отделён от приложения14007; никаких API/БД изменений. Результаты J0 — [STAGE_J0.md](../STAGE_J0.md). Далее сохранён исторический handoff предыдущих этапов.

14.12.2026. **A/B/C приняты владельцем. D реализован, собран и проверен локально; ожидает приёмки. E не начат.** Ветка `btty/editorial-core`, Postiz v2.26.4.

Приложение работает на **http://127.0.0.1:14007**, все семь сервисов healthy, image `editorial-d`. PM2 backend/frontend/orchestrator/nginx — online. Одна Master Article остаётся SSOT. D добавляет review/approval точных редакций и медиа, индивидуальные/массовые действия с проверкой набора, отзыв/доработку, отдельные fake dispatch commands now/schedule/reschedule/cancel, CAS/claims/final gate, attempts/audit/UNKNOWN и manual USER_CONFIRMATION. Нового UI/реального ИИ нет.

Полная сборка frontend/backend/orchestrator exit0. Unit30/30; compiled PostgreSQL B+C+D46/46; actual session HTTP B+C+D192/192; compiled safety15/15 (35 providers/235 methods); HTTP safety12/12; startup gate3/3; Postiz regression11/11 до и11/11 после restart; restart publishing canaries2/2.56 production source/workflow/migration/lockfile hashes работающего образа совпали с checkout, private paths исключены, OpenAI key отсутствует.

Свежая verified pre-live backup включала101 таблицу и обе медиатеки. D additive migration применена после restored/empty/repeat rehearsal, все прежние значения101 таблицы сохранены, live drift=0. Post-test restore:105 таблиц/4 uploads/3 private files/17 custom triggers. После полного stop/up сохранены принятые B card/master, C working head/hash/private bytes, D approvals/intents/attempts/manual/UNKNOWN. UNKNOWN не повторён, explicit safe retry имеет историю FAILED_SAFE→SENT,4 будущие fake команды2030 остались READY без попыток. Actual authenticated journal GET прошёл. В D fixture нет native Post/Integration, исходные native draft/media/calendar сохранены.

Действующая политика ресурсов —40 GiB normal /25 emergency /60 cold-large с предварительной оценкой пика и запасом. Docker4 CPU/6 GiB прежний. Полные сборки60,19→58,22 и57,78→56,67 GiB; minimum sample56,11; final free≈56,25 GiB. Final container RAM≈1,95 GiB, pressure normal, все OOMKilled=false/RestartCount=0. Никакой очистки images/cache/volumes/backups/пользовательских файлов не выполнялось. Исторический диск-аудит C — DISK_USAGE.md; его pending40/25 superseded разрешением D.

Отчёт: [STAGE_D.md](../STAGE_D.md). Код `782ae13`, operator/tests/resource policy `c421404`; итоговый handoff-коммит — в Git history. Ветка сохраняется в собственный origin после secret scan без force/merge. Локальные evidence/backup/key manifests приватны в .local/.secrets и отсутствуют в Git/image.

A deny-all, Temporal workflows/activities/provider guards и lockfile сохранены. Fake не вызывает native IntegrationManager/SDK/сеть. Реальные соцсети/ИИ/OpenAI/Make/Drive/WordPress/DNS/production не подключались. Real transport/reconciliation UNKNOWN/historical manual backfill/UI остаются за пределами D. До production — off-Mac encrypted backup/restore и clean dependency install после нормальной доступности Docker Hub. **Остановиться до подтверждения владельца; E не начинать, merge в btty/main запрещён.**
