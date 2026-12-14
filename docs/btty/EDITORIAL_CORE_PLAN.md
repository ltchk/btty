# Редакционное ядро Бэтти — технический план

Дата: 14.12.2026. **Статус: целевой план утверждён владельцем 14.12.2026 с уточнениями; разрешён только этап A.**

Рабочий каталог: `/Users/pavelletucka/Projects/btty`. Ветка: `btty/editorial-core`, создана от `c95320a` (`btty/main`). База приложения: Postiz v2.26.4, `2174aebd2a17663f7617c6e84d481e81a67130d0`. Исходники apps/libraries, package.json и lockfile совпадают с этой базой. Первоначально документ подготовлен без изменения приложения. Последующее согласование разрешает этап A; принятый порядок A–F — BACKLOG.md, фактическое исполнение — STAGE_A.md.

## 1. Предлагаемое решение и границы

Добавить собственную предметную область в тот же monorepo и PostgreSQL. Карточка объекта объединяет исходные сведения, материалы и самостоятельные публикации. Postiz сохраняет редактор, календарь, медиатеку, подключения и Temporal. `Organization` остаётся границей рабочего пространства. Новый `BttyCase` не заменяет `Post`, а `group`, `batchId`, `Customer` и теги не используются как идентификатор объекта.

В текущий этап после согласования входят:

- Ручное создание/редактирование/архивация карточки; UUID, название, дата работ, адрес, исходное описание, ссылки Drive, общие фото/видео.
- Несколько независимых вариантов публикации, связь с существующими черновиками Postiz, история карточки и публикаций, редакционные статусы.
- Обязательное серверное согласование версии, отзыв после существенной правки, защита всех обнаруженных путей отправки; положительные испытания отправки только через fake provider.
- Изоляция организаций, конкурентное редактирование, стабильные внешние ключи и общий механизм идемпотентности; контракт будущего импорта и синтетические проверки доменного сервиса.
- Минимальные экраны объектов и проверки, миграции с сохранением существующих данных, документация точек интеграции с upstream.

Боевой импорт Make, Drive OAuth/скачивание по ссылкам, вебхуки наружу, новые провайдеры, реальные каналы и включение реальной отправки относятся к следующим согласованным этапам. Ссылки Drive сейчас сохраняются как метаданные: Бэтти автоматически их не открывает и не скачивает. Не меняются Make, WordPress, DNS/VPS, глобальный дизайн и текущий язык приложения.

В работающей локальной среде режим доставки остаётся `disabled`; fake допускается только в изолированных тестах с синтетическими данными. Успешный fake-тест не разрешает включение реальных каналов. Существующая закрытая runtime-сеть сохраняется.

## 2. Что подтверждено чтением установленной базы

| Файл / место | Факт и следствие для реализации |
| --- | --- |
| `libraries/nestjs-libraries/src/database/prisma/schema.prisma:476` | `Post.integrationId` и `publishDate` обязательны; `state` по умолчанию QUEUE. Поэтому вариант без канала хранится в Бэтти; любой создаваемый Post явно получает DRAFT. |
| Та же схема:227, 382, 1874 | Media и Integration принадлежат Organization; State содержит DRAFT/QUEUE/PUBLISHED/ERROR. Редакционные статусы добавляются отдельно, этот enum не расширяется. |
| `.../posts/posts.repository.ts:884` | upsert использует вложенные post IDs; `group` при сохранении может смениться, удалённые элементы цепочки помечаются deletedAt. Нужна стабильная связь по Post.id, включая элементы цепочки. |
| `.../posts/posts.service.ts:785` | `getPostsByGroup` загружает sibling-каналы по batchId. Для нового варианта создаётся отдельный batch, иначе редактор может открыть сразу несколько версий. |
| `.../posts/posts.service.ts:1224,1338,1354,1518,1543` | create/update, settings, attachments, status и date проходят через общие сервисы. `type=update` сохраняет прежний state и не перезапускает workflow; требуются перехват изменений и отзыв разрешения независимо от режима. |
| `.../posts/posts.service.ts:604,894` | `updateMedia` может менять Post.image даже при загрузке редактора; медиа нормализуются/конвертируются, `(post:ID)` разрешается в URL перед отправкой. Нельзя согласовывать только сырой текст и текущие URL. |
| `apps/orchestrator/src/activities/post.activity.ts:216,270,279,530` | postComment, postSocial, postSocialPending и finalizePost совершают внешние действия. В finalizePost передаются Integration и pendingData, явного внутреннего Post ID нет. Нужна durable-связь контекста отправки; неизвестный контекст запрещён. |
| `.../integrations/integration.service.ts:1078,1128`; `.../automations/automation.service.ts:1011` | Plugs и automations вызывают провайдеры отдельно. Одна проверка в PostsController их не закрывает. |
| `apps/backend/src/services/auth/public.auth.middleware.ts` | Штатный API key даёт широкий контекст организации; это не import-only credential и не доказательство человеческого согласования. |
| `apps/backend/src/api/api.module.ts`; `.../permissions/permissions.guard.ts` | Авторизация сессий подключается к явному списку controllers; отсутствие policy metadata допускает проход guard. Новые controllers должны получить явные auth и BTTY-проверки ролей. |
| `infra/local/entrypoint.sh`; `package.json` | Сейчас startup делает `prisma db push`; истории Prisma Migrate нет. Нельзя просто добавить migrate deploy поверх существующей БД без baseline. |
| `jest.config.ts`; `package.json` | Корневой Jest config ссылается на `@nx/jest`, не объявленный в корневом package.json. Нельзя обещать рабочий общий test script; нужен самостоятельный BTTY config на имеющихся Jest/ts-jest. |

Документы `docs/btty/*`, корневые AGENTS.md и PROJECT_STATUS.md прочитаны. Исторические сведения о незапущенном приложении не принимаются за актуальный статус. Владелец в текущем задании подтвердил визуальную проверку календаря, редактора и списка интеграций; это не приёмка будущих функций Бэтти. Повторный аудит площадок/Make, сборка и browser-тесты для подготовки этого плана не проводились.

## 3. Модели и связи

Имена ниже предлагаются для Prisma; SQL-таблицы получают `@@map("btty_...")`. ID новых сущностей — UUID в строковом поле, совместимом с text ID upstream. Дата работ — `DateTime? @db.Date`, без придуманного времени/часового пояса; времена событий — UTC `timestamptz`. Название обязательно; незаполненные дата/адрес/описание допустимы в черновике карточки.

| Модель | Существенные поля и ограничения |
| --- | --- |
| **BttyCase** | id, organizationId, title, workDate?, address?, sourceDescription?, transcript?, sourceSystem, externalCaseId, sourceRevision?, lockVersion, createdById, createdAt, updatedAt, archivedAt?. UNIQUE(organizationId, sourceSystem, externalCaseId); INDEX(organizationId, archivedAt, updatedAt, id). Для ручного объекта sourceSystem=`manual`, externalCaseId генерирует сервер один раз. |
| **BttyCaseRevision** | organizationId, caseId, number, snapshot Json, hash, actorId, reason, createdAt. UNIQUE(caseId, number). Снимок полей карточки, ссылок и списка материалов; изменения карточки тоже имеют историю. |
| **BttySourceLink** | id, organizationId, caseId, provider=`google-drive`, kind=folder/file/document, sourceId, canonicalUrl, label?, createdAt, archivedAt?. UNIQUE(caseId, provider, sourceId). URL с разрешённым HTTPS-host, без credentials/query-токенов; ID и нормализованная ссылка сохраняются вместе. |
| **BttyAsset** | id, organizationId, caseId, kind=image/video, sourceSystem, externalAssetId, label?, createdAt, archivedAt?. UNIQUE(caseId, sourceSystem, externalAssetId). Это логический материал объекта; одинаковые имена файлов не считаются одним материалом. |
| **BttyAssetVersion** | id, organizationId, assetId, number, mediaId? (штатный Media), privateStorageKey, sha256, sizeBytes BigInt, mime, sourceFileRevision?, readiness, createdAt. UNIQUE(assetId, number). Готовая версия неизменяема; новые bytes — новая версия. Локальный immutable key включает org/UUID/hash. |
| **BttyPublication** | id, organizationId, caseId, externalVariantId, providerKey, integrationId?, rootPostId? UNIQUE, currentRevisionId?, editorialStatus, lockVersion, archivedAt?, createdAt/updatedAt. UNIQUE(caseId, externalVariantId). Несколько вариантов одной площадки разрешены, их различает variant ID. |
| **BttyPostLink** | organizationId, publicationId, postId UNIQUE, role=root/comment, position?, active. Учитывает всю цепочку Postiz и выбывшие элементы; group/batchId не являются ключом связи. Один Post не принадлежит двум публикациям/объектам. rootPostId должен совпадать с активным root link. |
| **BttyRevision** | id, organizationId, publicationId, number, parentRevisionId?, origin=manual/postiz/import, sourceRevision?, disposition=working/incoming, snapshot Json, snapshotHash, renderVersion, actorId?, createdAt. UNIQUE(publicationId, number). Снимок всей цепочки, платформы/получателя, provider settings, заголовка, медиа, cover/alt/order, подготовленного содержимого. |
| **BttyRevisionAsset** | organizationId, revisionId, assetVersionId, threadPosition, position, role. UNIQUE(revisionId, threadPosition, role, position). Явная связь неизменяемой редакции с конкретными файлами; удаление из общей карточки не разрушает прежнюю историю. |
| **BttyApproval** | id, organizationId, publicationId, revisionId, snapshotHash, action=approve/revoke, actorId, occurredAt, targetApprovalId?, reason?. Append-only: отзыв — новая запись. Действительность определяется текущей редакцией, последним событием и текущими правами согласовавшего. |
| **BttyDispatchCommand** | id, organizationId, publicationId, revisionId, approvalId, generation, mode=now/scheduled, scheduledAt?, actorId, environmentId, status, createdAt. UNIQUE(publicationId, generation). Отдельное явное распоряжение отправкой; согласование само ничего не запускает. |
| **BttyPublishAttempt** | id, organizationId, commandId, actionKey, workflowId, activityId?, status, startedAt, finishedAt?, providerResultId/URL?, result Json?, errorCode?. UNIQUE(commandId, actionKey) фиксирует логическое действие: root/comment/finalize. Технические retries пишутся в аудит; начатая операция с неизвестным результатом не claim-ится заново. |
| **BttyAuditEvent** | id, organizationId, entityType/entityId, revisionId?, actorType/actorId?, action, requestId, occurredAt, metadata Json. Append-only; без токенов, исходного адреса и полных payload в обычных логах. |
| **BttyOutboxEvent** | id, organizationId, eventKey, eventType, entityId, generation?, payload Json, status, attempts, availableAt, deliveredAt?. UNIQUE(organizationId, eventKey). Сначала используется для надёжного старта/отмены внутреннего dispatch, без внешних уведомлений. |
| **BttyIdempotencyRequest** | id, organizationId, scope, key, payloadHash, status, resourceId?, response Json?, createdAt. UNIQUE(organizationId, scope, key). Общий ledger для ручных create/link/dispatch и будущего import; сохраняется в одной транзакции с результатом операции. |

Сущности доставки выделены потому, что approval, распоряжение отправить и результат внешнего вызова имеют разные жизненные циклы. Объединение их в boolean на Post создаёт обходы и теряет историю.

```mermaid
erDiagram
  Organization ||--o{ BttyCase : owns
  BttyCase ||--o{ BttyPublication : contains
  BttyCase ||--o{ BttyAsset : materials
  BttyAsset ||--o{ BttyAssetVersion : versions
  BttyPublication ||--o{ BttyRevision : history
  BttyPublication ||--o{ BttyPostLink : maps
  Post ||--o| BttyPostLink : linked
  BttyRevision ||--o{ BttyRevisionAsset : freezes
  BttyAssetVersion ||--o{ BttyRevisionAsset : referenced
  BttyRevision ||--o{ BttyApproval : reviewed
  BttyApproval ||--o{ BttyDispatchCommand : authorizes
  BttyDispatchCommand ||--o{ BttyPublishAttempt : records
```

### Изоляция и удаление

Все запросы выполняются с organizationId из проверенной сессии, worker-контекста или будущего ограниченного токена, никогда из произвольного поля тела. Внутренние BTTY-связи используют составные FK с organizationId и уникальные `(organizationId, id)` у родителей. Для связей на Post/Media/Integration предлагается добавить этим трём upstream-моделям `@@unique([organizationId, id])` и обратные Prisma relations: это дополнительные индексы, без изменения содержимого их бизнес-полей. Пользовательское членство и роль проверяются отдельно на сервере.

Начальная матрица прав: участник USER читает карточки своего workspace; ADMIN/SUPERADMIN создают и редактируют; согласование и распоряжение отправкой доступны SUPERADMIN данного workspace. Глобальный isSuperAdmin и impersonation сами по себе не дают редакционного одобрения. Расширение согласующих — отдельная настройка будущего командного процесса.

FK запрещают смешивание организаций; проверка соответствия публикации и медиа одному объекту выполняется в транзакционном доменном сервисе. Org scope не ограничивается фильтром UI. RLS в первой версии не вводится: это отдельное усложнение управления pooled connections, которое не заменило бы проверки приложения.

Историю, использованные bytes и business keys не удаляем каскадом. Рабочие сущности архивируются; ссылки истории — RESTRICT. Удаление Media, используемого редакцией, блокируется или становится только скрытием из медиатеки, при сохранении frozen bytes. Физическое удаление связанных Organization/User/Integration обрабатывается явно; прежняя история не должна исчезнуть. Политика срока хранения реальных материалов уточняется до их загрузки.

### Статусы

Редакционный процесс: DRAFT → IN_REVIEW → APPROVED либо CHANGES_REQUESTED → DRAFT. Архивация задаётся archivedAt. Доставка отдельно: NONE/SCHEDULED/RUNNING/SUCCEEDED/FAILED/OUTCOME_UNKNOWN/CANCELLED. Отображаемые «Запланировано», «Публикуется», «Опубликовано», «Ошибка» выводятся из доставки, а не произвольного PATCH статуса.

APPROVED остаётся Postiz DRAFT до явной dispatch-команды. Сохранение существенной правки создаёт новую revision, отзывает approval и отменяет ожидающую command; ещё не отправленный Post переводится в DRAFT. Обычная заметка/адрес карточки не отзывает одобрение, если они не используются в публичном содержимом. Подтверждённый PUBLISHED не возвращается в очередь; следующая редакция не переписывает результат уже совершённой отправки.

## 4. Сохранение, снимки, медиа и согласование

1. Новый объект и вариант создаются транзакционно вместе с первой редакцией, audit и idempotency-result. UUID/variant ID закрепляются до асинхронных действий. Post создаётся только при наличии допустимой Integration; при отсутствии канала остаются BttyPublication/BttyRevision без фиктивного подключения.
2. Для каждой связанной публикации используется отдельный Postiz batch; контентная цепочка принадлежит только ей. При привязке существующего root Post проверяются org, отсутствие другой связи и вся цепочка. Если он входит в batch с другими каналами, привязываемый вариант отделяется в собственный batch транзакционно, без удаления соседей и смены их текстов. В первой версии привязываем только DRAFT; импорт истории опубликованных Post — отдельная задача.
3. Редактор Postiz сохраняется. Его общий сервис записи получает ожидаемую revision/lockVersion и доверенный actor context; транзакция охватывает Post, связи цепочки, revision, отзыв и audit. `PostsRepository.createOrUpdatePost` получает transaction client, вместо независимых коммитов каждого Post. Уведомления/Temporal вызываются только после commit через outbox. Нет внутреннего HTTP-вызова собственного API.
4. Для BTTY-связанного Post запрос без expected revision не может молча затереть работу другого редактора: ответ 409/428 с предложением обновить данные. UI редактора передаёт маркер, полученный при чтении. Старые API/MCP могут читать и создавать черновики, но изменять связанный материал должны с маркером версии. Unlinked Post не получает права на отправку.
5. Общие медиа выбираются через существующую медиатеку; добавление к объекту проверяет организацию, bytes, MIME и готовность. Для первого этапа: фото до 10 MiB, MP4 до 100 MiB, не более 100 файлов на объект, JSON до 2 MiB; proxy/multipart overhead учитывается отдельно. Это стартовые лимиты, не измеренная потребность реального Make-пакета.
6. Приватные оригиналы хранятся вне публичного `/uploads`, в отдельном persistent volume `btty-private-assets`; чтение — через авторизованный BTTY controller. В общей Media остаются только явно выбранные публикационные копии. Доступный по URL файл Postiz не считается закрытым исходником. Перед разрешённой будущей доставкой публичный материал получает отдельный immutable key; перенос приватных bytes в публичный слой самим импортом запрещён.
7. Перед IN_REVIEW заканчиваются нормализация/конвертация файлов и подготовка конечного тела: короткие ссылки, `(post:ID)`, HTML/provider formatting, cover/alt и настройки. Для BTTY запрещается незаметное обновление frozen attachments в `updateMedia` при чтении/отправке. Новая нормализация становится новой редакцией; ошибка подготовки блокирует review, без fallback на прежние URL.
8. Snapshot содержит канонический JSON с версией алгоритма, SHA-256 содержимого и checksum каждой file version. Сортируются ключи объектов, порядок элементов цепочки/медиа сохраняется. В снимок не входят credentials; входят конкретные org, provider, Integration/internal recipient identity и параметры, влияющие на результат. Для старта исключаются непроверенные плагины и динамические поля, которые нельзя заморозить.
9. Одобрение принимает точные revisionId/hash, требует пользовательскую сессию и роль SUPERADMIN рабочего пространства (первый согласующий — владелец). API key, OAuth automation, chat agent и future import token не считаются человеком, даже если штатная роль API выглядит SUPERADMIN. CSRF token и проверка Origin применяются к BTTY mutations с cookie; impersonation не используется для одобрения.
10. Восстановление прежней версии копирует её в новую revision, а не меняет историю и не возвращает старое approval. Канал/его account identity после переподключения повторно сверяется; смена получателя аннулирует разрешение.

Файловая система не участвует в SQL-транзакции. Для загрузки сначала резервируются стабильные asset/version IDs и processing intent, поток пишется в закрытый staging с лимитами и checksum; затем атомарный rename и короткая транзакция отмечают готовность. Незавершённые intents восстанавливаются по тем же IDs, непривязанные временные файлы очищаются отдельной контролируемой процедурой. Ни review, ни отправка не используют неполный файл. Ошибка SQL не объявляется автоматическим откатом уже записанных bytes.

## 5. Серверный запрет отправки и гонки

В установке Бэтти защищаются **все организации и все Post**, включая не связанные с объектом. Неизвестный Post, отсутствие approval/command, ошибка БД или неподтверждённый контекст означают запрет. В этом этапе нет режима «неуправляемая организация» для обхода защиты.

- На входе create/status/date/schedule/now сервер требует действующий BTTY dispatch context для конкретной версии. Иначе 403 с понятным кодом `BTTY_APPROVAL_REQUIRED`/`BTTY_DISPATCH_REQUIRED`. Поддельный approvalId из тела не является доверенным контекстом.
- approve, edit, revoke, archive и dispatch сериализуются по одной publication: короткая транзакция с блокировкой строки/проверкой lockVersion. Создание command, generation, Post.state/date, audit и outbox атомарно. Уникальные ограничения и ограниченные retries разрешают конфликт транзакций; сетевые вызовы внутри транзакции не выполняются.
- Outbox запускает workflow с детерминированным ID, повторная обработка не создаёт вторую команду. `missing.post` sweep может восстановить только текущую валидную command, не любой QUEUE. Повторы `intervalInDays`, autopost, plugs и автоматические ответы/DM блокируются сервером в данном этапе, в том числе уже ожидающие задачи.
- Последний guard находится перед фактическим `provider.post/postPending/comment/finalizePost`, включая повтор после refresh. Проверяет текущие org/канал/approval/права, revision/hash, неизменность bytes, environment, command generation, архив и claim действия. Старый payload Temporal не считается источником истины; загружаются проверенные данные по ID.
- После claim RUNNING редактирование или отзыв, которые пытались бы изменить текущую отправку, получают 409 `DISPATCH_IN_PROGRESS`; отдельную следующую редакцию можно предложить позже. До claim правка/отзыв выигрывает гонку и блокирует действие. Завершившийся сетевой вызов нельзя отменить задним числом.
- По умолчанию все внешние publishing actions дополнительно запрещены режимом `disabled`. В fake-тестах guard допускает только зарегистрированный тестовый provider. Runtime-флаг сам по себе не даёт прав: требуются те же revision/approval/command проверки.
- `finalizePost` не получает Post ID в старом контракте: связь восстанавливается по Temporal workflow ID → durable command/attempt и fingerprint pending payload, сохранённому после postPending. Несовпадение или отсутствие связи запрещает finalize. Аналогично фиксируются шаги комментариев и результат root. Activity signatures/имена старых workflows не меняются.
- При падении после начала mutation или тайм-ауте — OUTCOME_UNKNOWN. После restart/истечения lease повторный вызов не отправляет заново; требуется provider reconciliation. Доступная будущая автоматическая сверка ограничивается реально подтверждёнными возможностями провайдера. Exactly-once для внешнего API не обещается.

Старые `post.workflow.v*.ts` остаются неизменными. Общие activities получают защиту и могут запретить старые исполнения без BTTY context. Для нового вызова достаточно существующего workflow только после проверки сохранения immutable payload; если понадобится менять последовательность команд, добавляется отдельная новая версия workflow с replay-проверкой, старые файлы не переписываются.

## 6. План миграций

Все файлы ниже только планируются. Каталог: `libraries/nestjs-libraries/src/database/prisma/migrations/`.

| Миграция | Содержание |
| --- | --- |
| `0_postiz_v2264_baseline/migration.sql` | Воспроизводимая начальная схема закреплённого upstream до BTTY. Для существующей БД отмечается applied только после сравнения фактической схемы; повторно CREATE TABLE не выполняется. Для пустой тестовой БД применяется целиком. |
| `..._btty_editorial_core/migration.sql` | Cases/case revisions/source links/assets/asset versions/publications/Post links/revisions/revision assets/audit/idempotency; BTTY enums, FK, unique/indexes; составные unique индексы для Post/Media/Integration. Без преобразования или удаления прежних Post. |
| `..._btty_approval_dispatch/migration.sql` | Approval events, dispatch commands, attempts, outbox; ограничения для одной активной command на публикацию и одного действия на attempt key. Partial unique для активной command — явный SQL, сохранённый в миграции. |

Порядок после согласования:

1. Ресурсный preflight; приватный pg_dump приложения и export uploads с checksum/manifest, сохранение ключей отдельно. Проверить восстановление копии, до изменения рабочей БД. Dev и restore/test не запускаются как два полных стека одновременно.
2. Сравнить схему рабочей копии с baseline: это закрывает возможные дополнительные таблицы/DDL, созданные runtime-инструментами. Не выводить пользовательские строки/секреты. Непредставимые Prisma объекты сохраняются явным SQL; неожиданный drift разбирается до миграции, не устраняется reset.
3. Сгенерировать и прочитать SQL установленной Prisma 6.5.0, проверить на пустой БД и восстановленной копии; сверить старые IDs/counts/state/media checksums. Только затем baseline existing DB через `migrate resolve --applied` и применить reviewed migrations через `migrate deploy`.
4. В `infra/local/entrypoint.sh` заменить автоматический db push на проверку/применение версионированных миграций до запуска PM2. Baseline не отмечается автоматически при каждом старте. Старые db-push scripts не используются для запуска Бэтти; явные BTTY-команды получают guard от случайного применения schema push.
5. Миграционный сбой останавливает app/worker; запрещены --accept-data-loss, reset, down -v. Откат — совместимый образ или проверенная копия БД+медиа после остановки writers; автоматического удаления новых таблиц/истории нет.

Применяется общий schema.prisma, отдельного Prisma client/второй БД не создаётся. При upstream merge новые изменения схемы конвертируются в reviewed SQL migration; запуск stock entrypoint с db push поверх Бэтти запрещён процедурой выпуска.

## 7. Серверные модули, зависимости и файлы

Новый код размещается в `libraries/btty/src/`, alias `@btty/*`. Это библиотека текущего monorepo, без отдельного процесса. Направление зависимостей: contracts/domain → persistence/policy; Postiz hooks → policy; BTTY orchestration → Postiz adapter. Policy не зависит от PostsService, что предотвращает Nest DI cycle.

| Новые пути | Назначение |
| --- | --- |
| `libraries/btty/src/contracts/*`, `domain/*` | DTO, канонизация/hash, transitions, actor context, ошибки, versioned import schema |
| `libraries/btty/src/persistence/btty-persistence.module.ts`, `*.repository.ts` | Prisma transaction client, org-scoped queries, блокировки/уникальность |
| `libraries/btty/src/cases/btty-cases.module.ts`, `cases.service.ts` | Карточки, case revisions, Drive links, архив |
| `libraries/btty/src/media/btty-assets.module.ts`, `assets.service.ts`, `asset-storage.service.ts` | Bytes, private/frozen storage, checksums, ссылки Media, квоты |
| `libraries/btty/src/editorial/btty-editorial.module.ts`, `editorial.service.ts` | Варианты, snapshots, изменения и approvals |
| `libraries/btty/src/policy/btty-policy.module.ts`, `write-policy.service.ts`, `dispatch-policy.service.ts` | Низкоуровневые проверки без зависимости от Postiz services |
| `libraries/btty/src/postiz/postiz.adapter.ts` | Привязка/создание DRAFT, весь transaction context, отдельный batch |
| `libraries/btty/src/dispatch/*`, `audit/*`, `idempotency/*` | Commands/attempts/outbox, аудит и повтор запросов |
| `apps/backend/src/btty/btty-api.module.ts`, `cases.controller.ts`, `publications.controller.ts`, `assets.controller.ts`, `btty-session.guard.ts` | Маршруты с сессией, ролью и CSRF; импортный controller пока не включается |
| `apps/orchestrator/src/activities/btty-outbox.activity.ts`, `workflows/btty-outbox.workflow.ts` | Новая внутренняя обработка outbox, совместимая со штатным Temporal |
| `libraries/btty/test/*`, `jest.config.btty.ts`, `infra/local/editorial-smoke.py` | Unit, PostgreSQL integration, HTTP/worker negative cases и воспроизводимый smoke |

Изменения существующих файлов ограничиваются необходимыми точками:

| Файл | Причина |
| --- | --- |
| `.../prisma/schema.prisma`, новый migrations/ | Новые модели и FK/reverse relations |
| `.../prisma/posts/posts.service.ts`, `posts.repository.ts` | Атомарное сохранение + revision hooks; status/date/delete; подготовка frozen payload; запрет динамической подмены медиа |
| `.../prisma/database.module.ts` | Подключить policy для штатных services; BTTY persistence использует существующий PrismaService, без циклического импорта DatabaseModule |
| `.../prisma/media/media.service.ts`, `media.repository.ts` | Запрет потери bytes истории, org-scoped lookup для связанного контента |
| `.../prisma/integrations/integration.service.ts`, `.../automations/automation.service.ts` | Запрет plugs/automation mutations и проверка смены channel identity |
| `apps/backend/src/app.module.ts`, `api/api.module.ts` | Регистрация BTTY API и штатной session middleware для новых controllers |
| `apps/backend/src/api/routes/posts.controller.ts`, `public-api/routes/v1/public.integrations.controller.ts` | Прокинуть actor/expected revision в общие записи; редакционная проверка не ограничивается controllers |
| `apps/backend/src/api/routes/integrations.controller.ts`, `.../chat/tools/integration.trigger.tool.ts`, `.../integrations/integration.manager.ts` | Разрешать только проверенные read-only helper tools; запретить непокрытые внешние mutations |
| `apps/orchestrator/src/activities/post.activity.ts`, `app.module.ts` | Последний guard, stable attempt mapping, outbox registration; все старые версии используют общие activities |
| `.../prisma/autopost/autopost.service.ts`; `activities/autopost.activity.ts` при необходимости | Не допустить обхода через автоматическую генерацию/очередь; общий createPost тоже защищён |
| `tsconfig.base.json`, `package.json` | Один alias и отдельные scripts test:btty/migrate/verify; версии зависимостей сохраняются |
| `infra/local/entrypoint.sh`, `compose.yaml`, `compose.local.yaml`, `infra/local/Dockerfile` при необходимости, `scripts/btty-local` | Versioned migrations, private volume, исключение private paths из образа, безопасные команды backup/test; launcher редактируется только вне своего исполнения |

Новых runtime npm-зависимостей предварительно не требуется: Nest/Prisma, class-validator/zod, crypto Node, sharp/file-type, Jest/ts-jest и React/SWR уже объявлены. UUID — существующая библиотека либо crypto.randomUUID; hash — crypto. Не устанавливать Nx для починки общего test script: отдельный jest.config.btty использует имеющийся ts-jest и path mapping. Temporal test-server dependency не добавляется по умолчанию: локальный установленный Temporal и синтетические histories используются для интеграционных проверок; необходимость SDK testing package решается только при обнаруженном пробеле тестирования.

## 8. API текущего этапа и задел для импорта

Внешний local URL включает proxy `/api`: `http://127.0.0.1:14007/api/btty/v1`. В Nest controllers prefix — `/btty/v1`, в существующем useFetch — `/btty/v1/...`.

| Метод / маршрут | Поведение |
| --- | --- |
| GET/POST `/cases` | Пагинация/фильтр/поиск; создание с Idempotency-Key |
| GET/PATCH `/cases/:id` | Карточка; PATCH с expectedVersion/If-Match |
| POST `/cases/:id/archive` | Архив и отзыв ожидающих отправок, без удаления Post/истории |
| GET `/cases/:id/history` | Карточные и редакционные события без секретов |
| POST/PATCH `/cases/:id/source-links[/:linkId]` | Сохранение/изменение метаданных Drive; без remote fetch |
| POST `/cases/:id/assets`; POST `/cases/:id/assets/link-media` | Загрузка private originals либо выбор существующего Media своей организации |
| GET `/assets/:id/versions/:versionId/content` | Авторизованное чтение с проверкой workspace; private URLs не отдаются как публичный upload path |
| POST `/cases/:id/publications` | Новый независимый вариант; либо явная привязка существующего root DRAFT через отдельный mode |
| GET/PATCH `/publications/:id` | Контент и история; изменение с expectedRevision, создание snapshot и отзыв approval |
| POST `/publications/:id/materialize` | Создать связанный DRAFT Post при допустимом канале; повтор возвращает тот же ID |
| GET `/publications/:id/revisions`; POST `/publications/:id/restore` | Просмотр; восстановление как новой редакции |
| POST `/publications/:id/submit-review`, `/request-changes`, `/approve`, `/revoke` | Явные разрешённые переходы; approve с revisionId/hash и человеком |
| POST `/publications/:id/dispatch`, `/cancel-dispatch` | Отдельная команда/отмена; реальный runtime этого этапа отвечает PUBLISHING_DISABLED, положительный путь доступен только fake-тестам |

Устаревшая версия → 409, отсутствующий concurrency marker для mutation → 428, чужой ID → 404, недостаточные права → 403. Не раскрывать факт существования чужих объектов. Семантические ошибки DTO → 422 с явными error codes; успешное создание → 201, повтор — сохранённый результат. Не делать универсальный PATCH state для approve/publish.

Будущий import получает отдельный контракт в `contracts/import.v1.ts` и docs/btty/API.md: sourceSystem/externalCaseId/sourceRevision, stable externalVariantId, Drive IDs и уже принятые asset IDs; обязательные Idempotency-Key/schemaVersion. Приём не выполняет approve/schedule. Import-only token хранится хешированным и связывается с org/scopes/channel keys в следующем этапе; штатный Postiz API key Make не выдаётся.

Идентичный key/hash возвращает прежние IDs; тот же key/другой payload → 409. Другой key с теми же business keys тоже не создаёт второй объект/вариант. Новая source revision после ручной правки/согласования/публикации сохраняется как incoming revision и не подменяет currentRevision. Старую source revision отклоняем; одинаковый пакет не отзывает approval. Эти правила проверяются доменным сервисом на синтетических пакетах уже в текущем этапе, без изменения сценариев Make. Реальный mapping source IDs/transport больших видео остаётся задачей будущего read-only аудита blueprint/пакета.

Одинаковые название/адрес/дата не являются автоматическим ключом: повторные работы по одному адресу законны. UI показывает предупреждение о похожем объекте; защита сетевых/параллельных повторов обеспечивается ключами и SQL-уникальностью. Постоянные business keys не освобождаются при архивировании.

Ручной объект и будущий внешний пакет без общей идентичности нельзя надёжно сопоставить автоматически. Перед включением импорта потребуется явное привязывание стабильного внешнего ключа к существующему объекту с проверкой уникальности и сохранением прежних ключей в журнале; совпадение адреса не заменяет такое решение.

## 9. Минимальный интерфейс

Новые страницы:

- `apps/frontend/src/app/(app)/(site)/btty/cases/page.tsx`: список объектов, поиск, фильтры, создание; без нового dashboard.
- `.../btty/cases/[id]/page.tsx`: карточка с полями объекта; вкладки «материалы», «публикации», «история»; текущие статус/revision/канал каждой версии.
- `.../btty/review/page.tsx`: очередь IN_REVIEW, просмотр точного snapshot и отдельные approve/request-changes.
- Компоненты: `apps/frontend/src/components/btty/{cases,publications,review,history,assets}/*`.

Используются текущие UI-компоненты и темы. Формулировки в плане — смысл действий; интерфейс следует текущей локали, без переключения всего продукта на русский. Начальная версия без массового согласования и без внешних уведомлений.

Связанный Post открывается через существующие `AddEditModal`, `ExistingDataContextProvider` и редактор площадки. BTTY adapter передаёт только выбранный вариант, без sibling-каналов. Для варианта без Integration предлагается небольшой textarea для текста/заголовка и выбор/порядок медиа; настройки провайдера появятся при подключении. Не создаём фиктивную Integration ради отображения карточки.

Точки изменения UI: `components/layout/top.menu.tsx` (два пункта), `components/new-launch/add.edit.modal.tsx`, `manage.modal.tsx`, `components/launches/helpers/use.existing.data.tsx` (BTTY context/expected revision), небольшой BTTY bridge. Кнопки отправки связанного контента ведут к проверке и показывают disabled delivery; сервер остаётся решающей защитой. При переходе между workspace закрывается несохранённый редактор с подтверждением сохранения/отказа, сбрасывается BTTY cache. Существующий календарь и медиатека сохраняют маршруты и поведение черновиков.

## 10. Последовательность реализации после согласования

| Шаг | Зависит от | Проверяемый результат |
| --- | --- | --- |
| A. Подготовка миграций и тестового контура | Согласованный план, preflight | Проверенная копия/restore, baseline и reviewed SQL; рабочие данные сохранены |
| B. Политика запрета по умолчанию | A, тестовая БД | Все внешние mutation paths закрыты; fake counter=0 без approval, включая неизвестный Post/старые activities |
| C. Карточки, материалы, связи и версии | A/B | Полный ручной цикл объекта, несколько независимых вариантов, org isolation и атомарные записи |
| D. Review/approval, commands/outbox и конкуренция | B/C | Отзыв при правке, fake success только после approve + отдельного dispatch; unknown outcome без дубля |
| E. Минимальный UI и контракт будущего импорта | C/D | Список/карточка/review; Postiz editor и календарь не потеряны; synthetic idempotency/conflict tests |
| F. Локальная приёмка и handoff | A–E | Сборка, необходимые тесты, сохранность после restart и restore, отчёт с точными результатами |

Разделение B/C не означает запуск промежуточного небезопасного образа: runtime обновляется только после проверки серверного запрета. Полная сборка и полный стек не работают одновременно при 6 GiB VM. Отдельный restore запускается после остановки dev; после работ приложение возвращается на прежний loopback URL.

## 11. Критерии приёмки и тестирование

| Проверка | Условие успеха |
| --- | --- |
| Карточка | ID стабилен, поля и Drive links сохраняются; workDate не сдвигается от timezone; есть история правок/архив |
| Несколько публикаций | Не менее двух вариантов на одном объекте; изменение текста/медиа/статуса одного не меняет другой |
| Без канала | Объект/контент/история полностью сохраняются без Integration; позже материализация ровно одного DRAFT |
| Привязка существующего Post | Root+цепочка относятся к тому же org; повторный link не дублирует; второй объект для того же Post получает 409; соседние batch variants сохранены |
| Версии | Старые snapshot не меняются; restore создаёт новую revision; сторонняя правка через штатные settings/attachments/content не теряется и отзывает approval |
| Одобрение | approve не делает внешних вызовов и не ставит QUEUE; stale revision/hash и API key/OAuth/import actor не могут одобрить |
| Серверные обходы | UI API/public API/MCP/CLI/generator/autopost/status/date/repeat/plugs/automation/missing-post/старый workflow без контекста не вызывают provider mutation |
| Последние точки | Прямые вызовы postSocial, postSocialPending, postComment, finalizePost без approval или с чужим/старым payload дают fake counter=0; отсутствие БД и неизвестный pending тоже запрещены |
| Положительный fake | Согласованная revision + отдельная command дают ровно один fake root; комментарии и finalize относятся к тому же snapshot/command и учитываются раздельно |
| Гонки | edit↔approve, edit↔claim, revoke↔claim, двойной dispatch и параллельный outbox обрабатываются транзакционно; проигравшая операция получает конфликт, второй mutation не начинается |
| Идемпотентность | Повтор/20 параллельных запросов сохраняют те же case/publication/Post IDs; другой payload с тем же key → 409; новый key со старым business key не дублирует сущность |
| Входящие редакции | Новый synthetic source revision не затирает ручную правку, approval или опубликованный итог; прежний source revision не накатывается |
| Между workspace | GET/PATCH/link/approve/dispatch/media bytes со всеми чужими IDs запрещены; прямой cross-org FK insert в test DB отклоняется; cache не показывает прежний workspace |
| Медиа | Чужие/processing/oversized/wrong-MIME файлы отклоняются; смена bytes по прежнему URL обнаруживается; изменение alt/order/cover требует revision; история переживает удаление материала из карточки |
| Приватность | Неавторизованный запрос private bytes запрещён; адрес/описание не попадают в public uploads, логи и Temporal payload; credentials не записываются в новые события/history |
| Сбой/неизвестный результат | Падение до commit откатывает записи БД; файловый staging восстанавливается отдельно; после commit outbox доводит задачу; после начала fake mutation crash/retry фиксирует unknown и не публикует повторно |
| Старые workflows | Синтетическая history/replay и прямые старые activity contracts сохраняют совместимость; отправка без BTTY context заблокирована, signatures не сломаны |
| Миграция/restore | Пустая и восстановленная БД принимают migrations; старые IDs/counts/DRAFT/content/media checksum совпадают; повторный старт ничего не пересоздаёт; rollback/recovery проверен |
| UI/regression | Создание/правка в Postiz, media selection, календарь, история, workspace switch; desktop и 360/390/430 px; оба существующих theme modes |

Нужны unit-тесты доменных переходов/канонизации, PostgreSQL integration-тесты ограничений/транзакций, HTTP-тесты прав и worker-тесты с регистратором fake provider. Моки Prisma не доказывают уникальность/гонки, поэтому эти проверки выполняются на настоящей изолированной PostgreSQL. Для browser-проверок не обходить ранее отказавший origin gate; при сохранении ограничения визуальную приёмку выполняет владелец, HTTP-тесты её не заменяют.

Планируемые команды: `pnpm exec prisma validate --schema ...`, `pnpm exec jest --config jest.config.btty.ts --runInBand`, отдельный integration suite, штатная последовательная сборка frontend/backend/orchestrator и `python3 infra/local/editorial-smoke.py`. Это будущие команды, ни один из этих тестов пока не выполнен. Точные scripts и результаты фиксируются при реализации, используются установленные container Node22/pnpm10, без изменения глобальных инструментов Mac.

## 12. Upstream и риски

Сложность обновлений оценивается как умеренная для карточек/UI и высокая для согласования/dispatch: это необходимые изменения безопасности в общих путях. Собственные файлы изолированы; штатные провайдеры и замороженные workflows не копируются и массово не переписываются.

Создать `docs/btty/UPSTREAM_TOUCHPOINTS.md` с файлом, символом, причиной, инвариантом и проверяющим тестом. Каждый upstream sync проходит отдельной веткой: получить достаточную Git history, проверить новые write paths/provider mutations, совместимость Temporal, SQL diff и negative suite. Текстовый merge без конфликтов не считается доказательством сохранения защиты. Stock image/entrypoint с db push для Бэтти не используется.

| Риск | Решение / ограничение |
| --- | --- |
| Несколько Post меняются вне одной транзакции | Передать один Prisma transaction client по всем сохранениям, связыванию и revision hooks; ограничить патч этим путём |
| Drift от runtime/Prisma db push | Backup+restore rehearsal, baseline фактической проверенной схемы, reviewed migrations; runtime не должен сам менять схему мимо migration runner |
| Динамические media/tags меняют одобренный материал | Подготовка до review, immutable bytes и prepared snapshot; неподдержанные динамические случаи блокируются |
| Pending/finalize и старые workflows не несут ID | Durable mapping workflow→command→attempt, fail-closed без mapping, сохранение signatures и replay tests |
| Retry/timeout вызывает дубль | Claim action, frozen command, OUTCOME_UNKNOWN и сверка; неизвестный результат не получает automatic retry mutation |
| Отправка через helper tools/plugs/automation | Allowlist read-only helpers; серверный запрет остальных путей + конкретные отрицательные tests |
| Shared Media.path публичен или меняется | Private storage отдельно; Media — только publication copy; immutable version/checksum и проверка org |
| Реальная структура Make ещё не изучена | Сейчас только независимый контракт и synthetic fixtures; реальные source keys/mapping не выдумываются |
| Новый библиотечный слой создаёт Nest cycle | Низкоуровневые persistence/policy не импортируют PostsService/DatabaseModule; adapter оркестрирует сверху |
| Недостаточно RAM/диска при сборке/restore | Preflight ≥60 GiB, VM 4 CPU/6 GiB, один полный контур; не чистить данные и не повышать лимиты автоматически |

## 13. Источники и handoff

Основная проверка — локальные файлы закреплённого v2.26.4 и вся документация docs/btty, без повторного исследования социальных площадок. Для спорных механизмов 14.12.2026 дополнительно прочитаны официальные:

- [Prisma ORM v6: baselining](https://www.prisma.io/docs/orm/v6/prisma-migrate/workflows/baselining) — начало истории миграций существующей БД без повторного создания таблиц.
- [Prisma ORM v6: transactions](https://www.prisma.io/docs/orm/v6/prisma-client/queries/transactions) — interactive transactions, optimistic concurrency и идемпотентность.
- [Prisma ORM v6: CLI](https://www.prisma.io/docs/orm/v6/reference/prisma-cli-reference) — migrate diff/resolve/deploy; конкретные флаги дополнительно сверяются с установленной 6.5.0 до исполнения.
- [Temporal TypeScript: versioning](https://docs.temporal.io/develop/typescript/workflows/versioning) — требования replay/determinism и совместимые способы изменения workflow. Новые версии SDK/Prisma не вводятся этим планом.

Выполнено сейчас: чтение документации/исходников, проверка Git, создание отдельной ветки, подготовка этого плана. Не выполнено: изменения schema/application code, SQL, backup/restore, запуск тестов/сборки, внешние действия и push. В docs/btty и текущих статусах после согласования будут явно разделены утверждённые решения, предложения и реализованные функции; исторические отчёты сохраняются.

**План утверждён владельцем.** Текущий разрешённый объём — этап A (безопасность и БД). После его отчёта остановиться до подтверждения B. Реальные каналы/отправки, Make и production не разрешены. Дополнения владельца о независимости от каналов, ручной публикации в будущем, различении редакций и простоте UI приняты; они отражены в BACKLOG.md и ADR-015.
