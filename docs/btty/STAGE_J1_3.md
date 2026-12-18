# J1.3 — редактор статьи A и режим C

Статус: реализовано и локально проверено; ожидает приёмки владельцем. Ветка btty/editorial-core, база a9475a3 (принятый J1.2). Разрешён только J1.3; J1.4–6/F/G не начинаются автоматически.

## Реализация

Основная статья получила редакционную обвязку A: переносимый заголовок, читаемое полотно, toolbar с иконками/стилями блоков, источники объекта, структуру реальных HTML заголовков, материалы по запросу и закреплённые действия. Старые Tiptap extensions, frozen image markers, rich/source/text/Markdown и явное сохранение переиспользуются. Для производных studio оформление не включается.

C — режим этого же дерева, переключается кнопками «Фокус»/«Вернуться к объекту» и query focus=1. Меняются CSS/chrome, а не публикация, состояние или экземпляр редактора. Текст, заголовок, медиа, undo/redo, выделение, dirty, base version и conflict остаются. Переключение не вызывает PATCH, setContent, remount или новой редакции. Сохранение scroll выполняется в пределах размеров нового документа; точная пиксельная позиция после переноса строк не обещается. Shell class снимается при выходе/unmount. Режим C не использует Fullscreen API.

История/сравнение/restore и безопасный предпросмотр открываются в существующем Dialog поверх статьи. Escape сначала уступает диалогу, ссылке, select и IME; Ctrl/Cmd+S внутри редактора использует тот же save guard. При409 локальный draft остаётся в обоих режимах, повторное сохранение блокируется до явного принятия актуальной серверной редакции. Конфликт восстановления тоже сохраняет локальный draft. История не уничтожается.

Во время сохранения history/preview и изменение выбранных медиа блокируются. При409 восстановления диалог закрывается, чтобы конфликт и локальный draft оставались видимыми.

Номер редакции берётся из immutable revision.number; для CAS остаётся publication.version. Это разные величины после редакционных действий. Несохранённые правки не выдаются за уже согласованный текст. «Сохранить и синхронизировать» disabled с объяснением отсутствия агента. Approval/dispatch отсутствуют среди действий редактора.

Изменены собственные master/article-editor/workbench/icons; добавлены editor-layout.tsx/css, focus-mode.ts, master.spec.tsx и оператор j1-article-http.py. Backend, схема/миграции, API, зависимости/lockfile, оригинальные Postiz-компоненты и Temporal не меняются. ADR-035 и UPSTREAM_TOUCHPOINTS.md описывают границу.

## Фактические проверки

- Целевые frontend suites:21 PASS (master8/article-editor5/case-pages8). Отдельно добавлена проверка правильного revision label при отличающемся publication CAS version:1 PASS. После визуальной проверки добавлены2 теста обновления outline при source/restore и защиты media/keyboard при busy;3 затронутых теста (включая409 restore) прошли. Итого24 уникальных теста; один уточнённый A↔C сценарий с корректным ответом mock API также повторён отдельно и прошёл. Остальные успешные независимые suites J1.2 переиспользуются.
- Реальный Tiptap в component tests: A↔C сохраняет editor identity/selection/title/media/undo, без setContent/запросов; initial focus URL/cleanup, Escape/IME/dialog/link ordering,409 с explicit server acceptance, CAS restore и stale restore, reader/source fallback, Ctrl+S/current callback. Прежние rich/long Cyrillic roundtrip, unknown HTML и safe preview tests прошли.
- Первая production frontend сборка/typecheck/prerender прошла:Next310,1с, exit0. Browser выявил устаревшую структуру после programmatic setContent с emitUpdate:false; обработчик изменён на docChanged transaction. Дополнительно history/preview/media controls блокируются при busy, а409 restore закрывает историю для видимого сравнения. После этих исправлений выполнена необходимая повторная компиляция/typecheck (Next117,5с); неизменённые независимые suites/API заново не запускаются.
- Article HTTP18/18: rich/long Cyrillic, исходная структура, производная от точной редакции, stale после save без перезаписи производной,409/CAS, reader/tenant/CSRF, append-only restore/history/provenance, отсутствие dispatch-команд. Только новый demo объект.
- Security14/14 + public native canaries2/2: session/role/tenant/CSRF, unchanged accepted case, native now/schedule403 BTTY_PUBLISHING_DISABLED.
- Браузер: новый demo объект без канала, reuse Postiz PNG как protected asset, source→rich, inline frozen image, save, A↔C dirty/media, undo/redo после режима, Ctrl/Cmd+S, history/diff и реальный append-only restore2→4. На окончательном image source outline проверен заново без записи в БД.16 комбинаций A/C × light/dark ×390/768/1024/1440px: overflow0, один editor и одно frozen image, одинаковый текст;462-символьный title не обрезается. Dialog Escape оставляет C активным.
- Runtime:83 source/control hashes совпали; private paths исключены, OPENAI_API_KEY отсутствует.
- Persistence:729 прежних строк17 BTTY/native Post/Media/Integration таблиц совпали с восстановленной копией; сохранены SHA всех17 прежних файлов. Добавлены21 строка только для двух новых demo объектов/редакций/одной производной и protected media refs. Новые demo master/history также сохранены после final restart.
-7 healthy, OOMKilled=false; приложение14007 на `editorial-j1-3`. Public now/schedule canaries на окончательном image также403, без внешнего вызова.

## Данные и ресурсы

Перед разрешёнными демонстрационными writes создана свежая резервная копия и проверено восстановление на отдельной БД/томах:105 таблиц,17 public/private файлов, fingerprints/SHA совпали, schema drift0. Рабочая БД не перезаписывалась копией. Ключи/логи/копии остаются в исключённых .local/.secrets.

Frontend production сборки используют принятый image editorial-j1-2, закреплённые зависимости, --network none и прежний backend/orchestrator. Отдельный tsc или повтор полного A–E не нужен: Next проверяет типы, серверные источники/контракты не менялись. Docker4CPU/6GiB и40/25/60GiB сохраняются; оценка дополнительного расхода3GiB. Backup47,87→46,86GiB, minimum44,86; первая сборка47,85→46,29GiB, minimum45,46. Финальная сборка45,91→44,19GiB, minimum44,19. Pressure normal. Очисток/подключений/production изменений нет. Off-Mac encrypted backup/restore и clean install после доступности Docker Hub остаются обязательствами до production.

## Визуальные артефакты и границы

10 JPEG в `outputs/stage-j1-3` задачи Codex (вне Git):8 итоговых A/C desktop1440/mobile390 light/dark, история/diff и preview. Есть SCREENSHOTS.md и JSON proofs. Ваши ранее открытые карточки не редактировались: использована отдельная тестовая вкладка. Тема возвращена в тёмную, viewport override снят.

В консоли две ошибки прежнего upstream CopilotKit runtime info (до/после перестроения); других console errors в захваченном наборе не наблюдалось. Этот известный пункт J1.6 не маскируется отключением общих providers или подключением ИИ.

Структура ограничена первыми50 HTML заголовками; сложная разметка сохраняется в source fallback. Reader/cross-org/CAS проверены API и компонентными тестами; полный двухаккаунтный browser conflict сценарий не заявляется. Физическая мобильная клавиатура, zoom200% и полная редакционная приёмка остаются J1.6. Неизменные серверные A–E proofs и остальные frontend suites J1.2 переиспользованы; сегодняшние целевые проверки не являются повтором полной матрицы. Вторая сборка потребовалась для конкретных browser fixes, отдельного tsc/backend/orchestrator rebuild не было.

## Самостоятельная приёмка

1. Открыть демонстрационный объект на http://127.0.0.1:14007/btty/cases, затем основную статью.
2. Изменить заголовок/текст, включить «Фокус», вернуться. Правки и undo должны сохраниться без новой редакции.
3. Проверить toolbar, структуру и материалы; открыть предпросмотр и историю, закрыть Escape, оставаясь в C.
4. Сохранить статью явно. Проверить новую редакцию и устаревание производных. Восстановление предыдущего текста добавляет редакцию.
5. Проверить обе темы и телефон. Реальный ИИ/WordPress/соцсети не подключать.

После отчёта остановка до разрешения J1.4. Merge в btty/main не выполняется.
