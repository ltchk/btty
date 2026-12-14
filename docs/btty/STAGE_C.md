# Этап C — производные публикации и редакции: итоговый отчёт

14.12.2026. **C реализован и проверен локально.** B принят владельцем, C готов к его приёмке; D не начат. Ветка `btty/editorial-core`, Postiz v2.26.4. Приложение оставлено на **http://127.0.0.1:14007**, все семь сервисов healthy.

Код ядра: `524f500`; операторские проверки/разовое ресурсное исключение/анализ диска: `aed88dd`. Образ `btty/postiz-local:editorial-c`, ID `sha256:aa8e23283104889d1668ad0febe722678a14f02283981fa7bbf807dc96cbc973`. Полная сборка frontend/backend/orchestrator завершена успешно. Проверено совпадение43 production-source/workflow/migration/lockfile файлов между checkout и работающим образом; операторские scripts выполняются с host и не требуют изменения business runtime.

## Реализуемое поведение

Один MASTER остаётся Single Source of Truth. Производные DERIVED не требуют Integration. Каталог: telegram, vk, ok, dzen, max, instagram, tiktok; новые ключи площадок/форматов не требуют таблиц. Variant identity допускает несколько публикаций одного формата/площадки. Канальное API этих площадок этим не подтверждается.

BttyRevision сохраняет title/body/format и структурированное content: summary, hashtags, links, scalar settings, ordered media/cover. sourceMasterRevisionId, actor, time, origin, disposition, provenance.changedFields и manualChanges различают создание, импорт, ручную правку, SYNC и RESTORE. Все writers выделяют max(number)+1 под case row lock; publication.version — номер working head, не число всех редакций. Restore добавляет редакцию, включая явный выбор incoming предложения. Content/schedule edit сбрасывает editorialStatus в DRAFT. plannedAt — редакционный план, не очередь Postiz.

## Синхронизация без ИИ

BttySyncJob хранит immutable input context: old/target master, base derivative, до 20 последних редакций с указанием усечения, manualChanges, prompt/rules snapshot и generation. Полная история доступна отдельно с пагинацией. UNIQUE inputHash включает base/target/generation/rules. Повтор идентичного старта/результата возвращает существующую запись; иной результат завершённой задачи — 409.

Результаты: changed/no_change/conflict/error. Перед применением сервер под общей case lock сравнивает working revision ID, текущий MASTER ID, generation и digest правил. STALE сохраняется в аудите, publication не изменяется. no_change меняет checked reference, не sourceMasterRevisionId и не текстовую историю. changed при наличии защищённой ручной правки создаёт INCOMING/CONFLICT; working head сохраняется. Без ручной правки создаётся SYNC/DRAFT. Ошибка/конфликт независимо от editorial/delivery статусов. Завершённый job и его context защищены PostgreSQL trigger.

ContentSyncProvider — только программный контракт. Детерминированный fake используется в тестах; сетевых моделей, OpenAI, worker/outbox/автозапуска нет. Смысловую достоверность результата без агента сервер не может доказать; A deny-all остаётся закрытым. Продуктовый prompt редактор, реальный three-way semantic merge и явный retry завершённого error job остаются будущими задачами.

## Медиа

Postiz Media используется как вход. BttyAsset — логический файл объекта; AssetVersion — immutable checksum/size/MIME/sourceVersion + ссылка на исходный Media. Байтам выделен приватный volume `/btty-assets`; копия по org/SHA256 создаётся один раз, ссылки из любых редакций/публикаций не копируют bytes. Одинаковые bytes в разных workspace физически разделены. Файл проверяется по фактическому MIME и действующим лимитам Postiz, сохраняется потоково. Только локальные Postiz uploads, без URL fetch. Версии сохраняют прежние bytes при появлении новой версии исходного файла.

RevisionAsset содержит FK с org/case, position/cover. Архивирование не удаляет snapshot. API удаления snapshot отсутствует; MediaRepository отвечает 409 на удаление используемого файла, DB trigger дополнительно блокирует soft/hard delete и смену path/org исходного Media. Приватная скачиваемая версия проверяет SHA256 и требует сессию/членство. Backup tooling включает новый volume, restore сверяет его checksums. Неудачная DB-транзакция после snapshot может оставить неиспользуемый blob; автоматической очистки нет, чтобы не рисковать историей.

## Импорт и Postiz

`POST /imports` — session-only подготовительный контракт, без внешнего Make ключа/подключения. SourceSystem/externalCaseId/sourceVersion + payloadHash защищают повтор/конкурентное создание. Начальный пакет создаёт case/master/derived атомарно; imported derivatives получают NEEDS_REVIEW, так как один пакет не доказывает актуальность. Повторная новая sourceVersion сохраняет master/derived как incoming, рабочие ручные версии не перезаписываются. Версии источников непрозрачны, без предположений о лексикографическом порядке. Incoming более старого источника также не заменяет working head. Card sources на повторном импорте сохраняются; изменение источников требует отдельной ручной операции. Медиа регистрируются заранее через asset endpoint, пакет ссылается на immutable assetVersionId. Drive URLs — только нормализованные указатели, не скачивание.

Явная BttyPostLink разрешена только для существующего корневого DRAFT Post своей организации и совместимого provider. Сохраняются revision ID и hash native content/image/settings; чтение показывает divergence после правки любой стороны. Это reference, без автоматического изменения native editor, создания канала или планирования. Одновременная двусторонняя запись и материализация из BTTY отложены. Существующий редактор/календарь/медиатека сохранены. Guard A действует независимо от связи.

## Миграция и сохранность

Применена additive migration `20261214110000_btty_derivatives`: шесть новых таблиц, новые поля Publication/Revision, tenant compound keys Media/Post, FK/checks/append-only/media guards. Старые поля/таблицы не удалялись, разрушительных миграций не было. Номера master/derived revisions выделяются max+1 под case lock; incoming не меняет working head.

| Копия | Проверка |
| --- | --- |
| `.local/backups/stage-c-before-20261214` | Первичная подготовительная копия95 таблиц/1 uploads; все fingerprints/checksums и old-schema drift=0 после restore |
| `.local/backups/stage-c-before-live-20261214` | Свежая копия непосредственно перед live migration; restore повторно проверен относительно pre-C schema; private volume пуст и также учтён |
| `.local/backups/stage-c-after-tests-20261214` |101 таблица/3 uploads/2 private files; restore fingerprints/checksums/schema=0 drift, все10 BTTY custom triggers восстановлены |

SQL сначала применён на restored и empty DB, повторный deploy прошёл. При live application сравнивались все прежние колонки95 таблиц до/после — их значения не изменились. Проекция прежних колонок исключает ложное изменение hash из-за новых default/null колонок. Перед применением проверены checksum отрепетированного SQL, свежая verified backup и соответствие фактической схемы старой Prisma. После применения и после restart live schema drift=0. Startup миграционный барьер A сохранён, db push не используется.

Copies и ключи остаются локально, раздельно, вне Git/build context, с private permissions. Это **не off-Mac backup** и не промышленная disaster-recovery приёмка. Temporal/Redis/ES volumes сохранены, новая проверка logical restore относится к app DB и обоим media storage.

## Выполненные проверки

| Проверка | Итог |
| --- | --- |
| Полная source build: frontend/backend/orchestrator | exit0 |
| Unit policy/contracts |27/27,3 suites |
| Compiled B+C на настоящем PostgreSQL/FS, isolated restored DB |26/26 |
| Session HTTP B+C |97/97 (B35+C62) |
| Compiled safety matrix |15/15;35 providers/235 guarded methods |
| HTTP запрет внешней отправки |12/12 |
| Startup gate с C image |3/3: valid history; tampered C SQL rejected; schema drift rejected |
| Native Postiz regression |11/11 до restart и11/11 после |
| Полный stop/up всех семи сервисов | healthy после перезапуска |
| Persistence + actual authenticated C GET/download | прежний B без изменений; C head6/hash,6 revisions,3 completed sync audits, media SHA256 совпали;0 Post/Integration у C fixture workspace |
| Post-restart publishing canaries now/schedule |2/2:403 `BTTY_PUBLISHING_DISABLED`, без отправки |
| Deployed source/privacy check |43 source hashes совпали; .local/.secrets/.git отсутствуют в image; OPENAI_API_KEY отсутствует |

В real-PG/HTTP сценариях проверены все семь platform keys, будущий key, несколько форматов Telegram, независимые drafts без аккаунтов, duplicate create, actor/origin/changedFields, append-only restore, отдельная история MASTER, master edit → NEEDS_SYNC, changed/no_change/conflict/error, поздний результат после нового MASTER и параллельной ручной правки, incoming вместо overwrite, max allocator после incoming, concurrent/idempotent import, сохранение manual/master edits при новом sourceVersion, media dedup/version/order/cover/restore, private downloads, tenant/case FK negatives, soft/hard deletion used Media, штатное удаление unused Media, explicit root-DRAFT link/divergence и отказ для published/foreign Post.

Существующий редактор/календарь/медиатека проверены HTTP/API и persisted original draft/media checksum; frontend, дизайн и локализация не менялись. Визуальный browser/mobile/load test не заявляется; прежний browser gate не обходился. Fake/deterministic данные использовались на отдельных fixtures, реальные внешние API не вызывались.

## Команды и evidence

Операторские команды выполнялись из корня репозитория; приватные логи, fixture IDs, manifests и resource samples — `.local/reports/stage-c`/`.local/backups`:

```text
python3 infra/local/run-monitored.py build --report-stage stage-c
python3 infra/local/stage-c-db.py rehearse --prebuild
python3 infra/local/run-monitored.py check --phase-name compiled-integration --report-stage stage-c --stage-c-resource-exception --command python3 infra/local/stage-c-integration.py
python3 infra/local/stage-c-gate.py
python3 infra/local/database.py backup .local/backups/stage-c-before-live-20261214 --leave-stopped
python3 infra/local/database.py restore-check .local/backups/stage-c-before-live-20261214 --schema-reference .local/reports/stage-c/schema-before.prisma
python3 infra/local/run-monitored.py stage-c-apply --report-stage stage-c --stage-c-resource-exception
python3 infra/local/stage-c-http.py
python3 infra/local/stage-a-http.py
python3 infra/local/smoke.py verify
python3 infra/local/database.py backup .local/backups/stage-c-after-tests-20261214 --leave-stopped
python3 infra/local/database.py restore-check .local/backups/stage-c-after-tests-20261214
scripts/btty-local stop
python3 infra/local/run-monitored.py up --phase-name restart-up --report-stage stage-c --stage-c-resource-exception
python3 infra/local/stage-c-persistence.py
python3 infra/local/stage-c-canary.py
python3 infra/local/stage-c-runtime-check.py
python3 infra/local/stage-c-db.py verify
python3 infra/local/disk-audit.py
python3 infra/local/scan-branch.py --stage stage-c
```

Backup/restore/API/regression/persistence/gate также запускались внутри `run-monitored.py check` с отдельными phase-name; выше показаны внутренние команды без повторения одинакового wrapper. Safety tests запускались Node --test на C image с network=none. Unit — source-tests.sh с текущими libraries в изолированном image. Чистая установка зависимостей этим не подтверждается: текущая source build использует прежнюю проверенную dependency base.

## Ресурсы и диск

Сборка началась при62,93 GiB, минимальный build sample60,014. После сборки preflight59,87, затем59,52 GiB блокировал новый start: рабочая БД в этот момент ещё не была изменена. Владелец отдельно разрешил завершение C при59,5 с emergency55. Разрешение применено явным C flag, прежнее исключение B не использовалось. Постоянные minimum60/default emergency25 не менялись; C exception не распространяется на D и не разрешает pull/build автоматически.

Минимальный C resource sample59,51 GiB; floor55 не достигнут. Во всех samples memory pressure=1. Docker VM остаётся4 CPU/6 GiB (Engine6 209 789 952 bytes), runtime container limits прежние. Финальный замер: свободно≈60,24 GiB, суммарная container RAM≈1,90 GiB;7 healthy, OOMKilled=false и RestartCount=0. Это короткие рабочие измерения, не нагрузочный benchmark, не вся RAM host/VM.

Подробный анализ images/cache/backups/A–B–C и рекомендации — [DISK_USAGE.md](DISK_USAGE.md). Каталог проекта≈44,75 MiB, все7 backups≈1,97 MiB. Основной расход — Docker; shared layers не суммируются повторно. Никакой очистки, удаления images/volumes/backups или перенастройки global GC/Docker.raw не выполнялось.

40/25 допустимо рассматривать для bounded runtime/tests/warm builds; единый порог40 для cold install/pull/large imports пока не подтверждён. Предлагается отдельно сохранить60 для тяжёлых/неизмеренных операций. Это рекомендация для решения владельца, **не применённая политика**.

## Выявленные проблемы и исправления

- Prisma не десериализует void `pg_advisory_xact_lock`: исправлен cast к text; concurrent import tests прошли.
- Диагностический tsc с heap2304 MiB исчерпал лимит. Build-config/heap3072 прошли в прежней Docker VM; глобальную RAM не увеличивали.
- Emit из /tmp с внешним symlink node_modules давал TS2742 у существующего Postiz. Disposable harness перенесён на /app, upstream функции не менялись.
- Nest возвращает empty200 для отсутствующего nullable PostLink. Исправлено ожидание HTTP-теста и зафиксирован контракт; приложение не менялось.
- Resource monitor и persistence check использовали одинаковое имя result.json. Проверочный payload выделен в persistence-checks.json; повторный persistence прошёл.
- Начальный compose start обратился к registry credential helper при наличии pinned image. Собственный ожидающий pull остановлен; up/thaw теперь используют `--pull never`, отдельная pull-команда сохранена. Доступность Docker Hub/clean install этой проверкой не доказана.

## Ограничения и следующий шаг

Реальный Agent/OpenAI/tokens, Make/Drive/WordPress/social connections, autoSync/outbox/terminal-job retry, semantic merge и полноценный UI не реализованы. Default prompts — versioned editorial input, не подтверждение API-возможностей площадок. Источники Google Drive — нормализованные ссылки, без fetch. Initial import с media выполняется через envelope → asset registration → derivatives payload; одинаковый master hash не создаёт лишний text snapshot. Новые import sourceVersions сохраняют incoming, card/source pointers существующего объекта не перезаписываются.

PostLink — reference на конкретную исходную BTTY revision/native draft snapshot, не сертификат равенства текстов. `diverged=false` означает отсутствие изменений относительно сохранённой связи. Materialization/rebinding и точная проверка native payload перед dispatch — будущие D/E; связь не является разрешением отправки. Листы publications/assets ограничены100, history/jobs пагинируются. Local media only; архивирование не удаляет bytes, orphan GC не выполняется.

A deny-all остаётся без allow flag и без env исключения. Approval/dispatch D не начинались. Автоматические working changes возвращаются DRAFT; никакой новый API не имеет publish полномочий. Реальные соцсети/Make/WordPress/DNS/production не затронуты. Temporal workflows и lockfile сохранены. Merge/force-push в main не выполнялись.

Перед промышленной эксплуатацией обязательны off-Mac backup/restore и clean dependency install после нормальной доступности Docker Hub. Следующий этап — только после подтверждения владельца. Точки upstream изменений — UPSTREAM_TOUCHPOINTS.md, будущие задачи — BACKLOG.md. Секреты проверяются в tracked files и outgoing history; это проверка известных локальных credentials/private-key blocks, не абсолютный security-аудит.
