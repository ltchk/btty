# План редакционного ядра — редакция Master Article

Утверждённое изменение концепции от 14.12.2026. Прежняя редакция плана сохранена в Git (fe19b12); текущий документ заменяет её предметную модель. Полные инварианты и модели — ARCHITECTURE.md.

## Модели этапа B

- BttyCase: UUID, workspace, title/workDate/address/sourceDescription, sourceMaterials JSON (нормализованные Drive links/ссылки на Media своей организации), sourceSystem/externalCaseId, creationHash, version, timestamps. UNIQUE(org, sourceSystem, externalCaseId).
- BttyCaseRevision: неизменяемый snapshot, number/hash, actor, UTC timestamp. UNIQUE(case, number).
- BttyPublication: case/workspace, kind MASTER/DERIVED, variantKey, version, editorialStatus, syncStatus, syncGeneration, lastCheckedMasterRevisionId. UNIQUE(case, variantKey); SQL CHECK резервирует master только за MASTER. Канальные подключения сейчас отсутствуют.
- BttyRevision: title/body/format/contentHash, number, origin MANUAL/IMPORT/SYNC/RESTORE, disposition WORKING/INCOMING, sourceMasterRevisionId, restoredFromRevisionId, provenance/manualChanges JSON, actor, UTC. Самоссылки и FK включают workspace/объект или publication.

Текущая revision выбирается по publication.version, поэтому отдельная mutable копия article body и дублирующий current snapshot не нужны. Счётчик версии карточки независим от счётчика статьи. Повтор идентичного сохранения не создаёт редакцию. Restore всегда добавляет новую редакцию, даже если содержимое совпало. Истории append-only на уровне API; PostgreSQL запрещает UPDATE/DELETE редакций trigger-ом, обычный администратор БД остаётся доверенным оператором.

SourceMaterials на B — указатели и метаданные, без скачивания Drive и без новой загрузки/immutable media storage. BttyAsset/AssetVersion/RevisionAsset добавляются на C при реализации файловых операций, существующий Media не копируется. Версии карточки сохраняют историю состава указателей. Не обещаем доступность уже удалённых внешних bytes по одному указателю.

## Актуальность отдельно от approval и доставки

CURRENT (актуальна), NEEDS_SYNC, SYNCING, SYNCED, NEEDS_REVIEW, CONFLICT, ERROR — отдельный enum. Изменение MASTER транзакционно добавляет revision и помечает DERIVED как NEEDS_SYNC, увеличивая syncGeneration; содержимое производных и published references не меняется. На B это проверяется синтетическими DERIVED fixtures, их пользовательский CRUD появится на C.

lastCheckedMasterRevisionId позволяет зафиксировать проверку «изменения не влияют» без новой текстовой редакции. sourceMasterRevisionId остаётся источником создания текста, checked reference показывает, по какой более новой статье проверена актуальность. Непроверенные импортированные версии получают NEEDS_REVIEW: наличие общего Make execution не доказывает одинаковую редакцию источника.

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

## Последовательность и файлы

A принят без изменения guards. B: docs/AGENTS → snapshot/backup/restore → additive Prisma migration четырёх BTTY моделей → libraries/btty/src/cases (contracts/service) → apps/backend/src/btty controller/session guard, регистрация в api.module → PostgreSQL/HTTP isolation/concurrency/restore/security tests → полный build и runtime regression → отчёт/коммиты/secret scan/safe origin branch save → остановка.

C: производные варианты, Postiz links и immutable media, import compatibility, incoming conflicts. D: агент синхронизации как обязательная часть ядра, prompt rules версии, outbox/CAS/dedup/no-change/manual merge; approval/dispatch с freshness gate, fake provider. E: master-centric UI в существующем Postiz. F: полный локальный цикл и ресурсная/restore приёмка. Для C и далее требуется следующее подтверждение владельца.

Зависимости не добавляются: Nest/Prisma/zod/crypto/sanitizePostContent уже есть. Схема расширяется в существующем schema.prisma, отдельного Prisma client/второй CMS нет. Upstream patches B: Prisma reverse relation на Organization, backend api.module/main JSON+CSRF header, local source Dockerfile Prisma generate. Никаких изменений существующих workflow/provider guard A. Риски: stale task overwrite (CAS), неизвестный факт ИИ (source validation/manual review), потеря ручных правок (incoming/three-way), перепутанные org (FK+API negatives), случайная доставка (A blanket deny), ресурсный предел/clean install/offsite backup (операционные blockers).

## Исполнение B завершено

14.12.2026: full build и tests пройдены, reviewed migration на working DB применена, pre/post backups восстановлены, сервисы оставлены healthy. Факты/ограничения/команды — STAGE_B.md. Внешняя отправка по-прежнему полностью запрещена. C и далее этим результатом не разрешены.
