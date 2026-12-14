# Архитектура редакционного ядра: Master Article

Решение владельца от 14.12.2026 заменяет прежнюю концепцию независимого ручного редактирования каждой площадки. Этап A принят; этап B реализован и проверен локально. B принят владельцем, C реализован и проверен локально по STAGE_C.md; D не начат. Postiz v2.26.4 остаётся основой, libraries/btty — собственная предметная область.

## Источник достоверного содержания

Каждый BttyCase имеет ровно одну каноническую BttyPublication(kind=MASTER, variantKey=master). Её BttyRevision хранит заголовок, body, format, hash, actor, origin, parent/restore provenance. Статья существует без Integration и Post. WordPress delivery settings, дата отправки, remote post ID/URL относятся к будущей публикационной привязке, а не к каноническому телу. Не создаём параллельные MasterArticle/MasterRevision модели.

Производные BttyPublication(kind=DERIVED) имеют собственные title/body/media/hashtags/format/settings/schedule/history/approval. Каждая их revision ссылается sourceMasterRevisionId на конкретную каноническую редакцию своего объекта и workspace. Ручная корректировка допустима как исключение; origin/manualChanges/provenance позволяют отличать исходный импорт, текущую пользовательскую редакцию, входящие предложения, одобренную и фактически опубликованную редакции. Последние две ссылки относятся к будущим approval/delivery сущностям; current не подменяет published.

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

BttyImportReceipt сериализует org/source/externalCaseId (advisory lock), dedup по sourceVersion+payloadHash. Повторный новый import сохраняет incoming и не меняет current, даже для master. BttyPostLink с tenant FK связывает существующий native root DRAFT, не создавая/планируя Post; snapshot hash показывает divergence. На D BttyApproval и BttyDispatchCommand будут ссылаться на конкретные revision/hash; publishedRevision фиксируется отдельно.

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
