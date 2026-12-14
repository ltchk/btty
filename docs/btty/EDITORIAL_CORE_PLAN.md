# Технический план редакционного ядра

Обновлено 14.12.2026 по разрешению владельца на C. Postiz v2.26.4 / `2174aebd2a17663f7617c6e84d481e81a67130d0`, ветка `btty/editorial-core`. A и B приняты. C реализован и прошёл локальные проверки (STAGE_C.md); затем обязательная остановка. D–F требуют подтверждения.

## Неизменная концепция

Один BttyCase содержит одну BttyPublication(kind=MASTER, variantKey=master) — каноническую статью, intended target WordPress. Владельцу достаточно редактировать её. DERIVED — независимые по контенту/медиа/формату/редакциям/approval материалы, связанные с конкретной master revision. Наличие WordPress или социальной Integration не требуется. Отдельные MasterArticle/MasterRevision/per-network таблицы не нужны.

BTTY Content Sync Agent — фундаментальная будущая функция. На C реализуется программный контракт и безопасное применение результата, но не интеллектуальные вызовы. Семантическая достоверность и сохранение стиля — ответственность будущего агента с human review; сервер гарантирует provenance, CAS/dedup/историю и запрет отправки.

## Последовательность

| Этап | Результат и граница |
| --- | --- |
| A, принят | Проверенный backup/restore, Prisma baseline/versioned migrations, server/worker/provider blanket deny; никаких реальных каналов |
| B, принят | Case/history/source pointers; canonical article/history; session API, tenant/role/CSRF/CAS/idempotency |
| C, выполнен локально | DERIVED rich drafts для семи и будущих platform/format keys; revisions/manual/import/incoming/restore; common immutable media; sync protocol/CAS/dedup/no-change; synthetic import; explicit Postiz draft reference |
| D, только после подтверждения | Approval конкретной revision/hash, отзыв/доработка, отдельный dispatch command, cancel/claim/final freshness checks, audit, fake provider/errors/unknown outcome. Agent/outbox/real prompts/semantic merge — отдельные согласованные работы, не подразумеваются результатом C |
| E | Master-centric UI, Save and Sync, freshness/diff/history/review; компоненты существующего Postiz |
| F | Полный редакционный цикл, безопасность/restore/UI/ресурсы и окончательная локальная приёмка |

## Модели C

Существующие BttyCase/CaseRevision сохраняются. BttyPublication расширяется platformKey/formatKey/creationHash/plannedAt. BttyRevision получает content JSON (summary/hashtags/links/settings/ordered assetVersion refs/cover); title/body/format остаются прежними. origin/disposition/sourceMasterRevisionId/manualChanges/provenance описывают происхождение и изменения. Все writers выделяют max(number)+1 под общей case lock, publication.version указывает только working head.

Шесть новых таблиц соответствуют самостоятельным обязанностям: BttyAsset (logical file), AssetVersion (immutable bytes/checksum/source version), RevisionAsset (tenant-safe order/cover), SyncJob (durable input/result/check audit), ImportReceipt (source identity/version/payload replay), PostLink (explicit native root DRAFT revision reference/divergence). Это расширение существующей модели, не параллельная CMS. Composite FK включают organizationId и case/publication; history и завершённые audit records append-only. Media/Post получают compound tenant keys при сохранённых исходных PK.

SQL `20261214110000_btty_derivatives` только добавляет колонки/таблицы/индексы/FK/checks/triggers. Рабочая БД меняется после проверенного backup/restore и rehearsal на restored/empty DB; прежние колонки сравниваются по всем табличным отпечаткам. Startup checksum/drift gate A сохраняется. Разрушительные миграции не входят в разрешение.

## Файлы и зависимости

- `libraries/btty/src/editorial`: strict contracts, platform rule snapshots, EditorialService, AssetsService, provider interface. Существующий `cases.service.ts` меняет только revision allocator для incoming safety.
- `apps/backend/src/btty/editorial.controller.ts`, session guard и регистрация в `api.module.ts`: session-only CRUD/history/restore/sync/import/assets/download/Postiz link.
- Общий `schema.prisma` и новая migration; `media.repository.ts` блокирует удаление использованных файлов, DB trigger защищает гонку.
- `compose.local.yaml`: image editorial-c и private-media volume вне nginx. `infra/local/database.py` включает оба media volumes в backup/restore. C scripts: rehearsal/apply/compiled/HTTP/persistence/resource/secret checks.
- `libraries/btty/test`: unit contracts/policy, compiled real-PG/filesystem acceptance и неизменная safety matrix. Старые B/HTTP/native smoke тесты повторяются.

Новых зависимостей/lockfile изменений нет. Используются Nest, Prisma6.5, zod, Node crypto/fs/stream, существующие file-type/upload MIME limits и sanitizePostContent. Существующие frontend/editor/calendar, provider guards и frozen Temporal workflow не меняются.

## Защита и ограничения

MASTER edit транзакционно помечает DERIVED NEEDS_SYNC/generation+1. Sync result сверяет target/head/generation/rules. STALE остаётся в аудите, working не меняется. No-change обновляет checked reference без новой text revision. Защищённая ручная правка превращает changed proposal в INCOMING/CONFLICT. Никакое подтверждение актуальности не одобряет/не отправляет публикацию. A deny-all действует для любых путей Postiz.

Импорт новых sourceVersion хранит incoming и не overwrites working; одинаковый token+payload возвращает receipt, иной payload даёт409. Идентификаторы платформ/форматов расширяемы. Реальные Make/Drive/WordPress не вызываются. Media принимаются из уже загруженных локальных Postiz файлов: org/SHA256 snapshot один раз, ссылки используются многократно, historical bytes не удаляются; отдельная политика orphan GC остаётся будущей. Postiz link не обещает двустороннюю синхронизацию редакторов или отправку.

Риски/границы: реальный агент и semantic merge не реализованы; default prompts — редакционные настройки, не доказанные ограничения внешних API; local storage only; нет autoSync/outbox/error retry UI; большие истории пагинируются; snapshots требуют отдельного backup. Перед production обязательны off-Mac backup/restore и clean dependency install после доступности Docker Hub. Постоянные 60 GiB/4 CPU/6 GiB сохраняются, исключение B на C не переносится.

## Критерии приёмки

Создание без аккаунтов, несколько форматов, независимое rich редактирование; immutable origin/history/restore; stale marking после master edit; changed/no_change/conflict/error; параллельные manual/master saves и поздний job; повторный/параллельный импорт с защищёнными ручными версиями; media dedup/version/order/cover/history/deletion/tenant isolation; безопасный draft link/divergence; сохранность прежних данных; полная сборка frontend/backend/orchestrator; unit/real-PG/HTTP/safety/native regression; backup/restore приватных bytes; restart/persistence; ресурсный журнал; scan исходников/исходящей истории на секреты; собственный origin push без merge. Фактические результаты фиксируются в STAGE_C.md/PROJECT_STATUS, не предполагаются по чтению кода.
