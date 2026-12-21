# Универсальные публикации — этап 3

20–21.12.2026. Этап2 принят, разрешено единое API черновиков ARTICLE/SOCIAL. Базовый commit `86796bd`, ветка `btty/editorial-core`. Изменения реализованы и проверены только на изолированной восстановленной копии; рабочее внедрение и этап4 не выполнялись.

## Результат

Добавлен authenticated session API `/btty/v1/content`: create/read/list/PATCH, common/индивидуальные версии, несколько аккаунтов одной или разных сетей, immutable media, история/restore, дублирование и серверные capabilities. SOCIAL допускает черновик без каналов, COMMON, WordPress, MASTER и объекта работ. ARTICLE использует прежние case/master/editorial-сервисы; старые endpoints/IDs/история остаются совместимыми. Точный договор запросов и ответов — [CONTENT_API.md](CONTENT_API.md).

Общий механизм добавления редакций вынесен из editorial service, а не скопирован. Старый DERIVED API проверен после этого изменения: create/edit/history/duplicate работают через тот же writer. Общее содержание меняет только наследуемые поля назначений, ручные overrides сохраняются. История append-only; restore добавляет редакцию. Удаление назначения архивирует его без удаления редакций. Duplicate создаёт новые draft IDs и логические media refs, не переносит approvals, команды и результаты отправки; встроенные фото в индивидуальном HTML переназначаются на новые media refs без потери наследования; источник и его UNKNOWN остаются прежними.

Действующие членство/роль проверяются внутри транзакции, включая повтор идемпотентного запроса после отзыва доступа. Сохранены session/Origin/CSRF, запрет impersonation/OAuth, scoped account/media проверки. Общие owner locks и агрегатный contentItem.version защищают параллельные правки, включая изменения прежним case API и регистрацию media. Ключ запроса хранится в прежнем ActionEvent; повтор возвращает исходный receipt, иной payload получает409. Чтение материала/каталога/истории/capabilities использует согласованный RepeatableRead snapshot.

Серверный capability adapter использует IntegrationManager и просмотренные native providers/scopes/метаданные подключения. Неизвестные адаптеры/права не получают VERIFIED. Instagram Stories отдельно неподтверждены, поскольку auth record не хранит account_type; можно сохранить неполный draft, но нельзя заявить поддержку по одному наличию ветки в provider-коде. Токены не входят в возвращаемую проекцию. Никаких внешних проверок аккаунтов/реальных отправок не выполнялось.

## Миграция и данные

Добавлена одна additive migration `20261220220000_btty_content_drafts`: исходное намерение формата SOCIAL, точный Integration назначения, индивидуальный override и soft archive; составной tenant FK, provider/account guard, запрет дубля active account+format, агрегатные CAS-триггеры и отзыв approval при изменении назначения. Исходные migrations не редактировались. Старые v1 и непривязанные v2 snapshots не переписываются; привязанный account входит в новый v2 snapshot и проверяется gate/SQL.

В отдельную БД stage3 восстановлен проверенный final-forward dump этапа2; до изменений совпали все107 прикладных таблиц с восстановленным эталоном. Использован только собственный PostgreSQL container этапа2 с network=none, без host ports, production credentials и live volumes; API-процесс подключался через его network namespace. Файлы — отдельные восстановленные media volumes. Все записи и fixtures ограничены этой копией.

Первый SQL-кандидат остановился на синтаксисе CASE. Транзакция откатилась полностью: исходные колонки107 таблиц и прежняя схема проверены без изменений. После исправления выполнен штатный Prisma `migrate resolve --rolled-back` и deploy; история не подделывалась, checksum применённой migration не редактировался. Успешная миграция сохранила все прежние колонки и дала schema drift0.

После API-тестов точная новая schema/history прошла **неизменённый startup gate**. Финальный dump восстановлен в ещё одну отдельную БД; все107 прикладных таблиц совпали. Промежуточные forward checkpoints сохранены отдельно, ничего не очищалось. Повторно подтверждены рабочие105 таблиц/954 строки/17 файлов и отсутствие изменения рабочей схемы. Обе собственные PostgreSQL-копии остановлены, volumes и private backups сохранены.

Совместимый откат продолжает следовать этапу2: остановка новых writers/claims, разбор EXECUTING, writerVersion=1 и старые binaries/client вместе с точной **расширенной** schema/history. Нельзя запускать прежний пакет миграций против новой истории или удалять SOCIAL обратным SQL. Полная конкурентная проверка rollback этапа2 переиспользована; этап3 проверил новый forward restore/startup, а не повторял весь прежний rollback-прогон.

## Проверки

| Проверка | Фактический результат |
| --- | --- |
| Контракты, snapshot и прежние чистые тесты | Первый прогон57 tests/6 suites PASS; после изменений повторены затронутые2 suites —29 tests PASS, включая2 новых теста. Итого59 различных unit tests, без бессмысленного повтора остальных4 suites. |
| TypeScript | Генерация клиента из новой схемы; targeted typecheck всего BTTY source + backend controllers, отдельно strict content contracts PASS; финальный повтор после изменения каталога PASS. |
| API + PostgreSQL | 24 различные группы PASS; основной прогон20, затем только затронутые capability/read/catalog/revocation/legacy/inline-media группы. Реальные Nest controllers/SessionGuard/Prisma и восстановленная PostgreSQL-копия. |
| Auth и изоляция | Нет сессии/роль/CSRF/Origin/impersonation/OAuth, чужие материалы/история/media/аккаунты, отозванное членство и write-role со старым idempotency key отвергнуты. |
| Целостность | Параллельное создание не дублирует; две правки одного version дают одного победителя и409; явные overrides/пустые media сохраняются; неверные назначения атомарно отвергнуты. |
| История и совместимость | Append-only/restore, archive, SOCIAL duplicate с исходными approval+UNKNOWN, ARTICLE/старые DERIVED API и stale legacy CAS; новые копии без прежних полномочий. |
| Capabilities/snapshot | Реальные native metadata/scopes/state, неизвестные и неподтверждённые форматы, отсутствие токенов, запрет клиентского VERIFIED и привязка account к v2. |
| Доставка | Native external publishing canary остаётся заблокированным; ни одного реального вызова. Новый SOCIAL review/worker не включён. |
| Сохранность | Старые колонки107 таблиц до/после migration совпали, drift0; startup gate PASS; final restore107/107; working105/954/17 неизменны. |

В HTTP fixture применяется отдельный тестовый issuer с синтетическими пользователями для заполнения req.user/req.org. Это проверка настоящего SessionGuard/сервисов/БД, **не** полный повтор production AuthMiddleware/login. Контроллер зарегистрирован в production authenticatedController; сам middleware не менялся. Проверка типов охватывает BTTY services и controllers; полный production bootstrap всего ApiModule этим тестовым приложением не воспроизводился. Полная сборка/новый рабочий образ/браузерная матрица не выполнялись и не требовались для неизменённого UI в этом этапе. Результаты прежнего интерфейса не выдаются за визуальную приёмку нового API.

Воспроизводимые инструменты: `infra/local/universal-stage-3.py` (prepare → migrate → contracts/types → http → finish), `universal-stage-3-types.sh`, `universal-stage-3-api.sh`, `libraries/btty/test/content-api-db.cjs`. Запускать только после ресурсного preflight через согласованный monitor; state/dumps/logs — приватно в `.local/reports/universal-stage-3`, не в Git. prepare требует сохранённую verified копию этапа2, load проверяет isolation labels/network/volumes/database. У инструмента нет действия применения к рабочей БД. `http --groups` позволяет повторять только затронутую проверку.

## Ресурсы и границы

Владелец разрешил разовое исключение: вход35,46 GiB, дополнительный бюджет≤3 GiB, emergency25 GiB, существующие образы, без full build/pull/install/очистки, Docker4 CPU/6 GiB. Фактически133 samples: минимум33,12/end34,02GiB, pressure1; аварийной остановки не было. Постоянные40/25/60 не меняются. Тестовые процессы ограничены1,5 CPU/1536 MiB; нагрузка прекращена после проверок. Разовое исключение закрывается с этим отчётом.

Рабочие БД/схема/приложение `editorial-home-1` на14007 и утверждённые UI/макет14027 неизменны. Новые API пока доступны только в проверенном исходном коде и тестовой копии. Не запускать новый image на working DB без отдельно согласованных backup/migration/deployment. Real publishing не разблокирован, merge не выполнен. Этап4 — обобщённые review/fake delivery — **не начат**; остановка до решения владельца.
