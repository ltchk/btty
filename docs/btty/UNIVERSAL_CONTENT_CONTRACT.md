# Контракт двух типов материалов — этапы 1–2

Этап1 принят владельцем, этап2 реализован и проверен на изолированной восстановленной копии — [STAGE_UNIVERSAL_2.md](STAGE_UNIVERSAL_2.md). Модель/миграции и snapshot v1/v2 теперь реализованы в исходниках; рабочая БД и runtime остаются прежними. Следующие разделы API/capabilities/composer относятся к этапам3–5 и не являются готовыми endpoints.

Реализация ownership: contentItem.id прежнего ARTICLE равен case.id; SOCIAL caseId=null. Прежние compound keys/FK сохранены как legacy relations, основные связи дочерних записей используют organizationId/contentItemId. Старый клиент может не передавать owner: BEFORE INSERT выводит его из настоящего case/parent, с обязательной проверкой соответствия. Для SOCIAL никакие case/MASTER не создаются. BttyContentRuntime.writerVersion=1 — fail-closed fence записи SOCIAL при совместимом откате, версия2 возобновляет запись и не разрешает внешний транспорт.

Snapshot v1 остаётся untagged без переписывания JSON/hash; v2 добавляет snapshotVersion=2, contentItemId и contentItemType. Gate использует версию сохранённого approval; неизвестная версия не получает fallback. COMMON не является доставляемой публикацией. Откат — прежние binaries/client + точные новые schema/history artifacts и замороженные SOCIAL, без reverse SQL с потерей материалов.

20.12.2026. Направление утверждено владельцем. Реализованы только независимые входные схемы и правила в `libraries/btty/src/content/contracts.ts`, без регистрации HTTP handlers, изменения БД или подключения к runtime. Сохранение и серверная авторизация описаны ниже как контракт следующих этапов.

## Владелец и виды

Проект остаётся Organization. Будущий BttyContentItem принадлежит ровно одному Organization, имеет ARTICLE либо SOCIAL, optimistic version и общий журнал. Он владеет публикациями/редакциями/медиа/согласованиями/командами существующего ядра; параллельного publisher/history не появляется.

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

clientId — идентификатор назначения в запросе, не доверенный DB ID. Повтор clientId и повтор platformKey+integrationId+formatKey для выбранного канала отвергаются. Разные аккаунты одной сети разрешены. Назначений не более100; integrationId обязателен перед согласованием/доставкой, но nullable в draft. Проверка принадлежности канала/медиа проекту будет серверной, включая отозванный доступ.

## Общий контент и overrides

Используются прежние rich content поля: title/body/format/summary/hashtags/links/settings/media. Отсутствующее override-поле наследуется из common. Явные пустые строки и массивы очищают поле назначения. Массивы и settings заменяются целиком, не сливаются по индексам/ключам. Нормализация не меняет исходный объект; объединённое содержимое повторно проходит прежнюю media/content validation.

`resolveSocialContent` материализует эффективный контент. Будущая операция save создаёт точную редакцию каждого изменившегося назначения под общим content-item lock/CAS. Правка common сохраняет индивидуальные поля и создаёт новые версии только изменившегося эффективного содержания. Одобрение относится к зафиксированному результату, а worker не вычисляет его из изменяемого common при отправке. Старое одобрение не переносится на новый payload. COMMON, STANDALONE и DERIVED используют существующие revision/approval/history сервисы.

## Capability protocol

`accountCapabilitiesSchema` описывает platformKey, integrationId, providerVersion, status VERIFIED/UNKNOWN/UNAVAILABLE, список formats и reason. Будущий аутентифицированный серверный адаптер формирует запись по коду Postiz provider/DTO, типу аккаунта, scopes/permissions и ограничениям медиа. Запись не принимается от клиента как разрешение. Статический перечень7 площадок текущего ядра не является источником истины для реального транспорта.

`formatAvailability` проверяет совместимость конкретного формата со всеми выбранными аккаунтами. Нет назначения/нет записи/UNKNOWN/UNAVAILABLE/формат отсутствует — недоступно с причиной. VERIFIED означает только совместимость формата, не authorization/approval и не разрешение отправки. Проверка всех форматов отдельных назначений, файлов, прав и свежести capabilities обязательна сервером перед review и непосредственно dispatch. В первом этапе resolver к реальным аккаунтам не подключён.

В макете используются вымышленные назначения. Telegram/VK/Instagram для поста, Instagram для истории, Instagram/YouTube для короткого видео иллюстрируют входы просмотренного provider-кода, без проверки реального аккаунта. Нет имитации успешной внешней отправки.

## Будущие API и адаптеры — не зарегистрированы

| Путь | Назначение и ограничения |
| --- | --- |
| POST /btty/content | Create ARTICLE/SOCIAL, idempotency key в контексте Organization; member/role на сервере. ARTICLE разрешается в прежнюю совместимую статью. |
| GET /btty/content, GET /btty/content/:id | Общая tenant-проекция, фильтры типа/формата/состояния/канала; без двойного подсчёта назначений. |
| PATCH /btty/content/:id | expectedVersion/CAS, версии общего и индивидуального содержания; неизменяемые media ID принадлежат тому же материалу/проекту. |
| POST /btty/content/:id/duplicate | Новый draft и новые идентификаторы; approval/commands/attempts не копируются. |
| GET /btty/content/capabilities | Проверка аккаунтов активной Organization через серверный provider adapter, причина недоступности форматов. |
| Existing review/dispatch endpoints | Расширение владельца на contentItem, прежние read/write права и независимость approve от отправки. |

Точные transport DTO, порядок routes и идемпотентность реализуются с тестами на этапе3; таблица не обещает работающий endpoint. Нельзя открывать native Postiz writer как временный обход. Composer/media picker/preview/provider settings/calendar/duplicate переиспользуются через адаптер этапа5, не переписываются этим статическим макетом.

## Совместимость и условия миграции этапа2

Additive ownership сначала испытывается только на восстановленной копии. Для каждого прежнего case создаётся ровно один ARTICLE contentItem; прежние case/publication/revision/asset/approval/command IDs, bytes и история сохраняются. Составные FK (organizationId, contentItemId), ограничения видов и блокировки не допускают межпроектных связей или STANDALONE с MASTER/case. Все writers/review/dispatch берут общий owner lock, EXECUTING сохраняет запрет конфликтующих правок.

Прежние снимки и одобрения остаются проверяемыми в исходном формате v1. Новый envelope v2 содержит contentItem identity и вид; старые записи не пересчитываются и не подменяются. Нужен явный выбор версии verifier при чтении, без молчаливого fallback. READY/EXECUTING/SENT/UNKNOWN, activeApproval и in-flight preview проверяются отдельно; UNKNOWN не возвращается в READY и не повторяется вслепую. Разработка этого изменения в первом этапе не выполнялась.

До любых миграций выполнить fresh backup и восстановление, сравнить строки/ID/медиа/ограничения и историю, проверить rollback приложения с новыми SOCIAL. Нельзя удалять новые материалы ради reverse migration. Рабочее внедрение — отдельно согласуемый этап6. Запрет внешних отправок сохраняется на всех этапах.
