# Универсальные публикации — этап 2

20.12.2026. Разрешены модель/ownership, совместимость snapshot и репетиция миграции/отката на восстановленной копии. Этап3/API/редакторы/рабочее внедрение не входят в этот объём. Базовая точка — `66d2cb3`, ветка `btty/editorial-core`.

## Реализованная модель

Добавлены BttyContentItem ARTICLE/SOCIAL и виды COMMON/STANDALONE в существующей BttyPublication. ARTICLE сохраняет MASTER/DERIVED и прежний BttyCase. SOCIAL не имеет case/MASTER/WordPress и может существовать без каналов. COMMON не получает адресата, согласования или отправки; самостоятельные назначения используют STANDALONE.

Публикации, редакции, immutable assets/versions/joins, sync jobs, Post links, approvals, команды, попытки и события используют contentItem ownership. Основные Prisma relations переведены на составные organization/contentItem FK; прежние case-связи и compound keys оставлены для старого клиента. CaseRevision остаётся историей объекта ARTICLE, ImportReceipt — прежним договором импорта статьи. Нового параллельного approval/history/worker нет.

Миграция создаёт ровно один ARTICLE на прежний case, используя case.id как contentItem.id. Прежние идентификаторы и поля не меняются. Триггеры заполняют contentItemId для старых ARTICLE-вызовов; именованная функция-default возвращает NULL только как сигнал для BEFORE INSERT, итоговое ownership обязательно NOT NULL. Она не создаёт статьи или объекты для SOCIAL. Для глобальных batch-событий без материала owner остаётся nullable.

Составные FK и дополнительные проверки запрещают чужой проект/материал, смену владельца/типа, SOCIAL с case/MASTER/sourceMaster и несогласованное происхождение дочерних записей. Новая строка COMMON не становится отправляемой через обновление состояния. Общая блокировка ContentItem сериализует изменения с claim отправки; EXECUTING блокирует конфликтующие правки. Прежние append-only, approval invalidation, transition matrix, dedup и запрет слепого повтора UNKNOWN сохранены. lockCase в новой версии берёт сначала общий owner, затем прежнюю case lock.

Точное назначение аккаунта, API общего/индивидуального черновика и capability resolver реализуются на этапе3; их наличие не заявляется по новой таблице. Review/worker endpoints для SOCIAL пока не включены, адаптер Postiz/новый интерфейс ещё впереди.

## Snapshot v1/v2

Старый v1 остаётся без поля версии; его JSON и hash не пересчитываются. ARTICLE по умолчанию сохраняет прежний снимок. Новый v2 явно содержит snapshotVersion=2, contentItemId, contentItemType и nullable caseId. Для SOCIAL caseId строго null, источник MASTER не нужен. COMMON не допускается к delivery snapshot. Неизвестные/смешанные версии отвергаются без fallback.

Gate выбирает представление по сохранённому одобрению и сравнивает точный актуальный снимок. Функции подписи preview, ключи и алгоритмы не менялись. SQL дополнительно связывает approval snapshot с теми же organization/contentItem/publication/revision. Не переписываются исторические approvals/commands/attempts.

## Резервная копия и изоляция

Перед миграцией создана fresh private копия application DB, uploads, private assets; ключи сохранены отдельно в защищённом каталоге. На время согласованной копии app/gateway кратко остановлены и затем штатно запущены. Схема рабочей БД не менялась.

Восстановлены и сверены **105 прикладных таблиц, 954 строки, 17 файлов** (9 uploads +8 private). PostgreSQL17 использует существующий закреплённый образ, отдельные named volumes и network=none, без host ports. App/worker/Temporal к копии не подключены. Проверочные Node-контейнеры разделяют только её изолированное сетевое пространство; рабочие volumes/credentials им не передаются. Результаты/backup/данные не входят в Git.

Первая репетиция обнаружила только различие представления DEFAULT NULL при Prisma drift check; прежние поля уже тогда совпали. Исправление проверено на новой восстановленной копии. Первая копия остановлена и сохранена; её применённые migrations/checksums не редактировались. Три новых migration-файла не меняют старую историю: enum extensions коммитятся отдельной миграцией до использования новых значений, ownership/backfill выполняются атомарно под exclusive locks. Отдельная миграция writer epoch ставит shared lock операционного режима на все13 domain writers: переключение режима ждёт завершения их транзакций, последующая запись SOCIAL закрывается. На копии сохранены все исходные поля105 таблиц; итоговый Prisma drift=0.

## Откат без потери SOCIAL

Поддерживается откат приложения на сохранённой расширенной схеме. Обратный SQL с удалением ContentItem/COMMON/STANDALONE не применяется. Возврат к backup, сделанному до появления SOCIAL, также потерял бы новые данные и не является безопасным откатом после начала новых записей.

Перед эксплуатационным откатом нужно остановить новые editor/claim запросы и завершить либо согласованно разобрать EXECUTING, затем переключать режим и запускать прежнее приложение. Барьер ждёт транзакций БД, а не незавершённых внешних API-запросов; этап2 внешних отправок не включает.

BttyContentRuntime.writerVersion=1 — операционный барьер: новые и существующие SOCIAL, их media/history/review/delivery writers закрыты на уровне БД, данные остаются доступны для дальнейшего возврата. ARTICLE сохраняет прежний путь. Для возобновления writerVersion=2; эта настройка не разрешает внешнюю публикацию и не является пользовательской ролью.

Неизменённый старый image ожидаемо не проходит строгий startup gate на новой истории миграций. Проверен пакет совместимости: прежние скомпилированные app/client и точные новые schema/migration artifacts. Исходный startup verifier проверяет checksums, отсутствие pending migrations и drift=0; он не отключается. Старый клиент создаёт/читает/редактирует ARTICLE и сохраняет историю на новой схеме. SOCIAL остаются замороженными и сохраняются для forward resume. Это схема комплектации будущего rollback artifact, а не новый рабочий deployment или обещание запуска произвольного старого тега.

## Проверки и воспроизведение

- 33 PostgreSQL/ownership/concurrency/rollback checks: независимый SOCIAL; COMMON/несколько STANDALONE; чужой проект и материал; медиа; неподходящие виды/версии snapshot; append-only; конфликт claim/edit; CAS с одним победителем; UNKNOWN; rollback fence; старый gate/client; forward resume.
- После новых SOCIAL и UNKNOWN снят полный dump проверочной БД и восстановлен в ещё одну БД того же изолированного контейнера: fingerprints всех таблиц совпали.
- Prisma Client6.5 сгенерирован в отдельном временном контейнере; targeted TypeScript для всех23 BTTY source modules и strict contract config завершился успешно. Пройдены **57 tests/6 suites** (11 новых snapshot проверок и46 прежних). Полная Nest/Next/image сборка не запускалась.
- Новый snapshot source выполнен на копии с новым generated client без полного build: текущий ARTICLE-снимок полностью совпал с прежним compiled oracle; прочитаны65 сохранённых v1 и1 v2, каждый stored hash совпал с исходным JSON. Создан настоящий v2-снимок самостоятельного материала без case/MASTER, rejected foreign owner/COMMON/v1-for-SOCIAL. Новый media verify scope проверен на пустом наборе, новые файлы/провайдеры не испытывались.
- Полная повторная сверка отката сохранила все поля/строки12 SOCIAL-owned таблиц, включая версии, медиа, approvals, UNKNOWN commands/attempts и события. Точные новые schema/history artifacts проходят прежний startup gate вместе с прежним compiled клиентом.
- Детерминированная конкурентная проверка writer epoch: незавершённая транзакция удержала переключатель, переключение дождалось её commit, следующая SOCIAL-запись отказала, подтверждённая запись сохранилась. Все13 triggers проверены.
- Финальный forward dump с новой схемой восстановлен отдельно: совпали все107 прикладных таблиц. На working DB повторно совпали105 таблиц/954 строки,17 файлов; schema drift относительно66d2cb3 равен0, migration history содержит только4 прежних записи. Все7 рабочих сервисов healthy, image ID прежний `e919abf1f896…`.

Первый запуск targeted typecheck исправлен в двух keyof assertions/ambient types; успешные типы и57 tests не повторялись после исправления загрузчика source-DB проверки. Её исправленный шаг выполнен отдельно. Failed diagnostics сохранены, они не представлены как успешные проверки. SQL статусы проверялись только как модель FAKE, реальный worker/provider не запускался; общий end-to-end review/fake delivery для SOCIAL относится к этапу4.

Tracked команды проверки:

```sh
python3 infra/local/universal-stage-2.py prepare
python3 infra/local/universal-stage-2.py restore
python3 infra/local/universal-stage-2.py migrate
python3 infra/local/universal-stage-2-check.py
python3 infra/local/universal-stage-2-fence.py
python3 infra/local/universal-stage-2-rollback.py
python3 infra/local/universal-stage-2.py finish
```

Runner принимает только изолированную копию, не содержит действия apply для рабочей БД. Требуются private `.local/reports/universal-stage-2/{backup-path.txt,schema-before.prisma,state.json}`; backup создан штатной database.py, schema-before соответствует66d2cb3. Не запускать подготовку нового source image или его обычный entrypoint против working DB: автоматический migrate deploy для рабочей БД этим этапом не разрешён. Targeted type/test script — `infra/local/universal-stage-2-types.sh`, только существующий image, без полного Nest/Next/image build.

Private evidence: `.local/reports/universal-stage-2` и `.local/reports/first-local-run/universal-stage-2-*.{log,json,jsonl}`. Первые failed diagnostics сохранены отдельно от успешных результатов. Целевой typecheck выявил две прежние операции индексации строковыми ключами: добавлены только keyof assertions, без изменения поведения. В конфигурацию проверки включены штатные ambient Express/Multer types; настройки production не ослаблялись.

## Ресурсы и границы

Входной preflight35,65 GiB, БД15,3 MiB, media≈0,2 MiB. Владелец отдельно разрешил ожидаемый прирост≤2 GiB при emergency25 GiB, Docker4 CPU/6 GiB, без полной сборки/pull/установки/очистки. Отдельные контейнеры ограниченыCPU/RAM и запускаются по этапам, ресурсы контролируются. В91 ресурсном замере минимум свободного места33,65 GiB, конец35,45 GiB, все pressure states=1 (normal). Оба собственных PostgreSQL-контейнера штатно остановлены (exit0); volumes и private backups сохранены. Постоянные40/25/60 не меняются; исключение закрывается с отчётом. Никакие прежние volumes/backups/пользовательские файлы не удалялись. Тестовые копии и доказательства сохраняются.

Рабочее приложение остаётся editorial-home-1 на14007, макет14027 и UI исходники не меняются. Реальные отправки по-прежнему закрыты, коннекторы не подключались. Миграция рабочей БД, merge и этап3 не выполнялись. Следующий шаг требует решения владельца: единые draft API, серверная авторизация/tenant/idempotency/CAS для обоих сценариев, account capabilities и адаптация прежних ARTICLE вызовов.

## Handoff

Этап2 завершён только в исходниках и на копии. Рабочая БД/приложение/макет не обновлялись. Результат зафиксирован в текущей ветке без merge, ресурсное исключение закрыто. После отчёта остановиться до приёмки и разрешения этапа3.
