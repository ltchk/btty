# Архитектура Бэтти

## Функциональный референс

**[PostMyPost](https://postmypost.io/) — основной функциональный референс Бэтти для всех социальных сетей и этапов разработки.**

- Перед реализацией функции или изменением логики изучить фактическое поведение PostMyPost. Проверить редактор, настройки, предупреждения и предпросмотр. Результат публикации проверять, когда это необходимо и разрешено владельцем.
- Сверить сценарий с официальной документацией API социальной сети. В Бэтти повторить пользовательскую логику референса, сохранив собственное утверждённое оформление. Если в референсе есть подходящий сценарий, использовать его.
- Указывать отдельно наблюдения в интерфейсе, сведения из документации и предположения. Если поведение установить невозможно или требуется существенное отступление, согласовать решение с владельцем проекта.

## Универсальный автопостинг

Пользователь выбирает подключённые аккаунты, готовит публикацию в едином Editor.js и при необходимости добавляет самостоятельные версии ниже исходной. Каждая версия должна владеть текстом, медиа, получателями, настройками, согласованием и расписанием. Для WordPress редактор расширяется полями конкретного сайта. Для остальных площадок формируется отдельное представление исходных блоков. Будущая ИИ-адаптация применяется по выбору пользователя. [Продукт](PRODUCT.md) · [Фактическая реализация](PROJECT_AUDIT.md).

## Текущая модель и границы

`Organization` ограничивает доступ к аккаунтам, материалам и истории. Материал объединяет публикации. Публикация адресата имеет текущую ревизию, настройки, связи с неизменяемыми вложениями, согласования и команды. В SOCIAL видимая версия — группа публикаций, заданная в общем документе. При сохранении сервер проверяет версию материала. Согласование и доставка проверяют точный снимок адресата. Планы групп в черновике пока общие.

| Модель | Роль сегодня | Роль в целевой концепции |
| --- | --- | --- |
| ARTICLE | Материал из кейса с собственным редактором, MASTER и производными. | Полезен для происхождения, импорта и истории. Отдельная поверхность редактирования избыточна. |
| SOCIAL | Самостоятельный материал без обязательного кейса. Поддерживает WordPress и соцсети. | Основа общего пользовательского пути. Разделение по типу материала в интерфейсе постепенно теряет смысл. |
| MASTER | Исходная статья кейса, источник для производных. | Полезен для импорта, сравнения и синхронизации. Обязательный мастер для каждого нового поста избыточен. |
| DERIVED | Публикация, связанная с исходной статьёй и её актуальностью. | Полезна для отслеживания происхождения. Обычная копия должна редактироваться самостоятельно без обязательной зависимости от оригинала. |
| COMMON | База SOCIAL, первая версия без адресатов, порядок, общие настройки и часть данных групп. | Полезен для общей структуры и совместимости. Общая дата и позиционное хранение собственных полей версий избыточны при самостоятельном владении данными. |
| STANDALONE | Публикация SOCIAL с содержимым и привязкой к адресату либо без неё. | Полезна как единица проверки, согласования и отправки. Группе нужна самостоятельная идентичность для собственного плана и дополнительных полей. |

Все модели сохраняются. Возможный следующий шаг — стабильный идентификатор версии, отдельное владение её полями и сохранение привязки каждого адресата к точной ревизии. Решение о схеме, миграции и совместимом чтении принимается отдельно. [Контракт](UNIVERSAL_CONTENT_CONTRACT.md) · [API](CONTENT_API.md) · [Доставка](CONTENT_DELIVERY_API.md).

## Переиспользование и дублирование

SOCIAL использует Editor.js в оболочке Postiz. Старый `master.tsx` и `article-editor.tsx` используют Tiptap, `publications.tsx` обслуживает производные. Штатный редактор Postiz остаётся в исходниках. Дополнительные поверхности и старые маршруты нужны для чтения и редактирования существующих материалов. Общий слой доставки защищён сервером. Отдельный издатель для нового редактора избыточен.

[Редактор](EDITORJS_SOCIAL.md) описывает канонический HTML и данные сложных блоков. WordPress получает расширенное представление. Социальные сети получают подготовленный текст и вложения. Проверки проводятся для каждого адресата, при смене содержания проверяется актуальность согласования. Действующий режим — локальная имитация. [Порядок развития](ROADMAP.md).

Далее сохранены исторические решения и протоколы этапов.

## История до рабочего внедрения этапа6

Этап4 обобщает прежние snapshots/review/dispatch/worker на contentItem, без новых tables/migrations/publisher. ALL_CURRENT_CONTENT и SELECTED берут owner locks; отдельные команды аккаунтов сохраняют partial outcomes. Общий/индивидуальный план нормализуется в exact preview, UTC/IANA проверяются перед подтверждением/переносом. Final gate повторяет actor/approver/account/scopes/format/settings/bytes, EXECUTING блокирует свой материал, UNKNOWN не получает retry. Pure native DTO/checkValidity переиспользованы через offline local-media facade. [API/семантика](CONTENT_DELIVERY_API.md), [проверки/границы](STAGE_UNIVERSAL_4.md). Working DB/UI прежние; Postiz composer/calendar/UI adapters относятся к этапу5.

Этап3 универсального автопостинга реализует `/btty/v1/content` поверх модели этапа2: ARTICLE через прежние case/master/editorial adapters в одной транзакции; SOCIAL — COMMON и STANDALONE без case/MASTER. Общие revision writer/immutable assets/ActionEvent receipts/owner locks, агрегатный version CAS и tenant account FK сохраняют единое ядро. Common PATCH частичный, индивидуальный override — явный snapshot; soft archive сохраняет историю, duplicate не переносит согласования/команды. Account capabilities получаются из native IntegrationManager и сохранённых прав/состояния, без токенов и real probes; Instagram story отдельно unverified. Точные семантика/границы — [CONTENT_API.md](CONTENT_API.md), результаты — [STAGE_UNIVERSAL_3.md](STAGE_UNIVERSAL_3.md). Всё проверено только на изолированной восстановленной БД, working runtime/UI прежние. SOCIAL review/dispatch и Postiz composer/calendar adapters — следующие этапы, не включены.

Этап2 универсального автопостинга: в исходниках реализован BttyContentItem ARTICLE/SOCIAL, общий contentItem ownership и snapshot v1/v2. Миграция проходит только на восстановленной изолированной копии, прежние IDs/поля сохраняются. COMMON/STANDALONE используют существующие revisions/media/approvals/commands/history. Операционный rollback fence закрывает SOCIAL writers, сохраняя новую схему и данные. Точные доказательства/границы — [STAGE_UNIVERSAL_2.md](STAGE_UNIVERSAL_2.md). Working DB и editorial-home-1 остаются прежними; общие draft APIs ещё не реализованы.

Актуальное требование от 20.12.2026 — статья с производными и самостоятельные публикации являются равноправными сценариями. Текущая схема ещё case/master-centric. Аудит ограничений, предложение общего владельца материала, совместимость snapshots и поэтапный план находятся в [UNIVERSAL_PUBLISHING_AUDIT.md](UNIVERSAL_PUBLISHING_AUDIT.md). Направление модели согласовано; этап1 реализует только чистые контракты и отдельный макет. Детали — [UNIVERSAL_CONTENT_CONTRACT.md](UNIVERSAL_CONTENT_CONTRACT.md), результат — [STAGE_UNIVERSAL_1.md](STAGE_UNIVERSAL_1.md). Ниже зафиксирована существующая реализация статьи, она не должна трактоваться как обязательная модель standalone.

Решение владельца от 14.12.2026 заменяет прежнюю концепцию независимого ручного редактирования каждой площадки. A/B/C приняты владельцем. Серверный D реализует согласование и управление только fake/manual отправкой; фактическая приёмка — STAGE_D.md. Postiz v2.26.4 остаётся основой, libraries/btty — собственная предметная область. E не разрешён.

## Источник достоверного содержания

Каждый BttyCase имеет ровно одну каноническую BttyPublication(kind=MASTER, variantKey=master). Её BttyRevision хранит заголовок, body, format, hash, actor, origin, parent/restore provenance. Статья существует без Integration и Post. WordPress delivery settings, дата отправки, remote post ID/URL относятся к будущей публикационной привязке, а не к каноническому телу. Не создаём параллельные MasterArticle/MasterRevision модели.

Производные BttyPublication(kind=DERIVED) имеют собственные title/body/media/hashtags/format/settings/schedule/history/approval. Каждая их revision ссылается sourceMasterRevisionId на конкретную каноническую редакцию своего объекта и workspace. Ручная корректировка допустима как исключение; origin/manualChanges/provenance позволяют отличать исходный импорт, текущую пользовательскую редакцию, входящие предложения, одобренную и фактически опубликованную редакции. На D BttyApproval и BttyDispatchCommand/Attempt фиксируют последние две ссылки; current не подменяет published.

## Модели этапа B

- BttyCase: UUID, workspace, title/workDate/address/sourceDescription, sourceMaterials JSON (нормализованные Drive links/ссылки на Media своей организации), sourceSystem/externalCaseId, creationHash, version, timestamps. UNIQUE(org, sourceSystem, externalCaseId).
- BttyCaseRevision: неизменяемый snapshot, number/hash, actor, UTC timestamp. UNIQUE(case, number).
- BttyPublication: case/workspace, kind MASTER/DERIVED, variantKey, version, editorialStatus, syncStatus, syncGeneration, lastCheckedMasterRevisionId. UNIQUE(case, variantKey); SQL CHECK резервирует master только за MASTER. Канальные подключения сейчас отсутствуют.
- BttyRevision: title/body/format/contentHash, number, origin MANUAL/IMPORT/SYNC/RESTORE, disposition WORKING/INCOMING, sourceMasterRevisionId, restoredFromRevisionId, provenance/manualChanges JSON, actor, UTC. Самоссылки и FK включают workspace/объект или publication.

Текущая working revision выбирается по publication.version. На C все writers (master/manual/restore/import/sync) используют max(revision.number)+1 под общей case row lock. Incoming редакции не переводят working head; номер head может пропускать входящие номера. Restore всегда добавляет revision. История append-only защищена API и DB triggers.

Схема C расширяет существующие Publication/Revision, без дублирующих master моделей: platformKey/formatKey, creationHash, plannedAt; revision.content для summary/hashtags/links/settings/media. BttyAsset/AssetVersion/RevisionAsset обеспечивают immutable snapshots и повторное использование bytes из Postiz Media. Отдельный приватный volume org/SHA256 не раздаётся nginx. Media deletion/path change блокируется при наличии ссылок. Детали модели, ограничений локального storage и backup — STAGE_C.md.

## Актуальность отдельно от approval и доставки

CURRENT (актуальна), NEEDS_SYNC, SYNCING, SYNCED, NEEDS_REVIEW, CONFLICT, ERROR — отдельный enum. Изменение MASTER транзакционно добавляет revision и помечает DERIVED как NEEDS_SYNC, увеличивая syncGeneration; содержимое производных и published references не меняется. На C CRUD/history/restore и sync state transitions доступны через session API.

lastCheckedMasterRevisionId позволяет зафиксировать проверку «изменения не влияют» без новой текстовой редакции. sourceMasterRevisionId остаётся источником создания текста, checked reference показывает, по какой более новой статье проверена актуальность. Непроверенные импортированные версии получают NEEDS_REVIEW: наличие общего Make execution не доказывает одинаковую редакцию источника.

## Реализация C и расширение D

BttySyncJob — durable immutable context/result audit с inputHash(base,target,generation,rules). Получение результата и freshness checks сериализованы с master/manual edits; stale сохраняется без изменения head/status. No-change сохраняет audit и checked reference без новой текстовой редакции. Ручные изменения ведут к incoming/conflict. Контракт ContentSyncProvider не содержит approval/delivery полномочий. Полный агент, очередь/outbox/автозапуск и семантический three-way merge не реализованы.

BttyImportReceipt сериализует org/source/externalCaseId (advisory lock), dedup по sourceVersion+payloadHash. Повторный новый import сохраняет incoming и не меняет current, даже для master. BttyPostLink с tenant FK связывает существующий native root DRAFT, не создавая/планируя Post; snapshot hash показывает divergence. На D BttyApproval и BttyDispatchCommand ссылаются на конкретные revision/hash; фактически опубликованная revision хранится в command/attempt независимо от working head.

## BTTY Content Sync Agent — фундаментальная будущая функция

Agent получает old/new master snapshots, текущую derivative revision, происхождение, manualChanges, prompt/rules version, ограничения формата, выбранные материалы и подтверждённые источники. Выполняет точечное обновление, не обязательную полную перегенерацию. Возможные результаты: no_change, proposed_patch, manual_review, conflict, failed. Новые факты без источника запрещены; схема результата и provenance проверяются сервером, предположения возвращаются владельцу для проверки.

Результат записывается только при совпадении текущих master revision, derivative version, syncGeneration и prompt/rules version с входными. Устаревший результат сохраняется в истории задачи, не заменяет новую пользовательскую редакцию. Ручные изменения учитываются three-way merge; сомнительное пересечение — incoming предложение/CONFLICT, без overwrite. Защита повторов: UNIQUE(org, publication, inputHash), где hash включает target/base/generation/rules и durable outbox/job claim. Задачи с тем же входом возвращают существующий job; no-op master save не порождает задачи.

«Сохранить» сохраняет MASTER и помечает производные устаревшими. «Сохранить и синхронизировать» в будущем атомарно добавляет outbox задачи. Настраиваемый autoSync по умолчанию выключен; включение не даёт прав публикации. На C есть job/result API и детерминированные тесты, но нет реального агента/OpenAI/outbox/автозапуска.

## Безопасность и доставка

Все требования A сохраняются: полный запрет внешней отправки во всех организациях, включая неизвестный Post, API/MCP/worker/plugs/autopost. На D добавится approval по revision/hash и отдельная dispatch command. Существенная автоматическая/ручная правка отзывает approval и отменяет ожидающую command. Устаревшая/конфликтующая производная блокируется до проверки соответствия master. No-change freshness check не меняет контент и не создаёт ложную новую редакцию. Agent никогда не получает approve/dispatch полномочий.

Уже опубликованный материал не изменяется и не удаляется из-за master edit. Новый текст становится отдельным draft/proposal. Отмена допустима до внешнего claim; после начала вызова явно сообщается невозможность гарантированной отмены. Неизвестный итог требует reconciliation без слепого повтора. Temporal workflow не изменяем на B/C.

## Доступ и API B

Только штатная пользовательская сессия; свежая membership проверяется в БД на каждом запросе. USER читает, ADMIN/SUPERADMIN пишет. API key/OAuth, impersonation и чужие UUID не дают доступ. Mutations требуют Origin своего frontend и CSRF token, связанный HMAC с сессией/workspace/user. Все DTO strict: type/state/approval/publish directives и произвольный organizationId запрещены.

GET /api/btty/v1/session выдаёт CSRF; GET/POST /cases; GET/PATCH /cases/:id; GET /cases/:id/history; POST /cases/:id/restore; GET/PATCH /cases/:id/master; GET /cases/:id/master/history; POST /cases/:id/master/restore. PATCH/restore используют expectedVersion, устаревший экран — 409. Создание требует Idempotency-Key: повтор того же payload возвращает тот же case/master IDs, другой payload — 409. Создание карточки и пустой либо заполненной master revision атомарно.

DB FK обеспечивают tenant isolation; код проверяет source Media org/deleted/status. SQL locks/CAS сериализуют изменения, уникальные индексы разрешают concurrent create. HTML очищается существующим sanitizePostContent; Drive links только https разрешённых google hosts, без credentials/query, автоматически не скачиваются.

## Make и интерфейс

Make не меняется. Будущий import.v2 принимает объект, WordPress master и подготовленные derivatives, фиксирует source revision/provenance и стабильные business keys. Повторный импорт после ручной правки создаёт incoming revision. Обновление источников не считается разрешением перезаписать MASTER владельца.

Основной будущий экран E: исходники, редактор одной master статьи, «Сохранить и синхронизировать», derivatives с индикаторами свежести, diff, редкая ручная корректировка, история/approval. WordPress delivery panel отделена. B — API и модель, UI E не реализуется сейчас.

## Эксплуатационные условия

A не отменяется. Перед изменением рабочей БД — проверенный backup/restore rehearsal и additive migration на копии. До промышленной эксплуатации обязательны off-Mac backup/restore и повторная проверка чистой установки зависимостей после восстановления Docker Hub. Derived local build не доказывает clean install. Не менять Make/WordPress/DNS/production, не подключать реальные каналы, не сливать btty/main. Branch push в собственный origin только после проверки секретов.

## API этапа C

Контракт и ограничения — API.md и STAGE_C.md. Новых зависимостей нет. Temporal workflow не изменены; provider guards A сохранены.

## Реализация D: review и delivery

У существующей Publication добавлены deliveryConfig/deliveryVersion, reviewVersion и activeApprovalId. Ровно четыре новые модели: immutable BttyApproval, BttyDispatchCommand, BttyDispatchAttempt и append-only BttyActionEvent. Последняя хранит события и idempotency receipts; отдельная дублирующая approval/history/outbox модель не вводится. Одобрение включает revision/contentHash, platform/format, полный target, plannedAt и ordered immutable media IDs/SHA256/размер/MIME. Существенные settings входят в revision.contentHash. Реальные account credentials не хранятся в target: допустимы только FAKE/MANUAL.

Review preview получает точную SELECTED выборку либо ALL_CURRENT_CASE, подписывает org/actor/purpose/набор и версии/планы/срок10min. Token содержит digest view, полный снимок возвращается отдельно. Confirm под сортированными case row locks перечитывает набор и обнаруживает изменение revision, review/target versions, freshness, membership набора и delivery occupancy. Массовое approve атомарно относится только к просмотренным revisions, не к будущему контенту. SUBMIT/APPROVE/RETURN/REVOKE сохраняют события, но не создают команд отправки. Одобрение возможно без реального канала при явно заданном FAKE либо MANUAL target.

Команды создаются отдельным DISPATCH confirm: индивидуальные now/schedule, свой UTC instant и IANA zone для каждой публикации. ISO offset должен соответствовать зоне на заданный момент. Непригодные stale/manual/unconfigured/unapproved/already committed материалы явно перечислены в excluded; изменение этого набора между просмотром и подтверждением —409. Для MANUAL_RECORD требуется один current approved материал, дата и HTTPS URL; источник USER_CONFIRMATION отличается от FAKE_API. Это фиксация слов пользователя, не доказательство API публикации. Исторический backfill вне current approved snapshot пока не реализован.

DB-trigger на Publication сериализует изменения с case lock, отзывает active approval и блокирует READY commands при material change. Изменение MASTER централизованно в SQL переводит DERIVED в NEEDS_SYNC/generation+1. Даже сохранённое одобрение stale версии не проходит gate; no-change attestation может вернуть freshness без новой редакции и сохранить approval при неизменном снимке. MASTER PATCH поддерживает ordered immutable media refs в существующей Revision.content/RevisionAsset. Незамороженные inline HTML/Markdown media и URL в медиа-settings отклоняются review gate; внешний fetch не выполняется.

BttyDeliveryWorker — отдельный backend interval500ms с защитой от overlapping pump. Он не меняет Temporal и не вызывает IntegrationManager. Case row lock + command CAS сериализуют claim; EXECUTING/claimToken/attempt STARTED/lease30s фиксируются до fake вызова. Это консервативная граница отмены: READY можно гарантированно отменить до выигравшего claim; после EXECUTING ответ BTTY_EXTERNAL_MAY_HAVE_STARTED/cancellationGuaranteed=false. Case edits/master/revoke и другие dispatch операции конфликтуют с EXECUTING. Final gate повторяет действующие роли requester/approver, current revision/hash/approval/freshness/recipient и фактические media SHA256 непосредственно перед fake.send. Case/authority locks удерживаются через ограниченный fake вызов. Это испытанная локальная модель, а не обещание атомарности PostgreSQL с будущим внешним API.

Command states независимы от review и sync: READY/EXECUTING/SENT/FAILED_SAFE/UNKNOWN/BLOCKED/CANCELLED/MANUAL_RECORDED. Safe rejection допускает только явный RETRY с актуальной проверкой; истёкший EXECUTING lease и неоднозначный timeout дают UNKNOWN/RECONCILE_REQUIRED, без автоматического повтора. Partial success комплекта сохраняется по каждой команде. Unique active dedup key org/publication/platform/mode/recipient запрещает вторую отправку после SENT/UNKNOWN/manual, в том числе с новым approval/request key. Новая самостоятельная публикация оформляется новым variant; редактирование/удаление опубликованного не происходит автоматически. UNKNOWN требует будущего процесса сверки; endpoint слепого разблокирования отсутствует.

Approval/event/завершённые attempts неизменяемы; command identity и разрешённые переходы защищены SQL. Используется обычная session ADMIN/SUPERADMIN и актуальная UserOrganization, CSRF/Origin. Импортные DTO и ContentSyncProvider не имеют approval/dispatch прав. Глобальный A deny-all остаётся без исключений; native API/workflows/repeats/plugs/comments/autopost не используют fake разрешения. Подробные проверки и границы — STAGE_D.md.

## Интерфейс этапа E

Центр маршрутов `/btty` — объект и каноническая статья. Основная статья открывается первой; производные редакторы раскрываются отдельно. Обзор и каталоги получают реальные scoped projections WorkspaceService, не воспроизводят write logic. Session membership/CSRF/Origin проверяются сервером при каждом изменении. Неизменяемые revisions читаются по ID, поэтому preview/history/journal не подменяют согласованную редакцию новым черновиком.

Редактор использует существующий Tiptap без зависимости от SocialProvider/Integration. HTML/text/Markdown сохраняют формат; неподдерживаемая визуальным schema разметка остаётся в исходном HTML. Канонический sanitizer отделён от штатного social sanitizer; существующая история не переписывается. Изображения в редакторе и preview отображаются через scoped private assets, внешние изображения не запрашиваются автоматически. Frozen inline image marker сверяется с RevisionAsset и фактическими bytes на сервере.

Согласование и распоряжение отправкой используют D preview/confirm, точные редакции, независимые действия, стабильные token/key/payload при повторе запроса. Расписание хранит UTC instant и IANA zone, клиент отклоняет несуществующее локальное время DST. Fake отображается только как тест; manual result — подтверждение пользователя. UNKNOWN не предлагает повтор. Save and Sync недоступно до реализации агента; ручная no-change проверка имеет expected master CAS и не выдаёт approval. Новых моделей/миграций/зависимостей на E нет.


## J1.4: производные и медиаматериалы

Существующие publication/revision/assetVersion API переиспользуются в компактных карточках и одном открытом редакторе. Общая медиатека /btty/media сначала выбирает объект из серверных страниц. Один case-scoped provider обслуживает immutable версии, выбор/порядок/обложку и просмотрщик; переход caseId сбрасывает контекст. Нативная медиатека Postiz остаётся доступна. Неоднозначные повторы создания используют один снимок/variantKey, ошибка регистрации загруженного файла повторяет только привязку mediaId.409 сохраняет draft и требует явного сравнения. Проверка актуальности не равна согласованию или распоряжению отправкой. Новых моделей, полномочий, backend/API/Temporal изменений нет; реальные провайдеры по-прежнему закрыты A. Проверки/границы — STAGE_J1_4.md.


## J1.5: согласование и распоряжения в интерфейсе

useReceiptAction хранит неизменяемый payload/key через неоднозначный HTTP ответ; успешная запись и обновление экрана различаются. После conflict нет автоматического rebasing — новый signed exact preview и повторное решение человека. Target dialog сохраняет исходные CAS версии. Серверные A–E permissions, snapshot/media hashes, freshness/final gate и UNKNOWN safeguards не меняются. Calendar использует существующие UTC bounds/server pagination и IANA отображение, не создаёт native Posts. Theme/родной календарь/настройки Postiz переиспользуются, новые модели/внешние подключения не добавляются. Детали — STAGE_J1_5.md.


## Приёмка интерфейса J1.6 —19.12.2026

A/C используют прежнее редакционное ядро A–E: одна Master Article, независимые immutable derivative revisions, freshness отдельно от review и dispatch, manual no-change attestation без ИИ, exact snapshot approval и отдельные fake/manual команды. J1.6 не меняет модели/API/backend/Temporal/transport; проверен неизменный editorial-j1-5. Фактические browser/API/data proofs и открытые ограничения приёмки — STAGE_J1_6.md/ADR-039. Реальные провайдеры остаются закрыты, автоматического перехода к F/G нет.
