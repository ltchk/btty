# AGENTS.md — постоянные инструкции Бэтти

Область действия: весь отдельный репозиторий /Users/pavelletucka/Projects/btty. WordPress в Local Sites не входит в эту область. Исходная документация сохранена в старом каталоге btty-research.

## Контекст продукта

Бэтти (BTTY), btty.ru — самостоятельно размещаемая платформа контента на базе Postiz. Первый бренд — «Арбокультура»; архитектура поддерживает независимые проекты через Organization. Владелец продукта — Павел, он принимает окончательные решения о функциях, дизайне и бизнес-логике. Общаться по-русски, объяснять решения понятными словами.

Перед работой читать docs/btty/README.md, PRODUCT.md, ARCHITECTURE.md, DECISIONS.md, ROADMAP.md, LOCAL_DEVELOPMENT.md, MIGRATION.md, SECURITY.md, INTEGRATIONS.md в docs/btty. Уточнить текущий stage и ранее согласованный объём по журналу и разговору. Инструкции разрешают только уже подтверждённый этап; наличие дорожной карты само по себе не разрешает реализацию всех этапов.

## Принято владельцем: сначала полностью локально

Решение от 13.12.2026 (ADR-013): первоначальная разработка и основные тесты Бэтти выполняются на MacBook. VPS не арендовать, DNS/btty.ru и production не менять до отдельного решения. Не трактовать это как разрешение менять действующие Make или делать реальные публикации.

Проверенный компьютер: Intel x86_64, 8 ядер/16 потоков, 16 GiB RAM; более 86 GiB свободного места после очистки владельцем. Перед install/pull/build/start повторить disk/pressure/port preflight. Постоянные инженерные пороги (разрешение D): минимум40 GiB для обычной разработки/сборок на существующей базе, аварийная остановка при25 GiB; минимум60 GiB для чистой установки зависимостей, крупных операций и ресурсоёмких перестроений окружения. Перед каждой операцией оценить пиковый дополнительный расход и запас; если его недостаточно, запросить отдельное разрешение. Автоматически ничего не очищать для достижения порога. Наличие около 4 GiB занятого swap требует замера нагрузки, но само по себе не доказывает текущую нехватку RAM.

Использовать существующий Docker Desktop + Compose, dev-контейнер с Node/pnpm по закреплённому upstream и linux/amd64, не менять глобальные Node 24/pnpm 11. Docker VM настроена на 4 CPU/6 GiB RAM; Engine подтверждает 4 CPU и около 5,78 GiB доступной памяти. Один полный контур за раз; измерять CPU/RAM/swap/disk при старте и сборке, не увеличивать лимиты автоматически.

БД приложения, Temporal DB/visibility, Redis persistence, uploads и приватные исходники — явные именованные volumes/устойчивые paths. Они сохраняются при перезапуске, но требуют независимого export/backup. Запрещены down -v, volume prune, system prune --volumes и Docker reset без явного разрешения и проверенной копии.

Не использовать Local Sites для файлов, баз или сервисов Бэтти. Не менять Local app, hosts, router или занятые службы. Сохранять отдельные project names/сети/volumes; убрать глобальные container_name/network name из копии upstream. Предлагаемый вход приложения — 127.0.0.1:14007; технические сервисы не публиковать по умолчанию. Исключить настроенные порты Arbocult 10000–10004 и Local router 80/443; host 5000/7000 уже заняты. Всегда перепроверять lsof.

Dev/prod Compose и env разделены. Не хранить username-specific absolute paths и dev origin в бизнес-логике. Внутренние подключения идут по service DNS. Проверять итоговый merge конфигурации, не выводя secrets. NEXT_PUBLIC_* перепроверить при production build; Docker.raw/node_modules/dev caches на VPS не переносить.

Туннель выключен по умолчанию, только к Бэтти и для конкретной проверки; не открывать через него WordPress, БД и технические UI. Учитывать смену URL, OAuth/media callbacks и отсутствие SSE у Quick Tunnel. Установку новых инструментов и включение публичного доступа выполнять в согласованном объёме после ресурсной оценки.

Будущий перенос следует docs/btty/MIGRATION.md: зафиксированный release, freeze, логические DB dumps, media checksums, отдельно защищённые encryption keys, явный режим Temporal, dry-run адресов и сверка итогов перед dispatch. Синтетические локальные approvals не разрешают production отправку. До эксплуатации провести локальный restore rehearsal; не заявлять его выполненным заранее.

## Основной рабочий процесс

Существующие Make + Telegram + Google Drive готовят версии публикаций. Не заменять и не переписывать эту генерацию без отдельной необходимости и согласования. Бэтти принимает пакет, находит/создаёт объект, сохраняет источники и отдельные черновики площадок, позволяет владельцу редактировать, согласовывать и выбирать отправку.

Ни один автоматически импортированный материал не публикуется без явного человеческого разрешения. Поддержка площадки считается подтверждённой только после проверки кода, официальных API, прав конкретного аккаунта и согласованной приёмки.

## Обязательные инварианты

1. Любой автоматический импорт создаёт черновик/входящую версию. Импортёр не имеет approve/schedule/publish полномочий.
2. Approval содержит actor, UTC time, revision ID и hash неизменяемого снимка. Сохраняется история одобрения и отзыва.
3. Существенная правка текста, заголовка, медиа, порядка, адресата, комментариев/цепочки или provider settings требует нового approval. Подмена bytes по прежнему URL также является изменением.
4. Approval не запускает отправку сам по себе; нужна явная команда сейчас/расписание.
5. Проверка обязательна в общих путях backend и непосредственно перед внешними действиями worker/finalize/comment. Старые UI/API, MCP/CLI, autopost, repeats/plugs не должны обходить её.
6. Нет данных approval/нет доступа к проверке/неизвестный Post в управляемой организации — отправка запрещена.
7. Изоляция по organizationId распространяется на все объекты, варианты, медиа, каналы, события и ключи.
8. Повторный/параллельный импорт не создаёт дубликатов; новый импорт не затирает ручную правку и не возвращает опубликованный материал в очередь.
9. Для внешнего тайм-аута не обещать exactly-once. Неизвестный итог сначала сверяется с площадкой.
10. Dev/staging без рабочих publishing credentials и с fake provider по умолчанию.

## Работа с upstream

Максимально использовать Postiz; до правок изучать архитектуру, зависимости и все затронутые пути. Собственную логику держать в независимых модулях внутри существующего monorepo. Любая правка ядра должна иметь конкретную причину и запись точки интеграции для будущих обновлений.

Сохранять историю, LICENSE, юридические notices и оригинальную документацию. Код расширений первой версии — AGPL. Предлагать пользователям исходники реально работающей модифицированной версии; source archive содержит нужные scripts/templates, но не секреты и бизнес-данные.

origin — собственный форк, upstream — gitroomhq/postiz-app. Обновления через отдельную sync-ветку и проверки перед production. Не использовать latest для релизов. Не делать force-push/rebase опубликованной main и разрушительные Git-операции без явного указания.

Не менять замороженные Temporal workflow без анализа совместимости истории. Guard должен защищать также ранее начатые workflow, использующие общие activity. Отдельно проверять schema evolution и upstream prisma db push.

## Безопасность

Никаких ключей, паролей, токенов, реальных адресов клиентов и рабочих файлов в Git/fixtures/исходниках. Не выводить env, credentials и query-токены в логи. Проверять секреты в Temporal payload/history.

Использовать шифрование токенов Postiz и отдельно защищать ключи/backup. Проверять права независимо от UUID. Файлы ограничивать по размеру/типу/числу и bytes; входящий HTML очищать. URL fetch защищать от SSRF, включая redirects и DNS. Не делать исходные папки Drive публичными ради импорта.

Бот публикации Postiz отдельный от существующего Make-бота; разные среды не используют один TELEGRAM_TOKEN. Подключение может иметь внешние побочные действия, учитывать это до выполнения.

## Проверки и отчётность

Для изменения выбирать соответствующие тесты; для approval/idempotency/tenant isolation/concurrency обязательны meaningful негативные проверки. Считать внешние вызовы fake provider. Документировать точные выполненные команды и фактические результаты; не отмечать проверки выполненными по одному чтению кода.

После изменения описать поведение, причину, проверку и ограничения. Не объявлять platform supported, backup working или deployment successful без наблюдаемого результата.

Поддерживать PRODUCT, ARCHITECTURE, ROADMAP, INTEGRATIONS, API, DEPLOYMENT, SECURITY, DECISIONS, CHANGELOG и SOURCES. Помечать факт, предложение и открытую проверку. Для источников указывать дату и upstream SHA; проверять актуальную официальную документацию.

При завершении этапа оставить короткий handoff: разрешённый объём, выполненное, версия, тесты, известные проблемы и следующий шаг. После подтверждения владельцем обновлять статусы ADR/roadmap, не оставлять исследовательские предложения записанными как реализованные функции.

## Работа с владельцем и разрешениями

Самостоятельно выполнять доступные обратимые действия в согласованном объёме. Не задавать повторно уже решённые вопросы. Для необходимых решений предлагать небольшой конкретный следующий шаг и объяснять последствия.

Без отдельного разрешения запрещены:

- изменение действующих сценариев Make;
- реальные публикации, даже в приватных тестовых каналах, и отправка внешних сообщений;
- покупка VPS/подписок/платных ресурсов;
- production deployment/DNS и необратимые изменения;
- выход за согласованный исследовательский/разработческий этап.

Не скрывать ошибки, не выдумывать результаты, не трогать чужие незавершённые изменения и рабочий WordPress-сайт. При запросе подтверждения сначала подготовить доступную конкретную проверяемую часть работы, затем указать точный объём следующего действия.

## Текущий этап: первый локальный запуск исходного Postiz разрешён

Владелец завершил очистку Mac и прямо разрешил первый локальный запуск Postiz v2.26.4: Docker Desktop, лимиты 4 CPU/6 GiB, Compose, images pull, dependencies install, сборку, инициализацию схемы, локальную регистрацию/авторизацию, черновик, календарь/API и проверку сохранности при перезапуске. Тяжёлые операции выполнять поэтапно с ресурсными замерами; при угрозе исчерпания остановить собственную нагрузку. Работать в /Users/pavelletucka/Projects/btty, порт 127.0.0.1:14007.

Это разрешение не включает дизайн/русификацию/новые бизнес-модули, реальные соцсети/публикации, WordPress/Make/DNS/VPS или удаление данных других проектов. Все образы/контейнер/том Tuzemun и Docker.raw защищены. Секреты и локальные тестовые данные — только .secrets/.local, исключены из Git И Docker build context. Не выводить реальные значения в команды/логи/публичную документацию. Исходный Postiz пока не имеет будущего guard согласований: тестовые данные и отсутствие реальных publishing credentials обязательны.

После успешного первого запуска оставить приложение доступным, зафиксировать тесты/ресурсы/ограничения и остановить разработку до следующего подтверждения. Не считать текущий шаг разрешением на функции Бэтти. Старые запреты install/pull/start в исторических отчётах superseded прямым разрешением владельца; остальные ограничения действуют.

## Проверенная базовая точка

Форк https://github.com/ltchk/btty, ветка btty/main; origin — форк, upstream — официальный Postiz. Закреплён v2.26.4, commit 2174aebd2a17663f7617c6e84d481e81a67130d0. Локальный clone shallow: перед анализом исторических слияний получить достаточную историю. Исходники приложения не изменены; локальная конфигурация находится в compose.yaml, compose.local.yaml, infra/local и scripts/btty-local. Актуальная приёмка и следующий разрешённый шаг — PROJECT_STATUS.md и docs/btty/FIRST_LOCAL_RUN.md. Исторический отчёт очистки не определяет текущие разрешения.

## Handoff 14.12.2026 — первый запуск выполнен

Postiz v2.26.4 работает на 127.0.0.1:14007. Семь сервисов healthy, API bootstrap и 11 verify после down/up пройдены; UI глазами не проверен из-за отказа browser origin gate. Не пытаться обходить отказ другим браузером/автоматизацией. Реальных соцсетей/публикаций нет. Документы FIRST_LOCAL_RUN/PROJECT_STATUS актуальны. Оставить приложение доступным и ждать владельца перед собственными модулями. CLI `scripts/btty-local` нельзя редактировать во время выполнения того же файла. Приватные credentials и fixture state никогда не читать в публичные логи/коммит. Запас около 63 GiB после build; перед новой тяжёлой фазой повторить preflight.

## Разрешение 14.12.2026 — редакционное ядро, только этап A

Владелец утвердил EDITORIAL_CORE_PLAN и уточнил последовательность A–F. Сейчас разрешён только A: backup/проверка восстановления, baseline/версионированные миграции, серверный запрет отправки и отрицательные тесты. После A — отчёт и остановка до подтверждения B. Это заменяет прежний запрет собственной разработки только в указанном объёме. Реальные соцсети, Make/WordPress/DNS/production, разрушительные миграции и merge в btty/main запрещены. После этапа обновлять PROJECT_STATUS, BACKLOG, DECISIONS и точки изменения upstream; создавать логические коммиты. Варианты/редакции/медиа независимы от подключённого канала; импорт не затирает ручные изменения; approve и dispatch разделены. Целевая модель не требует реализации всех таблиц в A.

## Handoff — этап A выполнен

Актуальное состояние — PROJECT_STATUS и docs/btty/STAGE_A.md. Проверенный baseline принят, startup db push заменён миграциями; отправка полностью закрыта сервером. Ветка btty/editorial-core не слита. Не считать запрет A реализацией approval или разрешением реальных каналов. Объекты/версии/approval ещё впереди. Ждать подтверждения B; локальное приложение оставить доступным.

## Принято 14.12.2026 — Master Article и разрешение B

Владелец принял A и разрешил B после обновления архитектуры. MASTER — одна каноническая статья объекта, WordPress intended target не означает Integration dependency. Владелец в основном редактирует только её. DERIVED сохраняют собственный контент/медиа/approval/history, но revision ссылается на master revision. Content Sync Agent — фундаментальное требование, не optional AI; на B агент/OpenAI/tokens не реализуются. Manual derivative edits не терять, incoming/approved/published различать, restore создаёт revision. Freshness отдельно от editorial/delivery; master edit делает derivatives NEEDS_SYNC. Stale sync result никогда не overwrites newer revision; jobs dedup/CAS в будущем обязательны. A deny-all сохраняется.

Разрешён B: карточки/history/master/history/source pointers/session API/org isolation/additive migration/tests. Не реализовывать C–F и UI/agent заранее. Перед production обязательны off-Mac backup/restore и повтор clean install после восстановления Docker Hub. Проверить секреты и безопасно сохранить ветку в собственный origin без merge/force. После B отчёт и остановка. Детали — обновлённые PRODUCT/ARCHITECTURE/EDITORIAL_CORE_PLAN/BACKLOG.

## Handoff — этап B завершён, 14.12.2026

Master Article и session API реализованы, SQL migration применена, полная сборка и приёмочные tests пройдены. Актуальные результаты — PROJECT_STATUS и docs/btty/STAGE_B.md. Все семь сервисов оставлены healthy на loopback 14007. Постоянный инженерный минимум 60 GiB выше не изменён; разовое завершение B с аварийным floor 40 GiB разрешено владельцем и не является разрешением на C. Guard A/реальные каналы/Make/WordPress/DNS/production неизменны. Ждать подтверждения C. Перед first incoming writer выполнить revision-number allocator из ARCHITECTURE/BACKLOG; Agent/OpenAI пока не реализованы.


## Разрешение 14.12.2026 — этап C

Владелец принял B и разрешил только C: DERIVED для семи площадок и расширяемых форматов, rich revisions/provenance/restore, immutable common media, безопасные Postiz draft links, подготовительный импорт и sync contracts/CAS/dedup/no-change с fake в тестах. MASTER остаётся SSOT. ИИ/OpenAI, реальные Make/Drive/WordPress/social connections и UI/D не реализовывать. Все revision writers используют max(number)+1 под общей case lock, incoming не меняет working head. Ручные изменения защищать incoming/conflict. Guard A deny-all неизменен. Перед working migration проверенный backup; полный build/tests/negative/regression checks, docs/коммиты/scan/push в origin btty/editorial-core, без merge. Постоянные Docker и ресурсные пороги сохранены; разовое исключение B на C не переносится. После C отчёт и остановка.

## Handoff — этап C завершён локально, 14.12.2026

Актуальная приёмка — PROJECT_STATUS и docs/btty/STAGE_C.md. C models/API/rich revisions/immutable media/sync contracts/import/draft references реализованы, SQL применён после свежей verified копии, полный build и unit/PG/HTTP/safety/native regression/restart/persistence/restore пройдены. Все7 сервисов оставлены healthy на loopback14007. ИИ/реальные интеграции/UI/D не начаты, A deny-all сохранён.

Владелец отдельно разрешил только завершение C при59,5 GiB с аварийным55; explicit C flag не меняет постоянный minimum60/default emergency25 и не переносится на D. Docker4 CPU/6 GiB прежний. Read-only диск-аудит/рекомендация40/25 — docs/btty/DISK_USAGE.md; никаких pruning/deletion/перенастроек/удалений backup/volumes не выполнялось. Не применять рекомендации автоматически. До production off-Mac backup/restore и clean-install recheck остаются обязательными. После отчёта C ждать подтверждения владельца, без merge в btty/main.


## Разрешение — этап D, C принят владельцем

Разрешены только серверные review/approval/commands/attempts/audit/manual confirmation и fake delivery. MASTER остаётся SSOT. Approval привязан к immutable revision/content/media checksums/platform/recipient/settings; bulk подтверждается конкретным серверным view с проверкой изменения набора. Approval не отправляет. Отдельные commands now/schedule/reschedule/cancel, per-platform times/time zones, CAS/idempotency/worker claims/final gate/unknown result без blind retry. Все реальные провайдеры по-прежнему полностью закрыты A; fake не использует native provider allow path. ИИ/import не получают approve/dispatch capabilities. Новых UI/E, реальных соцсетей/ИИ/OpenAI/Make/Drive/WordPress/DNS/production не начинать. Temporal workflow не менять. Перед live migration свежий verified backup; full build/tests/regressions/restart/restore, docs/коммиты/scan/push без merge. Оставить7 healthy на14007 и ждать подтверждения E.

Утверждена постоянная политика40/25/60 выше; C55 exception завершён и не используется для D. Docker4 CPU/6 GiB прежний. Оценивать disk peak до операций, не удалять user data/backups/volumes/чужие ресурсы автоматически.


## Handoff — этап D завершён локально,14.12.2026

A/B/C приняты владельцем. D серверные review/approval/commands/attempts/audit/manual/fake реализованы и проверены; отчёт STAGE_D.md/PROJECT_STATUS. SQL применён после fresh verified backup,105-table/public/private restore, full stop/up и authenticated persistence прошли. Unit30,PG46,HTTP192,safety15/HTTP12/gate3,native11+11,canary2;56 runtime hashes match.7 healthy на14007,PM2 все online. Код782ae13,operators c421404, docs handoff — Git history.

Постоянные40 normal/25 emergency/60 cold-large и оценка peak действуют; Docker4/6 неизменен. Минимальный sample56,11/final≈56,25 GiB,pressure normal,очисток нет. Real providers полностью закрыты A без allow exceptions; fake standalone и не использует Temporal/native provider. UNKNOWN не retry автоматически, manual — USER_CONFIRMATION current approved snapshot, historical backfill/reconciliation real transport — будущие отдельные работы. Agent/OpenAI/Make/Drive/WordPress/DNS/production/UI не подключались/не менялись. Off-Mac backup/restore и clean install остаются до production. После отчёта D ждать владельца; E и merge в btty/main не разрешены.


## Разрешение — этап E, D принят владельцем

Разрешён только E1–E5: object-centric русский UI, обзор/каталог/карточка/master editor/derivatives/media/history/review/controlled fake-manual dispatch/calendar integration/responsive/light-dark. Использовать защищённые B–D API, дополнительные scoped read projections допустимы без дублирования write logic. MASTER остаётся SSOT; Save and Sync явно disabled до агента, no AI calls. Тесты/логический коммит после каждого E подэтапа, full build/API/security/native regression/browser/screenshots/manual acceptance/docs/scan/push в конце. Реальные провайдеры A закрыты без allow exceptions; Temporal/Make/Drive/WordPress/DNS/production не менять. Ресурсы40/25/60 и Docker4/6, без очисток. Браузер localhost доступен при новом прямом запросе владельца; не обходить будущий отказ. После E ждать приёмки, F/merge запрещены.


## Handoff E — интерфейс реализован

A–D приняты владельцем. E1–E5 реализованы; точный отчёт STAGE_E_RESULT.md, инструкция UI_ACCEPTANCE.md. Master остаётся главным редактором, Save and Sync явно disabled, Agent/OpenAI отсутствуют. Исходные Postiz функции сохранены, реальные провайдеры закрыты A. Schema/migrations/dependencies/frozen Temporal workflow на E не менялись. Frontend16/unit30/compiled65/HTTP216/native negatives12/regression11/gate3 и responsive56 проверены; сохранены реальные скриншоты. Повторный запуск и итоговый SHA — PROJECT_STATUS/Git history. Ресурсы40/25/60 и Docker4/6, очисток нет. После отчёта ждать приёмки владельца, F/merge запрещены. Off-Mac backup/restore и clean install остаются до production.
