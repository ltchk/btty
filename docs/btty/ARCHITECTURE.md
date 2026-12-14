# Архитектура редакционного ядра: Master Article

Решение владельца от 14.12.2026 заменяет прежнюю концепцию независимого ручного редактирования каждой площадки. Этап A принят; этап B реализован и проверен локально. Перед C требуется подтверждение владельца. Postiz v2.26.4 остаётся основой, libraries/btty — собственная предметная область.

## Источник достоверного содержания

Каждый BttyCase имеет ровно одну каноническую BttyPublication(kind=MASTER, variantKey=master). Её BttyRevision хранит заголовок, body, format, hash, actor, origin, parent/restore provenance. Статья существует без Integration и Post. WordPress delivery settings, дата отправки, remote post ID/URL относятся к будущей публикационной привязке, а не к каноническому телу. Не создаём параллельные MasterArticle/MasterRevision модели.

Производные BttyPublication(kind=DERIVED) имеют собственные title/body/media/hashtags/format/settings/schedule/history/approval. Каждая их revision ссылается sourceMasterRevisionId на конкретную каноническую редакцию своего объекта и workspace. Ручная корректировка допустима как исключение; origin/manualChanges/provenance позволяют отличать исходный импорт, текущую пользовательскую редакцию, входящие предложения, одобренную и фактически опубликованную редакции. Последние две ссылки относятся к будущим approval/delivery сущностям; current не подменяет published.

## Модели этапа B

- BttyCase: UUID, workspace, title/workDate/address/sourceDescription, sourceMaterials JSON (нормализованные Drive links/ссылки на Media своей организации), sourceSystem/externalCaseId, creationHash, version, timestamps. UNIQUE(org, sourceSystem, externalCaseId).
- BttyCaseRevision: неизменяемый snapshot, number/hash, actor, UTC timestamp. UNIQUE(case, number).
- BttyPublication: case/workspace, kind MASTER/DERIVED, variantKey, version, editorialStatus, syncStatus, syncGeneration, lastCheckedMasterRevisionId. UNIQUE(case, variantKey); SQL CHECK резервирует master только за MASTER. Канальные подключения сейчас отсутствуют.
- BttyRevision: title/body/format/contentHash, number, origin MANUAL/IMPORT/SYNC/RESTORE, disposition WORKING/INCOMING, sourceMasterRevisionId, restoredFromRevisionId, provenance/manualChanges JSON, actor, UTC. Самоссылки и FK включают workspace/объект или publication.

Текущая working revision выбирается по publication.version, поэтому отдельная mutable копия article body и дублирующий current snapshot не нужны. На B входящие редакции не создаются. Перед включением incoming на C все writers должны под одной блокировкой выделять номер через max(revision.number)+1, а publication.version переводить только на новую рабочую редакцию; incoming не меняет working head. Текущий B-writer использует +1 только при отсутствии incoming; включать импорт incoming до обновления этого алгоритма нельзя. Счётчик версии карточки независим от счётчика статьи. Повтор идентичного сохранения не создаёт редакцию. Restore всегда добавляет новую редакцию, даже если содержимое совпало. Истории append-only на уровне API; PostgreSQL запрещает UPDATE/DELETE редакций trigger-ом, обычный администратор БД остаётся доверенным оператором.

SourceMaterials на B — указатели и метаданные, без скачивания Drive и без новой загрузки/immutable media storage. BttyAsset/AssetVersion/RevisionAsset добавляются на C при реализации файловых операций, существующий Media не копируется. Версии карточки сохраняют историю состава указателей. Не обещаем доступность уже удалённых внешних bytes по одному указателю.

## Актуальность отдельно от approval и доставки

CURRENT (актуальна), NEEDS_SYNC, SYNCING, SYNCED, NEEDS_REVIEW, CONFLICT, ERROR — отдельный enum. Изменение MASTER транзакционно добавляет revision и помечает DERIVED как NEEDS_SYNC, увеличивая syncGeneration; содержимое производных и published references не меняется. На B это проверяется синтетическими DERIVED fixtures, их пользовательский CRUD появится на C.

lastCheckedMasterRevisionId позволяет зафиксировать проверку «изменения не влияют» без новой текстовой редакции. sourceMasterRevisionId остаётся источником создания текста, checked reference показывает, по какой более новой статье проверена актуальность. Непроверенные импортированные версии получают NEEDS_REVIEW: наличие общего Make execution не доказывает одинаковую редакцию источника.

## Расширение C–D без дублирования

На C BttyPublication получает providerKey/channelKey и отдельную nullable техническую Postiz/WordPress binding (Integration, Post, settings/date/result). MASTER body остаётся в BttyRevision; provider settings не становятся частью канонического текста. На D BttyApproval и BttyDispatchCommand ссылаются на конкретные revision/hash; publishedRevision фиксируется в результате доставки, incoming не заменяет working.

Для Content Sync нужен durable BttySyncJob: org/publication, old/new master revision, base derivative revision, syncGeneration, prompt/rules hash, input/result hashes, outcome/attempts/errors и proposal revision. Unique input identity предотвращает одинаковые задачи. Надёжный запуск — через общий outbox; SyncJob хранит результат проверки/конфликта, outbox только доставку команды. Эти сущности не создаются на B. Versioned prompts/rules и их digest входят в provenance, mutable текст промпта не является ключом выполненной задачи.

## BTTY Content Sync Agent — фундаментальная будущая функция

Agent получает old/new master snapshots, текущую derivative revision, происхождение, manualChanges, prompt/rules version, ограничения формата, выбранные материалы и подтверждённые источники. Выполняет точечное обновление, не обязательную полную перегенерацию. Возможные результаты: no_change, proposed_patch, manual_review, conflict, failed. Новые факты без источника запрещены; схема результата и provenance проверяются сервером, предположения возвращаются владельцу для проверки.

Результат записывается только при совпадении текущих master revision, derivative version, syncGeneration и prompt/rules version с входными. Устаревший результат сохраняется в истории задачи, не заменяет новую пользовательскую редакцию. Ручные изменения учитываются three-way merge; сомнительное пересечение — incoming предложение/CONFLICT, без overwrite. Защита повторов: UNIQUE(org, publication, targetMasterRevision, baseDerivativeRevision, promptRulesHash) и durable outbox/job claim. Задачи с тем же входом возвращают существующий job; no-op master save не порождает задачи.

«Сохранить» сохраняет MASTER и помечает производные устаревшими. «Сохранить и синхронизировать» в будущем атомарно добавляет outbox задачи. Настраиваемый autoSync по умолчанию выключен; включение не даёт прав публикации. На B agent/job/provider/OpenAI API отсутствуют, UI не изображает запущенную синхронизацию.

## Безопасность и доставка

Все требования A сохраняются: полный запрет внешней отправки во всех организациях, включая неизвестный Post, API/MCP/worker/plugs/autopost. На D добавится approval по revision/hash и отдельная dispatch command. Существенная автоматическая/ручная правка отзывает approval и отменяет ожидающую command. Устаревшая/конфликтующая производная блокируется до проверки соответствия master. No-change freshness check не меняет контент и не создаёт ложную новую редакцию. Agent никогда не получает approve/dispatch полномочий.

Уже опубликованный материал не изменяется и не удаляется из-за master edit. Новый текст становится отдельным draft/proposal. Отмена допустима до внешнего claim; после начала вызова явно сообщается невозможность гарантированной отмены. Неизвестный итог требует reconciliation без слепого повтора. Temporal workflow не изменяем на B.

## Доступ и API B

Только штатная пользовательская сессия; свежая membership проверяется в БД на каждом запросе. USER читает, ADMIN/SUPERADMIN пишет. API key/OAuth, impersonation и чужие UUID не дают доступ. Mutations требуют Origin своего frontend и CSRF token, связанный HMAC с сессией/workspace/user. Все DTO strict: type/state/approval/publish directives и произвольный organizationId запрещены.

GET /api/btty/v1/session выдаёт CSRF; GET/POST /cases; GET/PATCH /cases/:id; GET /cases/:id/history; POST /cases/:id/restore; GET/PATCH /cases/:id/master; GET /cases/:id/master/history; POST /cases/:id/master/restore. PATCH/restore используют expectedVersion, устаревший экран — 409. Создание требует Idempotency-Key: повтор того же payload возвращает тот же case/master IDs, другой payload — 409. Создание карточки и пустой либо заполненной master revision атомарно.

DB FK обеспечивают tenant isolation; код проверяет source Media org/deleted/status. SQL locks/CAS сериализуют изменения, уникальные индексы разрешают concurrent create. HTML очищается существующим sanitizePostContent; Drive links только https разрешённых google hosts, без credentials/query, автоматически не скачиваются.

## Make и интерфейс

Make не меняется. Будущий import.v2 принимает объект, WordPress master и подготовленные derivatives, фиксирует source revision/provenance и стабильные business keys. Повторный импорт после ручной правки создаёт incoming revision. Обновление источников не считается разрешением перезаписать MASTER владельца.

Основной будущий экран E: исходники, редактор одной master статьи, «Сохранить и синхронизировать», derivatives с индикаторами свежести, diff, редкая ручная корректировка, история/approval. WordPress delivery panel отделена. B — API и модель, UI E не реализуется сейчас.

## Эксплуатационные условия

A не отменяется. Перед B — свежий backup/restore rehearsal и additive migration на копии. До промышленной эксплуатации обязательны off-Mac backup/restore и повторная проверка чистой установки зависимостей после восстановления Docker Hub. Derived local build не доказывает clean install. Не менять Make/WordPress/DNS/production, не подключать реальные каналы, не сливать btty/main. Branch push в собственный origin только после проверки секретов.
