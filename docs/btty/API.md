# API: подтверждённое и предлагаемое

Этап4: [CONTENT_DELIVERY_API.md](CONTENT_DELIVERY_API.md) — единые selected/all-in-content review и fake dispatch, общее/индивидуальное расписание, cancel/reschedule/history ARTICLE/SOCIAL. Прежние routes сохранены. Исходный код проверен только на копии, не развёрнут на14007. [Draft API](CONTENT_API.md) остаётся общим механизмом сохранения.

Этап3, 20.12.2026: реализованный единый draft API `/btty/v1/content` описан в [CONTENT_API.md](CONTENT_API.md), проверен на изолированной копии. В working runtime14007 ещё не развёрнут. Старые ARTICLE endpoints сохранены; внешний import API ниже остаётся проектом.

Актуально на 13.12.2026. **Внешний import API ниже остаётся проектом. Реализованный session API этапа B описан в конце документа.** Для реализации сначала изучить реальный пакет Make/Drive. Факты Postiz: P04–P08, P18–P20 и D03 в [SOURCES.md](SOURCES.md).

## Штатный API Postiz

Для официального Docker-прокси внешний путь на будущем домене обычно:
`https://btty.ru/api/public/v1`. При разработке напрямую backend путь другой. Проверить NEXT_PUBLIC_BACKEND_URL и proxy выбранной сборки; не использовать cloud base URL по привычке.

| Операция | Метод и путь относительно /public/v1 | Проверенное поведение |
| --- | --- | --- |
| Каналы | GET /integrations | Подключения текущей организации |
| Настройки провайдера | GET /integration-settings/:id | Схема/правила подключённого канала; перепроверить контракт выбранной версии |
| Список постов | GET /posts | Выборка по диапазону дат |
| Создать/изменить | POST /posts | draft/schedule/now; DTO также принимает update |
| Поменять режим | PUT /posts/:id/status | draft или schedule, меняет state/workflow |
| Настройки | PUT /posts/:id/settings | Изменяет provider settings без изменения текста/даты |
| Вложения | PUT /posts/:id/attachments | Полная замена вложений основной записи |
| Загрузка | POST /upload | multipart file, возвращает id/path |
| Загрузка по URL | POST /upload-from-url | Сервер скачивает ресурс; приватный Drive /view не подходит |

Authorization содержит ключ организации; текущий middleware также принимает Bearer и OAuth pos_-токены. Встроенный обычный ключ не имеет отдельного ограничения «только черновики». Его нельзя выдавать Make для Бэтти.

Для безопасного штатного создания черновика клиент явно задаёт top-level type=draft, date, shortLink=false, tags и posts. В posts нужны integration.id и value с content/image; media заранее загружаются. Внешнему импортёру не передавать эти полномочия напрямую.

Редактирование content в изученном коде выполняется POST с прежними posts[].value[].id. Если IDs убрать, это уже новый материал. type=update сохраняет техническое состояние и не перезапускает workflow; для Бэтти любое изменение содержимого всё равно должно отзывать устаревшее одобрение. Смена даты выполняется также внутренним UI API и требует такого же контроля.

Нативные group и batchId не заменяют внешний ID объекта и Idempotency-Key. При повторном POST без ID гарантии от дублей нет. Удаление поста может затронуть всю группу — не применять delete/recreate как способ обычного редактирования.

## Проект внешнего API Бэтти v1

Предлагаемая внешняя база: `https://btty.ru/api/btty/v1`.

Авторизация импортёра: отдельный Bearer token со случайным секретом, хеш секрета в БД, key ID, organizationId, разрешённые channel keys и scopes. В первой версии: media:write, imports:write, imports:read. Отзыв и ротация ключей обязательны. Из тела запроса нельзя выбирать произвольную организацию или подменять внутренний post ID.

Человеческие действия approve/schedule используют авторизованную пользовательскую сессию, роль владельца/согласующего и CSRF-защиту. Import token, OAuth автоматизации, ИИ и webhook не могут вызвать эти действия.

| Метод | Путь | Назначение |
| --- | --- | --- |
| POST | /media | Загрузить bytes в пределах организации; вернуть media_id и processing status |
| POST | /imports | Принять пакет/новую source revision; создать только черновики или входящие предложения |
| GET | /imports/:id | Состояние импорта, готовность файлов, IDs и ошибки по вариантам |
| GET | /cases/:id | Карточка объекта для разрешённого контекста |
| PATCH | /publications/:id | Редактирование с expected_revision, отзыв одобрения при существенной правке |
| POST | /publications/:id/submit-review | Передать на проверку |
| POST | /publications/:id/request-changes | Вернуть с замечанием |
| POST | /publications/:id/approve | Одобрить просмотренную revision |
| POST | /approvals/batch | Явный список publications + revision/hash и подтверждение |
| POST | /publications/:id/dispatch | Отправить сейчас/назначить дату по действующему approval |
| POST | /publications/:id/revoke | Отозвать approval/команду отправки |
| POST | /publications/:id/manual-result | Зафиксировать ручную публикацию и ссылку с автором действия |

Доступ к /cases и редакционным endpoints для интеграций ограничить реальной потребностью. Таблица не означает, что import key получает доступ ко всем маршрутам.

## Пример пакета импорта

Синтетический пример, не запрос к действующей системе. media_id должны быть реально возвращены будущим /media, channel_key настраивается владельцем внутри организации.

```json
{
  "schema_version": 1,
  "source_system": "make-arbokultura",
  "external_case_id": "job-2026-001",
  "source_revision": 1,
  "case": {
    "title": "Уход за деревьями на участке",
    "work_date": "2026-12-10",
    "address": "Внутренний адрес объекта",
    "source_description": "Сведения о выполненных работах",
    "transcript": "Исходная расшифровка",
    "drive_folder_id": "source-folder-id"
  },
  "publications": [
    {
      "external_variant_id": "telegram-main",
      "channel_key": "telegram-main",
      "source_revision": 1,
      "content_format": "html",
      "content": "<p>Подготовленный текст публикации.</p>",
      "media": [
        {
          "media_id": "uploaded-media-id",
          "position": 0,
          "source_file_id": "drive-file-id",
          "source_revision": "drive-revision-id"
        }
      ]
    }
  ]
}
```

Обязательные заголовки: Authorization, Content-Type: application/json, Idempotency-Key. X-Request-Id можно принять от клиента или создать на сервере.

Нет полей type, approval, publish_at или state. Запрос с такими директивами отклоняется 422, не превращается в публикацию. Метаданные вроде заголовка WordPress передавать через согласованную схему контента; поля publish/status/интервал/автоматический повтор из внешнего пакета не принимать. Текущий Drive документ и файл — источник, не разрешение на отправку.

## Идемпотентность и обновления

- Ключ уникален в организации, стабилен между повторами одного пакета. Для новой редакции — новый ключ. Не использовать случайный execution ID Make как единственную бизнес-идентичность.
- Дубликат с тем же payload hash возвращает тот же import_id и сохранённый результат.
- Повтор ключа с иным содержимым → 409 IDEMPOTENCY_CONFLICT.
- Новый ключ при тех же external_case_id / external_variant_id не создаёт вторые сущности. Используются уникальные индексы доменных ключей.
- Новая source revision после ручной правки → входящая версия с conflict, а не молчаливый overwrite.
- expected_revision/hash обязателен для редактирования и одобрения; устаревший экран → 409 REVISION_CONFLICT.
- Tombstone/журнал бизнес-ключей сохранять и после архивации. Период хранения ответов idempotency уточнить, но удаление кеша не отменяет уникальности объекта/варианта.
- При частичном успехе фоновой обработки повторять только незавершённые шаги по тем же IDs.

Предлагаемый ответ при durable приёме — 202 с import_id и status_url. HTTP 202 не означает «всё импортировано»: уведомлять о готовности после сохранения текстов и нужных медиа. При повторе может возвращаться 200 с прежним результатом. Пакет сохраняется до подтверждения приёма; валидационные ошибки до записи возвращаются сразу.

## Размеры и форматы

Начальные лимиты к согласованию: JSON до 2 MiB; до 100 медиа в пакете; изображение до 10 MiB, MP4 до 100 MiB. Это проект ограничений Бэтти, не измеренные требования бизнеса. Ограничения каждого канала проверяются отдельно до одобрения и перед отправкой. Например, предел загрузки MP4 в Postiz не разрешает отправить такой же объём через Telegram Bot API.

Проверять реальные bytes, MIME и checksum на сервере; имя файла и Content-Length не являются доказательством типа/размера. Текст — UTF-8. HTML очищается по разрешённому набору; для обычных текстовых площадок форматируется отдельно. Пока не обещать сохранение оформления Google Docs без проверки экспортного формата. Весь видеофайл не помещать base64 в JSON.

## Ошибки и повторные запросы

| Код | Действие |
| --- | --- |
| 400/422 | Исправить схему/данные; повтор без изменений не поможет |
| 401/403 | Проверить ключ/права; не повторять бесконечно |
| 409 | Разрешить idempotency/revision конфликт |
| 413 | Уменьшить файл или использовать согласованный способ передачи |
| 429 | Соблюсти Retry-After, повторить с тем же ключом |
| 5xx/обрыв сети | Повторить импорт с тем же ключом и экспоненциальной задержкой с jitter |

Импорт и отправка на площадку — разные операции. Безопасный повтор импортного запроса не означает безопасный повтор внешнего постинга. Для provider timeout с неизвестным результатом требуется reconciliation.

## Уведомления

Предлагаемые события: import.ready, import.failed, publication.review_required, publication.approved, publication.approval_revoked, publication.published, publication.failed, publication.outcome_unknown.

Каждое событие: event_id, schema_version, occurred_at UTC, organization/project context, entity ID/revision, attempt ID, итог и ссылка при наличии. Подпись HMAC по точным bytes + timestamp с отдельным webhook secret; получатель проверяет окно времени и дедуплицирует event_id. Доставка at-least-once через outbox, с ограниченными повторами и журналом неуспеха. Уведомление не может менять approval. Из payload исключить адрес объекта и секреты, если они не нужны получателю.

## Редакционное ядро — этап A, 14.12.2026

План утверждён владельцем; текущая реализация ограничена безопасностью и БД. Актуальный отчёт — [STAGE_A.md](STAGE_A.md), согласованные следующие этапы — ../../BACKLOG.md. Объекты, независимые варианты без Integration, импорт и согласования пока не реализованы. На A сервер запрещает внешнюю отправку для всех организаций; API now/schedule возвращает BTTY_PUBLISHING_DISABLED. Реальные подключения, Make, WordPress и production не изменяются. Визуальная проверка исходного календаря/редактора/списка интеграций выполнена владельцем по сообщению в чате; проверка новых экранов не заявляется.

## Реализованный session API B — 14.12.2026

Base `/api/btty/v1`. GET /session возвращает role/csrfToken при штатной cookie-сессии. Новые API key/import-token scopes пока не реализованы. На каждом запросе проверяется актуальное членство workspace; USER read-only, ADMIN/SUPERADMIN write. Impersonation запрещена.

POST/PATCH требуют Origin равный FRONTEND_URL origin и X-BTTY-CSRF из GET /session. Токен привязан к session cookie/user/workspace. POST /cases дополнительно требует Idempotency-Key (1–128 ASCII alnum/._:-). Повтор одного normalized payload возвращает тот же ID, другой payload с тем же key — 409. Текущий HTTP статус create/replay — 201.

GET/POST /cases; GET/PATCH /cases/:id; GET /cases/:id/history; POST /cases/:id/restore; GET/PATCH /cases/:id/master; GET /cases/:id/master/history; POST /cases/:id/master/restore. List/history query: limit 1–100 (default30), offset 0–10000 (default0). Mutations strict DTO, неизвестные поля — 422, чужой ID — 404, stale version — 409.

Create: title, workDate YYYY-MM-DD либо null, address/sourceDescription optional, sourceMaterials optional, master optional {title,body,format:html/text/markdown}. Пустая canonical article создаётся и без master payload. sourceMaterials: drive {kind:drive,url,label?,sourceId?} или существующий Media {kind:media,mediaId,label?}; URL только canonical Google Drive/Docs https, query удаляется, sourceId сверяется с URL, скачивания нет. Media проверяется по org/ready/deleted.

PATCH card принимает expectedVersion плюс редактируемые поля карточки. PATCH master — expectedVersion/title/body/format. Restore — expectedVersion/revisionNumber, HTTP201 и новая revision. No-op обычного сохранения не добавляет revision. Счётчики card/master независимы. Body JSON до2MiB, body/sourceDescription до100000 chars, sourceMaterials до100 pointers. HTML очищается, plain text/Markdown хранятся как соответствующий формат, не исполняются сервером.

Поля type/state/approval/publishAt/sync и произвольный organizationId не принимаются. Save-and-Sync, импорт и actual delivery пока не являются работающими endpoints. Никакая B mutation не создаёт Postiz Post/Integration. Детальный отчёт и примеры выполненных команд — STAGE_B.md.

## Stage C — session API производных материалов

Тот же prefix `/api/btty/v1`, session membership/role/Origin/CSRF. Свой organizationId/approval/send в DTO запрещён. POST возвращает 201, PATCH 200, stale/idempotency conflict 409, чужой ресурс 404, invalid references/content 422. API key для импорта пока не выдаётся.

| Метод/путь | Назначение |
| --- | --- |
| GET /platforms | Редакционный каталог; не утверждение поддержки внешнего API |
| GET, POST /cases/:caseId/publications | Список/создание производной, variantKey — idempotent identity |
| GET, PATCH /cases/:caseId/publications/:id | Working head/fullContent/freshness; edit expectedVersion |
| GET …/:id/history | Все working/incoming редакции, limit/offset |
| POST …/:id/restore | expectedVersion + revisionNumber; создаёт новую working revision |
| POST, GET …/:id/sync-jobs | Старт (expectedVersion)/аудит проверок; без агента |
| GET …/:id/sync-jobs/:jobId | Полный durable context отдельной задачи; список возвращает компактный audit |
| POST …/:id/sync-jobs/:jobId/result | changed + content, либо no_change/conflict/error; explanation обязательно |
| POST, GET …/:id/postiz-link | Явная связь с native root DRAFT / divergence; POST expectedVersion + postId |
| GET, POST /cases/:caseId/assets | Объектная медиатека / snapshot из Postiz Media |
| POST /cases/:caseId/assets/:id/archive | expectedVersion; без удаления истории/bytes |
| GET /cases/:caseId/asset-versions/:id/download | Приватные bytes с проверкой SHA256, attachment/no-store |
| POST /imports | Атомарный synthetic/import-compatible пакет без подключения Make |

Пример создания: `{variantKey:"tg-post-1",platformKey:"telegram",formatKey:"post",sourceMasterRevisionId:"…",content:{title:"…",body:"…",format:"text",summary:"…",hashtags:["деревья"],links:["https://example.invalid"],settings:{mode:"compact"},media:[{assetVersionId:"…",cover:true}]},plannedAt:null}`. Все поля content имеют defaults; PATCH передаёт **полный** content и expectedVersion, не частичный patch отдельных массивов. Максимумы: body100000, title500, summary10000, media100, один cover; HTML body очищается Postiz sanitizer. Settings scalar JSON, максимум50 ключей, никогда не выполняются/не пересылаются провайдерам.

Asset POST: `{mediaId:"…",sourceSystem:"manual",externalId:"photo-1",expectedVersion:0,sourceVersion:"v1"}`. Новый logical asset expectedVersion=0, новая версия — текущий номер. Повтор того же hash/sourceVersion возвращает тот же ID. Storage только локальный Postiz upload; remote URLs не скачиваются.

Import: `{sourceSystem:"make",externalCaseId:"case-1",sourceVersion:"v1",case:{title:"…",master:{title:"…",body:"…",format:"html"},sourceMaterials:[{kind:"drive",url:"https://docs.google.com/document/d/ID/edit"}]},publications:[{externalId:"tg-1",variantKey:"post-1",platformKey:"telegram",formatKey:"post",content:{body:"…",media:[]}}]}`. Стабильная идентичность derivative — sourceSystem/externalId; variantKey источника сохраняется в provenance, новые formats одного platform получают другие externalId. Existing case и working text не перезаписываются, новый пакет оставляет incoming предложения. Media уже должны принадлежать этому case/org. Пустой publications допустим. SourceVersion — opaque token; один token с иным payload даёт409.

Sync result от устаревшего context возвращает201 с status=STALE и не меняет publication. Повтор одного результата возвращает тот же terminal job; другой результат того же job даёт409. Нет API approval/publish, очереди автоматически не запускаются. Подробные переходы/ограничения — STAGE_C.md.

Начальный импорт с медиа можно провести в три шага: envelope case/master без publications → регистрация Media snapshots созданного case → новая sourceVersion с derivatives/assetVersionId. Идентичный master не получает лишнюю incoming текстовую редакцию, receipt сохраняется. Любые импортированные derivatives требуют review; один пакет не доказывает актуальность сгенерированного текста.

Приёмка C:97 session HTTP checks пройдены, A HTTP publishing negatives12, compiled PG26. Если Postiz link ещё отсутствует, текущий Nest endpoint GET …/postiz-link возвращает200 с пустым телом; это не создание Post/Integration. Существующая связь возвращается JSON с state/diverged/publicationDisabled. Terminal sync context доступен отдельно, list audit компактен. После stop/up actual session GET текущей publication и authenticated private-media download проверены по version/hash/SHA256.

## Stage D — session review и fake/manual delivery

Тот же prefix/guard, только обычная session ADMIN/SUPERADMIN для write; свежие membership/CSRF/Origin обязательны. API key, OAuth и импортный DTO не могут одобрять/отправлять. GET подчиняется workspace isolation. Полноценный UI отсутствует.

| Метод/путь | Назначение |
| --- | --- |
| PATCH /cases/:caseId/publications/:id/target | MASTER/DERIVED: expectedVersion, expectedDeliveryVersion, target FAKE/MANUAL |
| POST /review/preview | purpose SUBMIT/APPROVE/RETURN/REVOKE/DISPATCH/MANUAL_RECORD; selection SELECTED publicationIds либо ALL_CURRENT_CASE caseId; возвращает token, members, excluded, observed, expiresAt |
| POST /review/confirm | token + key(стабильный ASCII1..128, например UUID) + необязательная note; четыре review действия |
| GET /publications/:id/review-history | Неизменные approvals и action events, limit/offset |
| POST /dispatch/confirm | Отдельный token DISPATCH/MANUAL_RECORD + key + note |
| GET /publications/:id/dispatches | Команды с попытками, limit/offset |
| GET /dispatch/:id | Попытки, статус, cancellationGuaranteed, requiresReconciliation |
| POST /dispatch/:id/cancel | expectedVersion + key; до external boundary |
| POST /dispatch/:id/reschedule | expectedVersion + key + at(ISO offset) + timeZone(IANA), только READY |
| POST /dispatch/:id/retry | Те же поля, только FAILED_SAFE и новое действительное gate |

Пример target: `{expectedVersion:1,expectedDeliveryVersion:0,target:{mode:"FAKE",recipientKey:"fake:telegram-demo",label:"Demo",simulation:"success"}}`. Другой разрешённый mode — MANUAL, без simulation. Никаких Integration IDs/access tokens/real provider flags. Fake simulations: success, safe_error, reject_once, timeout_before, timeout_after, slow_success. Они создают только синтетические ID/URL без сетевого вызова.

Для review: `{purpose:"APPROVE",selection:{kind:"SELECTED",publicationIds:["…"]}}`; затем `{token:"…",key:"UUID"}` на /review/confirm. Для DISPATCH preview добавляется plans по каждому включённому материалу: `{publicationId:"…",when:"SCHEDULE",at:"2030-01-02T13:00:00+03:00",timeZone:"Europe/Moscow"}` либо when NOW без at. Без plans выбранные пригодные материалы получают NOW/UTC. Перед confirm показать excluded и точные recipients/revisions; token10min не заменяет повторную серверную проверку.

MANUAL_RECORD preview: одна публикация, `manual:{at:"2026-12-01T10:00:00Z",timeZone:"UTC",url:"https://example.invalid/article"}`; confirm на /dispatch/confirm. URL без credentials, время не в будущем, target MANUAL и current approved/fresh snapshot. Нет автоматического подтверждения исторических/неизвестных результатов.

POST201/PATCH200, чужие UUID404, недостаточные права403, строгий DTO422, version/view/idempotency/state/freshness409. После boundary отмена/повтор UNKNOWN возвращают409 с кодом конфликта; GET достоверно сообщает неизвестный результат и требует сверки. Receipt повторяется только с тем же payload/key и правами, новый payload с тем же key конфликтует. Approval replay не создаёт dispatch. MASTER PATCH дополнительно принимает media:[{assetVersionId,cover}], восстановление сохраняет media history.

## Stage E — рабочее пространство и интерфейс

Все пути ниже имеют prefix `/api/btty/v1`, используют тот же session guard и текущую Organization. API key не заменяет пользовательскую сессию. Клиент перед каждым изменением получает свежий session/CSRF, не повторяет записи автоматически. Review/dispatch используют ранее реализованные D endpoints; клиент не выдаёт разрешения сам.

| GET | Содержимое |
| --- | --- |
| /workspace | Реальные счётчики и последние изменённые объекты; тестовые результаты отдельно от ручных отметок |
| /catalog/cases | Поиск q, filter, sort, direction, limit до100 и offset; итоги публикаций/внимания |
| /catalog/publications | Очередь проверки с фильтрами и текущими независимыми состояниями |
| /cases/:id/workbench | Карточка и текущие редакции/актуальность/последние команды |
| /cases/:id/revisions/:revisionId | Точная неизменяемая редакция, её материалы и номер source master; не подменяется текущей версией |
| /cases/:id/asset-usage | Связи файлов и редакций, до1000 записей с явным ограничением в UI |
| /calendar | Команды Бэтти, from/to, filter, limit/offset; отдельная read projection, без фиктивных Postiz Posts |

Неизвестные query-поля отклоняются. Tenant ID не принимается от клиента. Поиск параметризован; сортировка выбирается из фиксированного списка. Read projection не меняет approval/freshness/dispatch.

Start sync дополнительно принимает `expectedMasterRevisionId`: интерфейс ручной проверки всегда передаёт просмотренную редакцию. Если master уже изменился, сервер отклоняет запрос до создания job. `no_change` фиксирует ручную проверку без новой текстовой редакции; агент не реализован.

HTML канонической статьи сохраняется отдельным sanitizer без изменения штатного social sanitizer. Неизвестная визуальная разметка редактируется как исходный HTML, без молчаливой потери. Inline image marker — `https://btty-assets.invalid/<assetVersionId>` плюс совпадающий `data-btty-asset-version`, обязательна image RevisionAsset reference. UI получает защищённые bytes через существующий download endpoint; gate проверяет refs и actual SHA256. Внешние изображения не загружаются автоматически, data:/javascript: изображения удаляются. Новая миграция на E не требуется.
