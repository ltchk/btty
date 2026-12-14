# Этап D — согласование и управление отправкой

14.12.2026. A/B/C приняты владельцем. **D реализован, собран и проверен локально. Ожидается приёмка владельца; E не начат.** Ветка `btty/editorial-core`, база Postiz v2.26.4 / `2174aebd2a17663f7617c6e84d481e81a67130d0`. Приложение оставлено на http://127.0.0.1:14007, семь сервисов healthy.

## Реализованное поведение

Master Article остаётся единственным источником достоверного содержания. Каноническая статья и производные материалы согласуются без WordPress/social аккаунтов. Их контент/история/media/freshness C сохранены. Нового пользовательского интерфейса и реального ИИ нет.

Сервер поддерживает передачу на согласование, индивидуальное одобрение, одобрение выбранных материалов или всех актуальных публикаций объекта, возврат на доработку, отзыв и повторное согласование. История сохраняет неизменные approvals и события. Массовое действие одобряет просмотренный набор конкретных редакций, а не будущие изменения.

Approval относится к revision/content hash, площадке/формату, получателю, техническим параметрам и ordered immutable media IDs/SHA256/размерам/MIME/обложке. Текст, заголовок, summary, hashtags, links, formatting и settings входят в revision hash. Существенная правка отзывает approval и блокирует ещё не начатые команды. MASTER поддерживает immutable media refs через прежние Revision.content/RevisionAsset. Встроенные незамороженные HTML/Markdown media и URL в media-settings отклоняются review gate; сетевой загрузки нет.

Изменение master централизованно в DB trigger переводит derivatives в NEEDS_SYNC. Даже сохранённое одобрение не разрешает stale отправку. Проверка no-change может подтвердить актуальность без новой текстовой редакции и сохранить прежнее одобрение при неизменном согласованном снимке. Freshness, editorial review и delivery — три независимых механизма. Изменение working head не меняет историческую опубликованную revision.

Одобрение не отправляет. Отдельный подписанный DISPATCH preview/confirm создаёт по команде для каждой выбранной пригодной публикации: now либо собственное расписание. Время хранится как UTC instant + IANA zone; несоответствие ISO offset и зоны отклоняется. Есть reschedule/cancel и комплект объекта с разным временем по площадкам. Непригодные stale/manual/unconfigured/unapproved/already committed материалы явно возвращаются в excluded. Частичный успех сохраняется независимо, успешные публикации повторно не отправляются.

Для MANUAL target реализован MANUAL_RECORD: пользователь подтверждает current approved/fresh snapshot, дату и HTTPS URL. Результат имеет источник USER_CONFIRMATION и отличается от FAKE_API; реального API вызова нет. Копирование текста/экспорт медиа в UI — будущий E. Запись произвольной старой редакции и reconciliation UNKNOWN пока требуют отдельного будущего процесса.

## Модели и точки интеграции

Существующая Publication расширена deliveryConfig/deliveryVersion, reviewVersion, activeApprovalId. Ровно четыре новые модели: BttyApproval (immutable snapshot), BttyDispatchCommand (отдельное human intent), BttyDispatchAttempt (попытка/итог), BttyActionEvent (append-only аудит и idempotency receipts). MASTER/DERIVED/revision/media модели не дублируются.

Код — `libraries/btty/src/delivery`: contracts, snapshots, review, delivery, clock, fake-provider, write-lock, worker. Новый session controller — `apps/backend/src/btty/delivery.controller.ts`; регистрация в api.module.ts. Case/Editorial writers используют общий execution guard; master invalidation перенесена из application updateMany в SQL trigger. AssetsService повторно проверяет фактические bytes. Новых dependencies/изменения lockfile нет.

Добавлена additive migration `20261214150000_btty_approval_dispatch`: четыре таблицы, поля/FK/indexes/checks/triggers. Tenant compound keys сохраняют принадлежность org/case/publication/revision/approval. SQL защищает неизменность approval/event/завершённых attempts, identity команды, допустимые состояния и dedup. Всего после миграции105 таблиц, без служебной Prisma migrations;17 custom BTTY triggers.

Оригинальные frontend/editor/calendar, MediaRepository guard C, provider wrappers/policy/activities A и frozen Temporal workflows не менялись относительно принятого C. Backend fake worker не использует Temporal или native IntegrationManager. Точки upstream merge и обязательные регрессии — UPSTREAM_TOUCHPOINTS.md. Prisma datamodel не описывает все custom SQL guards; их нельзя заменять db push/reset.

## Безопасность и параллельность

Используется прежний session guard: актуальная UserOrganization, ADMIN/SUPERADMIN для write, CSRF/Origin, workspace isolation. Новые API не принимают полномочия из import/sync DTO. Native API key/OAuth не дают approve/dispatch capabilities. Requester и approver проверяются повторно перед попыткой.

Preview подписан HMAC, связан с org/actor/purpose/input и digest точного view, срок10min. Confirm под сортированными case row locks перечитывает revision/review/target versions, freshness, состав выборки и delivery occupancy. Конфликт между просмотром и подтверждением даёт409. Idempotency key сериализован advisory lock; иной payload с тем же key отклоняется. Максимум100 материалов в одном действии, превышение явно отклоняется без усечения.

Claim использует case lock/CAS, сохраняет EXECUTING, attempt STARTED, claimToken и lease30s до fake вызова. **Это консервативная граница гарантированной отмены.** До выигравшего claim отмена предотвращает попытку; после неё API сообщает BTTY_EXTERNAL_MAY_HAVE_STARTED и cancellationGuaranteed=false. Edit/master/revoke/cancel сериализованы с claim; во время EXECUTING изменения получают конфликт. Final gate повторяет current revision/hash/approval/freshness/recipient/права и фактические SHA256 непосредственно перед fake.send, удерживая case/authority locks через ограниченный fake вызов.

Истёкший EXECUTING lease и неоднозначный timeout дают UNKNOWN/RECONCILE_REQUIRED. Автоматического повтора нет. Только известный отказ без внешнего эффекта даёт FAILED_SAFE и допускает явный retry с новой проверкой. Dedup запрещает вторую READY/EXECUTING/SENT/UNKNOWN/manual команду той же publication/platform/mode/recipient даже с новым request key/approval. Для новой самостоятельной публикации нужен отдельный variant; auto update/delete ранее опубликованного отсутствует.

**A unconditional deny-all не ослаблен.** Все реальные провайдеры остаются закрыты, включая штатные API, direct services/repository, старые activity, repeats/plugs/autopost/comments/автоответы. Нет allow flag или исключения для approved BTTY данных. Fake provider — отдельный детерминированный модуль без HTTP/SDK/tokens и без внешнего вызова. Его успех не доказывает совместимость реального API. Дизайн реального transport потребует отдельной приёмки, включая атомарность/сверку и immutable byte delivery; локальные locks не обещают атомарность с будущей внешней сетью.

## База данных и сохранность

Перед изменением рабочей БД созданы и проверены восстановлением:

- initial `.local/backups/stage-d-before-20261214`: pre-D101 таблица и обе медиатеки; сохранена pre-D schema reference;
- свежая `.local/backups/stage-d-before-live-20261214`: повторная verified копия непосредственно перед live apply.

SQL проверен на восстановленной и чистой БД, повторный deploy прошёл. Rehearsal и live apply сравнили прежние колонки/значения всех101 таблиц. Перед apply рабочий fingerprint повторно сопоставлен со свежей копией. Старые данные не менялись; live drift=0. Startup gate отверг altered migration checksum и schema drift. Разрушительных миграций/rollback/reset не выполнялось.

После тестов создана `.local/backups/stage-d-after-tests-20261214`. Restore в отдельную БД и новые media volumes подтвердил105 таблиц,4 public uploads,3 private files,17 custom triggers и совпадение всех табличных fingerprints/media SHA256; drift=0. Архивы приложения/медиа суммарно360273 bytes, ключи защищены отдельно. Это локальные копии, не off-Mac резервирование. Имена restore targets/manifest/подробные журналы остаются приватно в .local.

После полного stop/up сохранены принятые B card/master version/hash и C derivative head/hash/private bytes. D SENT по-прежнему связан с исходной revision и одной попыткой; UNKNOWN имеет одну попытку и не повторён; manual источник сохранён; explicit safe retry имеет две попытки FAILED_SAFE→SENT. Четыре отложенные fake команды2030 года сохранили READY/approval/hash без попыток. Выполнены authenticated GET журналов. В D fixture не создано ни native Post, ни Integration. Исходные native draft/media/calendar также сохранены.

## Выполненные проверки

| Проверка | Результат |
| --- | --- |
| Полная сборка frontend/backend/orchestrator | exit0; окончательный образ после hardening собран повторно |
| Unit,4 suites |30/30 |
| Compiled B/C/D с настоящим PostgreSQL/filesystem |46/46 |
| Actual session HTTP B/C/D + automatic fake worker |192/192 |
| Compiled A safety matrix |15/15,35 providers/235 methods |
| HTTP запрет отправки A + native draft write |12/12 |
| Startup gate: valid/tampered SQL/drift |3/3 |
| Postiz regression: auth/draft/editor data/media/calendar/app HTTP |11/11 до restart и11/11 после |
| Post-restart native now/schedule canaries |2/2,403 BTTY_PUBLISHING_DISABLED |
| SQL restored/empty/repeat/live |PASS, старые101 таблица сохранены |
| Post-test backup/restore + full restart/persistence |PASS |
| Source/privacy check до и после restart |56 production source/workflow/migration/lockfile hashes совпали; private paths исключены, OpenAI key отсутствует |
| Resource policy negatives |nonfinite/cold/large операции отклонены до запуска |

Тесты покрывают individual/bulk/all-current approval, review/recipient/content/member conflicts, immutable history, no-approval/no-command/withdrawn/stale запреты, no-change сохранение approval, schedule/reschedule/cancel/time zones, parallel command/worker и edit/master/revoke/cancel races, one-effect/dedup, partial success, safe rejection/explicit retry, timeout до/после эффекта, expired claim/UNKNOWN, manual provenance, media tampering, foreign workspaces/roles/CSRF/import/native bypass. Native safety остаётся отдельной от fake positive tests.

Команды исполнялись через `python3 infra/local/run-monitored.py … --report-stage stage-d`, expected growth6 GiB build /1 GiB backup/tests/migration. Основные entrypoints: `stage-d-db.py rehearse|apply|verify`, `stage-d-integration.py`, `stage-d-http.py`, `stage-d-gate.py`, `stage-d-runtime-check.py`, `stage-d-persistence.py`, `stage-d-canary.py`, `database.py backup|restore-check`, `smoke.py verify`, `stage-a-http.py`, `source-tests.sh` и compiled-safety.test.cjs. Приватные результаты — `.local/reports/stage-d`, `.local/backups`; они не коммитятся/не попадают в image.

Предварительный compile выявил typing default NOW plan, исправлено. Операторский gate test сначала использовал старое имя ключа manifest, исправлен и повторён успешно. Перед окончательной сборкой усилен отказ для Markdown reference images/media URL settings и добавлен отрицательный тест. Финальный образ и все проверки выше относятся к исправленному коду. Визуальная UI-приёмка и нагрузочная проверка реальных transport не заявляются.

## Ресурсы и эксплуатационные границы

Владелец утвердил постоянные40 GiB normal /25 GiB emergency /60 GiB clean install/cold/large. run-monitored проверяет также25+оценённый прирост+5 GiB запаса; cold/pull или оценка≥10 GiB требуют60. Исключения B/C завершены, не используются на D. Docker4 CPU/6 GiB сохранён, Engine6209789952 bytes.

Успешные полные сборки:60,19→58,22 GiB и57,78→56,67 GiB свободно. Минимальный sample D≈56,11 GiB, pressure во всех замерах1(normal); до40/25 запас не исчерпан. Это свободное место всего Mac с фоновыми колебаниями, не точное изменение размера проекта. Финальный ресурсный снимок — PROJECT_STATUS.md. Никаких pruning/удалений пользовательских данных, backups, volumes, образов/ресурсов других проектов или перенастроек Docker не выполнялось.

До промышленной эксплуатации обязательны off-Mac encrypted backup + restore и повтор clean dependency install после нормальной доступности Docker Hub. Текущие builds используют закреплённую уже установленную dependency base; они не заменяют clean-install rehearsal. Не реализованы E UI, AI-agent/semantic merge/outbox, real transport, автоматическая reconciliation UNKNOWN, arbitrary historical manual backfill. Новых реальных подключений/Make/Drive/WordPress/DNS/production изменений нет.

## Сохранение и следующий шаг

Логические коммиты: `782ae13` — модели/сервер/тесты согласования и fake delivery; `c421404` — операторы/интеграционная приёмка/ресурсные бюджеты. Документационный handoff — следующий коммит в истории ветки. Перед push проверяются tracked working files и исходящие Git blobs на известные локальные credentials/PEM; это ограниченный secret scan, не абсолютное доказательство отсутствия всех неизвестных форматов секретов.

Сохраняется только собственный origin `ltchk/btty`, ветка `btty/editorial-core`, без force и без merge в btty/main. После отчёта D остановка до подтверждения владельца. E не начинать.
