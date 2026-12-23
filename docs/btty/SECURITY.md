# Безопасность Бэтти

## Текущая точка — этап6

На14007 проверен настоящий production auth bootstrap, роли/CSRF/Origin/tenant/CAS/idempotency и native writer denials. Fake partial results/UNKNOWN сохраняют прежние gates. Рабочая сеть internal, вход только loopback; fixture issuer остаётся исключительно инструментом старого изолированного preview и не входит в рабочий запуск. Бюджет15s относится только к read-only workspace projections; права и writer limits не менялись. [Фактические proofs](STAGE_UNIVERSAL_6.md).

## История до рабочего внедрения этапа6

Этап4: новые approvals/dispatch требуют exact Integration и подтверждённый локальным adapter формат. COMMON/архив/UNKNOWN capabilities исключены, роли обоих участников и аккаунт/настройки/bytes проверяются непосредственно перед bounded fake effect. Проверены revoke/edit/claim contention, replay после отзыва, partial outcomes и отсутствие автоматического UNKNOWN retry. Native deny-all не менялся. [Фактические проверки и пределы](STAGE_UNIVERSAL_4.md), [API](CONTENT_DELIVERY_API.md). Working deployment отсутствует.

Дополнение этапа3: единый Content API проверяет session/Origin/CSRF и действующие member/role внутри транзакции, scoped account/media refs, aggregate CAS и idempotency receipts. Отзыв доступа проверен и для старого ключа запроса. Изменения binding/overrides/archive инвалидируют approval/READY, UNKNOWN не повторяется. Результаты и пределы проверки — [STAGE_UNIVERSAL_3.md](STAGE_UNIVERSAL_3.md); новый API не развёрнут в рабочей среде, real publishing закрыт.

Статус: требования к реализации, не результат security-аудита. Основной актив — право публикации от имени бизнеса; также защищаются токены, исходные материалы и адреса объектов.

## Неизменные правила

- Автоматический импорт создаёт только черновики. Подмена статуса/одобрения в запросе не даёт прав.
- Человеческое одобрение относится к конкретному immutable snapshot и зафиксировано в истории.
- Изменение содержания, медиа, адресата или существенных настроек отзывает прежнее одобрение.
- Отправка требует также явной команды сейчас/расписание.
- Блокировка действует в backend и worker, включая обход через штатные API/UI, MCP/CLI и фоновые задачи.
- Если approval/context отсутствует либо проверка недоступна, отправка запрещена.
- Dev/staging по умолчанию используют fake provider и не имеют рабочих publishing credentials.

Места применения и гонки подробно описаны в [ARCHITECTURE.md](ARCHITECTURE.md). Нельзя считать один API gateway достаточной защитой.

## Доступ и изоляция

Изоляция по Organization. Проверять принадлежность каждого case, revision, post, media, integration и action. Непредсказуемый UUID не заменяет авторизацию. Импортный ключ привязан к организации и логическим каналам, не является ключом SUPERADMIN Postiz.

Владелец — первый согласующий. Импортёр не может self-approve; новые сотрудники и роли добавляются после явного решения владельца. Защитить пользовательские операции от CSRF, XSS, подмены ожидаемой revision и повторного применения старого approval.

Включить ограничение попыток входа и запросов API, минимальные права служебных аккаунтов, закрытую регистрацию. Доступ администратора к техническим сервисам отделён от публичного интерфейса.

## Файлы и сеть

Ограничивать количество, размер, MIME и суммарный объём, проверять тип по bytes, очищать имена и запрещать path traversal. HTML/Markdown очищать для целевого редактора; импортированный текст не исполняется и не содержит доверенных инструкций.

Не скачивать произвольные URL без SSRF-защиты: блок private/loopback/link-local/metadata IP, проверка redirect и DNS resolution, timeout и лимит bytes. Использовать уже имеющиеся защиты Postiz и проверять, что новый код не обходит их. Предпочтителен upload bytes от Make; доступ к Drive — только к согласованным файлам.

Исходники, адреса и расшифровки закрыты по умолчанию. Не размещать private case data в общедоступном /uploads. Public media URLs должны отдавать только подготовленные к передаче площадке файлы. Подмена bytes после одобрения должна обнаруживаться по checksum/неизменяемому key.

## Токены и журнал

Исследованный Postiz умеет шифровать Integration.token/refreshToken через EncryptionService, но без ENCRYPTION_PROVIDER использует EmptyProvider. Это подтверждённый код, а не автоматическая защита любой установки. Включить и проверить шифрование до ввода рабочих подключений; отдельно хранить ключ и backup.

Проверить, не остаются ли credentials в customInstanceDetails, логах, env dumps, Temporal history и payloads. Не обещать полной защиты токенов одним включением encryption: workers принимают integration objects, поэтому следует проверить весь путь сериализации. По возможности передавать ID и получать секрет непосредственно перед вызовом, учитывая совместимость workflow.

Не сохранять секреты в Git, issue, source archive, скриншотах и тестовых fixtures. Редактировать URL с query-токенами провайдеров в logs. Хранить хеши импортных ключей; webhook secret шифровать/защищать. Ограничить срок и доступ к диагностическим данным.

История одобрений/отзывов/отправок — append-only для приложения. Зафиксировать actor, timestamp UTC, источник, revision/hash и причину. Ограничить права изменения истории; независимые backups помогают обнаруживать потерю, но обычная таблица не является абсолютной защитой от администратора БД.

## Обязательные негативные испытания

| Сценарий | Критерий |
| --- | --- |
| Импортёр передал now/schedule/approval | Нет внешнего вызова, понятный отказ |
| Импортёр вызвал штатный status endpoint | Нет повышения полномочий |
| Материал без BttyApproval оказался QUEUE | Финальный guard блокирует отправку |
| Правка через content/settings/attachments/date | Старое разрешение не используется |
| Несколько одновременных approve/edit/dispatch | Проверенная revision и один claim |
| Один import key применён к другому бренду | Запрет |
| Медиа другого бренда/подменённый файл | Запрет |
| Повтор запроса/восстановление после сбоя | Нет дубликатов объектов и слепого повторного постинга |
| Тайм-аут после фактической отправки | Outcome unknown, сверка, без автоматического дубля |
| Fake provider отключён в staging | Среда отказывается включать отправку без разрешённой конфигурации |
| Старый workflow/повторная публикация/plugs | Тот же approval guard либо путь отключён |
| Архив/отзыв во время ожидания даты | Отправка не начинается |
| SSRF/redirect/превышение лимита | Запрос/загрузка прекращаются безопасно |

Проверять сеть фальшивым провайдером и счётчиком вызовов. Реальный приватный канал также является реальной публикацией: его нельзя использовать без отдельного разрешения владельца.

## Перед эксплуатацией

Проверить зависимости и security-релиз, HTTPS, backup/restore, восстановление доступа, логи, управление ключами, журнал действий и отсутствие обходов guard. Это условия готовности будущей реализации; ни один пункт не отмечен выполненным без фактической проверки.

## Локальный этап — принято 13.12.2026

Разработка и основные тесты на MacBook. Не разделять с Local Sites базы, volumes, порты или секреты. Named volumes не являются резервными копиями; исключить down -v/prune/reset без явного разрешения и проверенной копии. Туннель выключен по умолчанию, ведёт только к Бэтти и не открывает БД/Temporal UI/WordPress. Синтетические local approvals не разрешают публикацию после переезда. См. [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md) и [MIGRATION.md](MIGRATION.md).

## Редакционное ядро — этап A, 14.12.2026

План утверждён владельцем; текущая реализация ограничена безопасностью и БД. Актуальный отчёт — [STAGE_A.md](STAGE_A.md), согласованные следующие этапы — ../../BACKLOG.md. Объекты, независимые варианты без Integration, импорт и согласования пока не реализованы. На A сервер запрещает внешнюю отправку для всех организаций; API now/schedule возвращает BTTY_PUBLISHING_DISABLED. Реальные подключения, Make, WordPress и production не изменяются. Визуальная проверка исходного календаря/редактора/списка интеграций выполнена владельцем по сообщению в чате; проверка новых экранов не заявляется.

## Актуальный результат B — 14.12.2026

Этап B локально завершён: Case/Master Article/history/source pointers и session API реализованы. Отчёт — [STAGE_B.md](STAGE_B.md), текущий статус — [PROJECT_STATUS.md](../../PROJECT_STATUS.md). Новые frontend экраны — будущий E, derivatives/import/media — C, обязательный Content Sync Agent и разрешённая отправка — D. Guard A сохраняет полный запрет внешней отправки. Сам Agent/OpenAI/реальные каналы/Make/WordPress/DNS/production не подключались. Перед C ждать подтверждения владельца.

Чистая установка зависимостей после восстановления Docker Hub и off-Mac backup/restore обязательны до промышленной эксплуатации; текущие derived source builds и локальные backups этого не доказывают. Разовый ресурсный флаг B имеет floor40; постоянный minimum60 в AGENTS не изменён.

Проверки B: session/CSRF/Origin/role/tenant, optimistic version conflicts, duplicate requests, immutable history, foreign-source rejection; source HTML sanitizer проверен compiled integration без mock. Runtime API35, compiled safety15 и HTTP safety12 пройдены, после restart publishing canary возвращает403. Это наблюдаемые negative/positive tests, не полный penetration audit. Post-test restore95 и четыре custom triggers подтверждены.

## Stage C

Все derivative/import/sync/media endpoints используют session guard B, fresh membership и CSRF. Non-ASCII/неверный CSRF отклоняется до timingSafeEqual. Sync provider contract имеет только propose; сервер проверяет target/head/generation/rules. No-change — auditable freshness attestation, не одобрение и не отправка. Интеллектуальная истинность предложения не доказуема валидатором; guard A по-прежнему запрещает любую внешнюю публикацию. Проверки проводятся с fake и синтетическими каналами без рабочих credentials. Реальные интеграции не создаются.

Immutable assets лежат вне public uploads; download только своей организации/карточки с checksum check. Новые snapshots local-only, MIME по bytes, bounded streaming; external URL fetch отсутствует. Исторические snapshots и used Media не удаляются API, PostgreSQL дополнительно запрещает mutation/delete ссылок. Случайные orphan snapshots сохраняются до отдельной политики GC. Новое private-media.tar обязательно входит в backup и restore rehearsal, доступ к ключам отдельно.

Финальная приёмка C:97 B+C HTTP,26 compiled real-PG,15 safety matrix/35 providers/235 methods,12 HTTP publishing negatives,3 migration gate tests. После restart2 canaries now/schedule вернули403; actual authenticated C GET/download и original B/native data сохранены. Private paths отсутствуют в image, OpenAI key отсутствует. Approval/dispatch ещё не реализованы; A blanket deny действует. Secret scan перед push проверяет tracked files и outgoing blobs на известные локальные credentials/PEM; это ограниченная проверка, не абсолютный аудит. Off-Mac backup/restore до production обязателен.

## D: право согласования и граница отправки

D добавляет только FAKE/MANUAL server path. A unconditional publishing deny не изменён и не имеет allow flag даже для approved BTTY материала. Fake не использует native provider instances, Integration tokens, Temporal activity или сетевой SDK. Серверный gate проверяет fresh human session/роль и вновь requester/approver membership непосредственно перед fake вызовом. Import/sync contracts strict и не несут approval/delivery capabilities.

Подписанный preview10min связан с workspace/actor/purpose и digest конкретного view. Под case locks проверяются revisions/content/media SHA/platform/recipient/parameters, версии target/review и точный набор. Command identity immutable; idempotency receipts и partial unique dedup защищают повтор/параллельность. Material change отзывает approval/блокирует READY; master change делает derivatives stale. No-change freshness может сохранить одобрение неизменного snapshot. Медиа читаются из приватных snapshots с повторной фактической SHA256, внешние inline media для approval отклоняются.

EXECUTING с durable attempt/lease — граница, после которой отмена не гарантируется. Edit/master/revoke/cancel сериализованы, final gate fail-closed. Timeout/lease expiry дают UNKNOWN и RECONCILE_REQUIRED, без слепого повтора. Только известный safe rejection позволяет явный retry. Manual result помечен USER_CONFIRMATION, а не API success. Системный администратор БД остаётся доверенным; append-only trigger не является защитой от superuser.

Фактические проверки, восстановление и ограничения — STAGE_D.md. Это не независимый penetration audit и не готовность реальных transport adapters. Off-Mac backup/restore, clean dependency install после доступности Docker Hub и отдельный дизайн/приёмка real delivery обязательны до промышленного использования.

## UI E

Новые read projections имеют тот же session tenant guard; query organizationId не принимается. Клиентский role/disabled не заменяет серверную проверку. Review/dispatch используют D signed exact preview/confirm, CAS/idempotency; импорт/агент/API keys не получают human capabilities. После ошибки ambiguous confirm сохраняет тот же token/key/payload, UNKNOWN не предлагает blind retry.

Preview и редактор не исполняют active HTML и не запрашивают произвольные внешние картинки. Canonical HTML очищается отдельно, inline local images требуют immutable refs и повторной проверки SHA256 перед fake/manual approval/delivery. Native upload byte validation не ослабляется; UI локально предлагает JPEG/PNG/WebP/GIF/MP4, окончательное решение остаётся у сервера. No-change freshness attestation привязана к просмотренному master revision ID и не выдаёт approve.

Визуальная приёмка использует вымышленные материалы и fake/manual targets. Fake success не означает реальную публикацию, manual result обозначен подтверждением пользователя. Real provider wrappers/activities/automations A и frozen Temporal workflow на E не меняются.
