# ARTICLE и SOCIAL: согласование, расписание и fake delivery

## SOCIAL Beta на 14007

У каждого адресата своя ревизия, согласование и команда. Индивидуальные планы нормализуются перед подтверждением. В черновике SOCIAL сохраняется один общий `bttySchedule`. Календарь отражает команды. Дополнительные поля COMMON требуют сверки с точными снимками до подключения реального транспорта. Действует только FAKE и ручная регистрация. [Проверка](PROJECT_AUDIT.md).

## История до рабочего внедрения этапа6

Этап4, исходный код; рабочее приложение14007 и его БД пока прежние. Используется единый существующий механизм review/snapshots/commands/attempts/worker. Создание/сохранение — [CONTENT_API.md](CONTENT_API.md). Реальные провайдеры остаются закрыты, native Postiz writer не получает исключений.

## Контекст и маршруты

Пути относительно backend, внешний proxy может добавлять `/api`. Прежние session/Origin/CSRF и действующие роли ADMIN/SUPERADMIN обязательны для записи; Organization/actor берутся из сессии. USER может читать историю своего проекта. Роль/членство проверяются повторно и для replay старого ключа. Для claims/final gate повторно проверяются также полномочия автора approval и инициатора команды.

| Маршрут | Назначение |
| --- | --- |
| PATCH `/btty/v1/content/:contentId/publications/:id/target` | Точный аккаунт и FAKE/MANUAL конфигурация с CAS. |
| PATCH `/btty/v1/cases/:caseId/publications/:id/target` | Совместимый ARTICLE route, тот же сервис. |
| POST `/btty/v1/review/preview` | Точное серверное представление SUBMIT/APPROVE/RETURN/REVOKE/DISPATCH/MANUAL_RECORD. Ничего не отправляет. |
| POST `/btty/v1/review/confirm` | Подтверждение редакционного действия. Approval не создаёт команду. |
| POST `/btty/v1/dispatch/confirm` | Отдельная явная команда по DISPATCH preview; совместимый MANUAL_RECORD — запись человеческого свидетельства, без вызова провайдера. |
| POST `/btty/v1/dispatch/:id/reschedule` | Перенос READY с expectedVersion/key/at/timeZone. |
| POST `/btty/v1/dispatch/:id/cancel` | Отмена до внешней границы, expectedVersion/key. |
| POST `/btty/v1/dispatch/:id/retry` | Только явный повтор FAILED_SAFE с новой будущей датой. UNKNOWN запрещён. |
| GET `/btty/v1/dispatch/:id` | Команда/попытки, requiresReconciliation и cancellationGuaranteed. |
| GET `/btty/v1/publications/:id/review-history`, `/dispatches` | Прежние журналы конкретного назначения, сохранены и для SOCIAL. |
| GET `/btty/v1/content/:id/delivery-history?limit=30&offset=0` | Согласованный snapshot approvals/commands с attempts/events/outcomes всего материала. Каждая коллекция пагинируется отдельно; outcomes считает все сохранённые команды, не только текущую страницу. |

GET материала теперь дополнительно возвращает reviewVersion, activeApprovalId, deliveryVersion, deliveryConfig и plannedAt публикаций. Это данные для отображения и CAS, не полномочия клиента. Нельзя угадывать deliveryVersion после перезагрузки. Незнакомые поля входных DTO, организация/actor и клиентское VERIFIED отвергаются.

## Настройка адресата

```json
{
  "expectedVersion": 1,
  "expectedDeliveryVersion": 0,
  "integrationId": "own-account-id",
  "target": { "mode": "FAKE", "recipientKey": "fake:preview-channel", "simulation": "success" }
}
```

expectedVersion здесь — publication.version, expectedDeliveryVersion — deliveryVersion из GET, а не aggregate contentItem.version. Непереданный integrationId сохраняет привязку. Чужой/удалённый аккаунт или несоответствующий provider не принимается. Изменение аккаунта, target/providerSettings отзывает approval и блокирует READY. Редакция/контент/медиа редактируются прежним Content API с его агрегатным CAS.

`target.providerSettings` — необязательный ограниченный scalar JSON snapshot дополнительных native-настроек. Он входит в target и его hash; применяется поверх revision.content.settings, не заменяя саму редакцию. Для канонической WordPress MASTER title берётся из зафиксированной редакции; например, providerSettings `{ "type": "post" }` явно выбирает тип записи. Для Instagram нужно согласовать post_type с форматом. Изменение настроек требует нового approval. Редактор этих настроек и реальный native payload adapter — следующий этап; существующий UI этим этапом не меняется.

## Выбор и согласование

Selection принимает один из вариантов:

```json
{ "kind": "SELECTED", "publicationIds": ["publication-uuid"] }
```

```json
{ "kind": "ALL_CURRENT_CONTENT", "contentItemId": "content-uuid" }
```

Прежний ALL_CURRENT_CASE/caseId сохраняется. SELECTED допускает одно или несколько назначений, в том числе разных материалов своей Organization. Общие owner locks берутся в стабильном порядке. Не более100 активных доставляемых назначений в batch; COMMON и архив не расходуют этот лимит.

Preview возвращает members, observed, excluded с причинами и короткоживущий token. COMMON/архив, неподтверждённый или неготовый аккаунт/формат, неактуальная DERIVED и ненастроенный target не становятся подходящими членами массового согласования. Явный SELECTED с COMMON/архивом/неподтверждённым форматом отвергается. Возврат/отзыв остаются доступны после потери прав аккаунтом. Если подходящих участников нет, действия нет.

Confirm принимает `{ "token": "preview-token", "key": "unique-request-key", "note": "" }`. Сервер заново сверяет состав, версии, аккаунты, настройки, eligibility и bytes. Изменившийся материал/состав/состояние нельзя подтвердить старым просмотром. Actor/Organization/срок привязаны к прежнему механизму token; формат подписи и ключи не менялись. Повтор того же нормализованного запроса возвращает первоначальный результат, даже после последующих изменений. Иной payload с тем же ключом получает409. Revocation не обходится replay.

Одобрение сохраняет точные publication/revision/account/content/media/target. Существующие v1 и непривязанные v2 не переписываются; новые назначения привязаны к Integration в v2. Старые непривязанные материалы и история читаются, однако **новое согласование/отправка требуют конкретного аккаунта и подтверждённого формата**. Канонический draft по-прежнему можно создать без WordPress/каналов.

## Общее и индивидуальное расписание

На 14037 в плане `SCHEDULE` можно задать один дополнительный режим. `deleteAt` задаёт момент удаления тестовой публикации после отправки в том же часовом поясе. `repeat` задаёт интервал, например `{"interval":2,"unit":"week","count":3}` для трёх повторов после первой отправки. Единицы `day`, `week`, `month`, `year`. Вместо `count` можно указать включительную дату окончания `until` в формате `YYYY-MM-DD`. Без обоих полей серия продолжается до отмены или утраты согласования.

Правило входит в подписанное подтверждение. После успешной тестовой отправки исполнитель проверяет полномочия, согласование, редакцию, вложения и получателя перед каждым действием. Повторы привязаны к исходному местному времени. После простоя пропущенные даты пропускаются. Журнал хранит событие `FAKE_SCHEDULED` и единственный результат для каждого действия. Через `POST /dispatch/:id/cancel` с текущей версией команды можно остановить повторы или отменить удаление после отправки. Черновик и история сохраняются.

DISPATCH preview принимает общий schedule и необязательные plans с полными индивидуальными заменами:

```json
{
  "purpose": "DISPATCH",
  "selection": { "kind": "ALL_CURRENT_CONTENT", "contentItemId": "content-uuid" },
  "schedule": { "when": "SCHEDULE", "at": "2027-01-03T15:00:00+03:00", "timeZone": "Europe/Moscow" },
  "plans": [ { "publicationId": "publication-uuid", "when": "NOW", "timeZone": "UTC" } ]
}
```

Индивидуальный план целиком заменяет общий: NOW не наследует дату SCHEDULE. Без schedule прежний полный plans-массив сохраняется; без обоих все подходящие назначения получают NOW/UTC. Неизвестные/повторяющиеся publicationId и неполное покрытие без общего плана отвергаются. Итоговый нормализованный plans-массив входит в подтверждаемый token.

at требует явный UTC offset, совпадающий с IANA-зоной на выбранный момент. Несуществующее время весеннего перехода отвергается; при осеннем повторе часа нужный момент выбирается явным offset. БД хранит UTC instant и IANA zone. Прошедшая дата запрещена и при preview, и при confirm/reschedule/retry. NOW не принимает at. Отсутствие UI-календаря этого этапа не означает принятие произвольного локального строкового времени.

Reschedule меняет команду, не содержимое одобренной редакции; требует отдельного человеческого действия и текущей command.version. plannedAt самой публикации остаётся частью snapshot: его содержательная правка, как и прежде, инвалидирует approval. Отмена/перенос после EXECUTING не обещают остановку внешнего действия. SENT/UNKNOWN/MANUAL_RECORDED не возвращаются в очередь этими API.

## Выполнение и ограничения

Используются прежние BttyDispatchCommand/Attempt и fake worker. Сейчас/позже — одинаковый путь READY → claim → final gate → ограниченный fake call. Команды разных аккаунтов независимы: SENT одного не превращает FAILED_SAFE/UNKNOWN другого в успех. Состав и команды batch сохраняются в ActionEvent; журнал материала показывает реальные отдельные результаты и попытки. Автоматического retry ошибок/UNKNOWN нет. Только FAILED_SAFE допускает явный human retry. Потеря lease или ошибка после возможного эффекта даёт UNKNOWN/RECONCILE_REQUIRED.

Final gate повторно проверяет роли, approval, текущий аккаунт/его состояние/scopes, формат, настройки и immutable bytes. EXECUTING блокирует конфликтующее изменение своего материала, а не все SOCIAL с caseId=null. PostgreSQL-конфликты сериализации/взаимной блокировки возвращаются как409; автоматически повторять транзакцию после внешней границы нельзя. Существующий recovery сохраняет неопределённый итог. Завершение attempt scoped по проекту/материалу/команде/claimToken/STARTED; error path находит собственную попытку, не записывает результат по чужому входному attemptId.

Pure provider DTO/checkValidity/maxLength переиспользуются из закреплённого Postiz. Проверки изображений читают только собственные immutable локальные файлы через отдельный validator facade; SDK/auth/HTTP/Postiz post/comment/finalize не вызываются. Дополнительно сверяются смысл формата и состав медиа, в том числе video/carousel и Instagram post_type. Instagram story остаётся unverified при отсутствии сохранённого account_type. VERIFIED означает совместимость с локальным adapter/metadata, не доказательство живого доступа, разрешения custom post type WordPress, длительности/кодеков видео или успешной реальной публикации. Подготовка полного реального payload и эксплуатация коннекторов требуют дальнейшей отдельной приёмки.

FAKE_API и USER_CONFIRMATION различаются в истории. Native now/schedule, automation/MCP/Temporal и реальные provider mutations сохраняют deny-all. Новое source API пока не развёрнуто на14007. Этап5/UI/composer/calendar и рабочая миграция не начинаются автоматически.
