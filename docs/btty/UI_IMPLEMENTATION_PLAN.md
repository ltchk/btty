# План реализации выбранного интерфейса A + C

Актуализация после J1.3: типографика, палитра, размеры и UI SVG переносятся из реального PostMyPost по прямому указанию владельца — [визуальная корректировка](POSTMYPOST_VISUAL_MATCH.md). Прежняя самостоятельная шкала J0 больше не является визуальной целью; модели/API/порядок этапов сохраняются.

**Решение владельца:** A «Редакционный стол» — основной интерфейс; C «Фокус» — дополнительный режим статьи. B исключён. План утверждён; J1.1–J1.5 приняты. J1.6 локально проверен с ограничениями — [STAGE_J1_6.md](STAGE_J1_6.md); требуется решение владельца. Никакого автоматического перехода к F/G/интеграциям.

База: ветка `btty/editorial-core`, commit `50bdb66`, функциональность A–E и Postiz v2.26.4. Визуальная основа: `design/j0`, [исследование](../../design/j0/RESEARCH.md), [токены](../../design/j0/DESIGN_SYSTEM.md). Прототип определяет компоновку; его демонстрационные данные, обработчики действий и `contenteditable` в приложение не переносятся.

## 1. Объём и архитектура

Следующий этап условно называется **J1**, состоит из J1.1–J1.6. Это переработка интерфейса поверх существующих API, без изменения моделей/миграций Prisma, backend, PostgreSQL, Temporal, правил согласования/отправки и зависимостей. Если выяснится, что необходим новый API или изменение контракта, сначала оформить конкретный пробел и отдельное расширение плана; не компенсировать отсутствие серверной проверки клиентской логикой.

Сохраняются одна Master Article на объект, независимость материалов от каналов, богатое содержимое, append-only история и восстановление, immutable media, защищённые ручные правки и импорт, freshness отдельно от approval и delivery, CAS/idempotency и точные server review snapshots. Реальные провайдеры остаются закрыты. Save and Sync недоступна с понятной подписью до реализации агента. ИИ/OpenAI, Make/Drive/WordPress/social connectors, production/DNS, F/G и merge в `btty/main` в J1 не входят.

### Оболочка приложения

Сейчас `btty/layout.tsx` подключает `BttyShell` из `ui.tsx`, но выше него `(site)/layout.tsx` использует `new-layout/layout.component.tsx`. Последний одновременно рисует штатную навигацию и предоставляет контексты/общие overlays. Простое скрытие внешнего DOM через CSS или удаление layout нарушит поведение Postiz.

План: небольшое условное разделение **только представления** в `new-layout/layout.component.tsx` по точному префиксу `/btty` (сам путь либо `/btty/…`). Сохранить общую загрузку пользователя, `ContextWrapper`, Mantine/CopilotKit providers, проверки billing/доступа, impersonation, общие upload/media/dialog/notification overlays и контекст часового пояса. Не менять auth/proxy и не создавать второй механизм сессии. Для `/btty` не рисовать штатный chrome; вместо него внутренний `BttyShell` рисует единственную оболочку A. Для остальных маршрутов оставить штатный chrome. Отдельно проверить hooks order и прямое открытие вложенного URL.

В `BttyShell` остаётся один `BttyProvider`. Переключение рабочих пространств использует существующий `OrganizationSelector` и механизм смены организации; данные, формы, подписанные review views и медиа предыдущей организации сбрасываются. Несохранённая правка требует подтверждения до переключения. Новая оболочка не должна ослабить общие ограничения доступа или скрыть важное уведомление impersonation.

### Область оформления

Собственные CSS variables и системный font stack ограничены `.btty`; глобальные `global.scss`, body font/default theme и оформление штатных разделов не переписываются. Светлая тема — основной дизайн-эталон, выбор существующего пользователя не сбрасывается: переиспользуются cookie `mode`, текущий `ModeComponent` и body light/dark. Портальные overlays получают scoped class/tokens через существующий механизм портала, без новых глобальных селекторов.

Новые UI-компоненты: `shell.tsx`, `navigation.tsx`, `icons.tsx`, `editor-layout.tsx`, `focus-mode.tsx`, `settings.tsx` в `apps/frontend/src/components/btty/`. Новые файлы — план, а не уже существующие компоненты. Базовые `Action`, `Panel`, `Status`, `Field`, `Dialog` адаптируются через `ui.tsx`, `dialog.tsx`, `btty.css`; бизнес-значения статусов не переопределяются визуальной темой. Новые пакеты не планируются; UI-иконки единые, brand assets площадок проверяются отдельно, закрытый sprite PostMyPost не используется.

## 2. Экраны и файлы

Ниже `components/btty/` означает `apps/frontend/src/components/btty/`, `btty routes` — `apps/frontend/src/app/(app)/(site)/btty/`.

| Экран/задача | Изменяемые файлы | Итоговое поведение |
| --- | --- | --- |
| Оболочка A | `components/new-layout/layout.component.tsx`, `components/btty/ui.tsx`, новые `shell.tsx`, `navigation.tsx`, `icons.tsx`, существующий `btty/layout.tsx` | Одна sidebar, компактный header, breadcrumbs, выбор пространства, тема, доступ к исходным функциям Postiz. Mobile drawer + нижняя навигация. |
| Обзор и каталог | `catalog.tsx`, `catalog.spec.tsx`, routes `page.tsx`, `cases/page.tsx` | Реальные счётчики/последние объекты, поиск/фильтр/сортировка/пагинация; desktop таблица и mobile карточки. Тестовые и ручные публикации считаются отдельно. |
| Карточка объекта A | `workbench.tsx`, route `cases/[id]/page.tsx` | Сведения/дата/адрес, главный переход к статье, компактная сводка производных, материалы. Исходники и редактирование сведений — отдельная область/диалог; история сохраняется. |
| Статья A + C | `master.tsx`, `article-editor.tsx`, `article-editor.spec.tsx`, новые `editor-layout.tsx`, `focus-mode.tsx`, `unsaved.ts` | Тот же Tiptap и состояние draft; toolbar с иконками, переносимый заголовок, media rail, закреплённые действия, history/diff/preview/conflict. |
| Производные | `publications.tsx`, `history.tsx`, `content.tsx` | Компактные карточки площадок/форматов, три группы статусов, просмотр/ручная правка по действию, provenance/incoming/история/restore и ручная no-change проверка. |
| Медиа | `media.tsx`, `media.spec.tsx`, новая route `media/page.tsx` | Плитки/просмотр фото и видео, загрузка существующим Postiz upload, общие immutable refs, порядок/обложка/связи/версии/скачивание; серверный запрет удаления используемого файла. |
| Согласование и отправка | `review.tsx`, `review.spec.tsx`, `delivery.tsx`, `time.ts`, `dialog.tsx` | Список и preview, точные редакции перед bulk confirm, самостоятельные команды fake/manual, расписание/отмена/журнал/UNKNOWN. |
| Календарь | `calendar.tsx`, route `calendar/page.tsx` | Данные command schedule Бэтти; на mobile повестка. Родной календарь Postiz доступен отдельно, без подставных Posts/Integrations. |
| Каналы и настройки | `calendar.tsx` (текущий `Channels`), route `channels/page.tsx`, новые `settings.tsx`, `settings/page.tsx` | Реальный статус доступных каналов и объяснение блокировки; оформление/ссылки на действующие настройки. Никаких новых OAuth подключений или полей, обещающих ещё не реализованную настройку. |

Основные адреса сохраняются: `/btty`, `/btty/cases`, `/btty/cases/:id`, `/btty/review`, `/btty/calendar`, `/btty/channels`. Добавляются `/btty/media` и `/btty/settings`. Для вкладок объекта использовать разрешённые query values, например `?tab=article`, `?tab=publications`, `?tab=media`; существующая ссылка без query остаётся рабочей. `focus=1` — состояние представления статьи, не отдельная сущность/редакция. Native `/launches`, `/media`, `/settings` доступны по прямым ссылкам и дополнительному меню; штатные функции/маршруты не удаляются.

Для `/btty/media` существующий API даёт медиа **конкретного объекта**, поэтому J1 показывает выбор объекта и его общую медиатеку. Не загружать все объекты и все файлы в браузер ради псевдоглобального поиска. Вся штатная медиатека Postiz доступна через `/media`. Глобальный поиск по immutable media всех объектов потребует отдельного read projection и не добавляется скрытно.

## 3. Режим C без риска для статьи

Режим включается кнопкой «Фокус» внутри редактора и выключается явным действием «Вернуться к объекту». Это CSS/layout режим того же смонтированного `MasterForm`/`ArticleEditor`, а не второй editor и не перенос в отдельный modal portal. State и hooks находятся выше переключаемого chrome; `key` не зависит от режима. При входе/выходе сохраняются текст, заголовок, media selection, undo/redo, dirty state, текущая базовая version и, насколько позволяет редактор, selection/scroll. Переключение не отправляет PATCH, не создаёт редакцию, не выполняет `setContent` и не сбрасывает конфликт.

В C скрываются sidebar/правая сводка, остаются статья, структура, материалы по запросу и закреплённое сохранение. Нет browser Fullscreen API и его дополнительных разрешений. Escape сначала закрывает активный диалог, затем может выходить из C; выход не должен перехватывать действия редактора/IME. На mobile сохраняются безопасные области и доступ к возврату; экранная клавиатура не перекрывает поле или основные действия.

Tiptap schema/extensions, `visualSafe`, source fallback, sanitizer и immutable inline image markers сохраняются. Сложный HTML не нормализуется ради нового вида. Autosave не добавляется: содержательные сохранения и append-only restore остаются явными. Конфликт409 сохраняет локальный draft и показывает текущую серверную редакцию; автоматического overwrite/merge нет. Save and Sync не имитирует агента.

## 4. Существующие API и защита

Все запросы используют текущий `components/btty/api.tsx`: session/role, cookies, CSRF, timeout, обработку401/403/404/409 и блокировку повторного действия. Не создавать альтернативный fetch wrapper. Серверный namespace — `/btty/v1` (существующий backend base).

| Функция | Существующий контракт, который сохраняется |
| --- | --- |
| Сводка/каталог/карточка | `GET /workspace`, `/catalog/cases`, `/catalog/publications`, `/cases/:id/workbench`; поиск и страницы на сервере. |
| Изменение карточки | `PATCH /cases/:id`, history/restore; обязательная `expectedVersion`. |
| Каноническая статья | `GET/PATCH /cases/:id/master`, `/master/history`, `/master/restore`; `expectedVersion`, revision/media refs. |
| Производные | `/cases/:caseId/publications/:id`, history/restore; `expectedVersion`, provenance и ручные изменения. |
| Актуальность | Существующий human no-change flow sync-jobs; expected publication/master versions. Это не ИИ и не согласование. |
| Медиа | `/cases/:caseId/assets`, `/cases/:caseId/asset-usage`, `/cases/:caseId/asset-versions/:id/download` и native upload; scoped bytes и checksum остаются server authority. |
| Получатель/согласование | `PATCH …/target`, `POST /review/preview`, `/review/confirm`, `/publications/:id/review-history`; signed exact view, frozen revision/content/media/platform/recipient/settings. |
| Отправка | `POST /dispatch/confirm`, `/dispatch/:id/cancel`, `/reschedule`, допустимый server-controlled `/retry`, journal GET; view token, прежний receipt/idempotency key при неоднозначном HTTP ответе. |
| Календарь | `GET /calendar`; UTC/IANA timezone правила остаются серверными, существующие frontend helpers переиспользуются. |

Принципы, проверяемые при приёмке:

- Approval не запускает dispatch. Bulk confirm относится к показанному набору редакций, при изменении набора/версии — новый preview и повторное решение человека.
- Изменение content/media/target/settings инвалидирует approval по существующим правилам. Изменение master блокирует stale derivatives. Подтверждённый no-change может сохранить approval только на неизменный snapshot.
- Клиент может скрыть недоступное действие, но права, tenant isolation, CAS, freshness, cancel/claim и final gate проверяет сервер.
- После начала внешней попытки интерфейс честно показывает, что отмена не гарантируется. Для UNKNOWN нет кнопки слепого повторения. Fake результат всегда называется тестовым, ручной — подтверждением пользователя.
- AI/import не получают approve/dispatch capabilities. Native API/worker/repeats/plugs/comments/autoreplies не получают новых разрешений.

## 5. Последовательность и точки сдачи

| Подэтап | Работа и зависимости | Приёмка и отдельный коммит |
| --- | --- | --- |
| J1.1 — shell/tokens | Один chrome A, scoped theme/font, nav, mobile drawer, native links. Основа для остальных. | Сессия/права/смена организации не нарушены; штатные routes работают; один nav; light/dark. |
| J1.2 — обзор/объекты | Каталог и карточка A на существующих projections; свойства/исходники/history. После J1.1. | Реальные данные, поиск/пагинация/empty/error; создание и редактирование с409/изоляцией. |
| J1.3 — статья/фокус | Новая обвязка существующего Tiptap + единое draft state A/C. После shell/карточки. | Roundtrip rich/long HTML, dirty/undo/selection A↔C, preview/diff/restore, конфликт без потери текста, stale после save. |
| J1.4 — производные/медиа | Компактные публикации, общий gallery/lightbox, upload/reuse/order/versions/refs. После J1.2–3. | Нет обязательного канала; несколько форматов, ручные правки/incoming/history; защищённые медиа и старые редакции сохранены. |
| J1.5 — review/calendar/delivery | Перекомпоновка существующих workflows; каналы/настройки. После устойчивых snapshot/media views. | Exact bulk preview/confirm, независимые состояния, отдельные fake/manual команды, timezone/cancel/journal/UNKNOWN. |
| J1.6 — итоговая приёмка | Ресурсный preflight, одна итоговая штатная сборка/проверки, локальный запуск, реальные screenshots, docs/scan. | Полный перечень ниже; приложение14007, отчёт и остановка. F/G/merge не начинаются. |

После каждого подэтапа — только относящиеся проверки и логически завершённый commit. Успешные независимые результаты повторно не прогонять без изменения/сбоя. Не использовать всеобъемлющий `stage-e-postbuild.py` как автоматический шаг после каждой CSS правки.

## 6. План проверки и сохранности

**Итог J1.6:** перечень ниже — критерии, а не утверждение, что каждый пункт выполнен. Реальные действия и пробелы приведены в STAGE_J1_6.md. По прямому ресурсному разрешению новая сборка запрещена: успешные34 tests/build J1.5 переиспользованы на неизменном коде с94 runtime hashes. Fresh backup/restore и demo writes проверены. Upload automation,200% zoom/physical keyboard/cross-browser и touch44 имеют явные ограничения.

**При реализации:** расширять существующие `catalog.spec.tsx`, `article-editor.spec.tsx`, `media.spec.tsx`, `review.spec.tsx`; добавить содержательные проверки shell/focus/unsaved. Использовать `jest.config.btty-frontend.cjs`. Особо проверить A↔C без remount/лишнего save, актуальные callbacks, конфликт при получении нового server head и смену организации. Не писать проверки, которые только повторяют CSS классы.

| Область | Обязательная проверка до сдачи J1 |
| --- | --- |
| Карточки/статья/история | Existing data читаются; содержательное save создаёт revision; restore создаёт новую; длинные русские тексты, заголовки/абзацы/списки/links/images/formatting сохраняются; неизвестный HTML остаётся source. |
| Конфликты | Два окна меняют один материал; старый PATCH/restore/review не затирает новую версию; draft переживает409, error, A↔C. Уход со страницы/смена org с dirty требует явного решения. |
| Медиа | Upload failure/retry, reuse без копирования, cover/order/checksum refs, download/read cross-org запрещены, используемый файл не удаляется, старые версии доступны. |
| Согласование/отправка | Нет approval/команды/актуальности/прав → отказ; точный bulk set конфликтует при изменении; revoke/edit/master change блокируют; no-change правила; cancel vs start, concurrent/duplicate commands, UNKNOWN без blind retry. Только fake/manual. |
| Общая защита A | Сохранённые unit/compiled safety и gate/canary + native negative API checks; прямые Postiz API и фоновые пути не обходят deny-all. Не ослаблять guard ради успешного UI теста. |
| Postiz regression | Вход/сессия/org selector, native drafts/editor, `/launches`, `/media`, настройки/каналы, общие modal/upload overlays и прямой переход между native и BTTY routes. Real publishing не нужен. |
| Визуальная/доступность | A + C, light/dark,390/768/1024/1440px; длинные строки,200% zoom, keyboard/focus/dialog trap, touch≥44px, mobile keyboard/safe area, reduced motion; нет горизонтальной прокрутки основных экранов. |

Переиспользовать принятые B–E сценарии и fixtures, включая `libraries/btty/test/compiled-*.test.cjs`, `publishing.policy.spec.ts`, `infra/local/stage-e-http.py`, `stage-a-http.py`, `stage-d-gate.py`, `stage-d-canary.py` и native smoke. Финальный security/API проход выполняется один раз на итоговой сборке; если меняется общая защита/контекст доступа, проверить всю затронутую матрицу обходов. Изолированная тестовая БД в существующем PostgreSQL-контуре предпочтительна для write-сценариев; второй полный стек одновременно не поднимать. Перед разрешёнными тестовыми изменениями рабочей БД — свежая проверенная копия и проверка восстановления; accepted cases/history/media не переписывать.

Текущие модели и миграции не меняются, следовательно переход `db push`, migration или clean install не нужен. Финальная сборка — один штатный pipeline с переиспользованием существующих dependencies/cache; frontend собирается обязательно, backend/orchestrator не пересобираются отдельными повторными командами без причины. Если действующий image pipeline собирает все три, выполнить его один раз. После запуска проверить runtime version, read-only сохранность принятого набора данных,7 сервисов и доступность14007. Перезапуск — только необходимый для запуска сборки, не серия повторных restart/restore.

Ресурсы: Docker4CPU/6GiB,40GiB normal/25 emergency/60 cold-large. Перед сборкой оценить пик по текущему диску и прежним замерам; включить размер image/cache/test DB/backup. Наличие около44,6GiB в J0 не является готовым разрешением на любой пик J1. При недостаточном запасе — отдельное исключение до тяжёлой операции. Ничего автоматически не удалять. Off-Mac backup/restore и clean dependency install после восстановления Docker Hub остаются отдельными обязательствами до production.

## 7. Риски, откат и документация

| Риск | Решение |
| --- | --- |
| Двойной chrome или потеря upstream providers | Узкая условная ветвь presentation, общие providers/overlays и native paths неизменны; отдельный regression в J1.1. |
| Перемонтирование статьи/потеря draft | Один editor tree/state, режим через layout; тест A↔C, undo, конфликтов и unsaved guard. |
| CSS/portal/theme leaks | Scoped root/tokens, адаптация portal class; cookie mode совместима, body/global font не заменять. |
| Потеря rich content или media refs | Сохранить Tiptap/sanitizers/source fallback и server media contracts; roundtrip на существующих fixtures. |
| Красивый preview выдаётся за реальный post | Только реальные scoped revision/media DTO; fake/manual явно обозначены, нет promise точного social/WordPress rendering без подключения. |
| Новое представление упрощает защиту | Не менять signed view/receipt/CAS/CSRF; сервер authority, негативные тесты и bypass matrix сохраняются. |

Ветка остаётся `btty/editorial-core`. До J1 зафиксировать принятый commit; не делать параллельный второй frontend или копию бизнес-логики. Откат — возврат версии frontend/image к принятому артефакту, без отката/удаления данных, approvals или истории. После новых пользовательских действий откат интерфейса не должен означать восстановление старого DB dump.

После подэтапов обновлять `PROJECT_STATUS.md`, `BACKLOG.md`; архитектурные изменения отражать в `DECISIONS.md` и `UPSTREAM_TOUCHPOINTS.md`. Основная новая upstream точка — presentation branch `new-layout/layout.component.tsx`; её явно учитывать при обновлении Postiz. Перед сохранением/отправкой коммитов проверить секреты в соответствующем объёме. Merge не выполнять.

Итоговая сдача J1: working UI на14007 с реальными API/данными, полный список сохранённых функций, результаты необходимых tests, screenshots A/C desktop/mobile light/dark и короткая инструкция приёмки. J1.1–J1.5 приняты; J1.6 завершает разрешённый локальный цикл с ограничениями STAGE_J1_6.md. Следующие работы требуют отдельного подтверждения.
