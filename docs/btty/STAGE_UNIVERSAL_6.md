# Этап6 — рабочее внедрение универсального контента

Статус: реализован локально, готов к итоговой приёмке владельцем. Этап5.1 принят; рабочее внедрение разрешено отдельно. Предыдущие ограничения working deployment заменены только в согласованном объёме. Merge, реальные публикации и внешние интеграции запрещены.

Порядок: fresh DB/public/private-media backup при остановленных writers; восстановление на отдельном PG/volumes и сравнение всех строк/файлов; миграция копии, повторный deploy и drift check; полная последовательная сборка backend/orchestrator/frontend на установленных зависимостях без сети; штатная авторизация и интеграционная проверка на изолированной копии; только затем рабочая миграция/deployment14007, preservation/restart/UI checks и отчёт.

Ресурсный preflight:43,51GiB, pressure1, Docker4CPU/5,783GiB Engine memory при настройке6GiB. Ожидаемый дополнительный расход≤8GiB, нормальный порог40 перед каждой фазой, emergency25, cold60. Разрешённая адресная очистка: Chrome cache и editorial-a…d; без других очисток/prune/скачивания/установки. Все checkpoint и приватные данные — `.local/reports/universal-stage-6`, `.local/backups`, `.secrets`, вне Git/build context.

Сохранённые независимые proofs этапов2–5.1 переиспользуются при неизменном коде. Этап6 дополнительно проверяет фактические полные binaries, штатные auth middleware/roles/CSRF, migrated DB и работающий runtime; source-only harness не считается такой проверкой.

## Завершённые проверки до рабочего внедрения

Свежая замороженная копия:105 таблиц,957 строк (включая3 человеческих review events после прежней копии),17 файлов public/private media. Восстановление на отдельном PG и новых media volumes совпало по всем строковым fingerprints и SHA256 файлов; старая схема drift0. Миграция копии, повторный deploy и новая схема drift0 прошли. Копия для полного bootstrap затем совпала по107/107 таблицам.

Полностью собраны backend, orchestrator и frontend, включая frontend TypeScript/prerender. Использованы установленные зависимости принятого editorial-home-1, сеть сборки none; install/pull не выполнялись.73 unit tests /10 suites и strict content-contract TypeScript прошли. Успешные независимые proofs этапов2–5.1 сохранены; frontend DOM9 и clock33 не повторяются без изменения их кода.

Полный production AppModule/обычный entrypoint/migration gate/четыре PM2 процесса запущены на отдельной восстановленной БД, без source overlay и fixture session issuer. Для изолированной приёмки создаются синтетические пользователи и аккаунты; пароль берётся из существующей защищённой локальной настройки, cookie выдаёт штатный Postiz login. Данные и тестовые endpoints не переносятся в working DB. API-контур14047 использует собственные CookieJar клиентов; браузерные cookies14007/14037 не изменяются.

13 HTTP-групп полного приложения прошли: normal login/invalid sessions; SOCIAL без каналов/case/MASTER и массивы вместо NULL; role/CSRF/Origin/impersonation/tenant; idempotency/concurrent CAS; несколько аккаунтов одной сети/common overrides/capabilities; native upload/immutable media/history; точное согласование и invalidation; duplicate без approval/commands; individual/common schedule/calendar/reschedule/cancel CAS; DST и IANA offset; настоящий interval fake worker с SENT/FAILED_SAFE/UNKNOWN, receipt replay и без blind retry; ARTICLE/legacy master/WordPress fake; закрытые native now/schedule/draft и COMMON.

Совместимый откат проверен на этой же копии после SOCIAL/API-проверок: app writers остановлены, EXECUTING0, writerVersion1 блокирует SOCIAL. Прежние compiled binaries и Prisma client с текущим schema/history package проходят старый startup gate и create/read/edit ARTICLE. Все12 SOCIAL-owned table fingerprints неизменны после отката и forward resume2. Reverse migration/удаление SOCIAL/восстановление старого dump поверх новых записей не выполнялись.

## Исправления локальных процедур

Compose5.4 не поддерживает create --no-deps: исключён этот аргумент; уже совпавшее восстановление107 таблиц переиспользовано, повторялись только создание контейнеров/копирование media. Fixture setup записал все данные, но импорт native IntegrationManager оставил открытый процесс; завершён только этот отдельный setup process, подготовленные fixtures сохранены, добавлено явное завершение после Prisma disconnect. Тестовый recipient сначала не имел обязательного fake: prefix: сервер правильно вернул422; исправлен только тест,4 успешные HTTP-группы переиспользованы, остальные9 выполнены.

Во время source-проверки обнаружен отсутствующий исторический baseline SQL. Восстановлен из HEAD и побайтово совпал с принятым работающим образом; другие исторические SQL не менялись. Полный production startup gate на копии проверил историю/checksums. Причина отсутствия файла не установлена.

## Безопасный откат приложения

Остановить новые writers/claim, дождаться или разобрать EXECUTING; переключить writerVersion1; сохранить расширенную схему, все SOCIAL и историю; использовать прежние binaries/client вместе с текущими schema/migrations для неизменного startup gate. Не откатывать БД старым dump после появления новых материалов. Forward resume2 только после проверки нового приложения. Это не разрешает реальный транспорт.

## Исправление, найденное при браузерной приёмке полного runtime

Повторный переход в каталог один раз получил500. По журналу это Prisma P2028: read-only RepeatableRead транзакция превысила стандартные5000ms (фактически6196ms). Данные не повреждались; следующий GET успешно вернул тот же каталог. Не путать с отдельным известным504 не подключённого CopilotKit.

Только семь read-only проекций BttyWorkspaceService получили явный ограниченный timeout15000ms, ниже клиентского deadline30000ms. IsolationLevel RepeatableRead, tenant predicates, AuthMiddleware/SessionGuard/roles и все writer/review/dispatch transaction limits не менялись. Код интерфейса, фронтенд и orchestrator не изменились; импорт workspace service есть только в backend. Поэтому повторена полная сборка backend, а успешные frontend/orchestrator builds и независимые73 unit/13 HTTP proofs переиспользованы.

Новая регрессия — universal-stage-6-readfix.py test на той же изолированной копии с production bootstrap. PostgreSQL ACCESS EXCLUSIVE lock на btty_content_items удерживался8 секунд. Обычная пользовательская сессия получила HTTP200 за8,023s, результат полностью совпал с чтением до блокировки. Проверены USER read и пустой чужой проект; fingerprints всех107 таблиц до/после совпали. Рабочая БД для этого испытания не использовалась.

Перед backend-only deployment остановлены writers и зафиксирован свежий контрольный снимок всех107 уже мигрированных рабочих таблиц. Повторной миграции/восстановления рабочей БД не требуется; текущие материалы, включая возможные пользовательские изменения после первого запуска, не заменяются старой копией.

## Итог рабочего внедрения

Приложение доступно на **http://127.0.0.1:14007/btty**, image `btty/postiz-local:universal-stage-6-readfix`, config ID `2edc48a9d29e45f1d26dfa435548f8e050fbfae919bb3edacd232a4121831629`. Все7 сервисов healthy. Runtime1048 source-file hashes совпали с рабочим деревом; production boot использует обычный AuthMiddleware/SessionGuard, без fixture issuer/overlay. Только loopback gateway, app network internal, Docker4CPU/6GiB.

Первая рабочая миграция сохранила все957 прежних строк105 таблиц и17 файлов. До пользовательских просмотров после запуска все исходные fingerprints также совпали. Перед исправлением чтения зафиксированы уже107 таблиц/980 текущих строк; после backend-only deployment все они совпали, повторной миграции не было. Поэтому поздние изменения не заменялись старым dump. Приватные файлы и ключи остаются вне Git/build context.

Браузер: обе темы ×1440/1024/768/390, overflow0; h1 24px/600, h2 18px; три одинаковые карточки desktop, мобильный доступ к материалам без верхних служебных блоков. Проверены независимые панели и сохранение после reload, стабильное приветствие, Enter/Escape меню создания и материала, UNKNOWN menu только открыть/дублировать. Calendar: overlap0/stripes0, отдельные TEST и UNKNOWN; прежние clock33/DOM9 proofs5.1 переиспользованы. После read fix пять последовательных переходов Главная→Контент: каждый раз6 карточек, без ошибки, приветствие одинаковое. Все операции создания/approval/планирования/fake delivery и искусственная блокировка выполнялись в копии; на14007 браузер только просматривал материалы/меню и временно переключал настройки отображения.

Снимки и доказательства: `.local/reports/universal-stage-6/`. Главные: home-{light,dark}-{1440,1024,768,390}.jpg, catalog-{light,dark}-1440.jpg, calendar-dark-{1440,390}.jpg, home-final.jpg; browser-home/panels/material-menu/unknown-menu/readfix-transitions.json. Ошибка до исправления и её журнал также сохранены, не скрыты. Контрольные отчёты: working-migration-preservation.json, initial-working-final.json, working-postreadfix-preservation.json, working-final.json, runtime-sources.json, compatibility-rollback.json, readfix-regression.json, resources-summary.json.

Фактические команды фаз и их результаты/ресурсы — `.local/reports/first-local-run/universal-six-*.log`, `*-result.json`, `*-resources.jsonl`. Основные инструменты: universal-stage-6.py backup/restore/rehearse/quiesce; Dockerfile.universal-stage-6 (network none, без pull/install); Jest73 + strict contracts; universal-stage-6-runtime.py clone/bootstrap/fixtures/rollback/deploy; universal-stage-6-http.py (13 групп, resume только успешных неизменных checks); universal-stage-6-readfix.py prepare/test/deploy; universal-stage-6-final.py. Нельзя повторно использовать существующие state как разрешение перезаписать backup или рабочие данные.

## Ограничения и остановка

Реальные провайдеры по-прежнему закрыты; fake SENT не подтверждает реальную площадку. ИИ/Make/внешние интеграции/DNS/VPS не подключались. Неподключённый CopilotKit сохраняет известный служебный504 в консоли; native provider/hooks не удалялись, cloud fallback не включался. Это отдельно от исправленного P2028 каталога. Не заявляются physical mobile keyboard,200% zoom или cross-browser, ранее явно оставленные вне проверки. До внешней эксплуатации остаются off-Mac backup/restore и cold dependency recheck при≥60GiB.

Остановиться до итоговой приёмки владельца. Merge btty/main, реальные отправки и новые этапы не разрешены.

## Финальные ресурсы и доступность

291 samples: minimum41.503GiB, финальный замер43.719GiB; peak наблюдаемых BTTY containers2.744GiB, pressure1. Normal entry40/emergency25/cold60, Docker4CPU/6GiB не менялись, resource exception не понадобился. Показания df включают колебания macOS swap и не являются точным измерением размера артефактов. Все watchdog завершены.

Рабочее приложение14007 оставлено healthy; старый визуальный14037/preview восстановлен на его прежних отдельных DB/media. Изолированный полный stage6 контур14047 остановлен, его volumes/данные не удалены. Очистка сверх Chrome cache/editorial-a…d не выполнялась.
