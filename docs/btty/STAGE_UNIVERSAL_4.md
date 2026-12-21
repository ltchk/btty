# Универсальные публикации — этап 4

21.12.2026. Этап3 принят. Разрешены согласование, расписание и только тестовая отправка ARTICLE/SOCIAL на изолированной копии. База — `fbba6d3`, ветка `btty/editorial-core`. Рабочая БД/интерфейс и реальный транспорт не входят в объём.

## Изменения

Существующие review, snapshots, dispatch commands/attempts и fake worker обобщены на contentItem. Второго publisher, очереди, таблиц согласований или истории нет. SELECTED поддерживает одну/несколько публикаций, ALL_CURRENT_CONTENT — все подходящие назначения ARTICLE/SOCIAL. Прежние ALL_CURRENT_CASE и case target routes сохранены. COMMON/архив/неподтверждённые форматы исключены; состав и причины видны в точном preview. Изменение состава, ревизии или возможностей аккаунта требует нового просмотра.

Approval фиксирует редакцию, Integration, контент/медиа и target/settings. Применяется прежний versioned snapshot, старые записи не переписываются. Новые согласования требуют конкретного своего аккаунта; draft по-прежнему создаётся без каналов. SUBMIT/APPROVE не отправляют. Отправка — отдельное подтверждение DISPATCH preview. Изменение текста/медиа/адресата/provider settings/архива отзывает соответствующие approvals и блокирует READY. Другие назначения не теряют одобрение при изменении только индивидуальной конфигурации одного адресата. Дублирующая привязка account+format получает409 с полным откатом, включая approval/READY.

Добавлены общий schedule и индивидуальные plans. Полный индивидуальный план заменяет общий, поэтому NOW не наследует чужую отложенную дату. Сохраняются UTC instant/IANA zone, проверяется реальный offset, включая переходы DST. Перенос/отмена/CAS используют прежние команды. Исправлен существовавший action receipt: повтор reschedule/cancel/retry возвращает тот же command DTO, а не обёртку `{command}`. Повтор не меняет дату или состояние заново.

Claim/execute/recovery используют общий owner, а не nullable caseId: разные SOCIAL не блокируют друг друга. Перед fake effect повторно проверяются actor/approver/account/scopes/format/settings/immutable bytes. Конфликты БД сериализации/взаимной блокировки преобразуются в409, без автоматического повтора внешнего действия. Команды аккаунтов независимы, частичный SENT/FAILED_SAFE/UNKNOWN сохраняется. Завершение attempt дополнительно scoped по organization/contentItem/command/claimToken/STARTED; обработчик ошибки находит собственную актуальную попытку, не доверяя входному attemptId. Чужой/устаревший идентификатор не изменяет другую историю. UNKNOWN и потерянная lease не возвращаются в очередь; безопасная ошибка повторяется только по явной новой команде человека.

Capabilities/IntegrationManager и pure native provider DTO/checkValidity/maxLength переиспользуются. Проверки размеров изображений направлены только к bound immutable local files отдельным facade, исходный provider instance не меняется. Никаких post/comment/auth/HTTP calls. Неподтверждённые Instagram Stories не принимаются к согласованию. Fake validation не доказывает live account eligibility, video duration/codec или реальные custom WordPress post types; полноценный payload/интерфейс и эксплуатационная приёмка провайдеров остаются следующими отдельными этапами.

Новый GET delivery-history материала объединяет approvals/commands/attempts/events и counts по состояниям. GET материала возвращает актуальные review/target CAS и конфигурацию, чтобы клиент не угадывал версии. MANUAL_RECORDED/USER_CONFIRMATION остаётся отдельной записью свидетельства, FAKE_API — симуляцией; ни то ни другое не разрешает реальные отправки. Точный договор — [CONTENT_DELIVERY_API.md](CONTENT_DELIVERY_API.md).

## Изоляция, проверка и сохранность

В новую отдельную stage4 БД восстановлен verified final-forward dump этапа3 с проверкой его контрольной суммы и совпадением всех107 прикладных таблиц с восстановленным эталоном. Использованы только собственный network=none PostgreSQL container без host ports и отдельные восстановленные media volumes. В тестовый API не передаются working DB credentials. Схема и migrations на этапе4 не менялись.

Проверки выполняют реальные Nest controllers/SessionGuard/Prisma и исходные сервисы против этой копии. Fixture issuer с синтетическими пользователями заменяет только получение req.user/req.org; production AuthMiddleware не переписывался, и полный login/bootstrap всего ApiModule этим тестом не воспроизводился. Fake worker запускается управляемо через тот же delivery service и контролируемые часы. Никаких live provider probes или внешних сообщений.

Пройдены21 различная API-группа и полный pure unit набор63/63 в7 suites, а также targeted TypeScript для BTTY source/backend controllers и strict contracts. Затронутые после последней правки ARTICLE и SOCIAL worker paths проверяются отдельно; финальные restore/ресурсы фиксируются ниже и в handoff AGENTS.md. Прогоны разбиты на целевые группы: успешные независимые проверки переиспользуются. Исправленные ошибки общего плана и action receipt проверены повторно; ошибочный запуск ленивого PrismaPromise в race fixture исправлен отдельно, без изменения рабочих данных. Физические bytes менялись только у отдельного синтетического media fixture и были восстановлены сразу в finally.

Воспроизведение: `infra/local/universal-stage-4.py prepare`, затем `http [--groups REGEX]`, `contracts` (targeted types + полный pure unit набор), при необходимости `types`, затем `finish`. Все команды — через ресурсный preflight/monitor в разрешённом объёме. Отдельные shell wrappers используют существующий pinned image, исходники readonly, 1,5 CPU/1536MiB; stage4 driver проверяет isolation labels/network/volumes/database. У него нет действия рабочей миграции. Private logs/state/dumps/source hashes сохраняются в `.local/reports/universal-stage-4`, не в Git.

Finish повторяет затронутую ARTICLE-регрессию на final worker path и консервативно завершает истекшие тестовые leases как UNKNOWN без повтора отправки, затем выполняет неизменённый startup schema/history gate, final dump/restore со сравнением таблиц, read-only проверку рабочих данных/медиа/исходной схемы и остановку собственного PostgreSQL. Промежуточные backups/volumes сохраняются. Нельзя заменять working DB тестовой копией или автоматически запускать новый image против прежней схемы.

## Итоговые результаты

| Проверка | Результат |
| --- | --- |
| Unit | 63/63,7 suites PASS; полный pure набор выполнен один раз, вывод сохранён в contracts-live.log. |
| API/PostgreSQL | 21 различная группа PASS; только затронутые группы повторены после исправлений. Native metadata/DTO, реальный SessionGuard/сервисы/БД и fake provider. |
| Последняя правка finish | Неверные token/attemptId не меняют другую команду/проект; актуальная команда выполняется один раз. После правки отдельно пройдены SOCIAL и ARTICLE MASTER/DERIVED пути. |
| TypeScript | Targeted BTTY source + backend controllers, strict content contracts PASS, в том числе после последней worker правки. Полного app build нет. |
| Restore/startup | Verified входной stage3 dump; финальный forward dump восстановлен, все107 прикладных таблиц совпали. Неизменённый startup schema/history gate PASS, новых migrations нет. |
| Working данные | 105 таблиц/954 строки/17 файлов идентичны исходному manifest; рабочая схема не менялась. |
| Runtime/UI | Все7 сервисов healthy, image editorial-home-1, sha256 e919abf1f896… прежний; source frontend/макет14027 неизменны. |
| Завершение | Тестовый PG остановлен, EXECUTING не оставлены; истекшие тестовые claims сохранены как UNKNOWN, без повторного fake effect. Dumps/volumes/checkpoints не удалялись. |

Private evidence: http-summary.json и отдельные http-*.json, contracts-live.log, types-last.log, final-article-regression.log, startup-gate.log, preservation.json и final-forward.dump в `.local/reports/universal-stage-4`. Эти материалы с данными в Git не входят.

Ресурсы:157 samples, минимум32,78GiB, pressure1; monitor exit33,78GiB, последующий замер после остановки тестов около34,72GiB. Docker4 CPU/6GiB, без аварийной остановки/очистки/install/pull/full build. Разовое исключение этапа4 закрыто; постоянные40/25/60 сохранены.

## Границы этапа

Новый исходный API не развёрнут на14007; working image editorial-home-1, утверждённые UI/макет14027 и7 healthy сервисов сохраняются. Source frontend/дизайн-система/провайдеры/Temporal workflows/lockfile не менялись. Полная сборка приложения и новая браузерная матрица не выполнялись; backend typecheck и fake API не выдаются за визуальную приёмку.

Разовое разрешение: дополнительный расход≤3GiB, emergency25GiB, Docker4 CPU/6GiB, существующие образы без install/pull/full build/очистки. При запросе35,02GiB, непосредственный вход около34GiB; постоянные40/25/60 не меняются. Исключение закрывается с отчётом. Merge/рабочая миграция/реальная отправка не выполняются. Этап5 — Postiz composer/calendar/UI adapters — не начинается до отдельного решения владельца.
