## 2026-12-23 — универсальный контент, этап6

## 23.12.2026 — SOCIAL workspace, только предпросмотр

Отдельный редактор без глобальных панелей, вертикальные вкладки выбранных аккаунтов и независимый выбор получателей, формат Пост/История/Reels, динамический preview и компактный mobile. Главная/ARTICLE и рабочая версия14007 сохранены. Детали и результаты: [SOCIAL_WORKSPACE_PREVIEW.md](SOCIAL_WORKSPACE_PREVIEW.md). Статус — ожидает визуального согласования.

Локальное working deployment14007 после full frontend/backend/orchestrator build, normal auth, fresh backup/restore и rehearsal.73 unit/10 suites,13 production HTTP-групп, rollback12 SOCIAL tables, source1048 и theme/width/browser proofs прошли. Рабочая миграция сохранила957 прежних строк/17 файлов. Исправлен обнаруженный при браузерной приёмке5s read timeout: только workspace RepeatableRead projections получили15s;8s lock regression HTTP200/unchanged107 tables. Backend-only update сохранил все980 текущих строк. UI/палитра/права/writers/real deny-all прежние. Ждать итоговой приёмки, без merge/ИИ/интеграций. [Отчёт](STAGE_UNIVERSAL_6.md).

## 2026-12-21 — универсальные публикации, этап4

Общие ARTICLE/SOCIAL selected/all-in-content review и fake delivery; exact account/format/media/settings, общий и индивидуальный план, UTC/IANA/DST, reschedule/cancel, partial outcomes и UNKNOWN без blind retry. Переиспользованы native pure validators и прежние команды/история/worker, owner locks обобщены. Исправлен replay command-action DTO; добавлены delivery-history и актуальные review/target CAS в Material GET. Схема/рабочая БД/интерфейс и реальный deny-all неизменны. [Отчёт](STAGE_UNIVERSAL_4.md), [API](CONTENT_DELIVERY_API.md). Этап5 не начат.

## 2026-12-21 — универсальные публикации, этап3

Единый session API ARTICLE/SOCIAL: пустые drafts, несколько аккаунтов, common/индивидуальные overrides, immutable media/history/restore и duplicate без approval/dispatch. Добавлена additive account/override/archive migration только на восстановленной копии; старые ARTICLE/DERIVED API и snapshots сохранены. Capabilities основаны на native provider metadata/scopes/state, Instagram story явно unverified. Tenant/role/CSRF/revocation/idempotency/CAS проверены. [Отчёт](STAGE_UNIVERSAL_3.md), [API](CONTENT_API.md). Рабочие DB/UI/runtime не менялись, real publishing закрыт; этап4 не начат.

## 2026-12-20 — универсальные публикации, этап2

Добавлены ContentItem ARTICLE/SOCIAL и additive owner relations, COMMON/STANDALONE, versioned delivery snapshots и rollback fence. Fresh backup/restore и миграция выполнены только на изолированной копии, исходные105 таблиц/954 строки/17 файлов сохранены.33 DB/concurrency/rollback checks,57 contract tests и targeted types пройдены; детальные результаты/границы — STAGE_UNIVERSAL_2.md. Working DB/UI/runtime/real-publishing запреты сохранены, этап3 не начат.

## 2026-12-20 — главная и первый этап универсального автопостинга

- Отдельно сохранён утверждённый перенос главной `d075ebb`, runtime `editorial-home-1` не пересобирался.
- Добавлены независимые контракты ARTICLE/SOCIAL, common/overrides, account capability protocol и отдельный интерактивный макет, без регистрации runtime endpoints и изменения схемы/БД.
- 46 Jest tests/5 suites и targeted TypeScript пройдены. Запрет реальной отправки сохранён. Итог/ограничения — STAGE_UNIVERSAL_1.md; внедрение новой модели ещё не выполнено.

# Этап E — интерфейс Бэтти

Объектный обзор/каталог/карточка, rich master editor и append-only history/restore, derivatives/media, exact review и fake/manual dispatch UI, календарь и responsive/light-dark. Без новой SQL/dependencies/Temporal изменений. Исправлены dirty events редактора и обновление журнала. Фактические проверки/ограничения — STAGE_E_RESULT.md, инструкция — UI_ACCEPTANCE.md. F не начат.

# История изменений Бэтти

## 2026-12-14 — этап D

- A/B/C приняты владельцем. Добавлены exact revision/media/target approval и batch view confirmation, submit/return/revoke/history.
- Отдельные fake delivery commands/schedules/time zones/cancel/final gate/CAS/dedup/attempts/UNKNOWN и ручная USER_CONFIRMATION. Real publishing A deny-all сохранён; Temporal/native providers/UI не меняются.
- Additive SQL после verified pre-live backup и rehearsal; старые101 таблица сохранены. Post-test105-table/media/17-trigger restore и полный restart прошли.
- Full build,unit30,PG46,HTTP192,safety15/HTTP12/gate3,native11+11/canary2,runtime56 hashes.7 healthy на14007.
- Утверждены постоянные40/25/60 GiB с оценкой peak; Docker4 CPU/6 GiB прежний, очисток нет. Документы/ограничения/следующий шаг — STAGE_D.md. После отчёта остановка до E.


## 2026-12-14 — первый локальный исходный Postiz

- Настроены Docker 4 CPU/6 GiB, изолированный btty-dev Compose, pinned linux/amd64 images, source build Node22/pnpm10, named volumes и приватные секреты. Код Postiz/lockfile сохранён.
- Устранены BuildKit DNS, адрес healthcheck Temporal, Nginx stdout под PM2 и публикация loopback через отдельный gateway без секретов.
- Созданы локальный владелец/workspace, проверены upload, DRAFT create/edit, API авторизация/календарь и сохранность после down/up. Семь сервисов healthy, 11 повторных проверок прошли.
- Визуальный browser test заблокирован политикой доступа и остаётся невыполненным. Реальных подключений/публикаций нет.
- Ресурсы: около 1,97 GiB контейнерной RAM, 63 GiB свободно, VM 4 CPU/6 GiB. Команды/протоколы/ограничения — FIRST_LOCAL_RUN/PROJECT_STATUS. Дальнейшая разработка ждёт владельца.

## 2026-12-13 — исследование

- Изучена текущая рабочая папка WordPress; отдельного приложения Postiz не обнаружено.
- Прочитаны актуальный tree и ключевые исходники Postiz main; зафиксированы SHA, release v2.26.4 и canonical compose.
- Проверены лицензия, черновики, create/update API, worker/Temporal, провайдеры и ограничения.
- Подготовлены требования, архитектура, дорожная карта, риски, проекты API/размещения и AGENTS.
- Прочитан список Make; активный процесс подтверждён без просмотра blueprint, запуска или изменения.
- Документы сохранены локально в btty-research. Правила .gitignore существующего WordPress-репозитория исключают эту папку; они не менялись. Перенос в отдельный репозиторий ожидает согласования.
- Приложение не запускалось; infrastructure, fork, deployment, публикации, реальные уведомления и покупки не выполнялись.

Реализованных функций Бэтти пока нет. Все технические ADR имеют статус «предложено».

## Проверка комплекта документов

Проверены 14 Markdown-файлов: локальные ссылки ведут на существующие файлы, code fences сбалансированы, ошибок декодирования UTF-8 нет. Проверка завершилась с кодом 0. Хеш отслеживаемого git diff существующего сайта до и после записи документов совпал: b67bf448f307433487ab7148850e7c1cc49e460a3fa50e963cc829b1dacdc44b.

Это проверка документации и отсутствия изменений в отслеживаемом коде сайта. Сборка приложения, unit/integration/e2e, live API, нагрузка, мобильный UI и восстановление не запускались: приложения Бэтти ещё нет, его запуск не входил в согласованный этап.

## 2026-12-13 — решение о локальной разработке

- Принят ADR-013 по прямому указанию владельца: первоначальная разработка и основные тесты полностью на MacBook, VPS/DNS отложены.
- Проверены Intel i9-9880H, 8 ядер/16 потоков, RAM 16 GiB, около 30 GiB доступного диска, версии инструментов, Docker socket и порты Local.
- Подтверждена linux/amd64 в манифестах 10 образов без скачивания слоёв; сохранены index digests.
- Выбран отдельный Compose dev-контур с pinned Node/pnpm, named volumes, изолированными сетями/портами; определены CPU/RAM и условие дискового запаса до install/pull/build.
- Созданы LOCAL_DEVELOPMENT, MIGRATION, IMAGE_MANIFESTS.json и действующий AGENTS.md внутри папки Бэтти. Архитектура, deployment, roadmap, решения, риски, security, источники и README согласованы с локальным этапом.
- Ничего не установлено, Docker/контейнеры/туннели не запускались, Local/Make/DNS не менялись; backup/restore и runtime tests ещё не выполнялись.

Проверка обновлённого комплекта: 17 Markdown-файлов, один JSON-пример и 10 записей image-index manifest; локальные ссылки, таблицы, code fences, UTF-8 и формат SHA256 проверены без ошибок. Хеш отслеживаемых изменений WordPress совпал с исходным. Выполнены только статические проверки документации и read-only диагностика; Compose validation/runtime/restore ждут реализации и ресурсных условий.

## 2026-12-13 — отдельный репозиторий и подготовительный аудит

- Подтверждена конфигурация локальной среды; приняты ADR-001 и ADR-014, обновлены инструкции и дорожная карта.
- Создан GitHub-форк ltchk/btty и отдельная папка /Users/pavelletucka/Projects/btty, origin/upstream настроены.
- Получен shallow clone стабильного v2.26.4, commit 2174aebd2a17663f7617c6e84d481e81a67130d0, создана ветка btty/main. Полная история upstream сохраняется на GitHub; локальное расширение истории перед merge ещё предстоит.
- Комплект документов скопирован в docs/btty и актуализирован, создан постоянный корневой AGENTS.md. Исходный комплект в Local Sites сохранён; upstream LICENSE и материалы сохранены.
- Выполнен дисковый аудит без удаления. Частные таблицы сохранены только в исключённой .local/reports; список личных файлов не публикуется. Целевой запас 60–80 GiB ещё не достигнут.
- На подготовительном этапе ничего не удалялось; зависимости/образы не загружались, Docker-контейнеры, туннели, app и тестовые публикации не запускались. WordPress, Make, DNS и VPS не изменялись.

Проверки этого этапа относятся к документации, Git и read-only аудиту. Runtime/build/restore остаются невыполненными; работа остановлена перед действиями, требующими подтверждения подготовительного отчёта.

Проверка подготовленного комплекта: 17 Markdown-файлов, 40 локальных ссылок и JSON-файлы — без ошибок; code fences сбалансированы. Контрольная сумма отслеживаемого git diff WordPress совпала с исходной: b67bf448f307433487ab7148850e7c1cc49e460a3fa50e963cc829b1dacdc44b. Это статические проверки, не тестирование приложения.

## 2026-12-13 — разрешённая очистка и диагностика Docker

- Проверены отсутствие активных updater/package manager и открытых файлов в двух кэшах; очищены только кэш обновлений Codex и npm _cacache (около 3,05 GiB). Настройки и история не затрагивались, Codex не завершался.
- По ответу владельца кэш Chrome пропущен, браузер оставлен открытым. Другие файлы не удалялись.
- Запущен существующий Docker Desktop только для диагностики; выполнены system df -v, inventory/inspect образов, контейнера, тома, сетей, builders и кэша. Секреты контейнеров не выводились и не сохранялись.
- После проверки нулевого числа работающих контейнеров Desktop штатно остановлен. Docker-объекты и базы сохранены; prune, pull, app install/start не выполнялись.
- Частный отчёт и конкретные кандидаты сохранены в исключённой .local/reports. Обновлены постоянные инструкции, статус, архитектура и дорожная карта. Порог 60 GiB пока не достигнут; работа приостановлена до подтверждения владельца.

Это диагностика среды и статические проверки документации, а не испытания Postiz/Бэтти. WordPress, Make, DNS и VPS не изменялись.

Статическая проверка обновлённого комплекта: 18 Markdown-файлов, 45 локальных ссылок и JSON — без ошибок; diff --check пройден. Контрольная сумма отслеживаемых изменений WordPress совпала с исходной. Приложение и восстановление не тестировались.

## 2026-12-13 — третья согласованная очистка

- Очищены десять проверенных восстанавливаемых кэшей (2.57 GiB), без профилей/истории/расширений/Chrome/данных проектов.
- По точным ID удалены все 88 согласованных BuildKit records; отдельная frontend-запись удалена с одиночным ID-фильтром. Все существующие image IDs/tags/digests, контейнер и том проверены без изменений.
- Основной Resolve удалён штатным сценарием (5.61 GiB), но root-остатки требуют admin rights. Контрольные суммы 81 файла project library совпали. Удалены 0.41 GiB отдельных архивов установщиков Blackmagic; общие компоненты и пользовательские данные сохранены.
- Graphisoft uninstaller отказал в admin privileges; по отдельному выбору владельца Graphisoft оставлен до ввода пароля на Mac. CodeMeter сохранён. Полная деинсталляция приложений не заявляется.
- Docker.raw автоматически вернул около 9.39 GiB без helper/reset/shrink; Desktop остановлен. Свободно около 52.81 GiB; порог 60 не достигнут.
- Созданы PROJECT_STATUS.md и DISK_BUDGET.md, обновлены постоянные инструкции и состояние. Никаких Postiz install/pull/build/start, реальных публикаций, изменений Local/Make/DNS/VPS. Детальные журналы/ID — только исключённая .local/reports.

Проверки этапа: все 88 разрешённых cache ID отсутствуют; защищённые образы/теги/digests, контейнер и том сохранены; 81 файл библиотеки Resolve сверён по SHA256. Проверены 20 Markdown-файлов, 57 локальных ссылок и JSON; ошибок не найдено. Сборка/запуск/restore Бэтти не выполнялись.

## 2026-12-14 — редакционное ядро, этап A

План утверждён с уточнениями владельца. Выполнены backup/restore 91 таблицы и одного файла; baseline/migrations без изменения прежних данных, startup history/drift gate, запрет внешней отправки по общим API/worker/provider paths. Unit 11, compiled 15, HTTP 12 и regression 11 проверок прошли; полная source rebuild успешна. Temporal workflow/schema.prisma/lockfile сохранены. Docker Hub timeout обойдён локальным derived build из прежнего verified image, без изменения зависимостей. Проблемы и ограничения описаны в STAGE_A; реальные сети/Make/WordPress/DNS/production не тронуты. После A — остановка до подтверждения B.

## 2026-12-14 — этап B / каноническая статья

По решению владельца пересмотрена концепция Master Article SSOT. Добавлены Case/CaseRevision/Publication/Revision, session API, immutable history, restore, tenant/role/CSRF/version/idempotency checks. Master edit инвалидирует freshness derivatives без перезаписи. Свежий backup/restore 91 таблицы перед migration, 95 таблиц после tests и четыре triggers после restore проверены. Full build + unit16/DB8/HTTP35/safety15+12/regression11 и повторный restart пройдены. Ресурсное исключение одноразовое, floor40, Docker4/6, permanent60 сохранён. Итоги и ограничения — STAGE_B. C/Agent/OpenAI/Make/реальные сети не начаты.


## 2026-12-14 — C: код и сборка, runtime pending

Добавлены DERIVED rich drafts, history/provenance/restore, immutable media snapshots, durable sync/CAS/dedup/no-change/manual conflict contracts, import receipts и explicit Postiz draft links. Новых dependencies/Temporal изменений нет. Full frontend/backend/orchestrator build exit0, unit27/27, prebuild PG/filesystem26/26, SQL rehearsal restored/empty/repeat deploy passed. Рабочая БД пока не изменена: post-build59,87 GiB ниже постоянного minimum60; требуется отдельное решение ресурса перед remaining acceptance/start. Подробности и pending checks — STAGE_C.md. Guard A сохранён, реальные подключения/UI/D не начаты.

## 2026-12-14 — C завершён локально после отдельного ресурсного разрешения

Владелец разрешил завершение при59,5/stop55; defaults60/25 и Docker4/6 прежние. Итоговый C image прошёл compiled26/safety15, HTTP97/negatives12/gate3/native11+11/persistence/2 post-restart publishing canaries. Свежая working backup95-table и post-test101-table/public+private media restore пройдены; SQL применён с сохранением прежних значений.7 healthy на14007. Источники43 совпали с runtime. Read-only storage review и40/25 рекомендации опубликованы в DISK_USAGE.md, ничего не удалялось/не перенастраивалось. D/реальные сервисы/UI не начаты. Предыдущая запись runtime pending заменена этим итогом.


## J0 — после визуальной приёмки E

J0: исследован авторизованный кабинет PostMyPost; подготовлены аудит, proposed tokens и три самостоятельных master-first интерфейса. Новый UI приложения не реализован; ожидается выбор владельца. Зафиксирован экономный порядок проверок в AGENTS.md; обязательные меры безопасности сохранены.


## J1.1 — оболочка A

Реализованы единая BTTY навигация, scoped темы/шрифт, mobile drawer/bottom nav, доступ к исходным функциям Postiz. Сохранены общие providers, billing/roles и серверная защита A–E; смена org подтверждается до запроса при dirty. Выполнены целевые проверки и frontend-only сборка на принятом E image. Отчёт STAGE_J1_1.md; J1.2/C не начаты.


## J1.2 — обзор, каталог и карточка A

Новые компоновки собственных страниц Бэтти поверх прежних workspace/case/media API: master-first hub, server-side каталог, модальное создание/редактирование, сохранение локальных правок при409, доступ к истории и всем прежним редакционным функциям. Данные и права проверяет сервер; новые API/Prisma/Temporal/dependencies и оригинальные Postiz-компоненты не менялись. Целевые tests, backup/restore, runtime/browser и ограничения — STAGE_J1_2.md. J1.3/C не начат.


## J1.3 — одна статья в A и C

Редактор основной статьи получил полотно A, toolbar со стилями блоков/иконками, переносимый заголовок, реальные источники/структуру и media rail. C меняет только компоновку того же Tiptap/draft; mode toggle не сохраняет/не сбрасывает undo, selection, dirty или CAS. Existing history/diff/preview/restore переиспользуются в Dialog. Усилены409 restore/busy media/keyboard guards; отображается revision.number отдельно от publication.version. Server/Prisma/Temporal/dependencies/real publishing остаются неизменными. Целевые проверки/ресурсы и границы — STAGE_J1_3.md; J1.4 не начат.


## Визуальная корректировка после J1.3

По прямому указанию владельца самостоятельная палитра J0 заменена точными параметрами текущего PostMyPost:system font16/22.4,26/22px headings700, measured light/dark surfaces,10px radius/16px inset, исходные34 UI SVG. Изменены только presentation/CSS/static glyphs, без сторонних JS/font binaries или данных кабинета. Сохраняются API/editor state/A–E; J1.4 не начинается. Доказательства/ресурсы — POSTMYPOST_VISUAL_MATCH.md.
