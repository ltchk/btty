# Единое API материалов — этап 3

## Текущая точка — этап6

Описанное единое ARTICLE/SOCIAL API теперь развёрнуто в рабочем14007 через обычную пользовательскую сессию. Старые ARTICLE endpoints сохранены, новые standalone drafts не создают фиктивных case/MASTER. Доступ, CAS/idempotency и immutable media прежние. [Рабочая приёмка](STAGE_UNIVERSAL_6.md).

## История до рабочего внедрения этапа6

Реализовано в исходниках и проверено на изолированной восстановленной БД. В рабочем приложении `editorial-home-1` эти маршруты ещё не развёрнуты; его БД не мигрирована. Результаты — [STAGE_UNIVERSAL_3.md](STAGE_UNIVERSAL_3.md). Существующие `/btty/cases` API сохраняются.

Дополнение этапа4: GET публикаций также возвращает activeApprovalId/reviewVersion/deliveryVersion/deliveryConfig/plannedAt; unified review/dispatch/history описаны в [CONTENT_DELIVERY_API.md](CONTENT_DELIVERY_API.md). Working runtime по-прежнему прежний.

Этап5 добавляет защищённый GET `/:id/revisions/:revisionId` для точного просмотра сохранённой редакции, общий `/btty/v1/catalog/materials` и ARTICLE/SOCIAL projections главной/календаря. Provider settings поддерживают ограниченный вложенный JSON; явная правка индивидуальных settings атомарно убирает прежний target override с delivery CAS и новым согласованием. Дублирование SOCIAL сохраняет legacy provider settings как данные редакции, без отправочного target. Подробности и границы предпросмотра — [STAGE_UNIVERSAL_5.md](STAGE_UNIVERSAL_5.md).

## Доступ и запись

Пути ниже относительно backend; внешний proxy добавляет `/api`, если это предусмотрено конфигурацией приложения. Общий префикс — `/btty/v1/content`.

Используются прежние session authentication, `BttySessionGuard`, Origin/CSRF и активная Organization. OAuth/API key/impersonation не дают доступ. Сервер повторно проверяет действующее членство в транзакции: чтение — участнику, запись — ADMIN/SUPERADMIN. organizationId и actor берутся из сессии, не из тела запроса. Принадлежность материала, канала и медиа проверяется независимо от знания ID.

Create, PATCH, duplicate и restore требуют `Idempotency-Key`: 1–128 символов `[A-Za-z0-9._:-]`. Ключ общий с прежним журналом человеческих действий в Organization. Совпадающие actor/операция/нормализованное тело возвращают **исходный результат**, даже после последующих правок; иной запрос с тем же ключом получает409. Отозванное членство или write-role запрещает и повтор старого запроса. Журнал — существующий `BttyActionEvent`, отдельной таблицы receipt нет.

Результат этих записей: `{ "id": "…", "type": "SOCIAL", "version": 7 }`. Полный материал читается отдельным GET. `expectedVersion` — текущая **BttyContentItem.version**, а не номер редакции или case.version. Это монотонный токен совокупности: изменение нескольких назначений или регистрация медиа может увеличить его больше чем на1. Перед следующей записью после регистрации файлов нужен свежий GET. Конкурентная запись с устаревшей версией получает409; транзакция не оставляет частичных правок.

## Маршруты

| Метод и суффикс | Назначение |
| --- | --- |
| GET `/quick-commands` | Стандартные промпты и область настроек текущего пользователя. |
| POST `/quick-command` | Быстрые команды SOCIAL, только для подключения Polza.ai в разрешённом проекте. |
| GET `/capabilities` | Возможности аккаунтов активного проекта; маршрут зарегистрирован раньше `/:id`. |
| GET `/` | Массив материалов: limit1–100 (default30), offset0–10000, type ARTICLE/SOCIAL, format article/post/story/short_video/video/carousel, integrationId. Сортировка updatedAt DESC/id ASC. |
| POST `/` | Новый ARTICLE или SOCIAL. |
| GET `/:id` | Материал, caseId либо null, COMMON и публикации с working content, overrides, account, revision ID/number, editorialStatus и archived. |
| PATCH `/:id` | CAS-редактирование, описанное ниже. |
| GET `/:id/history` | Два массива revisions/events с прежними limit/offset; каждая коллекция пагинируется отдельно. |
| POST `/:id/restore` | Новая редакция из исторической, без перезаписи истории. |
| POST `/:id/duplicate` | Новый draft с новыми идентификаторами. |
| GET `/:id/assets` | Immutable media этого материала и их версии, включая признак архива. |
| POST `/:id/assets` | Регистрация уже загруженного своего Media через прежний immutable media contract. |
| GET `/:id/asset-versions/:version/download` | Защищённое скачивание собственной версии с private/no-store и nosniff. |

Каталог возвращает одну строку на материал, независимо от числа назначений. `format=article` выбирает ARTICLE; другие форматы проверяют исходное намерение SOCIAL либо активное назначение, включая DERIVED статьи. Фильтры формата и аккаунта являются отдельными условиями наличия в материале, а не требованием одного и того же назначения. Архивные назначения не удовлетворяют фильтру аккаунта/назначения.

## Быстрые команды SOCIAL

GET `/btty/v1/content/quick-commands` возвращает стандартные промпты и пару идентификаторов проекта и пользователя для хранения настроек в браузере. Пользовательские промпты передаются при выполнении команды.

POST `/btty/v1/content/quick-command` принимает `{command,text,prompt?}`. Команды `hashtags`, `shorter`, `rewrite`, `expressive`, `expand`, `surprise`, `generate`, `custom`. Для встроенных команд требуется текст от 1 до 100000 символов. Для `custom` допустим пустой текст и обязателен промпт. Пользовательский промпт от 1 до 4000 символов заменяет стандартный. Пробелы по краям удаляются. Используются проверка сессии, Origin, CSRF, роль ADMIN или SUPERADMIN и повторная проверка членства. Проект берётся из сессии. Сервер требует `BTTY_POLZA_API_KEY` и совпадение `BTTY_POLZA_ORG_ID` с текущей организацией. Настройки только на сервере.

Запрос отправляет текст или тему по явному действию пользователя на [Polza.ai](https://github.com/polza-ai/docs/blob/main/api-reference/chat/completions.mdx) с фиксированной моделью `openai/gpt-4o-mini`. Ответ `{text}` содержит обычный текст или до пяти уникальных хэштегов без повторов из поста. При отсутствии новых тегов возвращается пустая строка. Запрос не меняет материал. Запись черновика идёт обычным путём после применения результата. Нет автоматических повторов. Одновременно допускается один запрос на пользователя и проект в процессе API. Тайм-аут 25 секунд. Ошибки 402, 429, 502 и 503 не раскрывают ответы провайдера.

## Создание и редактирование

Минимальный SOCIAL без каналов, COMMON, MASTER и объекта:

```json
{ "type": "SOCIAL", "format": "post", "title": "Новости команды" }
```

Общий текст и два аккаунта одной сети:

```json
{
  "type": "SOCIAL",
  "format": "post",
  "common": { "body": "Общий текст", "format": "text" },
  "destinations": [
    { "clientId": "00000000-0000-4000-8000-000000000001", "platformKey": "telegram", "formatKey": "post", "integrationId": "account-a", "overrides": {} },
    { "clientId": "00000000-0000-4000-8000-000000000002", "platformKey": "telegram", "formatKey": "post", "integrationId": "account-b", "overrides": { "body": "Индивидуальный текст" } }
  ]
}
```

Здесь account-a/account-b — заменяемые идентификаторы реальных собственных Integration, не создаваемые API записи. Допускаются разные платформы и nullable integrationId неполного draft. Повтор clientId отвергается. В `common.settings.bttyPostVersions` редактор хранит упорядоченные группы clientId. Каждый аккаунт может быть выбран только в одной версии независимо от формата. Без групп действует прежняя проверка уникальности account+format. Чужой/удалённый аккаунт или несоответствующий provider не принимается. Известный неподдерживаемый формат получает422. UNKNOWN/UNAVAILABLE и неподтверждённый формат можно сохранить как неполный draft; это не право согласования/отправки.

Для нескольких версий без каналов первая такая версия хранится в `common`. Для каждой следующей `destinations` содержит отдельный `clientId`, формат, `platformKey: null`, `integrationId: null` и собственные `overrides`. В `common.settings.bttyPostVersions` пустая группа обозначает первую версию без каналов, группа с одним таким `clientId` — дополнительную. Порядок групп задаёт порядок редакторов. Площадка обязательна при выборе аккаунта. Версии без площадок исключены из согласования, планирования и списка каналов материала.

Для Story с выбранными каналами и исходным текстом поста редактор помещает первым в группу `bttyPostVersions` идентификатор отдельной редакции без площадки и аккаунта. Она хранит исходный текст. Назначения Story получают пустой `body` и тот же порядок медиа. При чтении редактор объединяет их в одну версию. В `common.settings.bttyEditorFields` сохраняются поля `firstComment` и `location` по порядку групп, с `null` для версий без полей. В той же записи версии хранятся `poll` с вопросом и вариантами, `link`, `button` с текстом и адресом и `repost`. Эти данные доступны в черновике. Ссылка для предпросмотра хранится отдельно от текста публикации.

При выборе места редактор сохраняет название в `location` и точку в необязательном `locationPoint`. В точке содержатся широта `lat`, долгота `lon`, начальный масштаб `zoom` от 2 до 18 и подпись `address`. Редактор открывает старые записи с одним названием и пропускает недопустимые координаты. Удаление места очищает оба поля версии.

Для всего материала SOCIAL в `common.settings` сохраняются необязательные `bttyRubric` с названием и цветом и `bttySchedule` с `when: "SCHEDULE"`, временем `at` со смещением и зоной `timeZone`. На 14037 расписание может включать `deleteAt` или `repeat`. При подготовке отправки план передаётся в `/review/preview`, индивидуальные планы имеют приоритет. Шаблон — самостоятельная копия через `POST /:id/duplicate`. Списки рубрик и ссылок на шаблоны хранятся в браузере для пары проекта и пользователя.

В `poll` хранятся `question`, упорядоченные `options`, флаги `anonymous`, `multiple`, `quiz`, `hideResults` и массив индексов правильных ответов `correct` с отсчётом от нуля. Старые опросы без флагов открываются с выключенными настройками. При перемещении и удалении вариантов индексы пересчитываются.

PATCH SOCIAL:

```json
{ "expectedVersion": 7, "common": { "body": "Изменённый общий текст" } }
```

`common` — частичная правка: неуказанные поля сохраняются. Массивы/settings заменяются целиком при явной передаче. Непереданный `destinations` сохраняет весь активный набор. Переданный массив заменяет активный набор: отсутствующие назначения архивируются, их IDs/редакции/события остаются. В переданном назначении отсутствие overrides/integrationId сохраняет прежнее значение; явный overrides заменяет весь индивидуальный snapshot, `{}` возвращает наследование. Пустые строки/массивы очищают поля. Правка common сохраняет индивидуальные поля; новая эффективная редакция создаётся только при изменении payload или значимых метаданных наследования/назначения. Исторический restore всегда добавляет редакцию.

ARTICLE создаётся через тот же контракт статьи, что и ранее:

```json
{ "type": "ARTICLE", "title": "Уход за липами", "master": { "body": "Статья", "format": "text" } }
```

PATCH ARTICLE принимает expectedVersion, title и частичный master, включая media. Общий API использует существующие cases/editorial-сервисы в той же транзакции. Старые case/master/derived endpoints и их собственные CAS-токены сохраняются; их правки также меняют агрегатную contentItem.version. SOCIAL не принимает master, ARTICLE не принимает common/destinations/social format. Старые производные создаются/редактируются прежним API, без смены их идентичности.

## Медиа, история и дублирование

Сначала создать draft, загрузить файл штатным Media API Postiz, затем зарегистрировать его через `/:id/assets`. Тело регистрации использует прежние mediaId, sourceSystem, externalId, expectedVersion и необязательный sourceVersion. Сервер проверяет собственный локальный файл, размер/MIME/bytes и создаёт неизменяемую AssetVersion. Повтор sourceSystem/externalId/sourceVersion с теми же bytes не размножает версию; новые bytes требуют актуальный asset.expectedVersion и создают новую immutable версию. После свежего GET material.version передать media refs в common/overrides/master. Порядок/обложка/исключение media входят в новую редакцию; произвольные чужие AssetVersion ID запрещены. HTML проходит прежнюю канонизацию, inline images используют frozen version refs.

Restore принимает expectedVersion, publicationId и revisionNumber. Для SOCIAL COMMON восстанавливается полным историческим payload с обновлением только наследуемых полей назначений. STANDALONE восстанавливается как явный полный override: актуальные аккаунт/формат сохраняются, остальные индивидуальные версии не теряются. Архивное назначение сначала нужно явно вернуть в активный набор. Для ARTICLE MASTER используется прежний restore; DERIVED — прежний endpoint восстановления производной.

Duplicate принимает expectedVersion и необязательный title. При копировании SOCIAL для новых назначений генерируются новые clientId. Ссылки на них в группах заменяются с сохранением порядка. Копируются текущий payload и активные назначения, но не прежняя история, approvals, commands, attempts, native Post links или результаты отправки. Immutable файлы той же Organization повторно используются через новые логические assets/version IDs; frozen HTML refs переназначаются на них. ARTICLE получает настоящие новые case/MASTER и DERIVED со ссылкой на новую MASTER revision и NEEDS_SYNC. SOCIAL не получает case/MASTER.

## Возможности аккаунта и границы

Сервер использует `IntegrationManager` Postiz v2.26.4 и явные адаптеры просмотренного provider-кода: telegram, vk, wordpress, instagram, instagram-standalone, youtube, tiktok, tiktok-business. Возвращаются только имя/аватар/ID/providerVersion/formats/status/reason и unverifiedFormats, без токенов. Учитываются disabled/deleted/refreshNeeded/inBetweenSteps/tokenExpiration и сохранённые обязательные scopes. Непроверенный адаптер или недостаточные scopes → UNKNOWN; неготовое подключение → UNAVAILABLE.

VERIFIED означает совместимость с локальной реализацией и доступными метаданными, а не проверку живого аккаунта или произвольного media payload. Instagram story исключена из подтверждённых formats и попадает в unverifiedFormats: текущая запись auth не хранит account_type, необходимый для подтверждения допустимости Stories. Клиент не может сам передать VERIFIED. Перед review/delivery нужны проверки конкретных media/provider DTO, свежих полномочий и формата; это следующий согласуемый этап.

Существующие revisions/media/approval/history и ограничения EXECUTING/UNKNOWN остаются общими. V1 и непривязанный v2 snapshot сохраняют прежнее представление; integrationId добавляется в v2 только при привязке аккаунта. Изменение binding/overrides/archive отзывает прежнее одобрение и блокирует READY, не возвращая UNKNOWN в очередь. SOCIAL review/dispatch endpoints и адаптер composer/calendar этим этапом не включены. Native отправка остаётся закрытой.


## Контракт карточек (корректировка5.1)

`GET /home` (`materials`) и `GET /catalog/materials` (`rows`) используют общий `MaterialCardData`: `platforms: string[]`, `photos: string[]`, `photoCount: number`. Списки всегда массивы, в том числе у SOCIAL без каналов/медиа. SQL NULL агрегатов нормализуется единым сериализатором. ID принадлежит BttyContentItem, caseId для SOCIAL равен null; фиктивная WordPress-площадка не добавляется.
