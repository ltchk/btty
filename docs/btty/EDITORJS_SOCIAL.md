# Editor.js в SOCIAL Beta на 14007

## Действующая интеграция

На главной и в «Контенте» основная кнопка «Создать» и пункт «Пост» открывают `/btty/content/new?format=post`. Меню также предлагает «История» и «Reels/Shorts/Clips». Аккаунты выбираются в редакторе. WordPress выбирается вручную. Существующий SOCIAL открывается через `/btty/content/:id`. В `content-editor.tsx` каждая версия получает собственный SocialVersionEditor. Оболочка Postiz передаёт `textEditor` в `social-block-editor.tsx`. Editor.js 2.31.7 загружается на клиенте. `editorjs-content.ts` переводит канонический HTML в блоки и обратно. `editorjs-tools.ts`, `editorjs-paste.ts` и `editorjs-history.ts` обслуживают инструменты, вставку и отмену. Сохранённые ARTICLE открываются через кейс в Tiptap. [Текущий этап](SESSION_HANDOFF.md#каналы-на-14007).

- Базовые блоки — абзац, заголовок, маркированный и нумерованный списки, цитата с подписью, блок кода. Внутри текста доступны жирный, курсив, подчёркивание, зачёркивание, ссылка, спойлер и код. Вставка `article_html` проходит очистку. Story скрывает текст, сохраняя исходные данные.
- При выборе WordPress в текущем Post доступны заголовок статьи, H1–H3, таблица, галерея фото и видео, подписи, файл PDF или ссылка, разделитель и спойлер. Старые чек-листы читаются, создание нового отключено. Произвольные блоки плагинов и универсальное преобразование встраиваемых объектов требуют разработки.
- В демо-профиле WordPress доступны «Запись» и «Страница», по умолчанию «Запись» и «Черновик». У рубрик есть поиск, множественный выбор и основная из выбранных. Адрес геокодера, локация, заголовок и метаописание Yoast относятся к профилю сайта. Каталог подключённого сайта и метки пока не загружаются. Геопозиция поста с картой — отдельное поле.
- `social-versions.ts` восстанавливает группы. Копирование текста, медиа и дополнительных полей создаёт новую версию без получателей. Перенос канала сохраняет настройки адресата. `bttyPostVersions` задаёт порядок, `bttyEditorFields` хранит дополнительные данные. Дата черновика общая. [Договор API](CONTENT_API.md).
- В `wordpress-article.ts` `wordpressArticleHtml` сохраняет расширенное представление, `socialArticleHtml` преобразует таблицы в текст с обозначениями и передаёт медиа как вложения. Данные статьи сохраняются отдельно для восстановления. Ревизии используют HTML и структурированные настройки. Сырые JSON-блоки Editor.js в БД не записываются.
- Проверены [версии и перенос каналов](SESSION_HANDOFF.md#версии-поста-на-14007), [карта](SESSION_HANDOFF.md#геопозиция-на-14007) и [мобильная панель](SESSION_HANDOFF.md#мобильный-редактор-на-14007). [Аудит](PROJECT_AUDIT.md) содержит границы приёмки.

## История разработки

Далее приведены исторические протоколы прежнего предпросмотра 14037, включая детали поведения [списков](#выход-из-списка-по-enter), [цитат](#цитаты-в-editorjs), [вставки](#вставка-статьи) и [статьи WordPress](#статья-wordpress-в-social).

## Интеграция

Root dependency @editorjs/editorjs2.31.7/Apache-2.0 закреплена exact в package.json/pnpm-lock.yaml вместе с integrity-записями его6 новых package entries. Добавление выполнено в существующем retained preview pnpm10.6.1/Node22.23.4, ignore-scripts, без новых образов/clean install/очистки. Менеджер пакетов перепривязал часть существующего окружения (+99/-281); generated lock также переписал unrelated peer hashes/deprecation metadata. В Git оставлены только manifest+Editor.js graph, все прежние versions/peer snapshots/metadata восстановлены. Проверка pnpm install --lockfile-only --offline --frozen-lockfile --ignore-scripts PASS. Node/pnpm глобально не менялись.

SOCIAL Native Editor получил opt-in textEditor/commands slot: Tiptap не монтируется в SOCIAL, но остаётся default для ARTICLE/native consumers. Native media library/Uppy/limits/progress/reordering/emoji/preferences сохранены; inline formatting и блоки принадлежат Editor.js. Dynamic import только в client effect, read-only API, cleanup instance/listeners/selection и stale-callback guards. При ошибке загрузки исходный текст не затирается.

Для обычных текстовых блоков Editor.js JSON не добавляется в DB/schema/snapshot. Для статьи WordPress сохраняются отдельные данные блоков в настройках черновика. HTML↔blocks adapter поддерживает абзацы, заголовки, списки/start, цитату, код, ссылку, bold/italic/underline/strike/inline-code и tg-spoiler/legacy span. В UI добавление/перестановка/конверсия блоков выполняется Editor.js; перед сохранением блоки возвращаются в прежний body/format=html и проходят прежний protected Content API. Общие/индивидуальные account versions, настройки, media hashes, review и история прежние. Работа без аккаунтов и clone при добавлении аккаунта прежние.

DOMPurify allowlist применяется до вставки paste/import и при export, разрешены только текстовые теги/атрибуты; img/iframe/script/events/опасные URI не вставляются и не загружаются. Несетевые attrs start/data-btty-spoiler/target/rel выделены в ADD_URI_SAFE_ATTR; href остаётся под URL policy. В обычном посте медиа идут через native onDrop/Uppy. В статье WordPress изображения и видео привязываются к сохранённым версиям файлов. Link metadata по-прежнему только через прежний защищённый SSRF/cache API.

Input публикуется синхронно, before-action flush снимает последнее DOM-состояние до account/tab/action events. save дополнительно использует immediate body snapshot активного clientId, чтобы быстрая keyboard/screen-reader активация не сохранила старую React closure. Новая версия/аккаунт не может получить запоздалый результат старого экземпляра. Native emoji command сохраняет/возвращает selection и вставляет только text node.

## Проверки и ресурсы

Dependency monitor editorjs-dependency exit0: entry44,77/end41,12GiB. Первоначальная оценка установки0,3GiB/задачи2GiB была превышена перепривязкой monorepo dependencies; это сообщено владельцу. Последующие normal preflight перед build обязательны, без разового исключения ниже40. Никаких очисток/install повторно или новых downloads после успешного install не выполнять.

DOM checks: 26 различных проверок PASS в четырёх целевых suites: 16 прежних SOCIAL; 6 HTML↔blocks (старое форматирование, пустые абзацы, XSS, inline grouping, signed list start, link target/rel); 3 lifecycle/readonly/native file-paste/emoji; 1 с реальным Editor.js Core — saver, readonly roundtrip и вставка блока. Последний провал Core был ошибкой теста: save() в readonly штатно запрещён; тест исправлен на отказ save и сохранность DOM, затем повторный save после выхода из readonly. Adapter-тест обнаружил потерю start/spoiler/target/rel в DOMPurify из-за строгой URI policy для несетевых attrs; исправлено точечным ADD_URI_SAFE_ATTR без ослабления href. Широкие API/server suites не повторялись; схема, права, транзакции review/schedule и transport не менялись.

Первая production frontend compile/TypeScript/prerender/export PASS; monitor editorjs-social-preview exit0. Рабочие семь контейнеров восстановлены с прежними ID/images, migrationOrDeployment=false. В собственной вкладке14037 создан isolated draft fbff971a-d0d0-466f-846c-0ad1330af48f через protected UI: Telegram spoiler+bold+link, quote, numbered list, одна существующая тестовая фотография; VK независимый текст/без фото; shared pin. Первое сохранение PASS. Пользовательские unsaved drafts/reference не reload/save.

## Итоговая проверка сохранения

Финальная production frontend compile/TypeScript/prerender/export PASS. Две сборки в рамках задачи: первый прототип выявил ошибки whitelist/readonly, повторная incremental build включила исправления и доступные русские названия инструментов. Frozen lock offline check после добавления всех6 snapshots PASS; новых установок и скачиваний при завершении нет.

Браузерная проверка выявила ещё одну причину потери спойлера: общий canonicalArticle server sanitizer удалял tg-spoiler/data-btty-spoiler из SOCIAL revision. Сохранение raw overrides не было использовано как обход. Добавлен canonicalSocial: тот же безопасный HTML boundary с двумя точечными SOCIAL-only разрешениями, чтобы spoiler был частью immutable revision и approval hash. Default ARTICLE allowlist/вызывающий canonicalArticle не изменены. 2 новых теста проверяют обе spoiler forms, idempotent roundtrip, отличие hash и удаление active markup; ARTICLE по-прежнему удаляет эти social-only теги. Native Node/server sanitizer отдельно PASS. Проверка типов libraries/btty/tsconfig.stage3.json PASS. Обычный Jest node-env сначала не смог загрузить ESM-зависимость jsdom; тот же test suite выполнен через существующий DOM harness с env=jsdom, а реальный Node/server путь проверен отдельно без mock sanitizer.

Итого28 различных целевых unit/DOM tests в5 suites PASS, две production frontend build/types PASS и targeted backend types PASS. Исправление canonicalSocial подхвачено только retained source overlay API14037 с перезапуском того же preview container; нового backend image/рабочего deployment/миграции нет. Это обязательное исправление сохранения форматирования, а не новый provider/обход approval.

На финальном UI выполнены два полных цикла «правка → В черновик → reload → переключение версии» на том же собственном материале. Telegram сохранил bold/link/spoiler, quote с новой фразой, ol/2li и1 photo; VK сохранил отдельный исходный текст/quote/list и0 media. Shared pin сохранился. Семь inline tools и link input имеют русские accessible names. Light/dark проверены; при390px и1675px horizontal overflow0. Тёмная тема и исходный viewport возвращены, preview оставлен открытым. Скриншоты и DOM proofs приватно: .local/reports/editorjs-social/{editorjs-dark.jpg,editorjs-light.jpg,editorjs-mobile.jpg,acceptance.json}.

Ограничения проверки: новая передача файла через браузер/физическая мобильная клавиатура/cross-browser в этой задаче не проверялись. Native Uppy/media reorder/limits/ошибки сохранены; file paste callback покрыт узким тестом. Реальные отправки, согласование и планирование новых тестовых публикаций не выполнялись. Прежняя CopilotKit runtime_info404 не исправлялась и не считается работой подключённого ИИ.

## Завершение ресурсов

Владелец отдельно разрешил ещё1,5GiB на завершение ниже40GiB, emergency25GiB. Приватный wrapper менял entry floor только в памяти и ограничивал абсолютный дополнительный расход от начала финальной фазы; stock monitor и постоянные40/25/60 не менялись. Финальная сборка: start39,83/min39,72/end40,71GiB, pressure1–2. Перезапуск только preview API: start/min/end41,71GiB, pressure1. Последний замер40,70GiB. Разрешённый бюджет не превышен; новых images/install/downloads/очистки нет; Docker4CPU/6GiB прежний. Оба monitor exit0, фоновых resource watchdog не оставлено.

Во время frontend build штатный preview helper временно останавливал рабочие сервисы ради общего лимита RAM, затем вернул те же7 ID/images/volumes. Финально все7 healthy; working-unchanged.json: sameIdsAndImages=true, migrationOrDeployment=false. Приложение/БД14007 не обновлялись. Предпросмотр http://localhost:14037/preview доступен; отдельный test draft fbff971a-d0d0-466f-846c-0ad1330af48f. Разовое исключение закрыто. Merge и последующий этап не начинать без решения владельца.

## Панель форматирования — стиль PostMyPost

По следующему поручению изменён только scoped CSS inline toolbar. Native команды/набор7 инструментов, selection, HTML bridge и save не менялись. Из открытого PMP сняты CSS rules/variables обеих тем; в отдельной временной вкладке открыт сохранённый материал34471590 и выделен текст без изменения/сохранения. Исходный пользовательский create draft/backup не восстанавливались/не редактировались, исходная тёмная тема возвращена; временная reference-вкладка закрыта.

Видимые параметры PMP: кнопка37,5×37,5px (34px content +1,75px padding с каждой стороны), icon21×21px, toolbar47px high, radius10,5px, button radius5,83333px, vertical padding5,25px/4,25px с учётом reference bottom -1px, group inset5,25px и separator1px/полная высота. Для7 текущих BTTY controls toolbar296px wide; не растягивается до ширины reference с дополнительными командами. Native Editor.js cached height38px заменена на auto, чтобы выросшие кнопки не обрезались.

Light: paper#fff/ink rgb89,89,89/hover hsl(0,0%,90%)/shadow0 0 14px rgba(0,0,0,.2). Dark: paper rgb38,43,49/ink rgb209,214,220/hover rgb49,56,63/split hsl(211,13%,21%)/shadow alpha.3. Active — прежний BTTY accent rgb31,140,249 и прозрачная заливка. SVG paths/набор иконок сохранены. Новые свойства только .b-social-block-editor .ce-popover--inline; block toolbox/ARTICLE/остальные панели вне scope.

Обновлено штатным universal-stage-5-1-style.py только CSS overlay14037; nginx syntax PASS. Без frontend/backend build, restart контейнеров, установки/скачиваний и DB writes. Browser computed geometry обеих тем совпала с указанными значениями, hover и active states проверены на собственном ранее сохранённом draft без новой правки/сохранения. Screenshots/private comparison — .local/reports/editorjs-toolbar/{dark.jpg,light.jpg,reference.json,reference-geometry.json,acceptance.json}. Ширина проверенной вкладки1675px; попытка viewport override не изменила наблюдаемую ширину, поэтому новая проверка узкого экрана не заявляется. Исходная тема/viewport возвращены; пользовательская вкладка new SOCIAL не трогалась. Unit/API suites и полная сборка не повторялись для CSS-only изменения. Disk preflight40,64GiB/оценка≤0,02GiB; финально40,61GiB. Docker/рабочий14007/real transport без изменений.

## Расширение панели: списки, цитата, код и положение

Поручение владельца: добавить четыре inline controls в том же порядке и стиле PMP, показывать панель над выделением, добавление блока слева перед текстом, placeholder «Напишите текст». Только14037. Подтверждено новое отдельное разрешение до1,5GiB на реализацию/сборку/проверку при39,56GiB и emergency25; прежнее исключение закрыто.

В paragraph/heading/list/quote доступны11 controls: bullet, numbered, bold, italic, underline, strike, link, quote, spoiler, inline code, code block. Внутренний code block предлагает четыре block-format controls, чтобы можно было выйти из кода без добавления rich inline markup. Inline code использует прежнюю curly-braces иконку, code block — angle brackets, как PMP. Набор SVG не расширяется.

Новые inline tools применяются к пересекаемым выделением блокам через public synchronous Blocks.insert(...replace=true,id). Сохраняются IDs/порядок/невыбранные блоки; повторное нажатие активного block format возвращает paragraph. Bullet↔numbered сохраняет li/inline markup, quote сохраняет rich text, code делает буквальный текст с границами строк и пробелами. Изменение публикуется синхронно в прежний HTML bridge до следующего Save/account switch; нет отдельного writer/JSON schema/обхода protected revision. canEdit/readonly/lifecycle guard блокирует изменения закрытого/занятого экземпляра.

Панель позиционируется по DOM Range над верхней границей выделения с отступом10px, horizontal clamp8px и верхней границей8px. Selection/mutation/scroll/resize обновления объединяются через requestAnimationFrame; cleanup отменяет frame/listeners. Перемещается только inline popup, block toolbox вне этого CSS. Toolbar actions расположены перед text root слева, plus/settings вертикально в28px полосе, без правого float. Placeholder установлен в render block tool.

Целевые DOM checks7/3 suites PASS: существующий реальный Core saver/readonly, новая synchronous multi-block conversion с ID/toggle/readonly, position clamp, list/code data fidelity и3 lifecycle/file-paste/emoji проверки. Широкие suites не повторялись. Production frontend compile8,3min / TypeScript101s / prerender/export PASS. В отдельной собственной вкладке создан isolated fixture8b928942-62d3-4068-bc08-48063b54a7c6: четыре paragraph преобразованы именно новыми toolbar buttons в ul/ol/blockquote/pre. Protected save/reload восстановил все4 тега и тексты. Никаких approve/schedule/send действий нет.

Browser: все11 buttons видимы, активный list отмечен; panel469×47px, range top256,9375/panel bottom246,9375 — gap10px над текстом. Plus201…227px при text left233px, placeholder ровно «Напишите текст». Light/dark проверены, исходная тема возвращена; source пользовательских drafts/reference не изменялся. Private artifacts — .local/reports/editorjs-block-tools/{empty.jpg,dark.jpg,light.jpg,dark-panel.jpg,light-panel.jpg,acceptance.json}.

При переносе панели отдельно привязано native nested link field: CSS anchor positioning под @supports, проверено в текущем Chrome. Nested top249,9375 при main bottom246,9375 — gap3px. Обработка URL/сохранение ссылки не изменялись. Это завершающая CSS-only правка после production build, применена штатным14037 CSS overlay без повторной сборки; browser parser/geometry PASS. Другие движки/физическая мобильная клавиатура заново не проверялись.

Исходный build monitor завершился exit1 уже после успешной сборки: прежний Elasticsearch не уложился в6min startup wait. Он стал healthy без повторного запуска, затем продолжено восстановление прежних контейнеров через отдельный monitor, без новой сборки/миграции/смены ID/images/volumes. Финальное подтверждение: working-restored.json и working-unchanged.json — allHealthy/sameIdsAndImages=true, migrationOrDeployment=false. После готовности app возвращён только прежний gateway; все7 ID/images/volumes прежние. Предпросмотр остаётся доступным, фоновых monitor/check процессов нет.

Ресурсы: исходное разрешение при39,557GiB, штатные40/25/60 и Docker4/6 не менялись. Приватный wrapper ограничивал старт фазы и дополнительный резерв абсолютным floor38,057GiB (строже emergency25); никаких downloads/install/очистки. Main build+restore monitor start40,54/min38,39/end39,39GiB, pressure1, exit1 из-за истечения ES startup wait после успешной сборки. Resume restore monitor start39,40/min37,39GiB, pressure1; на последнем кратковременном sample сработал budget guard и прервал helper до запуска gateway. Следующий read-only замер38,39GiB, перед единственным стартом прежнего gateway39,387GiB; все основные процессы уже были healthy. Минимальный recovery разрешён только при повторном входе выше38,057, закончился all7 healthy/final39,385GiB. Новых сборок/перезапусков основных сервисов после срабатывания guard не было.

Наблюдавшееся кратковременное снижение относительно39,557 составило2,17GiB — на0,67GiB больше выделенного дополнительного резерва. Не объявлять весь этот перепад размером файлов проекта: источник кратковременной флуктуации не установлен, и запас восстановился без очистки. Также не объявлять бюджет соблюдённым по одному финальному замеру. Emergency25 не достигнут. Оба исходных monitor завершены/остановлены, их ошибки не скрыты повторной сборкой. Разовое исключение закрыто; следующий тяжёлый шаг требует обычного preflight или нового разрешения. Merge/следующего этапа/real send нет.

## Исправление границ панели и иконок

Владелец разрешил до0,05GiB только на CSS-коррекцию14037 без сборки и остановки сервисов, emergency25GiB сохранён. Основная панель через scoped CSS anchor привязана к левому краю .b-social-block-editor; max-width ограничен шириной этого контейнера и viewport. Существующее Range-based вертикальное положение/gap10px сохранено. Nested link field получает такой же предел ширины. CSS anchors заключены в @supports; проверен текущий Chrome, другие движки заново не проверялись.

В redactor добавлен постоянный внутренний32px отступ, plus/settings перенесены с left:-32px на left:0. Иконки находятся перед текстом внутри его контейнера; появление toolbar не меняет ширину текста. Команды, HTML bridge, save/review/settings, ARTICLE и рабочий14007 не изменялись.

Применено штатным universal-stage-5-1-style.py: nginx syntax PASS/graceful reload, без restart контейнеров. Browser light/dark: editor233…877px/width644, panel233…702px/469×47px; selection top256,9375/panel bottom246,9375 — gap10px. Plus233…259px/settings236…260px при text left265px — оба внутри gutter. При растянутом preview: editor70…470px/width400, panel70…470px/400×47px, selection top293,6875/panel bottom283,6875 — gap10px. Инструменты доступны во внутреннем горизонтальном ряду. Это проверка узкой области редактора, не физического мобильного устройства.

Собственный ранее сохранённый fixture8b928942-62d3-4068-bc08-48063b54a7c6 открыт без правок/нового сохранения; статус «Сохранено». Preview width565px и исходная тёмная тема возвращены. Пользовательские вкладки не менялись. Приватные скриншоты/геометрия: .local/reports/editorjs-bounds/{panel-dark.jpg,panel-light.jpg,panel-narrow-light.jpg,icons-dark.jpg,acceptance.json,completion.json}.

Ресурсы: before.json38,368GiB, итог39,340GiB; наблюдаемые колебания свободного места не считать размером созданных файлов. Артефакты≈52KB, CSS/docs — несколько KB, существенно меньше0,05GiB; новых dependencies/images/build outputs нет. Проверка восьми контейнеров подтвердила неизменные ID/image/StartedAt, семь рабочих healthy, preview running. Docker4CPU/6GiB и постоянные40/25/60 сохранены. Сборки/тестовые suites/install/download/cleanup/миграции/approve/schedule/send не выполнялись; отдельное разрешение закрыто, предпросмотр оставлен для приёмки.

### Коррекция: центр выделения прежде границ

Владелец уточнил, что постоянное выравнивание по левому краю неверно: панель должна центрироваться над выделением и сдвигаться только при нехватке места. Исправлен только CSS14037 без сборки/остановки сервисов: left=clamp(editor.left, --b-inline-left, editor.right−actualPanelWidth). --b-inline-left по-прежнему вычисляет существующий Range-based код. Фиксированная ширина469px выведена из11×37,5px controls+10,5px insets+4×11,5px groups; сокращённый code-block набор172px —4 controls+insets+1 group. Одинаковая width expression используется для размера и правого предела; max-width ограничен editor/viewport. Изменения набора/геометрии требуют обновления этих выражений. Граница сверху/иконки/команды/save не менялись.

Применение universal-stage-5-1-style.py/nginx syntax PASS, git diff --check PASS. Новая браузерная проверка не завершена: после reload отдельной тестовой вкладки доступны AX/screenshot и выделение старого quote, но последующие DOM/native команды завершались по таймауту, затем соединение перестало отвечать. Успешная проверка центрирования/обеих тем для этой коррекции не заявляется. Попытка ввести временную строку была только в собственной тестовой вкладке, сохранение/согласование/отправка не выполнялись; пользовательские черновики не изменялись. Предыдущие скриншоты отражают состояние до этой коррекции.

Это продолжение той же малой CSS-коррекции в пределах ранее выделенных0,05GiB: дополнительный CSS/docs — несколько KB, без install/download/cleanup/build. Read-only диск39,34→41,33GiB; все8 ID/image/StartedAt неизменны и running. Рабочий14007/DB/real gates не обновлялись. Предпросмотр остаётся доступным владельцу для визуальной проверки.


### Пустое состояние и Enter — 26.12.2026

По прямому указанию владельца: «Напишите текст» только в полностью пустом SOCIAL-редакторе, без повторов на новых строках; кнопка добавления блока скрыта, настройки сохранены. CSS ограничен .b-social-block-editor; штатный data-empty позволяет учитывать пустые блоки с br. При нескольких пустых блоках подсказка появляется только в первом. Настройки не видны в полностью пустом редакторе, при наличии текста открывают прежнее меню. Native tools/schema/save/ARTICLE не менялись.

В открытом vc.ru пустой новый пост начинался с «Заголовок», без инструментов; после Enter появлялся первый body paragraph с иной подсказкой и плюсом. После текста+Enter наблюдались «Нажмите Tab для выбора инструмента» и плюс; настройки заполненного блока показывались при наведении. Поэтому отсутствие плюса и повторных подсказок реализовано именно по требованию владельца, а не заявляется точной копией текущего vc.ru. Проверка reference проводилась в отдельной временной вкладке без публикации, введённый текст очищен, вкладка закрыта; исходная вкладка не редактировалась.

Только14037 через CSS overlay/nginx graceful reload, syntax/diff PASS. Собственная новая вкладка: начальная подсказка одна; текст+Enter — оба блока без подсказок; меню настроек открывается; обычное клавиатурное удаление возвращает одну подсказку при двух пустых блоках. Обе темы; plus display:none. Save/approve/schedule/send не выполнялись, пользовательские черновики не reload/save. Скриншоты и DOM proofs: .local/reports/editorjs-empty-state.

Без сборки/install/download/очистки/остановок:9 контейнеров сохранили ID/image/StartedAt/running, рабочая версия/БД14007 и server gates прежние. Разрешение≤0,05GiB получено явно; новые private artifacts20KiB, CSS/docs несколько KiB. Свободное место хоста39,405→36,395GiB: падение3,010GiB не соответствует этим небольшим артефактам, его источник не установлен; не выдавать его за измеренный расход задачи. Порог25GiB не достигнут. Исключение закрыто; постоянные40/25/60GiB и Docker4CPU/6GiB прежние.


### Наведение и структурированная вставка — 26.12.2026

Настройки показываются при наведении на .ce-block; при переводе указателя в левый gutter на сам control он остаётся доступен для клика. В полностью пустом документе кнопка скрыта, плюс по-прежнему отсутствует. CSS не удаляет native block menu или клавиатурный путь.

Прежняя обработка вставляла очищенный HTML через insertHTML внутрь одного contenteditable. Новый editorjs-paste.ts разбирает многоабзацный/блочный clipboard HTML существующим htmlToSocialBlocks и вставляет native Core blocks публичными синхронными insert/delete API. Окружающий текст и IDs незатронутых блоков сохраняются; при вставке paragraphs внутрь paragraph склеиваются соответствующие границы, курсор остаётся перед прежним suffix. Выделение может охватывать несколько блоков. Single-inline paragraph сохраняет прежний inline insertion path. В pre код вставляется обычным текстом. Немедленный publish использует тот же HTML bridge и protected save/account callback, без дополнительного persistence или COMMON-перезаписи.

Plain text с явным начальным block tag (h1–h6/p/ul/ol/blockquote/pre) интерпретируется как HTML source — это требование владельца сверх наблюдаемого поведения vc.ru. Обычный текст с угловыми скобками остаётся текстом; произвольный clipboard HTML и source проходят прежний DOMPurify allowlist до появления в editor DOM. Script, event handlers, remote embedded images/iframe и небезопасные href не разрешаются. Files идут через прежний native upload callback. Read-only и readiness закрывают изменения. ARTICLE/схема/backend/dispatch прежние.


Проверки:7 tests/2 suites PASS (новая clipboard/native Core suite и existing SocialBlockEditor lifecycle/read-only/files/emoji), затем одна frontend compilation6,0мин/TypeScript57с/prerender/export PASS. Новые tests проверяют HTML source/rich input, отказ от интерпретации обычного текста, sanitizer, отдельные heading/p/list blocks, native save/reopen, межблочное выделение/сохранение IDs и surrounding text/caret, single-inline/code/outside-range fallback. Прежние независимые suites не повторялись.

Browser14037: полный пример владельца вставлен как text/plain HTML source и как text/html в отдельных новых вкладках — H2/p/p/UL,2li,2strong и URL ISA сохранены, видимых тегов нет. Для теста URL из Markdown-представления сообщения передан валидным href=https://www.treesaregood.org/Tree-Owner-Resources/Pruning-Your-Trees; исправление произвольного malformed href не заявляется. Hover dark/light: вне блоков settings hidden, при наведении на заголовок y255,44px и paragraph y288,44px visible; plus display:none. Перевод указателя к самому control позволяет открыть прежнее меню. Собственный saved fixture dc859849-2fd3-4299-ab05-9f576f059d33: выбран один Telegram, protected UI Save, reload — H2/p/p/UL,2li/2strong/ISA href и статус «Сохранено». Approve/schedule/send не выполнялись; пользовательские drafts не reload/save. Собственная rich clipboard вкладка закрыта без Save, основной сохранённый fixture оставлен dark для приёмки. Снимки paste-light.jpg/paste-dark.jpg и DOM proofs — .local/reports/editorjs-paste.

Ресурсное исключение закрыто: baseline37.393078GiB, min build37.120815GiB, максимальный спад относительно baseline0.272263GiB (<3), финально38.082664GiB, pressure1, monitor exit0.7 working services healthy с прежними ID/images/mounts,3 изменённых runtime source hashes совпали; обновлён только14037. Постоянные40/25/60GiB и Docker4CPU/6GiB не изменялись. Остановка/start прежних сервисов выполнены по отдельному разрешению; working app/DB не обновлялись/не мигрировались. Backups/deps/images не удалялись, downloads/install/новых интеграций/merge не было.


### Сдвиг иконки и текста на12px

По отдельному поручению владельца только14037: .b-social-block-editor margin-inline-start:-12px, общий сдвиг native settings control и всех текстовых блоков. Правый край/внутренний32px gutter сохраняются. Собственная отдельная вкладка сохранённого fixture открыта без правок/Save: cardleft219→iconSVG225,5→text253px, edge-to-icon=icon-to-text=6,5px; buttonleft224px, visibilityvisible при hover, overflowfalse/status«Сохранено». Screenshot/DOM — .local/reports/editorjs-inset. Пользовательская вкладка не reload/save. CSS helper/nginx syntax/diff PASS,9 container ID/image/StartedAt/running прежние. Без сборки/остановки/миграций/DB writes/real sends/merge, рабочий14007 прежний.

Разовое≤0,05GiB разрешение закрыто: start37.078/end37.083GiB, новые артефакты и CSS/docs существенно меньше0,05GiB,25GiB не достигнут.40/25/60GiB/Docker4CPU6GiB не менялись, очисток/скачиваний нет.


Уточнение владельца к той же малой CSS-коррекции: правый отступ текста увеличен до левого. padding-inline-end:20px у redactor, desktop actual left=right=34px/textwidth604px/cardwidth672px, overflowfalse/status«Сохранено». Только14037 CSS overlay без build/stop/save;9 container ID/image/StartedAt/running прежние. Приватные right-dark.jpg/right-acceptance.json. Суммарные артефакты этой inset-итерации и CSS/docs остаются существенно меньше уже разрешённых0,05GiB; новый ресурсный бюджет не вводится,25GiB не достигнут. Working14007/DB/real gates прежние.


Уточнение цвета выделения: в открытом PostMyPost у editor ::selection нет авторской подложки (computed transparent), color-scheme normal. У Бэтти native Core задавал всем потомкам .codex-editor background#d4ecff, оставляя светлый текст в dark. Scoped .b-social-block-editor .codex-editor ::selection background-color:revert восстанавливает browser/OS highlight; override только на самом contenteditable недостаточен из-за наследования highlight от оболочек блоков. Browser actual selection dark/light: читаемый штатный фон, computed transparent как у reference, foreground#d1d6dc/#454545, статус«Сохранено». Собственная вкладка сохранённого fixture, выделение/темы без text edits/save, пользовательские drafts не reload/save. Screenshot selection-dark.jpg/selection-light.jpg и acceptance.json — .local/reports/editorjs-selection. Только14037 CSS overlay/nginx syntax/diff PASS,9 container ID/image/StartedAt/running прежние, без build/stop/tests/DB writes/real sends/merge. Это продолжение малых visual CSS уточнений в пределах выделенных0,05GiB; суммарные приватные файлы и CSS/docs существенно меньше бюджета,25GiB не достигнут. Рабочий14007/DB/40/25/60/Docker4CPU6GiB прежние.


### Лимиты текста по аккаунтам

По открытому PMP с длинным пользовательским текстом: badges Threads/TikTok/Instagram/Max/Telegram +N раскрывают сообщение «Вы превысили максимальную длину текста для … Лишних символов — N.», внизу те же предупреждения; отдельный suffix в preview окрашен#fb5050 без фона и без удаления текста. Исходный reference draft не редактировался/reload/save; раскрыто и обратно закрыто одно сообщение. Приватные DOM measurements — .local/reports/social-text-limits/reference.json.

В Бэтти используются существующие native frontend maximumCharacters metadata, включая settings-dependent function; новое API/серверная таблица/коннектор не создаются. Действующие native значения: Telegram4096 для сообщения, Instagram2200, TikTok classic2000/business2200, Threads500, YouTube5000, VK2048, WordPress100000. Более строгий действующий VK adapter не расширяется до значения другого сервиса. MAX4000 подтверждён reference и [официальным POST /messages](https://dev.max.ru/docs-api/methods/POST/messages/); Telegram media caption1024 — [Bot API sendPhoto/sendVideo](https://core.telegram.org/bots/api#sendphoto). Отсутствие API adapter metadata (например, OK) не заменяется выдуманным числом: счётчик без неподтверждённого потолка. Для Story Telegram/Instagram/VK не подставляется предел обычного поста: eligibility/тип аккаунта не подтверждены текущим контрактом (Telegram Story caption зависит от типа аккаунта, [официальное описание](https://core.telegram.org/bots/webapps#storyshareparams)). Это UI information, не подтверждение capability или разрешение отправки.

Считается представленный текст: semantic block breaks/entities, без длины HTML tags; Instagram сохраняет прежний native plain-text conversion. Native countLength сохраняет Threads code points, UTF-16 для остальных и weighted X rules. Suffix не разрезает surrogate pair. UI counter и предупреждения рассчитываются по каждой сохранённой/редактируемой версии отдельно; COMMON не перезаписывает SOCIAL. Две версии одной площадки могут иметь разные превышения. Новая версия получает прежний снимок активного текста/медиа. Бейджи/tooltip раскрывают предупреждение без смены получателей или редакции.

Generated overflow spans существуют только в React preview: shared RichPreview использует opt-in Context, сохраняет safe links/marks/spoilers/block structure, ARTICLE/default renderer вне Context прежний. Plain provider leaves Instagram/TikTok/YouTube/OK оборачивают только body/description, не имена/статистику. Threads сохраняет свой прежний500-point suffix. Source/body/media/settings/snapshot/save/review hash/dispatch не содержат служебных span; draft Save не блокируется UI и не обрезает текст. Protected server native validation и запрет real sends сохранены. Существующий server validator может считать transport/body строже UI visible count; этот этап не ослабляет его.

Проверки:52 tests/7 suites PASS, включая native limits/unknown metadata/Telegram caption, semantic HTML/entities/breaks, surrogate-safe boundaries, rich links/spoilers/sanitizer, default ARTICLE без overflow и независимые account warnings. Одна production frontend compilation10,9мин, TypeScript2,8мин, prerender/export/readiness PASS, monitor exit0. Найденный в browser общий min-height44px для summary отменён только у badges: фактическая высота24,15px; дополнительной сборки не было, CSS overlay/nginx syntax PASS.

Browser14037: собственный материал f4355b45-d87d-4435-ada5-f3de3c383f15,9 аккаунтов, исходный plain text5000 символов. Счётчики/предупреждения: Telegram904 для каждой из двух версий, VK2952, Instagram2800, Max1000, Threads4500, TikTok3000; YouTube5000/5000 без превышения, OK — без выдуманного потолка. В rich/plain previews VK/Telegram/Max/Instagram/Threads suffix имеет соответственно2952/904/1000/2800/4500 символов и computed rgb(251,80,80); editor source5000 и0 служебных overflow spans. У TikTok без медиа сохраняется прежний «Предпросмотр недоступен!», поэтому визуальная подсветка caption в этом состоянии не заявляется. Threads overflow подтверждён в mobile/desktop, обе темы; screenshots limits-dark.jpg/limits-light.jpg.

Два UI Save/reopen цикла: сначала9 длинных версий, затем только Telegram «Арбокультура» заменён на24 символа — его warning исчез, Telegram «Новости команды» остался5000/4096, выбранных аккаунтов9; после повторного открытия короткая версия24/4096 и «Сохранено». Перед первым Save неподдерживаемый YouTube Post переключён на Shorts, существующий format guard сохранён. Chrome периодически отвечал по таймауту; второй reopen показал штатную ошибку загрузки, «Повторить загрузку» успешно восстановила материал. Пользовательские reference/Бэтти drafts не reload/save. Дополнительно прямой protected API save/read/update/history собственного b3359805-8298-4c62-ad7a-0b7c69f7de08:9 версий, COMMON5000 сохранён, одна TG короткая/остальные прежние, история обоих body,0 approvals/commands. Это отдельная проверка API, не замена UI save proof. Приватные результаты — .local/reports/social-text-limits и universal-stage-5/social-text-limits-unit.json.

Ресурсное исключение закрыто: approved baseline37,06/min36,052586/final37,822624GiB, максимальный спад относительно baseline1,007414GiB (<3), pressure1, emergency25GiB не достигнут.7 working services healthy с прежними ID/images/mounts,12 runtime source hashes совпали. Рабочие приложение/БД14007, backend/schema/migrations/native validators/real-send gates не обновлялись. Постоянные40/25/60GiB/Docker4CPU6GiB прежние, watcher завершён; без дополнительных build/install/pull/cleanup/интеграций/merge. Обновлённый14037 оставлен для визуальной приёмки.

### Маркеры границ в самом Editor.js

Уточнение владельца по скриншоту: прежние feedback под текстом и preview overflow не заменяли inline rail. В открытом PMP наблюдались граница первого лишнего символа, dashed connector, warning16px/platform19px, hover explanation320px и CSS Highlight с red17% фоном. При выходе/закрытии пояснения подложка убирается. Исходный пользовательский draft не менялся/save/reload; временное hover закрыто Escape, исходный editor и6 markers остались открыты. Приватные geometry — .local/reports/social-text-markers/reference.json.

social-text-limit-range.ts сопоставляет semantic text/UTF-16/code points с исходными Text nodes Editor.js, учитывает entities/inline marks/пустые paragraphs/list items/br. Для Instagram допускается только различие whitespace существующего native plain renderer. Незнакомое несовпадение не даёт ложного marker. Границы не разрезают surrogate pair; Range не переписывает source. social-text-limit-annotations.tsx живёт рядом с native holder: MutationObserver/ResizeObserver/scroll/resize/fonts обновляют геометрию, совместимые близкие границы объединяются; tooltip содержит каждый аккаунт. CSS Highlights окрашивает suffix только активного пояснения; без API внешние pointer-transparent rectangles. Реестр, observers, timer/listeners снимаются при unmount/смене версии. Editor selection/undo/HTML bridge/flush/formatting не меняются.

Native sender versions остаются независимыми: inline markers других выбранных аккаунтов выводятся только для совпадающего представленного текста; отличие тела другой версии не размечается внутри активной. Общий список её warnings/counters остаётся под editor. Условный gutter46px добавляется лишь когда rail не помещается в боковом поле; popup clamped к editor/viewport, hover/focus/click и Escape доступны без переключения получателей. Unknown ceilings/ARTICLE/native validators/review/dispatch прежние.

Целевые35 tests/4 suites PASS:6 новых range/annotation сценариев + прежние lifecycle/independent workspace/text-limit suites. Проверены semantic boundaries/empty blocks/entities/list/br, Instagram whitespace, emoji/code points, hover без изменения HTML/selection, группировка/account details/смена active range, Escape/unmount/исчезновение warning и внешний fallback без CSS Highlights. Первый запуск новой suite потребовал исправления её jsdom mocks (DOMRect отсутствует, CSS property readonly); после исправления повторена только эта6-test suite, прежние3 успешные suites не повторялись. Отчёт unit-summary.json ссылается на оба результата. Одна frontend compilation3,9мин/TypeScript68с/prerender/export PASS.

Browser14037 — собственный fixture ae517d88-3820-41d3-9d49-de2c89d89c7e,8 аккаунтов, H2/p/strong/UL/2li/p. Generic visible text5420, Instagram5418 по прежнему native conversion.8 paths сгруппированы в5 rail buttons; CSS Highlight computed rgba(251,80,80,.17), активный path border2px solid/bottom1px dashed#fb5050, popup320×84,80px. Hover показал сообщение Threads+4920, source outerHTML5 blocks до/после идентичен,0 служебных mark/span в contenteditable, статус«Сохранено». В обеих темах фон/иконки/tooltip проверены. Click общей группы Max/TG/TG показывает3 отдельных account explanations без изменения8 получателей; Escape закрывает только tooltip.

Панель предпросмотра сужала левую область до780px: rail=inside, padding-right66px (20+46), popup320px в доступной области, горизонтального overflow нет; double click resizer вернул прежнюю ширину/rail=margin. Набор «Правка. » в H2 только Threads: counter5428/500, inline marker один (иные тела не подмешиваются), получателей8. Native Meta+Z вернул исходный H2/5420/500 и5 marker groups. UI Save/reload — source outerHTML идентичен исходному,5 groups/8 recipients/«Сохранено»; direct protected API read подтвердил byte-identical body всех8 версий и COMMON,0 annotation markup/approvals/commands. Final dark собственный material оставлен с открытым пояснением для приёмки. Screenshot marker-dark.jpg показывает pinned пояснение; hover отдельно подтверждён до screenshot. Private reference/browser/save/resource proofs — .local/reports/social-text-markers. Пользовательские материалы не reload/save.

Monitor exit0, CSS overlay/nginx syntax PASS,6 runtime source hashes совпали;7 working services healthy с прежними ID/images/mounts. Рабочие приложение/БД14007, ARTICLE/backend/schema/native validators/real dispatch guards не обновлялись. Ресурсное исключение≤3GiB закрыто: baseline38,83GiB, наблюдаемый минимум не ниже36,487GiB (спад≈2,343GiB); точный финальный замер — environment-check.json. Pressure1,25GiB не достигнут, Docker4CPU6GiB/постоянные40/25/60 прежние. Watcher завершён; без второй build/install/pull/cleanup/миграций/новых интеграций/merge.


## Коррекция блока ошибок и счётчика по PMP, 26.12.2026

Предыдущее оформление не соответствовало референсу: лишние footer badges, отдельная карточка каждой ошибки, красный счётчик с /limit и общее жёлтое предупреждение. Read-only повторная сверка открытого длинного PMP draft: один app-publication-editor-validator-message/red alert, пять p, без carousel/header. Фон#fff0f0, текст#fb5050, radius8,75px/padding14px, font14/19,6px, p margin-bottom14px кроме последнего; наблюдаемый counter4888 — 4978 нейтральный. Errors после Settings и Link. Reference draft не редактировался/reload/save. DOM proof приватно .local/reports/social-notice-layout/reference.json.

Реализация: одна карточка длины, одинаковые сообщения визуально объединены с сохранением каждого account noticeId; разный excess в независимых версиях остаётся отдельным абзацем. Убран только generic unverified UI banner, capabilities/eligibility/server review/dispatch unchanged. Счётчик без видимого /limit/красного цвета; range min/max считает conversions только совпадающего семантического текста. Иная независимая версия не смешивается с текущим счётчиком. Inline annotations/source/save/ARTICLE прежние. Эта коррекция заменяет footer UI предыдущего отчёта, а не его исторические результаты.


Проверки коррекции:33 tests/3 suites PASS (счётчик/range, semantic conversion, независимые версии, dedup/оба account aria-describedby, прежние inline annotations). Одна frontend compilation8,4мин/TypeScript2,0мин/prerender/export/readiness/CSS PASS, monitor exit0. Все7 working healthy/те же ID/images/mounts,4 изменённых source hashes совпали; приложение/БД14007/backend/schema не обновлялись. Серверные ограничения и ARTICLE не менялись.

Chrome после сборки перестал отвечать на навигацию и отключился; пользовательские Chrome drafts не reload/save. Браузерная проверка Бэтти выполнена через доступный in-app Chromium на новом собственном fixture8728d927-12ca-449a-afb4-76cec16b034a. Исходный малый viewport853×480 затем CSS viewport1675×839 для сравнения644px карточки; временный override сброшен. В обеих темах:1 alert/7 уникальных paragraphs для8 аккаунтов, обе Telegram descriptions указывают на сообщение1324,0 mini badges/0 generic banner. Padding14/radius8,75/font14/line19,6/gap14 (last0), background#fff0f0/ink#fb5050; counter5418 — 5420, dark#d1d6dc/light#454545, без видимого /limit. Native responsive toolbar содержит две DOM-копии counter, проверена видимая. В source5 Editor.js blocks; тема/сохранение/перезагрузка не добавляют служебную разметку. UI «В черновик» → «Черновик сохранён», reload → «Сохранено»; protected API read подтвердил byte-identical body всех8 версий и COMMON,0 approvals/commands. Screenshots footer-dark.jpg/footer-light.jpg и DOM/source/API proofs приватно .local/reports/social-notice-layout. Reference ceilings не подменяют действующие native limits (в том числе VK2048); одинаковое оформление не означает одинаковые provider contracts.

Ресурсы: baseline38,49GiB/floor35,49. До запуска сборки host free кратко35,450GiB — новая тяжёлая работа была отложена; возобновлена при37,45GiB, колебания не расширяли бюджет. Heavy min36,243626GiB, pressure1, конечный свободный объём в environment-check.json. Постоянные40/25/60/Docker4CPU6GiB/stock scripts прежние,25GiB не достигнут. Одна build использована, watcher завершён; без install/pull/cleanup/рабочих migrations/интеграций/real sends/merge. Исключение≤3GiB закрыто,14037 оставлен для приёмки.


## Пересчёт inline markers после сокращения текста

Восстановлено подключение к Chrome. Read-only PMP measurement: warning circle сохраняется, вложенный triangle svg8×8px; в Бэтти было12×12px. В собственной вкладке805691124 воспроизведено native Meta+A/Backspace внутри последних двух блоков:6 блоков/7217 символов/10 выбранных аккаунтов →4811 символов в VK и единственный VK marker2763, хотя footer сохранял остальные ошибки. Пользовательские Chrome drafts не редактировались/reload/save. Причина — strict equality фильтр annotationWarnings между открытым и сохранёнными аккаунтными телами; это прежняя сознательная политика, теперь явно заменённая владельцем.

Новая семантика: inline guide пересчитывает count/excess/range по открытому тексту для каждого выбранного destination и его native ceiling/context; footer и account descriptions остаются actual warnings их собственных тел. Marker tooltip/count и Range относятся к одному текущему тексту. Нет присваивания текста другим аккаунтам, правок COMMON или изменений dispatch. Треугольник уменьшен до8px, circle/rail/hit area прежние. Targeted tests: пропадание при4500/4000, иной короткий account body, удаление DOM blocks/undo/highlight правильного suffix. Фактические результаты сборки и browser proof приведены ниже.


Проверки завершены только14037:26 различных tests/2 suites PASS.25 прошли первоначально; один новый test сначала выбирал второй пункт popup по индексу, хотя mock Rects сортируют границы иначе. Исправлен выбор по account label, только этот test повторён и прошёл; production geometry не менялась. Сборка одна: compilation9,6мин/TypeScript116с/prerender/export/readiness/CSS/monitor exit0 PASS.

Chrome805691130, собственный fixture21ba2c4c-9c0d-4213-b16c-15bb6e961cac:6 блоков/7217 символов/все10 аккаунтов/8 paths. Через реальные настройки блока «Удалить» и подтверждение удалены последние2 блока:7217→6014→4811, фактически4 блока/7 paths. Сохранились Threads4311, TikTok2811, VK2763, Instagram2611, Max811 и оба Telegram715. YouTube marker исчез при переходе ниже5000; его actual footer warning2217 сохранён, поскольку собственная YouTube-версия осталась7217. Набор одного ! обновил все текущие markers на+1; native Meta+Z вернул4811 и byte-identical4 block innerHTML. Это native text undo; восстановление удалённых Core blocks в unit проверялось отдельным rerender, не объявляется отдельной возможностью Editor.js Undo.

В обеих темах triangle svg8×8/circle16×16/hit24px. Pinned Threads popup320×84,8px показывает4311, CSS Highlight rgba(251,80,80,.17),0 annotations внутри editable. После теста10 получателей два добавленных лишь для проверки (WP/OK) сняты, сохранены исходные8. UI «В черновик»/успех/reload/VK-tab подтвердили4 блока/4811/7 paths. Protected API read: VK exact initial4-paragraph prefix, все остальные7 тел и COMMON byte-identical,0 approvals/commands. Final dark с открытым пояснением оставлен для приёмки. Новых viewport overrides не было; пользовательские drafts не изменялись/reload/save. Private proofs/screenshots — .local/reports/social-marker-reflow.

## Футер и курсор

Оба исправления действуют на 14037. [Применение поверх базового BUILD_ID и переход на следующую сборку](SESSION_HANDOFF.md).

**Футер, `d9502ef`.** Раньше после сокращения VK до 490 символов шесть предупреждений других длинных версий оставались в футере. Теперь футер и маркеры используют один расчёт по открытому тексту с лимитами всех выбранных площадок. Совпадающие сообщения объединяются. Ошибки собственных текстов остальных аккаунтов остаются в скрытых описаниях у их кнопок. Для `aria-describedby` используются ID с префиксом `b-social-text-warning-`, для видимого футера — `b-social-editor-text-warning-`. Переключение вкладок сохраняет независимые тексты и выбор получателей.

**Курсор, `72eac9e`.** На пустой строке с `<br>` подсказка «Напишите текст» занимала место слева из-за `float:left`. При ⌘A и Delete текст удалялся, счётчик показывал 0, курсор оказывался справа. Подсказка теперь расположена поверх строки и не занимает место в ней. Она видна только у первого блока полностью пустого документа. Повторный Delete оставляет подсказку, ввод первой буквы скрывает её.

### Проверка в браузере

В обеих темах встроенного браузера на собственном материале `93d303e7-d53d-45b7-b9ce-97b338123c32` с восемью получателями проверены следующие состояния.

1. VK, 490 символов. Футер и маркеры пусты, семь скрытых описаний у других аккаунтов. У каждого описания есть цель в DOM, дубликатов ID нет.
2. VK, 7217 символов. Семь сообщений в футере, шесть групп маркеров и восемь описаний. После сокращения до 490 снова нет сообщений и маркеров.
3. Переход на длинный Telegram и обратно в VK. В Telegram шесть сообщений, в VK ни одного. Выбор всех восьми получателей сохранён. После записи и повторного открытия API подтвердил точный текст VK, исходные семь остальных тел и COMMON, ноль согласований и команд.
4. На тестовой версии VK после ⌘A и Delete счётчик 0, курсор мигает слева от подсказки. Первая буква появляется у левой границы. После Enter новая строка пустая, без повторной подсказки. Эти правки закрыты без сохранения.

При подготовке исправления футера прошли 19 тестов `social-workspace.spec.tsx`. После переноса скрытых описаний повторно прошёл целевой регрессионный тест. Браузерная проверка выполнена уже на применённых изменениях. Локальная сверка сохранения — `.local/reports/warnings-only/footer-14037/verified-save.json`.

## Вставка статьи

Коммит `4b77f36`.

Вставка HTML из обычного текста распознавала только начальный тег поддерживаемого блока. Внешняя обёртка `<article_html>` этому мешала. Теперь `editorjs-paste.ts` снимает парную обёртку, включая вариант с экранированными угловыми скобками, и проверяет первый внутренний блок. В `href` вида `[URL](URL)` восстанавливается совпадающий HTTP(S)-адрес. Вопрос из `details > summary` становится отдельным абзацем, ответ остаётся видимым. Обработка выполняется в инертном шаблоне с последующей очисткой через прежний `cleanBlockHtml`. Внутри блока кода сохраняется буквальная вставка.

На 14037 в пустом SOCIAL проверена полная статья. Получилось 15 блоков, включая 4 заголовка, 10 абзацев и список с 2 пунктами. Сохранены текст, 3 жирных фрагмента и 3 адреса ссылок. Видимых тегов нет. Тестовый текст убран без сохранения. Прошли все 6 тестов `editorjs-paste.spec.tsx`, включая экранированный вариант, фильтрацию скриптов, опасных и несовпадающих адресов. [Текущий модуль и порядок следующей сборки](SESSION_HANDOFF.md).

## Настройки блока

Коммит `29d0b81`.

В обычном посте SOCIAL на 14037 кнопка настроек и ⌘/ открывают один список. У абзаца доступны «Заголовок», «Маркированный список», «Нумерованный список», «Цитата» и «Блок кода». У оформленного блока вместо его текущего формата предлагается «Текст». Новый заголовок использует существующий H3. Ниже идут «Переместить вверх», «Переместить вниз» и «Удалить блок». На границе списка соответствующее направление отключено. Удаление требует второго нажатия «Подтвердить удаление».

Команды задаёт `renderSettings` в `editorjs-tools.ts`. Для инструментов SOCIAL отключены встроенное подменю преобразования и дублирующие команды. Штатный фильтр Editor.js скрыт стилями только в настройках блока. При преобразовании сохраняется ID блока, результат сразу передаётся в редактор. Для панели настроек при ширине от 651 px вычисляется положение в окне с учётом высоты меню. При меньшей ширине действует мобильное размещение Editor.js.

На 14037 проверены все пять форматов, возврат к тексту, оба направления перемещения и подтверждение удаления без сохранения тестового материала. В обеих темах при 853 × 480 панель помещалась целиком, названия видны полностью. Проверены ⌘/, стрелка вниз и Enter. Прошли 15 тестов в четырёх целевых наборах Editor.js, включая вставку и поведение панели на низком экране. [Модуль и стили на 14037](SESSION_HANDOFF.md).

## Выход из списка по Enter

Коммит `f336148`. Первый Enter внутри пункта разделяет текст. Второй Enter в начале перенесённой части превращает её в отдельный абзац с сохранением форматирования. Курсор остаётся в начале абзаца. Следующие пункты продолжают список с правильным номером.

Коммит `cd95f0f`. В маркированном и нумерованном списках Enter в конце заполненного пункта создаёт следующий пункт. Если последний пункт пуст, повторный Enter убирает его и ставит курсор в начало нового абзаца перед следующим блоком. Единственный пустой пункт заменяется абзацем на месте списка.

Обработчик в `editorjs-tools.ts` проверяет положение курсора и содержимое последнего пункта. Пустая строка с переносом, неразрывным пробелом или пустым форматированием считается пустым пунктом. Для Shift+Enter сохраняется обычное поведение редактора.

В Chrome на 14037 проверены оба списка и ввод текста после выхода. Пять тестов в `editorjs-core.spec.tsx` прошли. Новые проверки охватывают положение курсора, сохранение форматирования и начального номера, соседний блок и замену пустого списка.

## Удаление пунктов и Backspace после списка

Коммит `c2e213c`. В обоих видах списка Backspace и Delete удаляют пустой пункт вместе с маркером. Курсор переходит в конец предыдущего пункта. Если удалён первый пункт, курсор переходит в начало следующего. Единственный пустой пункт заменяется обычным абзацем.

Backspace в начале заполненного пункта соединяет его с предыдущим, сохраняя форматирование. В начале заполненного абзаца после списка Backspace оставляет текст отдельным. Если абзац пуст, редактор удаляет его и возвращает курсор в конец последнего пункта.

При открытии старого черновика `editorjs-content.ts` выделяет текст, оставшийся внутри списка после последнего `li`, в отдельный абзац. Начальный номер и форматирование сохраняются.

На 14037 в Chrome проверены оба вида списка, удаление пустых пунктов, возврат из абзаца, продолжение текста и восстановление черновика. Прошли 24 теста в `editorjs-core.spec.tsx`, `editorjs-content.spec.tsx`, `editorjs-paste.spec.tsx` и `social-block-editor.spec.tsx`.

## Backspace в начале первого пункта

Коммит `49a9360`. В маркированном и нумерованном списках Backspace перед первой буквой превращает первый заполненный пункт в обычный абзац. Форматирование сохраняется, курсор остаётся в начале абзаца. Остальные пункты остаются в списке с исходным начальным номером. Если пункт был единственным, абзац заменяет список.

В проверенном черновике vc.ru нажатие оставляло оба списка без изменений. Для Бэтти выбран переход к обычному тексту по просьбе владельца.

На 14037 в Chrome проверены оба вида списка, жирное начертание, начальный номер 4, преобразование единственного пункта и восстановление черновика. Прошли 26 тестов редактора, вставки и преобразования HTML.

## Копирование блоков и очистка редактора

Коммит `e712639`. При копировании выделенных блоков в буфер записывается HTML с исходными заголовками, абзацами, списками и начальным номером. При вставке из старого буфера снимаются лишние обёртки `p` вокруг заголовков, списков, цитат и кода. Явные пустые абзацы сохраняются. Служебный перенос строки в пустом поле не добавляет блок при вставке.

Коммит `72fc1f4`. В текстовом абзаце первое нажатие Command+A выделяет текст, второе выделяет все блоки текущей версии. Delete или Backspace заменяет выделенные блоки одним пустым абзацем. При очистке всей версии курсор стоит слева от «Напишите текст».

В Chrome на 14037 проверены Command+A и Control+A, копирование и вставка в новый пост и другую версию. Восемь блоков совпали по HTML и высоте, включая начальный номер 4. После перезагрузки обе версии восстановились. Проверены клик под подсказкой и вставка из старого буфера. Прошли 30 тестов в четырёх наборах.

## Отмена и повтор в Editor.js

Коммит `59ae717`. Внутри редактора нажмите Command+Z или Ctrl+Z для отмены. Для повтора используйте Command+Shift+Z, Ctrl+Shift+Z или Ctrl+Y. После новой правки повтор прежнего действия недоступен.

Каждая открытая версия поста хранит до 80 шагов. Последовательный набор или удаление символов в одном поле с паузами до секунды объединяются в один шаг. История действует до повторного открытия редактора. После перезагрузки резервная копия восстанавливает текущее содержимое, а история начинается заново.

При отмене восстанавливаются текст, порядок блоков, данные статьи WordPress и связанные с ней медиа. Редактор обновляет изменённые блоки и сохраняет положение прокрутки. После двойного Command+A и удаления всей статьи одна отмена возвращает все блоки.

## Цитаты в Editor.js

Коммит `2147009`. Enter в тексте цитаты добавляет строку. Backspace на пустой строке удаляет её, а Delete в конце текста убирает следующую пустую строку. После удаления последней пустой строки курсор остаётся в конце текста.

В поле «Подпись» под цитатой можно указать автора или источник. Нажмите Enter в этом поле, чтобы перейти в обычный абзац ниже. Поле можно оставить пустым. Если сразу за цитатой уже есть пустой абзац, редактор ставит курсор в него. Под подписью последней цитаты есть область высотой 28 px для создания абзаца кликом.

Backspace в начале пустой или заполненной подписи возвращает курсор за последний символ текста цитаты (`5862555`). Пустые строки после текста и подпись сохраняются. Если выделить часть подписи, Backspace удалит выделение. На vc.ru проверен переход из пустой подписи. На 14037 проверены оба варианта, прошёл 51 тест в трёх наборах.

Стрелка ↓ в конце текста цитаты переводит курсор в начало подписи, а ↑ в начале подписи возвращает его за последний символ цитаты (`f214c98`). Повторное ↑ ведёт на строку выше, даже если после текста остались пустые строки. В конце подписи ↓ переводит курсор в начало следующего блока, если он есть. В подписи к фото или галерее ↑ в начале поля ведёт в конец предыдущего блока, а ↓ в конце поля — в начало следующего.

Полоса слева проходит вдоль всей цитаты и заканчивается на 6 px ниже строки подписи (`45247f4`). У подписи прозрачный фон, без рамки и подсветки при наведении и фокусе. Проверено на 14037 в светлой и тёмной темах.

В черновике подпись хранится отдельно от текста цитаты. В HTML заполненная подпись выводится с новой строки после тире. В редакторе она снова открывается в отдельном поле.

На 14037 проверены Enter с пустой и заполненной подписью, клик, отмена, предпросмотр WordPress и восстановление подписи из резервной копии после обновления. Тестовые изменения отменены через «Откат». Прошли 89 тестов в 7 наборах.

## Маркер Instagram

Коммит `c0711fc`.

На 14037 при 2789 символах Instagram выделял в предпросмотре 589 лишних символов и показывал предупреждение в футере. Маркер исчезал после списка с пустыми строками и неразрывными пробелами между пунктами. На обычном тексте такой же длины маркер появлялся. Причина — общий расчёт позиций добавлял переносы на границах пунктов поверх буквальных пробелов и переносов. Сопоставление останавливалось до границы 2200.

`social-text-limit-range.ts` теперь для `instagram` и `instagram-standalone` учитывает реальные пробелы между пунктами, переносы перед последующими абзацами и пробел вместо `br` внутри пункта. Это соответствует существующему преобразованию подписи Instagram. Остальные площадки используют прежний расчёт. Исходный HTML, лимиты и правила сохранения остались прежними.

Прошли все 9 тестов `social-text-limit-annotations.spec.tsx`, в том числе проверка точного диапазона 589 символов. В браузере на 14037 проверены обе темы, подсветка текста и пояснение по нажатию на маркер. При сокращении до 2200 исчезли маркер, выделение в предпросмотре и сообщение футера. При повторном превышении маркер вернулся. При совместном выборе Instagram и ВКонтакте видны обе границы. Тестовый материал закрыт без сохранения. [Текущий модуль](SESSION_HANDOFF.md).

## Статья WordPress в SOCIAL

В режиме Post выбор WordPress включает инструменты статьи только для текущей версии (`20cfa4a`). Заголовок над текстом общий с YouTube, при фокусе подпись поднимается. В настройках блога остаются тип материала и статус. При снятии выбора WordPress возвращается обычный редактор с лентой вложений. При повторном выборе восстанавливаются блоки статьи.

**Меню блока** (`7fa15f8`). Кнопка «Настройки блока» находится слева от текста, в пределах редактора. Плюс панели и `Convert to` скрыты. В настройках текстового блока и по `/` доступны «Текст», H1–H3, оба вида списка, цитата, код, фото или видео, таблица, файл, спойлер и разделитель. В настройках ниже идут перемещение и удаление. Оба меню открываются у края текста над блоком или под ним. Длинный список прокручивается.

В обоих меню убран «Чек-лист» (`9d19758`). Ранее созданные чек-листы открываются и сохраняют изменения. На 14037 проверены оба меню. В трёх наборах прошли 49 тестов, включая редактирование сохранённого чек-листа.

При выборе инструмента статьи в настройках заполненного блока новый блок вставляется следом. В пустом абзаце он занимает место этого абзаца. В Chrome на 14037 проверены вставка таблицы после текста, выбор разделителя через `/`, прокрутка до конца списка и восстановление после обновления. Прошли 25 тестов в четырёх наборах, включая проверку положения обоих меню и вставку инструмента статьи в пустой абзац.

**Фото и видео** (`1e859b3`, `22daf4d`). «Фото или видео» открывает выбор файлов. При отмене остаётся квадратная плитка с плюсом. Клик по свободному месту под фото создаёт абзац или возвращает курсор в следующий пустой абзац. В Instagram и Одноклассниках медиа остаются отдельными вложениями.

Кнопки добавления, настроек, сведений и удаления находятся внутри фотографии. Меню открывается рядом с шестерёнкой, прокручивается при нехватке места и сохраняет положение редактора. Обводка включается отдельно. «Добавить фон» включает голубую подложку, «Без фона» снимает её. Режим «На всю ширину» убирает фон и растягивает фото до краёв редактора. Подпись выровнена слева, при фокусе подсказка скрывается.

**Сведения об изображении** (`22daf4d`). В окне по кнопке «i» доступны alt, заголовок, подпись и описание. Поля растут по мере ввода. У одиночного фото подпись общая с полем под снимком. Если первый блок статьи содержит ровно одно фото, для WordPress оно получает признак изображения записи. Данные привязываются к фотографиям при сохранении и дублировании. В настройках цели WordPress хранится `bttyPhotoDetails`, в списке вложений — признак `cover`.

**Галерея** (`ae629cf`). Снимки расположены в горизонтальной ленте одинаковой высоты. При наличии третьего виден его край. На узкой плитке кнопка «i» находится под корзиной. При перетаскивании соседние фото сдвигаются до отпускания, отмена сохраняет прежний порядок. Стрелки на выбранном снимке меняют порядок с клавиатуры. В предпросмотре общая подпись галереи имеет приоритет над индивидуальными подписями.

**Галерея в предпросмотре** (`491454b`). Фото и видео идут одной горизонтальной лентой высотой 280 пикселей с промежутками 8 пикселей. Край следующего кадра виден справа. Стрелки появляются при наведении на ленту или при фокусе с клавиатуры. На сенсорном экране они видны без наведения. На каждом краю доступна только стрелка в сторону оставшихся кадров. Если вся лента помещается, стрелок нет.

**Предпросмотр** (`273c189`, `f8e4d87`, `1b3e49b`). В настольном режиме ширина карточки WordPress ограничена 640 пикселями вместе с рамкой. В узкой панели карточка сужается до доступной ширины. Чёрная метка «Wordpress» расположена над карточкой. В светлой теме фон панели `#f5f5f5`. В настольном режиме отступы слева и справа по 20 пикселей, сверху и снизу по 14. В мобильном режиме отступы по 14 пикселей. Фото на всю ширину доходит до границ карточки. Углы карточки скруглены и после заполнения. Размеры H1, H2 и H3 в предпросмотре составляют 21, 17 и 16 пикселей. В редакторе поле заголовка совпадает по ширине с подписью.

**Загрузка** (`08694b2`, `1332f31`). Локальные HEIC и HEIF до 30 МБ преобразуются в JPEG в браузере перед отправкой. Очередь сохраняет порядок. Повреждённый файл вызывает предупреждение. Фото в статье, миниатюры и изображения в предпросмотрах загружаются по мере приближения к видимой области. Размер одиночного вложения для Telegram Story проверяется заранее.

**PDF** (`8793157`). «Файл» открывает выбор PDF до 10 МБ. После отмены можно указать ссылку. Загруженный документ можно переименовать в статье, заменить и скачать. Защищённый маршрут `POST /btty/v1/content/:id/article-pdf` проверяет сессию, роль, CSRF, принадлежность материала, размер, сигнатуру и конец файла. Файл хранится в закрытом хранилище версий. Скачивание проходит через существующий маршрут версий. В других соцсетях PDF не отображается.

**Вставка HTML-таблицы** (`dd412c6`). При выборе WordPress вставленный код `<table>` создаёт один редактируемый блок. Поддерживаются обычная и экранированная разметка, несколько строк заголовков, пустые ячейки и объединение столбцов через `colspan` и строк через `rowspan`. Перед таблицей и после неё сохраняется окружающий текст. Без WordPress строки вставляются как текст. В смешанной версии счётчик и маркер лимита учитывают текст таблицы.

**Редактирование и меню ячеек** (`0e00bf8`). Нажмите на ячейку, чтобы поставить курсор и редактировать текст. Tab переводит курсор в следующую ячейку, Shift+Tab — в предыдущую. Для действий нажмите на три точки справа в ячейке. При выделении диапазона кнопка появляется в его правом верхнем углу. Escape закрывает открытое меню.

«Очистить текст» требует подтверждения. Команда очищает содержимое выбранных ячеек, сохраняя их размеры, объединение, фон и выравнивание.

**Объединение и разделение ячеек** (`0f11c69`). Выделите соседние ячейки мышью или нажмите на первую и затем на последнюю с зажатым Shift. Откройте меню выделенных ячеек и нажмите «Объединить ячейки». Можно объединить строку, столбец или прямоугольник. Граница выделения должна охватывать уже объединённые ячейки целиком. В предпросмотре и HTML WordPress сохраняются размеры объединения.

Для разделения откройте меню объединённой ячейки и выберите «Разделить ячейку». При объединении в редакторе исходные значения сохраняются в черновике и возвращаются на свои места после разделения. Если общий текст изменён, он остаётся в верхней левой ячейке, остальные становятся пустыми. При вставке готового объединения из HTML исходный текст хранится в верхней левой ячейке.

**Выравнивание ячеек** (`4f09440`). Нажмите на обычную или объединённую ячейку либо выделите текст в ней. Откройте меню по трём точкам. В нём две группы кнопок. По горизонтали доступны «По левому краю», «По центру» и «По правому краю». По вертикали доступны «Сверху», «По центру по вертикали» и «Снизу». По умолчанию текст расположен слева вверху. Вертикальное смещение видно, когда ячейка выше текста.

**Выравнивание диапазона** (`96993cb`). Проведите мышью от первой ячейки к последней или нажмите на первую, затем на последнюю с зажатым Shift. Выберите выравнивание в меню выделенных ячеек. Оно применится ко всем выделенным ячейкам. Выделение сохраняется, поэтому можно сразу настроить вторую ось. Если у ячеек разные значения по одной оси, в соответствующей группе ни одна кнопка не подсвечивается.

При выборе нескольких ячеек рядом с выравниванием появляется «Объединить ячейки». У объединённой ячейки рядом с выравниванием доступно «Разделить ячейку». После разделения ячейки возвращаются к выравниванию по умолчанию.

В черновике поля `align` и `verticalAlign` хранятся в `spans`. Для обычной ячейки с заданным выравниванием размер записи составляет 1 × 1. Предпросмотр применяет оба значения. Форматировщик WordPress использует классы `has-text-align-*` и `has-vertical-align-*`, чтобы передать свойства `text-align` и `vertical-align` в HTML.

**Цвет фона ячеек** (`b3e2096`). Выберите одну ячейку или выделите диапазон и нажмите «Цвет фона» в меню по трём точкам. Выберите один из восьми оттенков или откройте «Свой цвет». Кнопка «Без фона» возвращает стандартное оформление ячеек, сохраняя выравнивание и объединение.

В черновике для каждой окрашенной ячейки сохраняется `spans[].backgroundColor` в формате `#RRGGBB`. В редакторе и предпросмотре цвет текста подбирается автоматически по яркости фона. Форматировщик WordPress распознаёт класс `btty-cell-bg-*` с шестью шестнадцатеричными цифрами и передаёт в HTML свойства `background-color` и `color`.

**Ширина столбцов** (`528a759`). Перетащите видимую границу между двумя столбцами. При наведении она подсвечивается. Когда граница в фокусе, используйте стрелки влево и вправо. Меняется ширина двух соседних столбцов, общая ширина таблицы сохраняется. В черновике в данных блока хранится `columnWidths`. Предпросмотр использует те же пропорции в процентах. Для прежних таблиц без сохранённых размеров ширина делится поровну.

**Абзац под таблицей** (`3f5185a`). Клик по свободному месту под таблицей создаёт текстовый блок. Если следом уже идёт текстовый блок, курсор переходит в его начало. Повторный клик сохраняет количество блоков.

**Таблицы** (`6ca340c`, `71735fc`). В редакторе кнопки «+» добавляют строки и столбцы, меню у границы ячейки управляет их порядком и удалением. Ячейки растут по высоте. В WordPress сохраняются ячейки и заголовки. В соцсетях каждая строка превращается в строку текста на том же месте. С заголовками получается «Работа: Проверка · Срок: 2 дня», без заголовков — «Проверка · 2 дня». Пустые строки пропускаются. Для пустого значения в именованном столбце используется тире. Счётчик и лимиты учитывают получившийся текст. При превышении внутри таблицы маркер привязан к блоку таблицы.

**Сохранение.** В `settings.bttyEditorFields` хранятся данные и позиции блоков каждой версии. Ссылки на медиа восстанавливаются по их порядку в сохранённой редакции. Для PDF используется хвост списка общих вложений и счётчик `bttyArticleFiles`. В WordPress сохраняется HTML статьи, в других каналах — обычный текст с преобразованными строками таблицы. При повторном открытии редактор убирает служебные блоки из общего текста и восстанавливает их из данных версии.

**Проверка на 14037.** В Chrome проверены загрузка трёх снимков, переключение карусели, общая подпись, ширина, фон, обводка, MP4, замена PDF, скачивание и совпадение байтов. В WordPress, Instagram и Одноклассниках проверены изменение ячейки, счётчик, сохранение и повторное открытие без дублирования текста. Реальная публикация на сайте не проверялась.

## Форматирование публикации

Коммит `56f1e46`.

Общий `formatSocialPost` формирует текст для предпросмотра, счётчика, проверки лимита и подготовки отправки. `layoutSocialPost` вычисляет те же позиции по узлам Editor.js для маркеров. Между блоками одна пустая строка, между пунктами списка один перенос. Пробелы между тегами `li` и пустые абзацы пропускаются. Внутренние переносы сохраняются. Заголовки Telegram и MAX выделяются жирным, WordPress использует HTML-заголовки и списки. В текстовых подписях заголовок занимает отдельную строку, списки используют `•` или нумерацию. Для подписанной ссылки добавляется адрес. Исходный HTML хранится в редакции.

На 14037 проверены шесть блоков и 86 символов в Telegram, ВКонтакте, Instagram, MAX, Threads, Одноклассниках и YouTube. В WordPress проверены `h2`, `ul`, `ol` и отступы 12 пикселей между блоками. В TikTok без медиа проверен счётчик, подпись с фото проверена в тесте. В Instagram на 2789 символах выделены ровно 589 лишних символов и показан соответствующий маркер. Тестовая вкладка закрыта без сохранения.

Прошли 77 проверок в 9 наборах и отдельная проверка типов преобразователя. На синтетических данных проверены подготовка сообщения и передача в FAKE для Telegram, VK, двух адаптеров Instagram, Threads, двух адаптеров TikTok, YouTube и WordPress. Проверены отказ без согласования, превышение лимита текста и подписи, пустой материал и отдельный сценарий MASTER. MAX и Одноклассники доступны для предпросмотра. Реальных публикаций не было. [Применение на 14037](SESSION_HANDOFF.md).
