# ВКонтакте — предпросмотр SOCIAL

Поручение владельца24.12.2026: воспроизвести feed preview ВКонтакте в mobile/desktop по открытому PMP, проверить обе темы как Telegram/MAX. Дополнительно сравнить MAX photo radius и Telegram photo composition. Только изолированный14037; ARTICLE/главная/14007/рабочая БД/real transport не обновляются.

## Источник и геометрия

Открытый create=post в проекте384225 исследован без изменения текста, медиа, получателей и без сохранения. Владелец добавил квадратное фото арбориста. Переключались только режим preview и тема; исходные dark/mobile возвращены. Computed measurements сохранены приватно в .local/reports/vk-preview/reference-{device}-{theme}.json.

| Параметр | Mobile | Desktop |
| --- | --- | --- |
| Ширина карточки | 481,25px, max100% | та же |
| Radius / border | 17,5px /1px | 10,5px /1px |
| Header top / sides | 10,5 /14px | 14 /17,5px |
| Аватар | 28px | 35px |
| Name font / line | 13,125 /18,375px | 12,25 /17,15px |
| Body font / line | 13,125 /17,5px | 12,25 /17,5px |
| Body top / sides | 7 /14px | 10,5 /17,5px |
| Фото | 479,25px квадрат, без radius | то же |
| Footer top / sides / bottom | 10,5 /14 /7px | 14 /17,5 /12,25px |
| Реакции | pills42×28px, gap7px | plain28×28px, gap7px |
| SVG реакций | 21px | 21px |
| Дата / просмотры | дата в хедере, глаз + условное1 внизу | дата внизу, просмотры скрыты |

Дата из фактического createdAt материала или времени открытия нового черновика, формат «24 дек 2026»; не фиктивная дата. Ссылки light#2d81e0/dark#529ef4.

Label VKontakte: #0080ff, white14px/19,6, padding3,5px10,5, radius13,125, margin-bottom14. Stagepadding73,5px14. Шрифт BTTY и утверждённый weight500 сохранены. Mobile light stage#ecedf0/card#fff/ink#000/border#e2e3e6; desktop#edeef0/#fff/#000/#dce1e7. Mobile dark#0a0a0a/#19191a/#e1e3e6/#141415; desktop#141414/#222/#e1e3e6/#363738. Mobile action backgrounds#f2f3f5 light/#232324 dark; icon#818c99/#aaaeb4. Desktop icons#99a2ad/#828282.

В PMP VK снимает rich marks, сохраняя текст, абзацы и ссылки. Поэтому только preview получает detached-DOM plain-mark transformation; body активной версии не переписывается. Safe RichPreview остаётся фильтром React nodes, произвольные handlers/classes/scripts не выводятся. SVG sprite реакций/more/next — статические наблюдаемые symbols открытого референса, public/btty-preview/vk/icons.svg; глобальный набор иконок не заменён.

Фото идёт после текста с top10,5px. Foreground contain, backdrop cover/scale1,1/blur10px/brightness.7, без скругления IMG. Video оставлен на прежнем VideoOrImage autoplay=false; несколько файлов — ограниченная сетка. Точное сравнение с референсом относится к показанному одному квадратному фото, не ко всем возможным media layouts.

С фото mobile link widget:35px thumbnail/r7, title13,125/17,5, domain11,375/14, next17,5px. Desktop — domain-only строка. No-media fallback использует те же реальные metadata; его геометрия не заявляется точной копией ненаблюдавшегося состояния PMP. useSocialLinkPreviewData переиспользует прежний debounced500ms, stale-safe, project/session-guarded metadata API и локальный normalized raster endpoint. Прямых remote img/новых серверных fetch или обхода SSRF-защиты нет. Удаление control меняет только settings.bttyLinkPreview, не body.

## Изолированные данные

Фото взято из observed pageAssets по текущему visible source, сохранено только в .local/reports/vk-preview/reference-photo.jpg. В public/Git исходное фото не включается. Идемпотентный fixture helper с --reference-photo проверяет DATABASE_URL stage5 и FRONTEND_URL localhost14037, создаёт новый UUID-файл и отдельный Media только в восстановленной тестовой копии. Старые media/IDs/файлы не перезаписывает. Дополнительные аккаунты/реальные credentials/форматы этим шагом не подтверждаются.

## Сопутствующие фото

MAX: контейнер уже имел правильный radius5,83333px, но native IMG наследовал глобальные10px. Теперь явно IMG/video radius0 внутри клипующего контейнера; внешний radius не меняется.

Telegram: single-photo mobile bubble334,5px с border1px, frame332,5px; desktop bubble/frame376,25px. Mobile channel header скрыт при media, desktop остаётся. Foreground contain, backdrop scale1,3/blur30px/brightness.75; IMG radius0, внешний bubble clip14px. Mobile media-bottom5,754px и footer15,75px; desktop media-bottom4,998px. Натуральное соотношение сторон ограничивается замеренными max dimensions; точная сверка относится к текущему квадратному фото. Text-only typography/geometry/spoiler/link preference и count1 прежние.

## Выполненная приёмка

Одна инкрементальная production frontend-сборка и встроенный TypeScript PASS. Собранный client chunk проверен на окончательный date-only formatter. Финальная светлая ссылка уточнена штатным scoped CSS overlay, без второй тяжёлой сборки: #2d81e0 подтверждён в новой вкладке в mobile/desktop. Первоначальные четыре замера и последующие final color checks сохранены отдельно в matrix.json; это не повторная широкая матрица.

Stock monitor vk-reference-preview exit0: entry45,46/exit45,50GiB, minimum44,46GiB, normal40/emergency25/cold60, Docker4CPU/6GiB. Ни install/pull, ни дополнительная очистка не выполнялись. Все7 исходных рабочих container IDs/images восстановлены healthy; proof social-workspace/working-unchanged.json: sameIdsAndImages=true, migrationOrDeployment=false. Монитор завершён, фоновых проверок не оставлено.

Chrome-приёмка — собственные временные черновики805690703/805690706. Пользовательские unsaved drafts и референс не сохранялись/не перезагружались. Предыдущий проверочный черновик закрыт, окончательная вкладка805690706 оставлена владельцу на14037 с VK/photo/dark/mobile. В проверках не нажимались save/approve/schedule/dispatch; материал/согласование/команда отправки не создавались.

- VK mobile/desktop × light/dark:4/4. Card481,25/photo479,25px, avatar28/35, body13,125/12,25, radius17,5/10,5, footer45,5/54,25px; даты/просмотры/реакции и фоны соответствуют замерам. Weight500 сохранён. Локальный SVG загружен, реакции видимы на снимках.
- Body rich bold в источнике сохранился, в VK preview marks сняты; текст/абзацы/кликабельный URL остались. Удаление link control скрывает VK widget, сохраняя исходный body URL; восстановление возвращает widget. Реальные title/normalized image Editor.js загружены из защищённого локального API, natural1000×525. Без фото metadata card также загружается, overflow0; точная геометрия такого ненаблюдавшегося PMP состояния не заявляется.
- Фото1000×1000 из текущего референса выбрано штатной медиатекой; видимый VK foreground contain, square/no radius и blurred fill. Width280 resizer: card251/overflow0; double-click возвращает565. На реальном viewport390 VK card362/photo360, overflow0 в обоих device режимах; separator скрыт. Временный viewport сброшен.
- Независимость версий: правка MAX body не изменила исходный VK body; удаление фото только VK не удалило Telegram photo. Три получателя сохранились при переключении tabs. Проверочные изменения не сохранены.
- Telegram photo mobile/desktop × light/dark:4/4. Bubble334,5/frame332,5px mobile и376,25px desktop, header hidden/visible, footer15,75/19,25px, IMG radius0, contain, backdrop blur30/brightness.75/scale1,3. Фото загрузилось1000×1000. Text-only/спойлерная матрица прежнего шага повторно не запускалась, поскольку соответствующие пути не менялись.
- MAX photo mobile/desktop × light/dark:4/4. Card393,75px, frame365,75px/radius5,83333, IMG radius0, object-fitcover. UNKNOWN warning сохранился; возможности/отправка MAX не подтверждались и не разблокировались.

На странице остаётся прежнее сообщение CopilotKit runtime_info_fetch_failed404 (ИИ не подключён); Chrome Grammarly также пишет ошибку своего extension stylesheet. Ошибок нового renderer/падения React в проверке не наблюдалось. Эти внешние/прежние сообщения не исправлялись расширением объёма задачи.

Приватные снимки: .local/reports/vk-preview/{mobile,desktop}-{dark,light}.jpg, telegram-{mobile,desktop}-dark.jpg, max-mobile-dark.jpg, viewport-390.jpg. Параметры/результаты — matrix.json/photos.json/interaction-results.json. Исходная фотография, metadata cache, DB fixture data и screenshots не входят в Git. Серверный writer/guards/DB schema и рабочий14007 не обновлялись. Остановиться до визуальной приёмки.

## Уточнение без фотографии — отдельная карточка ссылки

После удаления фотографии владелец поручил сначала сверить открытые вкладки, затем исправить все отличия только в14037 и проверить mobile/desktop × light/dark. Предыдущий fallback no-media и оговорка о ненаблюдавшемся состоянии выше заменены этим уточнением; photo branch остаётся прежней.

В актуальном PMP наблюдается отдельный link block, а не полноразмерный вариант compact widget:

| Параметр | Mobile | Desktop |
| --- | --- | --- |
| Outer width / height при card481,25px | 465,25 /387,703px | 479,25 /263,195px |
| Outer aspect / margin | 1,2:1 /10,5px7px0 | auto /10,5px0 0 |
| Border / radius | 1px /8,75px | 0 /0 |
| Cover width / height | 463,25 /320,953px | 479,25 /213,945px |
| Cover geometry | flex remainder, object-fitcover | aspect2,24:1, object-fitcover |
| Caption padding / gap | 14px /3,5px | 8,75px17,5px /2px |
| Title font / line | 14 /17,5px | 12,25 /15,75px |
| Domain font / line | 12,25 /15,75px | 11,375 /14px |
| Bookmark | 24,5px, top/right8,75px, white | скрыт |
| Порядок | body → ссылка | ссылка → body |

Mobile светлый фон#f5f5f5/border#d7d8d9, тёмный#232324/border#363738. Desktop background#f1f2f5 light/#333 dark. Domain#818c99 light/#828282 dark. Заголовок использует inherited card ink; утверждённый BTTY weight500 остаётся. Мобильное IMG имеет нижние radius8,75px, верхние углы клипуются outer card; desktop IMG radius0.

VkPreview использует отдельные cover/caption nodes только при отсутствии media; общий b-vk-content упорядочивает no-media link перед body исключительно в desktop через CSS order. При compact/photo режиме DOM содержимое ссылки и прежние параметры сохранены. Bookmark — уже включённый ранее observed SVG symbol, с его правильным28×28 viewBox. Description/chevron для no-media не выводятся, домен без завершающего слеша. Исходный rich body/settings/media не переписываются.

Metadata берётся из прежнего useSocialLinkPreviewData; RPC/SSRF guard/normalized raster/cache/tenant access без изменений. Если image недоступна, card не резервирует пустой большой cover, остаётся безопасный title/domain fallback. Удаление control по-прежнему меняет только settings preference и не убирает URL из body. Нет новых внешних запросов/credentials/таблиц/миграций/transport calls.

Замеры четырёх состояний референса — .local/reports/vk-no-photo/reference.json. Текст/медиа/получатели референса не редактировались и не сохранялись, исходные mobile/dark возвращены. Пользовательский несохранённый черновик Бэтти не перезагружать; новая сборка проверяется в собственной вкладке.

Приёмка no-photo: одна production frontend-сборка/встроенный TypeScript PASS, stock vk-no-photo-preview exit0. Entry45,49/exit44,43GiB, minimum44,43; normal40/emergency25/cold60, Docker4CPU/6GiB соблюдены, без install/pull/дополнительной очистки. Все7 исходных рабочих container IDs/images возвращены healthy; migrationOrDeployment=false. Монитор завершён.

В собственной вкладке805690712 проверены4/4 mobile/desktop × light/dark. Численная сверка с сохранёнными computed measurements референса:24 свойства на каждое сочетание (outer/cover/caption geometry, фон/цвет/отступы, видимые title/domain fonts, bookmark), включая порядок link/body, PASS. Картинка Editor.js1000px загружена из прежнего normalized local endpoint. Mobile outer465,25×387,703 и cover463,25×320,953; desktop outer479,25×263,195 и cover479,25×213,945. Description/chevron отсутствуют; домен без слеша; mobile bookmark24,5px, desktop hidden. Ширина поста481,25px и утверждённый weight500 сохранены.

Control delete/restore PASS: card скрывается/возвращается, исходный editor HTML совпадает, URL остаётся в body, data-link-only сбрасывается при выключении. Переход к фото из существующей тестовой медиатеки: photo479,25px, compact thumbnail35px, большого cover нет, overflow0; после удаления только из проверочного черновика no-photo layout возвращается. На viewport390 mobile post362/link346px, desktop link360px, overflow0 в обоих режимах; viewport сброшен. Новые материалы/approval/schedule/dispatch не сохранялись, существующие пользовательские несохранённые вкладки не перезагружались. Референс вернулся к исходным mobile/dark. Новая вкладка оставлена для приёмки в mobile/dark без фотографии.

Артефакты только приватно: .local/reports/vk-no-photo/reference.json, btty-matrix.json, verified-comparison.json, interaction-results.json, {mobile,desktop}-{dark,light}.jpg и viewport-390.jpg. Предыдущие частичные screenshots до исправления не являются итоговой приёмкой. Первое открытие новой вкладки попало в короткое startup502; после ready выполнена перезагрузка исключительно этой пустой проверочной вкладки, штатный preview загрузился. Повторять прежние API/unit/Telegram/MAX широкие матрицы не требовалось: network boundary, writer/DB schema и остальные renderers не изменялись. Рабочий14007 и реальные отправки прежние, merge не выполняется.
