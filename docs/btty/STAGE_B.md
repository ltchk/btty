# Итоговый отчёт этапа B — Master Article

Дата: 14.12.2026. **Этап B реализован и проверен локально. Этап C не начат.**

Рабочий каталог `/Users/pavelletucka/Projects/btty`, ветка `btty/editorial-core`, база Postiz v2.26.4 (`2174aebd2a17663f7617c6e84d481e81a67130d0`). Приложение оставлено работающим на http://127.0.0.1:14007, образ `btty/postiz-local:editorial-b`. Все семь сервисов healthy.

## Принятая концепция и реализация

Объект имеет одну каноническую статью, Single Source of Truth. Владелец редактирует прежде всего её. Статья существует без подключения WordPress и без Postiz Post/Integration. Параметры будущей WordPress-доставки отделены от канонического содержимого. Производные площадок будут ссылаться на конкретные master revisions, сохраняя свой контент, медиа, историю и approval.

Дублирующие MasterArticle/MasterRevision модели не создавались. Используются четыре новые таблицы:

| Модель | Реализованное назначение |
| --- | --- |
| BttyCase | UUID, title, workDate, address, sourceDescription, sourceMaterials, workspace, business key и версия карточки |
| BttyCaseRevision | Append-only snapshot карточки, hash, actor, время, origin и номер восстанавливаемой редакции |
| BttyPublication | MASTER/DERIVED, отдельная версия, editorialStatus, syncStatus/syncGeneration, checkpoint проверки master |
| BttyRevision | title/body/format, hash, actor/origin, WORKING/INCOMING provenance/manualChanges, ссылки на master и restored revision |

Создание карточки и первой редакции статьи атомарно. Идемпотентный повтор возвращает те же IDs; другой payload с тем же ключом получает 409. Версии карточки и статьи независимы. Содержательная правка добавляет редакцию, идентичное сохранение — no-op. Restore создаёт новую редакцию и не изменяет старые. PostgreSQL-триггеры запрещают UPDATE/DELETE истории; составные FK защищают workspace/case/publication связи.

SourceMaterials связывают карточку с нормализованными Drive links и существующими Media своей организации. Проверяются ownership, deleted/status и формат ссылок; запросов к Drive нет. Это указатели на исходники, не реализация нового immutable файлового хранилища. Media bytes, импорт, производный CRUD и связи Postiz относятся к C.

Изменение MASTER транзакционно переводит DERIVED в NEEDS_SYNC и увеличивает syncGeneration. Их текст, версии и ручные изменения не перезаписываются. Проверено на синтетической DERIVED в изолированной копии БД. Статусы актуальности независимы от editorial/delivery.

Архитектура обязательного будущего BTTY Content Sync Agent описывает old/new master, base derivative, prompts/rules, manual changes, no-change verification, incoming conflicts, CAS/dedup и запрет новых неподтверждённых фактов. Agent/OpenAI/расход токенов на B отсутствуют. «Сохранить и синхронизировать» пока не является рабочим API-действием: неподдержанная директива отвергается, запуск задачи не имитируется.

## Реальный API

База — `/api/btty/v1`, только штатная пользовательская сессия.

| Метод | Путь | Поведение |
| --- | --- | --- |
| GET | /session | Роль и CSRF token текущей сессии/workspace |
| GET / POST | /cases | Список / атомарное создание карточки и master |
| GET / PATCH | /cases/:id | Чтение / редактирование с expectedVersion |
| GET | /cases/:id/history | История карточки |
| POST | /cases/:id/restore | Новая редакция из предыдущей |
| GET / PATCH | /cases/:id/master | Каноническая статья / новая содержательная редакция |
| GET | /cases/:id/master/history | История канонической статьи |
| POST | /cases/:id/master/restore | Восстановление статьи новой редакцией |

POST /cases требует Idempotency-Key. Mutations требуют Origin собственного frontend и X-BTTY-CSRF, связанный HMAC с cookie/session/user/workspace. USER читает, ADMIN/SUPERADMIN пишет; membership и disabled проверяются в БД на каждом запросе. Чужой UUID возвращает 404, stale version — 409, invalid/unknown fields — 422. Publishing/approval directives и подмена organizationId не принимаются. История пагинируется, HTML очищается существующим sanitizePostContent.

Новые экраны не добавлялись: интерфейс карточек и основного редакторского сценария относится к E. Календарь, штатный редактор и медиатека Postiz сохранены; глобальный дизайн и русификация не менялись.

## Миграция и сохранность

Новая additive migration: `20261214080000_btty_master_article`. Baseline A и существующий State enum не изменены. В оригинальной Organization добавлена только обратная Prisma relation, без нового физического столбца. Деструктивных SQL и reset не выполнялось.

До рабочей миграции создан свежий backup `.local/backups/stage-b-before-live-20261214`: pg_dump, uploads archive, SHA-256 manifest, ключи отдельно в .secrets/backups. Его восстановление в новую БД/новый том совпало по 91 таблице и одному файлу; схема сверена с pre-B schema. App после backup не запускался до явного применения reviewed migration.

Миграция ранее прошла на восстановленной копии и пустой БД, включая repeat deploy. При применении к working DB все 91 прежний табличный отпечаток до/после совпали. Startup migration gate затем подтвердил историю/checksum и schema drift=0.

После тестов создан дополнительный backup `.local/backups/stage-b-after-tests-20261214`. Он восстановлен и сверен: **95 таблиц, один файл, schema drift=0, все четыре BTTY-триггера восстановлены**. Это БД приложения и uploads; Temporal/Redis/Elasticsearch volumes сохранены, но их полный disaster-recovery этим архивом не доказан.

Повторный запуск app/gateway проверен на точных HTTP-created IDs: Case version 3, Master version 3, по три записи истории, совпадающий contentHash и отсутствие неожиданного Post. Повторный smoke подтвердил исходный DRAFT и прежний checksum медиа.

## Выполненные проверки

| Набор | Результат |
| --- | --- |
| Unit policy/contracts | 16/16 |
| Compiled PostgreSQL integration | 8/8 (общий тест и 7 сценариев) |
| HTTP API B | 35/35 |
| Compiled safety A | 15/15, 35 providers / 235 guarded methods, network=none |
| HTTP safety A | 12/12 |
| Regression Postiz | 11/11; после restart повторно 11/11 |
| Полная сборка frontend/backend/orchestrator | exit 0 с TypeScript checks |
| Rehearsal/backup/restore/live schema | все проверки пройдены |
| Post-restart publishing canary | 403 BTTY_PUBLISHING_DISABLED |
| Runtime source hashes | API/domain/schema/policy совпадают с checkout |

PostgreSQL integration использует настоящую отдельную БД-копию: 10 параллельных create, одинаковые IDs, конфликт другого payload, отсутствие Integration/Post, cross-tenant read/write/FK запреты, no-op/конкурентная правка, immutable history, restore, source Media ownership и HTML sanitization. Проверка свежести подтверждает NEEDS_SYNC при сохранении прежнего ручного derivative text.

HTTP проверяет cookie-only session, CSRF/Origin/session binding, роли USER/SUPERADMIN, create/read/edit/list, history/restore, idempotency, unknown directives, конфликт параллельных saves, независимые версии card/master и чужие workspace. Обычный API key не становится BTTY сессией; API импорта с отдельным token/scopes появится позднее.

Команды фактической приёмки:

```sh
python3 infra/local/run-monitored.py build --stage-b-resource-exception
python3 infra/local/stage-b-integration.py
python3 infra/local/database.py backup .local/backups/stage-b-before-live-20261214 --leave-stopped
python3 infra/local/database.py restore-check .local/backups/stage-b-before-live-20261214 --schema-reference .local/reports/stage-b/schema-before.prisma
python3 infra/local/run-monitored.py stage-b-apply --stage-b-resource-exception
python3 infra/local/stage-b-http.py
python3 infra/local/stage-a-http.py
python3 infra/local/smoke.py verify
python3 infra/local/database.py backup .local/backups/stage-b-after-tests-20261214 --leave-stopped
python3 infra/local/database.py restore-check .local/backups/stage-b-after-tests-20261214
python3 infra/local/run-monitored.py up --stage-b-resource-exception
python3 infra/local/stage-b-persistence.py
python3 infra/local/stage-b-db.py verify
```

Unit выполнялся в существующем source image с read-only checkout и network=none через infra/local/source-tests.sh. Compiled safety — Node22 `--test libraries/btty/test/compiled-safety.test.cjs` в editorial-b, network=none. Протоколы находятся только в `.local/reports/stage-b`, без публикации credentials/cookies/backup contents.

## Ресурсы и проблемы

Постоянный минимум 60 GiB в AGENTS.md не изменён. Владелец дал разовое разрешение завершить B при 59,83 GiB; только текущие build/apply/up запущены с явным flag, аварийный floor <=40 GiB и остановка при устойчивом critical pressure. Docker остаётся 4 CPU / 6 GiB; флаг не разрешает будущие этапы автоматически.

Успешная финальная сборка: минимум 61.30 GiB. Live apply/start: минимум 60.96 GiB. Аварийный порог не достигнут, все pressure samples — normal (1). Финальный короткий замер: 61.01 GiB свободно, 2.06 GiB суммарной контейнерной RAM, семь healthy services. App/gateway OOMKilled=false, Docker RestartCount=0. Это не нагрузочный benchmark.

Исправлены: нормализация Drive ID, совпадающего с сегментом пути, и round-trip sourceId; тест подтверждает повторное сохранение нормализованного указателя. Одна промежуточная сборка остановлена для включения этого исправления; финальная полная сборка и tests используют актуальный код. Проверка DOM sanitizer перенесена из Jest в compiled integration из-за несовместимой ESM DOM-зависимости Jest; сама реализация не подменялась.

Сохраняется ограничение A: remote provider helpers и отправка закрыты. Реальные подключения, публикации, Make, WordPress, DNS/VPS/production не изменялись. Существующие Temporal workflows и guard A не менялись. Clean dependency install повторно не выполнялся: source build использует прежний verified local image и те же installed dependencies; обязательная повторная проверка чистой установки после доступности Docker Hub остаётся в backlog.

Перед промышленной эксплуатацией обязательны независимые backup за пределами MacBook с проверенным restore. Наличие локальных копий не заменяет off-site backup. Визуальный UI/mobile и работа реальных площадок не считаются проверенными этим этапом.

## Файлы, коммиты и handoff

Ключевые новые компоненты: `libraries/btty/src/cases/*`, `apps/backend/src/btty/*`, четыре Prisma модели/SQL migration, unit/compiled/HTTP/persistence tests. Точки изменения upstream перечислены в UPSTREAM_TOUCHPOINTS.md. Обновлены AGENTS/PRODUCT/ARCHITECTURE/ROADMAP/BACKLOG/PROJECT_STATUS/DECISIONS/EDITORIAL_CORE_PLAN/API/SECURITY и журнал.

- cafac20 — концепция Master Article.
- bfce7e1 — модель и session API, первоначально pending acceptance.
- 3c1de6c — исправление нормализации исходников.
- 91ee913 — ресурсный контроль, безопасный backup/apply и проверки persistence.
- Финальные документы и сохранение ветки — завершающий commit/push после проверки секретов.

Ветка сохраняется обычным push в собственный origin `ltchk/btty`, без force и без merge в btty/main. Финальная проверка ищет известные локальные секреты, private-key blocks и private tracked paths в исходящих Git blobs; это не абсолютное доказательство отсутствия всех неизвестных форматов секретов.

**Этап C не начат. После этого отчёта остановиться до подтверждения владельца.** C должен реализовать derivatives/import/media/Postiz links, включая корректное выделение revision numbers при incoming; D — обязательный Content Sync Agent/approvals/dispatch. Разрешение B не разрешает эти этапы или реальные внешние действия.
