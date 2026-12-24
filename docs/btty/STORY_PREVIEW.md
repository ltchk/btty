# Story — Instagram, ВКонтакте и Telegram

Поручение владельца24.12.2026: сделать Story по открытому PostMyPost, mobile/desktop и обе темы, только14037. Утверждённая главная, ARTICLE, feed previews, рабочая14007/БД и реальные отправки не обновляются.

## Наблюдаемый референс

В исходной открытой вкладке805690196 уже выбран Story, три фотографии, аккаунты VK/Instagram/Telegram. Изучены оба режима и обе темы; исходные mobile/dark возвращены. Текст/медиа/получатели не менялись, draft не reload/save. Собственная временная reference-вкладка805690773 использована для пустого Story без сохранения/отправки/восстановления backup, затем закрыта. Изменение типа в ней вызвало обычное локальное автосохранение backup PMP; это не сохранение публикации.

Геометрия снята через видимые DOM/computed styles, symbols извлечены только из реально отображённых иконок. Приватный .local/reports/story-preview/reference.json содержит photo/empty modes/themes. Первые записи с именами desktop-light/mobile-light относятся к промежуточному режиму «Как на устройстве»; для принятия светлой темы используются записи *-light-confirmed.

| Параметр | Instagram | VK mobile | VK desktop | Telegram |
| --- | --- | --- | --- | --- |
| Ширина/max100% |411,25px|420px|472,5px|344,53125px|
| Соотношение |9:16|1:1,78|1:1,78|9:16|
| Медиа |contain|cover|cover|cover|
| Радиус карточки |0|0|7px|6,38021px|
| Avatar |28px|28px|31,5px|нет|
| Header padding |7px7px0 mobile /17,5px14px28px desktop|7px6,118px0|8,75px8,75px0|нет|
| Имя font/line |12,25/15,7413|12,25/13,9895|12,25/15,7413|нет|
| Date font/line |12,25/15,7413|10,5/12,243|11,368/13,9826|нет|
| Progress height |2px|2,625px|3,5px|нет|
| Footer |reply38,5px + like/share35px|like43,75px + reply35px/share/more|like49px + reply35px/share|нет|

Общий stagepadding73,5px14px, labelpadding3,5px10,5px/radius13,125px/margin-bottom14px. Instagram gradient label прежний feed; VK#0080ff; Telegram#3f9ed9. Instagram stagewhite/black; VK#ecedf0/#0a0a0a mobile, #edeef0/#141414 desktop; Telegramwhite/#0f0f0f. Story media backgroundblack IG/VK; пустой Telegramwhite/#282e34. Текст/элементы IG/VK белые поверх медиа независимо от темы. Telegram не использует feed wallpaper, канал/время/счётчик feed в Story отсутствуют.

Instagram mobile footerblack/padding10,5px7px; desktopheight131,25px/gradient/padding0 14px14px. Header gradientrgba(38,38,38,.8)→transparent; avatar mobile margin0 7px, desktop0 7px0 0. Date opacity.6 Instagram; VK.84 mobile/.72 desktop. Reply border#dbdbdb/radius43,75/pad18,375/font12,25. VK footer gradientblack.24, mobile прозрачные controls/replyborderwhite.6; desktop фонrgba(51,51,51,.9)/border#424242, footer-more скрыт, header-more показан. Carousel arrows mobile, полоски прогресса в обоих режимах. Telegram arrows и отдельный safe rich body под frame с отступом14px/font14/line19,6/max600px. Без медиа остаётся пустая provider shell; никаких фиктивных изображений.

## Реализация и границы

StoryPreview подключён только к SOCIAL/story для instagram/instagram-standalone/vk/telegram. Native VideoOrImage переиспользован, autoplay=false. Локальный индекс переключает только кадр предпросмотра; progress buttons/стрелки с русскими aria-label не меняют source media, формат, аккаунты, текст или настройки. При смене версии/списка медиа компонент получает новый key; индекс ограничен текущим числом файлов. В Instagram/VK текст не рисуется поверх фото: референс его там не выводит. Текст остаётся в редакторе и immutable snapshot. Telegram использует прежние detached linkification и safe RichPreview; spoiler скрыт до hover. Нет raw HTML, metadata fetch, remote story assets или фиктивных метрик.

Имя/аватар — из защищённого account projection; не подменять username демонстрационным аккаунтом. Дата — createdAt материала или время открытия нового draft. Системный BTTY шрифт и500 сохранены; копирование default400 PMP не выполнялось. Статические наблюдаемые symbols — public/btty-preview/story/icons.svg, только внутри Story.

## Предупреждения и отправка

Выбранный Story остаётся активным даже при несовместимом аккаунте. Уже существующее предупреждение неподдерживаемого формата и значок на аватаре сохраняются. Для UNKNOWN/unverified Story добавлено точное предупреждение о неподтверждённой поддержке с тем же avatar badge и помощью «Как исправить?». Сообщение не обещает автоматическую публикацию в ленту: у Бэтти такой fallback нарушил бы подтверждение конкретного формата. Поддержка определяется прежними серверными capabilities. Resolver, native transport, protected save/review/schedule/dispatch и схемы не меняются. Видимый preview не подтверждает возможность отправки; реальные отправки по-прежнему запрещены.

## Проверки

Три целевых DOM-проверки PASS: навигация Story не меняет source media; пустая Story не создаёт фиктивную картинку; Telegram caption сохраняет безопасные strong/spoiler/URL, video autoplay=false. В первом запуске2/3 прошли, третья проверка использовала неверный selector tg-spoiler вместо существующего safe span.b-telegram-spoiler; исправлен только тестовый selector и повторена только эта проверка — PASS. Новых широких API/backend suites нет: эти пути не менялись.

Одна production frontend build PASS: compile2,2min, встроенный TypeScript24,9s, static generation завершена. После сборки выполнены только локальные CSS-уточнения VK date opacity и Telegram caption color/blank lines через прежний acceptance CSS overlay; второй сборки нет.

В собственной вкладке805690792 прошли24/24 состояния:3 площадки × mobile/desktop × light/dark × с двумя фото/без фото. Предупреждения unsupported Telegram/VK и unverified Instagram отображаются под редактором и в трёх avatar badges; Story остаётся активным. В исходных reference/пользовательских BTTY drafts текст/медиа не менялись, reload/save не выполнялись. Собственный тестовый черновик один раз перезагружен для загрузки обновлённого CSS и заново наполнен через штатный редактор/существующую медиатеку; никаких новых материалов, approvals, schedules, commands или media uploads не сохранялось.

- Численная сверка24 уникальных состояний: по34–37 свойствам для IG/VK, по17–20 для Telegram; widths/aspects/header/footer insets, fonts/colors/gradients/borders/date opacity, avatar geometry и image fit совпали. Desktop VK height841,0469px против841,0391px референса: субпиксельное отклонение0,0078px. Намеренно не сравниваются разные account names/body length и утверждённые500 вместо default400 PMP. Результат — comparison.json; raw matrix28 записей включает4 точечных повторных замера VK desktop после исправления opacity. Первая сверка дополнительно обнаружила неверное точное сопоставление класса fallback avatar в проверочном скрипте; сопоставление по class token исправлено без изменения продукта.
- Медиа: использованы2 прежних локальных файла из stage5-медиатеки, включая квадратное фото референса1000×1000. Новых файлов/fixture writes нет. Оба кадра доступны, переключение назад/вперёд сохраняет source media/text/recipients во всех3 renderers. Проверены image loaded и fit contain Instagram/cover VK+Telegram. Наблюдаемый reference использует3 portrait-фото; этот тест не заявляет pixel comparison разных исходных изображений, длительности/кодеков видео или всех соотношений сторон.
- Story→Post→Story в Telegram сохраняет содержимое; feed renderer возвращается в Post, только соответствующий format badge исчезает и снова появляется при Story. Другие назначения не меняются. Body/source URL остаётся в материале.
- Физическая ширина390px: VK/IG cards362px, Telegram344,531px; все изображения загружены, horizontal overflow0. Viewport reset; тема собственной вкладки возвращена к исходной dark, оставлена mobile Instagram Story с2 фото/3 выбранными аккаунтами для приёмки.
- Последние CSS-правки проверены точечно: VK desktop date opacity.72 в обеих темах с фото и без; mobile.84. Telegram link#1f8cf9, пустые исходные абзацы сохраняют19,6px строки, source strong и URL прежние. Обновлены итоговые снимки VK/Telegram. Прежние независимые проверки после этих CSS-правок не повторялись.

Приватные артефакты — .local/reports/story-preview/{reference,btty-matrix,comparison,interactions,narrow,caption-final,final-state}.json; снимки instagram-mobile-light.jpg, vk-desktop-dark.jpg, telegram-desktop-dark.jpg, editor-with-warnings-dark.jpg. Фото/скриншоты/DOM private data исключены из Git. В консоли нет новой ошибки Story renderer; сохраняются прежний CopilotKit runtime_info404 (ИИ не подключён) и ошибки CSS браузерного расширения Grammarly. Их исправление не входит в эту задачу.

Stock monitor story-reference-preview exit0: entry46,21/end44,26/min44,26GiB, pressure1, normal40/emergency25/cold60, Docker4CPU/6GiB. Прогноз1,5GiB был оценкой; наблюдаемая разница свободного места1,95GiB включает сборку и изменения host swap, запас выше40GiB. Install/pull/очистка/миграции не выполнялись. Все7 исходных рабочих container IDs/images возвращены healthy; working-unchanged.json обновлён после завершения, sameIdsAndImages=true/migrationOrDeployment=false. Монитор завершён. Предпросмотр14037 оставлен доступным;14007/его БД/real transport без обновления. Остановиться до визуальной приёмки, без merge.
