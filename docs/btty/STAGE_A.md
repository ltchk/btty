# Этап A — безопасность и база данных

Дата: 14.12.2026. Ветка `btty/editorial-core`. База Postiz v2.26.4 / `2174aebd2a17663f7617c6e84d481e81a67130d0`.

## Объём

Владелец утвердил план и разрешил только этап A. B–F требуют продолжения по принятому порядку; переход к B — отдельное подтверждение после этого отчёта. Объекты, версии, импорт и согласования в A не реализуются. Целевые требования независимости от каналов и защиты ручных правок зафиксированы в BACKLOG/DECISIONS/EDITORIAL_CORE_PLAN.

## База и резервная копия

Приложение и gateway остановлены на время согласованного экспорта. Созданы custom-format pg_dump, архив uploads, SHA-256 manifest и контрольные отпечатки содержимого 91 таблицы. Ключи и локальные credentials сохранены отдельно от архива, в защищённом каталоге .secrets/backups. Все копии находятся вне Git и Docker build context; права файлов 0600, каталогов 0700. Это локальная резервная копия на том же Mac, не защита от потери ноутбука.

Восстановление выполнено в новую БД с уникальным именем внутри существующего PostgreSQL и отдельный новый Docker volume медиа. App/worker к ним не подключались. Это проверка восстановления данных, не запуск второго полного стека или disaster-recovery production. Все 91 табличных отпечатка и один медиафайл совпали; schema drift=0. Тестовые БД/тома сохранены, рабочие данные и чужие Docker-объекты не удалялись.

Копия покрывает БД приложения и uploads. Состояние Temporal/Redis/Elasticsearch этим архивом не переносится; их прежние volumes сохранены.

Baseline сгенерирован установленной Prisma 6.5.0 из неизменённого schema.prisma: 91 таблица, 64 FK, 82 998 bytes SQL. SQL содержит создание схемы/таблиц/индексов и добавление FK; разрушительных операторов нет. Проверен deploy на пустой БД и adoption на восстановленной копии; повторный deploy не меняет данные.

Startup использует migrate deploy, сверку checksum применённых SQL и diff фактической схемы. Изменённая история, failed migration или drift не позволяют запустить PM2/worker. Baseline не отмечается автоматически при запуске существующей БД. Штатные package-команды db push/reset заблокированы; ручной прямой доступ администратора БД этой защитой не ограничивается.

Команды из корня проекта:

```sh
python3 infra/local/database.py backup .local/backups/NEW-NAME
python3 infra/local/database.py restore-check .local/backups/NEW-NAME
python3 infra/local/database.py prepare-baseline .local/backups/NEW-NAME
python3 infra/local/database.py migration-check .local/backups/NEW-NAME
python3 infra/local/database.py gate-check .local/backups/NEW-NAME
python3 infra/local/database.py adopt-baseline .local/backups/NEW-NAME
python3 infra/local/database.py verify .local/backups/NEW-NAME
```

prepare-baseline — однократная подготовка уже закоммиченного baseline, повторно не выполнять. migration-check использует свежую восстановленную БД; при повторном rehearsal сначала restore-check создаёт новую БД. Инструмент не выполняет DROP DATABASE, удаления volumes, reset или --accept-data-loss. Следующие миграции разрабатываются reviewed SQL, существующий baseline не переписывается.

## Серверная политика A

`libraries/btty/src/policy` запрещает внешние публикации без allow-ветки и env/API-key исключений. Согласования и разрешённой отправки пока нет. now/schedule/repeats/automation отвергаются до общей записи; прямые repository QUEUE и workflow-start также защищены. Новый Post через type=update явно создаётся DRAFT вместо опасного default QUEUE.

Перед token lookup/внешним действием в shared activities запрещены post/postPending/comment/finalize/pending/plugs. Worker получает non-retryable BTTY_PUBLISHING_DISABLED. Missing-post sweep не восстанавливает очередь. Дополнительные guards закрывают прямые automation/autopost/plug service calls. Защищены сами экспортируемые provider instances, включая прямой доступ MCP через socialIntegrationList.

Временно закрыты remote Tool/DashboardFunction methods и изменения профиля, пока нет проверенного read-only allowlist. Это ограничение A: provider metadata/список интеграций доступны, но реальные помощники подключения/настроек не считаются принятыми. Черновики, локальная медиатека и календарь сохраняются. Существующие Temporal workflow-файлы, сигнатуры activities, schema.prisma и State enum не изменены. Replay новых workflow не нужен, поскольку их изменения отсутствуют; полный replay исторических исполнений не заявляется. Старые mutating activity contracts проверяются прямыми вызовами compiled code.

## Испытания и известные проблемы

- Backup/restore: совпадение 91 таблицы и одного файла; schema drift=0.
- Migration rehearsal: пустая/восстановленная БД, repeat deploy, данные до/после adoption копии совпали.
- Startup gate: корректная история проходит; изменённый SQL и дополнительная таблица блокируются.
- Unit policy: 11/11, включая forged env, unknown mode, repeats, decorated/inherited helpers и счётчик внешних вызовов=0.
- Полная сборка frontend/backend/orchestrator с проверкой типов: exit 0.
- Compiled safety tests: 15/15; прямые старые activity contracts и общие services/repository. Матрица: 35 providers, 235 защищённых methods, network=none.
- HTTP runtime: 12/12 — now/schedule/status/date/repeat запрещены; исходный DRAFT сохранён; новый synthetic draft создаётся и редактируется без release.
- Регрессия Postiz: 11/11 — login/session/workspace, закрытая регистрация, API auth/неверный key, editor data, DRAFT, media checksum, calendar API, HTML app pages.
- Рабочая БД приняла baseline: все прежние табличные отпечатки совпали, backup SHA-256 проверен повторно, live schema drift=0. Все семь сервисов healthy на editorial-a.
- Новые UI-компоненты не менялись; визуальная browser/mobile приёмка этого этапа не выполнялась. Нет проверки реальной площадки, производительности под нагрузкой или полного disaster recovery.

Найденные и исправленные проблемы: Node process.exit обрезал SQL stdout на 65 536 bytes; экспорт переведён на exitCode с завершением записи и проверкой конца SQL, baseline пересоздан до применения к рабочей БД. Первая пробная миграция завершилась ошибкой только на тестовой БД. Первый запуск Jest завершился 137 при загрузке графа типов monorepo; isolated transform сократил тесты до нескольких секунд без увеличения лимита памяти. Production typecheck выполняется полной сборкой.

Docker Hub не отвечал (host HTTPS timeout). Первую сборку остановили до компиляции. Для локального этапа добавлен Dockerfile.stage-a: повторное использование существующего verified image `e4a5a08b36a16691530267c1839f79bf2293a0a9b97e349a295d0733fb250600`, те же установленные зависимости, полная пересборка приложения. Чистый Dockerfile сохранён. Локальный overlay использует тег editorial-a; исходный образ v2.26.4 сохранён. Lockfile/версии зависимостей не менялись. Чистая сборка с повторной установкой зависимостей на этом этапе не подтверждается.

Внешних публикаций, реальных подключений и сообщений нет. Make, WordPress, DNS/VPS/production не менялись. Приватные протоколы — .local/reports/stage-a и .local/backups/stage-a-20261214; секретные данные в публичный отчёт не включены. Изменения компонентов upstream перечислены в UPSTREAM_TOUCHPOINTS.md.

## Коммиты и следующий шаг

- 7845e4a — backup/restore и миграционный baseline.
- 87c18b5 — серверный запрет и отрицательные тесты.
- 87105f5 — локальная сборка editorial-a из проверенного базового образа.
- Документация и handoff — отдельный завершающий коммит.

Ветка не слита в btty/main и не отправлена в origin. Приложение оставляется доступным на http://127.0.0.1:14007 с запрещённой внешней отправкой. Перед B требуется подтверждение владельца. Сущности объектов/редакций/approval ещё не реализованы: следующая работа начинается с карточек и их истории по BACKLOG.

## Финальная проверка после restart

Повторный restart app/gateway прошёл; startup migration gate снова пропустил неизменённую БД. Все семь сервисов healthy, app/gateway OOMKilled=false и Docker RestartCount=0. Повторный regression smoke — 11/11; backup checksums и live schema drift=0 проверены повторно. Созданный на этапе synthetic draft остался ровно в одном экземпляре DRAFT с отредактированным текстом и без release/publishedAt.

Ресурсы: минимум свободного места во время успешной сборки 61,02 GiB, финальный замер 60.77 GiB; контейнеры суммарно около 2.11 GiB RAM. Docker VM 4 CPU/6 GiB сохранена. Все build pressure samples — normal (1); финальный pressure также 1, занятый swap около 4,89 GiB. Это короткие наблюдения, не нагрузочный benchmark.
