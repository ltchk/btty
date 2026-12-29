# Решения и вопросы

13.12.2026. ADR-001 (отдельный проект/форк) и ADR-013 (сначала локально) приняты; ADR-014 фиксирует подтверждённую конфигурацию и текущие ограничения. Остальные доменные ADR остаются предложениями. Принятая конфигурация и фактический запуск разделены: запуска ещё не было.

## Обязательные требования владельца

Postiz как основа; самостоятельный btty.ru; соблюдение AGPL; импорт только в черновики; человеческое одобрение с историей и повторное после существенной правки; сохранение текущего Make; независимость брендов; отсутствие секретов в Git; никакой покупки/реальной публикации без разрешения. Исследовательский этап предшествует масштабной разработке и размещению инфраструктуры.

## Принятое решение ADR-013: сначала полностью локально

Источник: прямое указание владельца в чате 13.12.2026. Статус: принято; запуск ещё не выполнен.

Разработка и основные тесты выполняются на MacBook; VPS пока не готов. Использовать Compose и подходящие CPU-архитектуре контейнеры, сохранять БД/медиа между перезапусками, исключить конфликт с WordPress Local Sites, отделить dev от будущего production, не зашивать адреса/пути ноутбука в приложение. При необходимости временный HTTPS-туннель; последующий перенос воспроизводится через export/restore.

До установки инструментов и запуска оценить ресурсы. Диагностика завершена: Intel i9, 16 GiB RAM, около 30 GiB свободного места; рекомендуемый ресурсный профиль и ограничения зафиксированы в [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md). Оценка не означает, что Docker limits уже изменены или install разрешён при нехватке диска. Сервер не арендуем, DNS не меняем. Порядок переноса — [MIGRATION.md](MIGRATION.md).

## Предлагаемые ADR

| ID | Решение | Основание и последствие |
| --- | --- | --- |
| ADR-002 | Модули в существующем monorepo | Повторное использование UI/backend/Temporal, меньше сервисов для сопровождения |
| ADR-003 | Organization как граница независимого бренда | Уже присутствует в Postiz; Customer не обеспечивает отдельную изоляцию |
| ADR-004 | Сохранить State Postiz из четырёх значений | Редакционные статусы Бэтти — отдельные сущности, меньше конфликтов upstream |
| ADR-005 | Approval по immutable revision + guard в worker | DRAFT и скрытая кнопка не закрывают штатные API и гонки |
| ADR-006 | API Бэтти с import-only token | Штатный API key Postiz позволяет schedule/now |
| ADR-007 | Drive bytes через Make на старте | Сохраняет существующие подключения, не требует широкого нового Drive OAuth; большие видео могут изменить решение |
| ADR-008 | Telegram + WordPress для первого сквозного процесса | Есть нативный путь; всё равно нужна приёмка ограничений |
| ADR-009 | Остальные площадки допускают manual delivery | API/права не обещаны; поддерживаем черновик/экспорт/ручную ссылку |
| ADR-010 | Собственный Docker-образ, pin version/digest | В stock upstream нет approval guard; latest мешает воспроизводимости |
| ADR-011 | Полный штатный Temporal на старте | Не менять надёжный scheduler без доказанной необходимости |
| ADR-012 | Локальные volumes, off-host backup | R2 и платные сервисы не обязательны до измерения потребности |

## Стратегия форка и upstream

Выполнено: origin — https://github.com/ltchk/btty.git, upstream — https://github.com/gitroomhq/postiz-app.git. Рабочая ветка Бэтти — btty/main от v2.26.4 (точный SHA в UPSTREAM_BASELINE.json); main форка оставлена upstream-веткой. Изменения — короткие тематические ветки; production releases — собственные теги btty-vX.Y.Z с указанием upstream base SHA. Полная история доступна на GitHub; локально shallow clone, перед merge получить нужную историю и теги. Не хранить отдельную бесконечную ветку с полной копией UI.

Upstream получать в sync-ветку, смотреть release/security notes и diff, объединять через reviewable PR. Применять доступные обновления регулярно и внепланово при security fixes. Сначала staging, затем согласованный выпуск production.

Изменения ядра ограничить точками расширения: Btty modules, hooks записи, approval/dispatch guard, регистрация модулей, минимальные UI-входы и схема. Вести список таких точек, проверять их после каждого merge. Региональные провайдеры по возможности в отдельных файлах; общие исправления можно предлагать upstream отдельным PR, без закрытых данных бизнеса.

Не делать rebase уже опубликованной main, force-push или автоматическое разрешение конфликтов безопасности. Не заменять audit/history при merge. Сохранять оригинальные LICENSE/README/docs; собственные описания хранить в docs/btty и аккуратно добавлять ссылку в README.

Особенно контролировать изменения write paths и Temporal activity names. Upstream workflow versions могут обслуживать старые исполнения; собственные workflow менять с учётом versioning, а shared guard должен защищать также старые вызовы.

AGPL-ссылка на исходники должна вести на исходник фактически работающего релиза с build/config templates, без секретов и реального контента.

## Открытые вопросы

| Вопрос | Что известно | Когда закрывать |
| --- | --- | --- |
| Какой ID объекта уже есть в Make? | В списке модулей есть Data Store | Аудит blueprint |
| Как версии и фото сопоставлены на Drive? | В списке есть Drive/Docs | Один типичный объект + blueprint |
| Сколько/какие видео передаются? | Размеры не изучены | До окончательного transport/API |
| Кто получает уведомления и каким ботом? | Потребность есть; бот приёма уже существует | После read-only аудита |
| VK: личная стена или сообщество? | Для бизнеса вероятно сообщество; штатный путь не доказан | До активации VK |
| Есть ли professional Instagram и права developer app? | Не проверено | До интеграции Meta |
| Допустим ли собственный TikTok app под intended use? | Direct Post конфликтует с internal utility сценарием | До разработки автопостинга |
| MAX: профиль/бот/канал прошли нужные проверки? | API и onboarding подтверждены документами | До коннектора |
| OK: нужные права/группа/тип публикации? | Официальный метод и permissions есть | До коннектора |
| Дзен: доступен ли официально RSS/API для канала? | Не подтверждено | Отдельная проверка в Студии |
| Где держать будущий production и независимые копии? | Сначала MacBook; VPS 4 vCPU/8 GB/80 GB+ остаётся оценкой | Только после локального MVP и отдельного решения |
| Как получить 60–80 GiB и проверить Docker limits? | Аудит выполнен: около 32 GiB свободно; условные кандидаты до 7,8 GiB; Docker reclaimable неизвестен; профиль VM 4 CPU/6 GiB пока не применён | После подтверждения отчёта, до install/pull/build/start |
| Какой срок хранения исходников и истории? | Не установлен | До рабочей загрузки |
| Переносить inline фото в WP или отдавать из Бэтти? | Нативные attachments не переносятся | До приёмки WP |

Не требуется ответить на всю таблицу сразу. Отдельный проект/форк уже подготовлен. Следующее решение — по результатам дискового аудита; аккаунты и инфраструктура уточняются по этапам.

## Принятое ADR-001: отдельный форк и рабочая папка

Владелец прямо поручил завершить эти действия на подготовительном этапе. Форк ltchk/btty и каталог /Users/pavelletucka/Projects/btty созданы, origin/upstream настроены, baseline закреплён. Документы скопированы в docs/btty; корневой AGENTS.md действует. Старый комплект не изменять и не удалять.

## Принятое ADR-014: локальная конфигурация и подготовительный барьер

Источник — подтверждение владельца в текущем этапе. Принят локальный профиль LOCAL_DEVELOPMENT: Intel linux/amd64, существующий Docker Desktop/Compose, pinned dev runtime, изолированные сети/порты и устойчивые данные, стартовый ориентир VM 4 CPU/6 GiB с измерениями. Конфигурационные файлы и лимиты VM ещё не созданы/не применены. Последующий production остаётся отдельным решением.

Сейчас разрешены аудит и подготовка репозитория. До отдельного подтверждения ничего не удалять, включая кэши, Adobe, node_modules и образы; не запускать контейнеры, не скачивать тяжёлые образы и не устанавливать зависимости. Рабочие проекты, Local Sites, пользовательские документы, БД и Docker volumes исключены из очистки. Частные результаты дискового аудита — только .local/reports, не GitHub. Само подтверждение профиля не снимает ресурсный порог 60 GiB и не является разрешением на запуск.

## Уточнение ADR-014: разрешения на очистку и диагностику

По прямому сообщению владельца разрешены очистка кэшей обновлений Codex и npm после проверки, а также диагностический запуск Docker Desktop. Выполнены; при запросе о закрытии Chrome владелец выбрал пропуск его кэша. Это исключение из прежнего запрета только для двух названных кэшей. Остальные удаления, Docker prune/объекты, рабочие проекты и личные данные остаются вне разрешения. Desktop после read-only диагностики штатно остановлен. Конфигурация 4 CPU/6 GiB ещё не применена; запуск Бэтти запрещён до нового решения и выполнения ресурсного порога.

## Уточнение ADR-014: третья очистка и защита всех образов

Прямым указанием владелец разрешил два набора приложений и безопасные технические кэши, а также ровно 88 выявленных BuildKit IDs. После отказа Graphisoft uninstaller в admin privileges владелец выбрал сохранить Graphisoft до ввода пароля на Mac. Ручное удаление Graphisoft не разрешено текущим выбором.

Все образы Tuzemun сохранять: прежнее предложение удалить 19 версий отменено этим требованием. Контейнер, volume и Docker.raw также защищены. Согласованные 88 cache IDs удалены с read-only preflight и точными ID-фильтрами; общая очистка Docker не разрешена. Порог 60 GiB остаётся инженерным минимумом; новый расчёт не является разрешением на install/pull/start. Подробный результат — PROJECT_STATUS.md.

## ADR-015 — редакционное ядро и поэтапное согласование (принято 14.12.2026)

Источник: прямое согласование владельца в чате. EDITORIAL_CORE_PLAN принят как целевая архитектура с уточнениями в BACKLOG.md. Разрешена реализация только этапа A до следующего подтверждения. Сущности Бэтти независимы от Integration; исходная, пользовательская, входящие, одобренная и опубликованная редакции различаются. Restore создаёт новую revision. Approve не разрешает dispatch автоматически; отмена до внешнего claim обязательна, после начала отправки гарантировать отмену нельзя.

## ADR-016 — безопасный фундамент A (принято, реализовано и проверено)

Без бизнес-таблиц B–D: baseline закреплённого upstream и переход с db push на migrate deploy с проверкой checksum истории и drift. Baseline существующей БД отмечается вручную инструментом только после backup/restore и rehearsal; автоматического resolve при startup нет. Политика A запрещает отправку во всех организациях без env/API-key обхода. Guards стоят до записи/очереди и до внешних действий worker; экспортируемые экземпляры провайдеров также защищены. Существующие frozen workflows не меняются. При переходе к D полный запрет заменяется проверкой конкретных revision/approval/dispatch только после fake-тестов.

Remote provider tools/dashboard helpers на A временно закрыты вместе с plugs/automation: без проверенного read-only allowlist они не должны давать альтернативный путь внешней записи. Это ограничение явно учитывается при будущей проверке интеграций.

## ADR-017 — Master Article SSOT (принято владельцем 14.12.2026)

Заменяет прежнюю независимую ручную редактуру площадок. BttyPublication.kind MASTER/DERIVED и единый BttyRevision, без дублирующих MasterArticle моделей. Content Sync Agent обязателен в целевом ядре, реализации на B нет. Конкретный master revision и provenance/manual edits задают происхождение derivatives. Freshness отдельно от approval/delivery; stale results CAS/dedup, no-change verification, three-way conflicts и published immutability обязательны. Подробности и границы B — ARCHITECTURE.md. A принят и не ослабляется.

## Операционное разрешение этапа B — 14.12.2026

Владелец прямо разрешил завершение B при исходных 59,83 GiB. Постоянный инженерный минимум AGENTS (60 GiB) не меняется. Только для текущих операций передан явный флаг --stage-b-resource-exception: аварийная остановка при <=40 GiB или устойчивом critical pressure, Docker 4 CPU/6 GiB. Удаления данных/volumes/чужих images запрещены. Это не разрешение C или production.

## ADR-018 — реализация и приёмка B (14.12.2026)

Master остаётся BttyPublication(MASTER)/BttyRevision, без дублирующих Article моделей. Реализованы четыре модели/session API/append-only history/tenant isolation и freshness invalidation. Reviewed additive migration прошла копию/пустую БД и working DB с сохранением прежних данных; post-test restore 95 таблиц подтверждён. Итоги tests — STAGE_B. B завершён локально, перед C ждать владельца. Нумерацию incoming вводить на C только с отдельным max allocator/working-head CAS, описанным в ARCHITECTURE.


## ADR-021 — C: производные редакции, snapshots медиа и безопасный sync protocol

14.12.2026, принято в реализации разрешённого C. MASTER — SSOT; platform/format — extensible keys, не per-platform таблицы. Rich content и immutable asset references входят в revision hash. Head отделён от глобального номера редакции, allocator max+1 под case lock. SyncJob сохраняет вход/правила/результат, dedup и CAS по master/head/generation/rules; no-change — audit без text revision; manual changes — incoming/conflict. История не уничтожается. Импорт session-only с sourceVersion receipts, новые source snapshots не перезаписывают working. Media берём из Postiz, snapshot bytes приватный content-addressed org storage; deletion заблокирован, backups охватывают оба volumes. Postiz link только explicit native root DRAFT, с divergence hash, без materialization/queue. Альтернативы отдельным master/per-social таблицам и слепому overwrite отклонены. Ограничения: agent/outbox/retry/UI/approval/dispatch ещё не реализованы; local storage only, orphan blobs не чистятся автоматически. Upstream patches перечисляются в UPSTREAM_TOUCHPOINTS.md.

## ADR-022 — C runtime принят техническими проверками; storage policy остаётся открытой

14.12.2026. C additive SQL прошёл restored/empty/live и startup gate, обновлённый app оставлен healthy после полного restart; факты — STAGE_C.md. Владелец разово разрешил completion при59,5 GiB с stop55; default minimum60/emergency25, Docker4/6 не менялись. Инвентаризация только read-only: каталог/backup малы, Docker images/cache — основной расход; shared bytes не суммировать повторно. Рекомендация40/25 для bounded warm операций и60 для cold/large требует отдельного решения; пока не применяется. Cleanup/GC/volumes/images/Docker.raw не менять без согласования. Свежая pre-live и post-test DB/media копии восстановлены, но off-Mac backup и clean install остаются blockers до production. D/agent/UI не разрешены этим handoff.

## ADR-023 — D approval/dispatch только fake, отдельная граница отмены

Принят к реализации по разрешению владельца. Существующие Publication/Revision дополнены active approval/reviewVersion/target. Четыре сущности Approval/Command/Attempt/ActionEvent отражают разные обязанности; approval immutable, event также idempotency receipt. Bulk confirm связывается HMAC digest конкретного view и повторным CAS набора. Freshness/review/delivery независимы. DB invalidation guards защищают всех writers, master stale trigger заменяет дублирующий application updateMany. Claim EXECUTING — консервативная граница гарантированной отмены. Только bounded fake provider с final gate под locks; native A guard не ослабляется, Temporal не меняется. Unknown не retry; manual confirmation имеет отдельный источник. Реальный transport/UI/AI — вне D. Подробности и фактические тесты — STAGE_D.md.

## ADR-024 — утверждённые ресурсы40/25/60

Владелец утвердил40 normal,25 emergency,60 cold/large; прежняя рекомендация DISK_USAGE теперь принята с явным бюджетом peak перед операцией. run-monitored проверяет также25+estimated growth+5 запас, крупная оценка≥10 требует60. Docker4/6 прежний, prune/удаления user data/backups/volumes/других проектов запрещены без отдельного согласования. Исторические C55/B40 исключения не используются на D.


## ADR-025 — техническое завершение D, не разрешение реальной отправки

14.12.2026. D migration/rehearsal/live preservation/105-table restore и full restart/persistence прошли. Full frontend/backend/orchestrator build,unit30,PG46,HTTP192,safety15/HTTP12/gate3,native11+11/canary2 подтверждены.56 runtime source hashes совпадают;7 healthy/PM2online,OOMfalse. Факты/границы/ресурсы — STAGE_D.md. A unconditional deny сохранён, fake transport не открывает native providers, Temporal workflow не меняются. Positive fake tests не являются приёмкой real API. UNKNOWN и manual provenance сохраняются при restart, слепого повтора нет. Остались off-Mac backup/clean install/real transport/reconciliation/UI; после D ждать подтверждения E, merge запрещён. Окончательная продуктовая приёмка D остаётся у владельца.

## ADR-026 — E: объектная навигация и защищённые UI projections

D принят владельцем. E разрешён последовательно E1–E5, F/real connectors не разрешены. /btty становится основным входом после авторизации; native routes сохраняются. Scoped CSS использует существующие theme tokens, глобальный redesign не выполняется. Workspace read projections с tenant filtering/strict bounded query/RepeatableRead показывают реальные counters и last activity по card/publication, не demo values; write логика остаётся B–D. UI freshness/review/delivery показывает раздельно, fake/manual provenance не скрывается. Agent action disabled. Tiptap base переиспользуется отдельно от channel-bound social store. Подробности и фактические проверки — STAGE_E.md.


## ADR-027 — канонический rich content без потери текста

Социальный Postiz Editor связан с каналом/store и его sanitizer намеренно ограничивает formatting. Для master переиспользуем Tiptap/extensions с отдельной article schema и BTTY canonical sanitizer; native социальный sanitizer/редактор не меняются. Unsupported visual HTML хранится/редактируется как source без молчаливого преобразования. History diff линейный по Unicode points (bounded100000), restore append-only. Preview собирает безопасные React nodes, не исполняет active markup/не загружает external media. Связанные с revision immutable media остаются отдельными refs; real transport A запрещён. Проверки round-trip/lists/links/images/long Cyrillic/XSS и live UI acceptance — STAGE_E.


## ADR-028 — защищённые inline media и ручная проверка актуальности

E media UI использует существующие Postiz storage/upload/Media и C immutable assets. Inline image marker btty-assets.invalid/assetVersionId связывается с тем же immutable RevisionAsset; renderer никогда не fetch marker как внешний URL, только scoped authenticated bytes. D snapshot gate разрешает лишь exact marker/data-attr/ref и checksum; unbound media и реальные провайдеры закрыты. Это не транспортный URL будущей WordPress публикации: real adapter/export mapping — отдельная реализация. Manual no-change UI требует человеческого сравнения и expectedMasterRevisionId, проверяемого сервером под case lock до job creation; это не ИИ и не approve/dispatch. История файлов и старые refs не заменяются новой версией. Модели/миграции не дублируются.


## ADR-029 — UI использует подписанный review и отдельный слой расписания

В E4 UI не вычисляет полномочия отправки самостоятельно: D signed exact preview/confirm и final gate остаются authority. Preview читает immutable revision ID, не текущий текст «по похожему заголовку». Unknown HTTP response повторяется с прежним receipt key/payload; UNKNOWN внешней попытки не retry. Calendar Postiz зависит от native Post/Integration/repeats; для независимых BTTY материалов его нельзя безопасно наполнить поддельными Post. Поэтому D command schedule читается отдельным scoped слоем, а оригинальный LaunchesComponent доступен вкладкой/исходным маршрутом. Real native dispatch не включается, Temporal не меняется.

## ADR-030 — E5: достоверное состояние редактора и журнала

Статус: реализовано и локально проверено; результаты STAGE_E_RESULT.md. Дата:14.12.2026.

Браузер localhost доступен при новом прямом запросе владельца; historical origin denial не обходился. При реальном просмотре обнаружены ложные dirty events Tiptap при смене editable и устаревшие заранее загруженные journal read models. Исправление: setEditable без emitUpdate, только docChanged сообщает содержательные правки; загрузка/блокировка/source update не переписывают draft. История/журнал запрашиваются при раскрытии, меняют read snapshot после review/command state changes. Активные READY/EXECUTING состояния обновляются каждые5 секунд только в видимом окне, без flow confirmation и параллельного запроса; есть явное обновление. Серверные CAS/approval/final gate остаются единственной защитой.

Диалог имеет доступное имя/focus trap, закреплённый заголовок и неизменяемые preview IDs. Restore добавляет редакцию после одного явного предупреждения, не сообщает об успехе отменённого действия. Сложный HTML остаётся source. Inline images требуют immutable ref/actual checksum. Ресурсы40/25/60 и VM4/6 не меняются, новая SQL/dependency/Temporal история не вводится.

Нативный upload принимает MP4, WebM отрицательно отклонён. UI не расширяет upstream MIME policy; демо использует локально закодированный H.264/MP4 и схемы. Системный Swift SDK оказался несовместим (SwiftBridging), его не исправляли/не переустанавливали; демонстрационный encoder использует существующий clang/Objective-C AVFoundation. Это operator fixture, не зависимость приложения.


## ADR-031 — J0: дизайн отдельно от работающего редакционного ядра

Статус: порядок работ утверждён владельцем; конкретный вариант интерфейса предложен, не утверждён.

Визуальная приёмка E отклонила UX/дизайн при предварительном принятии функциональности. До F/G/внешних интеграций проводится J0: исследование авторизованного кабинета PostMyPost, измерения, UX-аудит и три независимые компоновки карточки/master editor. Маркетинговый сайт/логотип/закрытые assets не копируются. Все предложения хранятся отдельно в design/j0 и не подключены к frontend build.

Каноническая статья остаётся SSOT; независимые freshness/approval/delivery и серверные гарантии A–D сохраняются. Прототип — demo в памяти браузера без API и провайдеров; его contenteditable/state handlers не заменяют Tiptap или server authority. Для J0 достаточно целевых browser/static/diff/secret checks; неизменные SQL/API/Temporal/build повторять не требуется. После демонстрации остановка до выбора владельца и нового согласования реализации. Рекомендация A + дополнительный C — предложение, не принятое продуктовое решение.


## ADR-032 — выбран интерфейс A и режим статьи C

Статус: выбор и план J1 утверждены; J1.1 принят, J1.2 разрешён отдельно, J1.3/C пока не разрешён.

A «Редакционный стол» становится основным интерфейсом Бэтти. C «Фокус» — дополнительное представление той же статьи, а не второй редактор или независимая версия. B не входит в реализацию. Сохраняются существующие модели/API/Tiptap и функциональность/защита A–E. Предложены единая BTTY оболочка с сохранением общих Postiz providers, scoped tokens и переключение A↔C без потери draft/undo и создания revision. Файлы, риски, этапы и проверки — UI_IMPLEMENTATION_PLAN.md. При подготовке ADR разрешалась только документация; последующие разрешения J1.1/J1.2 зафиксированы отдельно.


## ADR-033 — единая оболочка Бэтти с сохранением контекстов Postiz

Статус: J1.1 завершён и принят владельцем; реализация и runtime проверки — STAGE_J1_1.md.

Для точного /btty и /btty/* LayoutComponent сохраняет ContextWrapper/CopilotKit/Mantine/CheckPayment, shared media overlays, billing gate, impersonation и timezone, но не рисует native chrome. Для остальных маршрутов native chrome сохранён. BttyShell рисует единственную навигацию A, использует существующие OrganizationSelector/ModeComponent/NotificationComponent и источник native menu с теми же role/billing фильтрами. Новых моделей, API или publishing permissions нет.

OrganizationSelector получил дополнительное accessible select представление для Бэтти. Отказ от смены пространства проверяется до POST; успешная смена использует прежний endpoint и полный reload. Несохранённые редакторы регистрируются в useUnsaved; подтверждённый reload не запрашивает второе подтверждение. Серверный membership guard остаётся authority, произвольный showorg не даёт доступ. C не реализуется в J1.1.

Дизайн-токены и font ограничены .btty, используются существующие cookie mode/body light-dark, глобальная тема Postiz не меняется. Media/settings пока ведут в существующие /media,/settings до соответствующих J1.4/J1.5. Для локальной проверки новый frontend собирается из принятого образа E без install/сети/пересборки backend/orchestrator; Runtime source hashes обязательны перед сдачей. Полный холодный install остаётся отдельной задачей.


## ADR-034 — обзор и карточка A поверх существующих проекций

Статус: J1.2 завершён и принят владельцем; последующие J1.3–6 разрешаются отдельно.

Обзор и каталог используют прежние Workspace API и server-side search/filter/sort/pagination; карточка открывает краткий hub с главной канонической статьёй, источниками, общими медиа и сводками. Rich редактор, производные, медиа, согласование и история открываются по действию в существующих компонентах E. Новый редактор, модель состояния или backend endpoint не создаются; режим C остаётся J1.3. Пустая фотография обозначается нейтральной иконкой, числа и материалы берутся только из текущего workspace API.

CaseDetails/CaseHistory вынесены из workbench в единственные переиспользуемые компоненты. PATCH сохраняет expectedVersion и происхождение источников;409 оставляет локальные поля и запрещает повторную перезапись, показывая свежую серверную карточку для сравнения. Restore добавляет редакцию через прежний сервер. Модальное создание сохраняет idempotency key при повторе того же payload, dirty guards и разграничение ролей. Новая типографика ограничена обзором/каталогом/hub и не меняет стили rich editor.

Выдержка HTML для hub извлекается через inert template и выводится React-текстом: внешние картинки, scripts/iframe не монтируются. Медиа читаются через прежние защищённые URLs CaseAssetsProvider. Ссылки Drive — только сохранённые указатели, разрешены явные docs/drive.google.com HTTPS, импорта нет. Никаких изменений серверных прав, схемы, Temporal или разрешения внешней отправки. Проверки/артефакты и границы фиксируются в STAGE_J1_2.md.


## ADR-035 — один редактор статьи в A и C

Статус: J1.3 реализован и локально проверен; ожидается приёмка владельцем. J1.4 не разрешён.

MasterForm хранит прежние base/draft/media/CAS/conflict state. EditorLayout и useArticleFocus меняют только scoped layout и query focus=1; тот же ArticleEditor остаётся в том же месте React-дерева, без mode-dependent key/portal/setContent/PATCH. Класс на ближайшей BTTY shell скрывает её chrome только пока focus mounted; cleanup возвращает оболочку. Сохраняются Tiptap extensions/history/source fallback и явное сохранение. Escape уступает диалогам/inline link layer/select/IME, Ctrl/Cmd+S работает в области статьи и соблюдает busy/readonly/conflict guards.

A показывает источники объекта, структуру реальных HTML headings и материалы статьи; C убирает shell и источники, сохраняя структуру и медиа по запросу. История/предпросмотр используют существующие RevisionHistory/RichPreview внутри Dialog без размонтирования редактора. Исторический restore остаётся CAS + append-only;409 при save/restore не меняет draft и требует явного сравнения/принятия server head. Переключение режима не является сохранением. Title textarea меняет высоту по содержимому/ширине без усечения500-символьного заголовка.

Номер редакции отображается из immutable revision.number; expectedVersion остаётся publication.version (это разные значения после редакционных действий). Сохранённое одобрение не показывается как согласование несохранённых правок. Новых моделей/API/dependencies/Temporal/разрешений отправки нет; общая защита A–E и disabled Save and Sync сохранены. Фактические проверки и ограничения — STAGE_J1_3.md.


## ADR-036 — визуальные параметры PostMyPost вместо самостоятельной палитры J0

Статус: прямое указание владельца после J1.3, реализуется отдельная визуальная корректировка без начала J1.4.

Владелец потребовал совпадения шрифта, цвета, поверхностей, размеров/отступов и исходных SVG с PostMyPost. Ранний выбор собственных токенов J0 (14px/21, blue-grey palette, собственные UI glyphs) больше не является визуальной целью. Источник измерен в текущей авторизованной сессии:system stack16px/22.4px,26px H1/22px section headings700, card radius10/inset16,42px controls и light/dark HSL. Полные значения и происхождение — POSTMYPOST_VISUAL_MATCH.md.

Изменения изолированы в scoped postmypost.css и статических reference-icons.ts, presentation в собственных shell/dialog/ui и текстовые стрелки CTA. Нет сторонних JS, font binaries, пользовательских данных или сетевой зависимости от сервиса. Векторный markup постоянный, проверен XML whitelist, не принимает пользовательский HTML. Общие ModeComponent/NotificationComponent переиспользуются; их glyph decoration меняется внутри оболочки Бэтти без изменений запросов/состояния/бейджа. Смысл сущностей/статусов/действий, одно дерево редактора A/C, API/CAS/CSRF/guards/Temporal остаются прежними. Прямое разрешение копировать UI SVG заменяет соответствующее историческое ограничение J0; происхождение ассетов не скрывается.

## ADR-037 — J1.4: один media context и защищённые редакционные действия

Статус: реализован и локально проверен в разрешённом J1.4, 19.12.2026; результаты — STAGE_J1_4.md. Существующие модели/API остаются источником полномочий; новых сущностей и dispatch путей нет. Один CaseAssetsProvider с key=caseId обслуживает media picker/history/viewer; смена org управляется прежним BttyProvider. /btty/media выбирает объект из серверных страниц, не выгружает все assets рабочего пространства.

Создание производного черновика сохраняет стабильные variantKey/content/sourceMasterRevisionId для неоднозначного повтора; ручная правка использует CAS и не теряет draft на409. Human no-change acknowledgement относится к показанным publication/master snapshots и сбрасывается при их смене. Это не approval и не отправка. Медиа используют immutable version refs; ошибки привязки не запускают второй upload. Native Postiz остаётся доступен, исходные editor/Temporal/provider guards не изменяются.

## ADR-038 — J1.5: неизменяемое клиентское распоряжение и отдельный серверный контроль

Статус: реализован и локально проверен в J1.5; отчёт STAGE_J1_5.md. Существующие A–E API сохранены, новых моделей/полномочий нет.

useReceiptAction сохраняет payload/key до определённого результата и отличает выполненную запись от неудавшегося refresh. Conflict требует явного нового просмотра; preview token не подменяется автоматическим повторным согласием. Target snapshot сохраняет исходные CAS версии в диалоге. Клиентские guards/expiry/readonly — удобство интерфейса; server permissions, exact-view validation, approval/freshness/recipient/media/final gate остаются единственным источником разрешения. HTTP ambiguity разрешается повтором того же receipt, UNKNOWN внешнего эффекта — только сверкой без blind retry. Calendar использует существующую пагинацию, явно обозначая неполноту страницы. Native routes/theme/календарь сохраняются. Подробности — STAGE_J1_5.md.


## ADR-039 — J1.6: проверка принятого runtime и явные границы приёмки

Статус: локальный цикл завершён19.12.2026 с ограничениями STAGE_J1_6.md, ожидается решение владельца. Новых моделей/API/архитектурных компонентов не вводится. Для неизменного editorial-j1-5 повторно используются успешные tests/build;94 runtime hashes и targeted live proofs подтверждают проверяемый артефакт. Разовое разрешение допускает fresh backup/restore и demo writes ниже40GiB, но запрещает новые сборки/очистку; после сдачи исключение закрывается.

Только отдельный синтетический demo, accepted rows/media сохраняются. No-change — явная человеческая проверка конкретной master revision, без ИИ; approval не создаёт dispatch. Fake/manual результаты не разрешают real transport. Не заявлять непроведённые upload/zoom/physical keyboard/cross-browser проверки успешными. Компактные controls по прямому visual выбору владельца не доказывают touch44. CopilotKit provider остаётся для native hooks, облачный fallback не включается ради устранения504.


## ADR-040 — два равноправных сценария публикации

20.12.2026. Принято владельцем как продуктовое требование. Бэтти поддерживает статью с производными и ИИ-синхронизацией, а также самостоятельные социальные публикации без WordPress, MASTER и объекта работ. Версии, согласование, media snapshots, dispatch и история едины. Возможности native Postiz переиспользуются с сохранением серверной защиты на всех путях.

Архитектурное направление согласовано — общий ContentItem ARTICLE/SOCIAL, обобщение владельца существующих Publication/Revision и прочих таблиц, адаптер native composer и provider/account capabilities. Обязательны совместимость прежних immutable hashes и запрет фиктивных сущностей. По уточнению владельца левая часть «Создать» остаётся WordPress; стрелка — Пост/История/Reels / Shorts / Clips для независимых SOCIAL. Разрешён и выполнен только этап1: чистые контракты/отдельный макет, без рабочей миграции и нового сервера. Прежняя главная зафиксирована `d075ebb`. Подробности — [STAGE_UNIVERSAL_1.md](STAGE_UNIVERSAL_1.md). Внешняя отправка закрыта, следующие этапы не разрешены автоматически.

## ADR-041 — универсальный контент, этап2 и совместимый откат

Владелец принял этап1 и разрешил только этап2 на восстановленной копии, с сохранением working DB/UI и запрета отправки. Принята additive модель BttyContentItem ARTICLE/SOCIAL; прежние case-связи остаются для совместимости, новые основные связи используют organization/contentItem. V1 snapshots не переписываются, v2 имеет явную версию/владельца. COMMON не является доставляемым.

Откат приложения сохраняет расширенную схему и новые SOCIAL, при writerVersion=1 SOCIAL writers заблокированы. Нельзя удалять SOCIAL reverse SQL или заменять БД старым dump после появления новых записей. Старый startup gate продолжает проверять полную точную историю и схему; пакет совместимости несёт новые schema/history artifacts вместе с прежними binaries/client. Результат — STAGE_UNIVERSAL_2.md. Обратная миграция схемы и working deployment не разрешены. Этап3 требует следующего согласования.


## ADR-042 — единый draft API и точная привязка аккаунта

Этап2 принят, этап3 разрешён владельцем и проверен на изолированной копии. BttyContentItem остаётся единым владельцем ARTICLE/SOCIAL, общий API `/btty/v1/content` не создаёт параллельных редакций/approval/history. ARTICLE переиспользует cases/editorial внутри общей транзакции; SOCIAL сохраняет COMMON/STANDALONE без case/MASTER и допускает отсутствие каналов. Точный аккаунт хранится на назначении, несколько аккаунтов одной сети независимы.

Выбран snapshot индивидуальных overrides: отсутствие поля наследуется, явное пустое значение очищает, переданный override заменяет набор, `{}` возвращает наследование. Common PATCH частичный; полный список назначений архивирует удалённые без потери истории. ContentItem.version — общий монотонный CAS, включая legacy writers и assets; idempotency receipts живут в существующем ActionEvent и не обходят актуальные права. Duplicate копирует контент/новые media IDs, но не полномочия/команды/историю источника.

Capabilities выводятся сервером из native IntegrationManager, просмотренного adapter-кода, сохранённых scopes и состояния. VERIFIED не подтверждает live account/media payload или право отправки; Instagram story отдельно unverified без account_type. V1/unbound v2 snapshots сохранены; bound account входит в v2 и инвалидирует прежний approval при смене. Рабочее внедрение/новый UI и SOCIAL review/dispatch этим решением не разрешены. [API](CONTENT_API.md), [проверки/ограничения](STAGE_UNIVERSAL_3.md). Остановиться до решения по этапу4, реальные отправки закрыты.


## ADR-043 — общий review/dispatch и отдельные команды аккаунтов

Этап3 принят. На этапе4 обобщены прежние review/snapshots/commands/attempts/fake worker на ARTICLE/SOCIAL, без новой схемы или параллельного publisher. SELECTED и ALL_CURRENT_CONTENT подтверждают точный серверный набор; COMMON/архив/неподтверждённые форматы исключены. Account/revision/media/settings обязательны для нового approval. Старые IDs/snapshots/history не переписываются; draft без каналов остаётся допустимым.

Общий schedule и полные индивидуальные планы нормализуются до подтверждения. UTC/IANA/offset проверяются, изменение расписания — отдельное CAS-действие над командой; содержательная правка публикации отзывает approval. Команды независимы, частичный результат не сводится к успеху всего batch. UNKNOWN/expired lease не повторяются, FAILED_SAFE допускает только явный human retry. Shared owner locks и текущие role/account/bytes gates действуют непосредственно перед fake effect.

Native DTO/checkValidity/maxLength переиспользуются только offline; dimensions читаются из bound immutable файлов отдельным facade. Реальный SDK/HTTP/publisher не включается. Source API проверен на копии, working DB/UI/editorial-home-1 прежние. Этап5 и working deployment требуют отдельного решения. [Договор API](CONTENT_DELIVERY_API.md), [проверки/ограничения](STAGE_UNIVERSAL_4.md).

## ADR-044 — локальное рабочее внедрение универсального контента

Владелец принял5.1 и разрешил6: полный build, normal auth, fresh backup/restore, migration rehearsal, затем working migration/deploy14007. Выполнено с сохранением UI, исходных957 строк/17 файлов, всех текущих107 таблиц после read fix. Read-only workspace snapshots имеют ограниченный15s бюджет после наблюдённого P2028;8s PostgreSQL contention regression прошла. Writer/review/dispatch limits, guards, реальный deny-all и ресурсная политика прежние. Compatibility rollback сохраняет расширенную схему/SOCIAL. Итоговая приёмка владельца ожидается; real sends/ИИ/Make/внешние интеграции/DNS/VPS/merge не разрешены. [Отчёт](STAGE_UNIVERSAL_6.md).

## ADR-045 — единый редактор и независимые версии

Павел утвердил универсальный автопостинг с единым Editor.js, независимыми версиями и расширениями WordPress на основе возможностей аккаунта. 14007 — единственный постоянный локальный экземпляр. Для дополнительного приложения нужна просьба владельца. Изолированная БД допустима при проверке опасной миграции.

Решение уточняет ADR-040–044 в части пользовательского пути. Контракты ARTICLE/SOCIAL, прежние модели и история остаются действующими. Новая концепция определяет направление развития. Работа с реальными площадками и внешние публикации закрыты. [Архитектура](ARCHITECTURE.md) · [Аудит](PROJECT_AUDIT.md) · [План](ROADMAP.md).
