# Контракт двух типов материалов — этапы 1–4

## Текущая точка — этап6

Контракт ARTICLE/SOCIAL и совместимость v1/v2 работают в мигрированном локальном14007. IDs/media/revisions/review/commands/history сохранены; нормальная авторизация и fake acceptance пройдены. Совместимый rollback сохраняет SOCIAL и расширенную схему. Новых возможностей отправки не открыто. [Этап6](STAGE_UNIVERSAL_6.md).

## История до рабочего внедрения этапа6

Этап3 принят. Этап4 реализует общие review/approval/расписание/fake delivery ARTICLE/SOCIAL поверх тех же revisions/assets/approvals/commands/history — [CONTENT_DELIVERY_API.md](CONTENT_DELIVERY_API.md), [STAGE_UNIVERSAL_4.md](STAGE_UNIVERSAL_4.md). GET материала дополнен текущими review/delivery CAS и target; ALL_CURRENT_CONTENT не включает COMMON/архив/неподтверждённые форматы в исполнимый набор. Worker берёт общий owner, account/media/authority gate сохраняется. Working DB/UI не меняются; source-only и следующий UI/composer этап5 требуют отдельной приёмки. Описания статусов этапов ниже исторические.

Этапы1–2 приняты владельцем. Единый draft API этапа3 реализован в исходниках и проверен на изолированной восстановленной копии — [STAGE_UNIVERSAL_3.md](STAGE_UNIVERSAL_3.md). Точные маршруты/DTO/права — [CONTENT_API.md](CONTENT_API.md). Рабочая БД и runtime остаются прежними; SOCIAL review/fake delivery и адаптер composer относятся к следующим согласуемым этапам4–5.

Реализация ownership: contentItem.id прежнего ARTICLE равен case.id; SOCIAL caseId=null. Прежние compound keys/FK сохранены как legacy relations, основные связи дочерних записей используют organizationId/contentItemId. Старый клиент может не передавать owner: BEFORE INSERT выводит его из настоящего case/parent, с обязательной проверкой соответствия. Для SOCIAL никакие case/MASTER не создаются. BttyContentRuntime.writerVersion=1 — fail-closed fence записи SOCIAL при совместимом откате, версия2 возобновляет запись и не разрешает внешний транспорт.

Snapshot v1 остаётся untagged без переписывания JSON/hash; v2 добавляет snapshotVersion=2, contentItemId и contentItemType. Gate использует версию сохранённого approval; неизвестная версия не получает fallback. COMMON не является доставляемой публикацией. Откат — прежние binaries/client + точные новые schema/history artifacts и замороженные SOCIAL, без reverse SQL с потерей материалов.

20.12.2026. Контракты `contracts.ts` переиспользуются API, `api-contracts.ts` задаёт PATCH/restore/duplicate/list. ContentItem.formatKey сохраняет намерение SOCIAL, Publication.integrationId/contentOverrides/archived — точный аккаунт, индивидуальные поля и историю удалённого назначения. Связи scoped по Organization; семантика common/override не создаёт второго редакционного ядра.

## Владелец и виды

Проект остаётся Organization. BttyContentItem принадлежит ровно одному Organization, имеет ARTICLE либо SOCIAL, optimistic version и общий журнал. Он владеет публикациями/редакциями/медиа/согласованиями/командами существующего ядра; параллельного publisher/history не появляется.

ARTICLE сохраняет одну MASTER и DERIVED. Существующий BttyCase и его сведения о работах связаны с ARTICLE; существующие ID и case API сохраняются. SOCIAL содержит STANDALONE для назначений, при необходимости COMMON для общего содержания; case и MASTER отсутствуют. COMMON не является статьёй WordPress, не получает target и не отправляется. Допускается материал только с индивидуальными версиями, без COMMON.

Одна карточка соответствует одному материалу и всем его назначениям. Для общего каталога счётчик называется «Материалов», не «Объектов»; сведения об объекте относятся только к ARTICLE. Календарь показывает отдельные команды назначений, исключая дубли с native Post.

## Входные схемы, реализованные сейчас

`parseMaterialDraft` принимает строгую схему одного из типов. Неизвестные свойства отвергаются, включая переданные клиентом organizationId, caseId/MASTER/sourceMasterRevisionId для SOCIAL и полномочия approval/state/send. Это валидация формы данных, не проверка tenant access.

```json
{
  "type": "ARTICLE",
  "title": "Уход за липами",
  "master": { "body": "Каноническая статья", "format": "html" }
}
```

```json
{
  "type": "SOCIAL",
  "format": "post",
  "title": "Новости команды",
  "common": { "body": "Общий текст", "format": "text" },
  "destinations": [
    {
      "clientId": "00000000-0000-4000-8000-000000000001",
      "platformKey": "telegram",
      "formatKey": "post",
      "integrationId": null,
      "overrides": { "body": "Индивидуальный текст" }
    }
  ]
}
```

SOCIAL разрешает пустой title/common/destinations как неполный draft; канал не обязателен. Общий формат намерения — post/story/short_video/video/carousel. `content.format` означает представление текста (text/markdown/html), а не тип публикации. Назначение имеет отдельный formatKey; material.format — исходное намерение редактора. Само наличие формата в enum не подтверждает поддержку площадкой.

clientId — идентификатор назначения в запросе, не доверенный DB ID. Повтор clientId отвергается. В материале с группами `common.settings.bttyPostVersions` каждый аккаунт может входить только в одну версию. Без групп повтор platformKey+integrationId+formatKey отвергается. Разные аккаунты одной сети разрешены. Назначений не более100; integrationId обязателен перед согласованием/доставкой, но nullable в draft. Принадлежность канала/медиа проекту и действующие права проверяются сервером, включая повтор со старым idempotency key после отзыва доступа.

Для версий без каналов первая такая версия хранится в COMMON. Другие сохраняются отдельными редакциями STANDALONE с `platformKey: null` и `integrationId: null`. При таком значении platformKey аккаунт недопустим. В редакторе `common.settings.bttyPostVersions` определяет порядок всех версий, включая черновики. Согласование и доставка требуют выбранного аккаунта.

## Общий контент и overrides

Используются прежние rich content поля: title/body/format/summary/hashtags/links/settings/media. Отсутствующее override-поле наследуется из common. Явные пустые строки и массивы очищают поле назначения. Массивы и settings заменяются целиком, не сливаются по индексам/ключам. Нормализация не меняет исходный объект; объединённое содержимое повторно проходит прежнюю media/content validation.

`resolveSocialContent` материализует эффективный контент. Save создаёт точную редакцию изменившегося назначения под общим content-item lock/CAS; учитываются также binding/overrides/format и восстановление архива. Правка common сохраняет индивидуальные поля. PATCH common частичный, а явно переданный override заменяет индивидуальный snapshot целиком; `{}` возвращает наследование, отсутствие overrides сохраняет прежний. Непереданный destinations сохраняет набор; переданный массив архивирует отсутствующие назначения без удаления истории. Одобрение относится к зафиксированному результату, а worker не вычисляет его из изменяемого common при отправке. Старое одобрение не переносится на новый payload. COMMON, STANDALONE и DERIVED используют существующие revision/history и общие ограничения approval; новые SOCIAL review endpoints ещё не включены.

## Capability protocol

`accountCapabilitiesSchema` описывает platformKey, integrationId, providerVersion, status VERIFIED/UNKNOWN/UNAVAILABLE, formats, необязательный unverifiedFormats и reason. Аутентифицированный серверный адаптер формирует запись по IntegrationManager/просмотренному коду native providers и сохранённым scopes/состоянию аккаунта. Instagram story остаётся в unverifiedFormats: account_type не сохраняется текущим auth-кодом. Запись не принимается от клиента как разрешение. Статический перечень7 площадок прежнего редакционного каталога не является источником истины для реального транспорта.

`formatAvailability` проверяет совместимость конкретного формата со всеми выбранными аккаунтами. Нет назначения/нет записи/UNKNOWN/UNAVAILABLE/формат отсутствует или unverified — недоступно с причиной. VERIFIED означает совместимость с локальной реализацией и доступными метаданными, не live authorization/approval и не разрешение отправки. Draft можно сохранить без подтверждённых возможностей; известный неподдерживаемый формат выбранного аккаунта отвергается. Проверка конкретных файлов/provider DTO/прав и свежести capabilities обязательна сервером перед review и непосредственно dispatch на следующем этапе. Внешних проб аккаунтов на этапе3 не было.

В макете используются вымышленные назначения. Telegram/VK/Instagram для поста, Instagram для истории, Instagram/YouTube для короткого видео иллюстрируют входы просмотренного provider-кода, без проверки реального аккаунта. Нет имитации успешной внешней отправки.

## Реализованный API и последующие адаптеры

| Путь | Назначение и ограничения |
| --- | --- |
| POST /btty/v1/content | Create ARTICLE/SOCIAL, idempotency key в контексте Organization; member/role на сервере. ARTICLE разрешается в прежнюю совместимую статью. |
| GET /btty/v1/content, GET /btty/v1/content/:id | Tenant-проекция, фильтры типа/формата/аккаунта и пагинация; одна строка на материал. |
| PATCH /btty/v1/content/:id | expectedVersion агрегатного владельца/CAS, common/overrides, собственные immutable media refs. |
| POST /btty/v1/content/:id/duplicate, /restore | Новый draft без approvals/commands либо append-only восстановление редакции. |
| GET /btty/v1/content/capabilities | Возможности аккаунтов активной Organization через native metadata adapter, без токенов. |
| GET /btty/v1/content/:id/history, GET/POST /:id/assets, GET /:id/asset-versions/:version/download | Общие история/immutable media с server tenant/role проверками. |
| Existing review/dispatch endpoints | Старый ARTICLE API сохранён. Обобщённые SOCIAL preview/review/dispatch — этап4, ещё не реализован. |

Маршруты зарегистрированы в authenticatedController нового исходного кода; runtime14007 пока старый. Точный договор — CONTENT_API.md. Нельзя открывать native Postiz writer как временный обход. Composer/media picker/preview/provider settings/calendar переиспользуются через адаптер этапа5. Фильтры review/delivery-состояний и новые проекции календаря относятся к последующим этапам.

## Совместимость и условия миграции этапа2

Additive ownership сначала испытывается только на восстановленной копии. Для каждого прежнего case создаётся ровно один ARTICLE contentItem; прежние case/publication/revision/asset/approval/command IDs, bytes и история сохраняются. Составные FK (organizationId, contentItemId), ограничения видов и блокировки не допускают межпроектных связей или STANDALONE с MASTER/case. Все writers/review/dispatch берут общий owner lock, EXECUTING сохраняет запрет конфликтующих правок.

Прежние снимки и одобрения остаются проверяемыми в исходном формате v1. Новый envelope v2 содержит contentItem identity и вид; старые записи не пересчитываются и не подменяются. Нужен явный выбор версии verifier при чтении, без молчаливого fallback. READY/EXECUTING/SENT/UNKNOWN, activeApproval и in-flight preview проверяются отдельно; UNKNOWN не возвращается в READY и не повторяется вслепую. Разработка этого изменения в первом этапе не выполнялась.

До любых миграций выполнить fresh backup и восстановление, сравнить строки/ID/медиа/ограничения и историю, проверить rollback приложения с новыми SOCIAL. Нельзя удалять новые материалы ради reverse migration. Рабочее внедрение — отдельно согласуемый этап6. Запрет внешних отправок сохраняется на всех этапах.
