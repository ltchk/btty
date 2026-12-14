# Этап C — производные публикации и редакции

14.12.2026. Ветка `btty/editorial-core`. Этап B принят владельцем, C разрешён; D/UI/реальные подключения не входят в разрешение. Статус: код и полная сборка готовы; runtime-приёмка временно остановлена ресурсным порогом 60 GiB. После сборки повторный preflight показал 59,87 GiB; PostgreSQL не запускался, рабочая БД остаётся на B. Запрошено отдельное разовое исключение C с остановкой при55 GiB, разрешение пока не получено.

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

## Проверки и эксплуатация

До рабочей миграции создана `.local/backups/stage-c-before-20261214`, восстановлена в отдельную БД и media volume: 95 таблиц/1 исходный файл совпали, schema drift=0. Миграция `20261214110000_btty_derivatives` проверяется на restored и empty DB, повторный deploy и сравнение прежних колонок всех таблиц. Проекция нужна, потому что добавление колонок закономерно меняет row_to_json, даже когда старые значения сохранены.

Постоянные thresholds не менялись: минимум 60 GiB перед тяжёлой фазой, Docker 4 CPU/6 GiB; build при остановленном полном контуре. Первая диагностическая tsc попытка с heap 2304 MiB исчерпала его; повтор с настоящей build-конфигурацией и heap 3072 MiB прошёл. Подробные локальные логи/credentials/копии не попадают в Git.

Перед промышленной эксплуатацией остаются обязательными off-Mac backup/restore и clean install после доступности Docker Hub. Derived build не доказывает чистую установку. UI визуальная проверка не заявляется; прежний browser gate не обходится. Не выполняется merge в btty/main.

Предварительные PG-тесты обнаружили несовместимую десериализацию void результата pg_advisory_xact_lock в Prisma. Исправлен SQL cast к text; отрицательные/параллельные import tests повторяются до приёмки. Тестовый стенд также приведён к /app: внешняя symlink node_modules из /tmp вызывала TS2742 у прежних Postiz declarations. Это ошибка стенда, без upstream patches этих функций.


Промежуточные факты: unit27/27; prebuild real-PG/filesystem B+C26/26; restored/empty migration rehearsal и repeat deploy passed, прежние значения95 таблиц сохранены. Полная сборка frontend/backend/orchestrator exit0; image `sha256:aa8e23283104889d1668ad0febe722678a14f02283981fa7bbf807dc96cbc973`. Во всех ресурсных samples pressure=1, VM4 CPU/6 GiB. Финальные compiled tests на этом image, startup gate negatives, working migration, actual HTTP/safety/native regression, private-media backup/restore/restart ещё не объявлены пройденными.

Postiz link — сохранённая reference на конкретную исходную BTTY revision и native draft snapshot, не сертификат равенства двух текстов. `diverged=false` означает отсутствие последующих изменений относительно связи. Rebinding/materialization и проверка точного native payload перед dispatch остаются D/E; существующий link не используется как разрешение отправки. Листы publications/assets ограничены100; масштабная pagination — backlog.

Код C сохранён локальным коммитом `524f500` (ветка btty/editorial-core); final-image/runtime acceptance и push ещё предстоят. Предварительный scan tracked files и outgoing history не обнаружил известных локальных credentials/private-key blocks; после итоговых commits scan будет повторён. Документация находится в процессе обновления.
