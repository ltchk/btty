# AGENTS.md — постоянные инструкции Бэтти

## Текущее разрешение — отдельный редактор SOCIAL, визуальная приёмка

Владелец разрешил переработать только редактор самостоятельных публикаций в изолированном предпросмотре14037: отдельный экран без глобальных панелей, проект/действия/закрытие сверху, выбранные аккаунты вертикальными закладками, текст/медиа в центре, динамический preview справа, тип Пост/История/Reels внутри. Получатели выбираются отдельными кнопками над текстом; вкладки не меняют получателей; COMMON/«Общий контент»/«Все» не отображаются ни при каком числе аккаунтов. Без аккаунтов доступны текст/медиа; добавленный аккаунт получает снимок активного текста/медиа, далее текст, медиа, формат, настройки и время независимы. Не перезаписывать SOCIAL-версии техническим COMMON; ARTICLE не менять. Сохранить индивидуальные версии, медиатеку, историю и защищённые review/schedule API. Главная, ARTICLE-редактор, шрифт/иконки/логотипы/палитра и рабочая версия14007 не меняются. Запрещены рабочий deployment/миграции, реальные отправки и новые интеграции. Последующее уточнение редактора: убрать поле названия и подпись «Куда опубликовать»; Post/Story/Reels/Shorts/Clips, компактные аккаунты, текст/медиа в одной карточке; «В черновик»/«Выбор даты»/«Согласовать» со списком отдельно снизу. Лист672px центрирован в левой области независимо от закладок, правый preview ограничен566,67px, мобильная карточка393,75px. Геометрия/локальные цвета действий сняты с открытого референса, новые тесты/браузерная приёмка отменены владельцем. Хедер принят владельцем; тему вернуть вниз слева, верхнюю строку редактор/согласование/расписание/история убрать. Закладки компактные с иконками сетей, только выбранные аккаунты. Владелец прямо отменил дополнительные проверки: сборка/запуск предпросмотра, без нового запуска тестов и браузерной приёмки; проверяет самостоятельно. Затем остановиться до визуального согласования. Нормальные40/25/60GiB и Docker4CPU/6GiB сохраняются; сборка требует временной остановки рабочих сервисов с последующим запуском тех же ID/images/volumes без новых миграций.


Уточнение SOCIAL: по выделению текста показывать компактную плавающую панель форматирования как в предоставленном референсе. Использовать текущий native Tiptap через opt-in slot/schema additions только для SOCIAL; команды работают с активной индивидуальной версией через прежний protected save. Сохранять выделение, ограничивать панель viewport, снимать portal/listeners при смене аккаунта. Read-only/busy не допускают форматирования; рабочий14007 и ARTICLE без обновления. Тесты/браузерную приёмку по-прежнему не запускать, владелец проверяет сам.

Уточнение SOCIAL: блок «Ссылка» под инструментами управляет отдельным preview preference активного аккаунта, не удаляет ссылку из body. Сохранять preference в версии через прежний защищённый save/review hash; не затрагивать ARTICLE/14007 и не разблокировать real transport.

Последнее уточнение SOCIAL: владелец вернулся к последним трём formatting buttons и разрешил изучить их в открытом референсе. Порядок: spoiler (dots), inline code (curly braces), preformatted block (angle brackets). Telegram preview скрывает spoiler, раскрывает при наведении и снова скрывает при уходе курсора как референс; source text остаётся в материале. Поддерживать прежний span[data-btty-spoiler] и tg-spoiler, не ослаблять безопасный HTML renderer. Только14037; точечная проверка этих команд в отдельной вкладке без сохранения пользовательских черновиков, широкие тесты не повторять.

Уточнение SOCIAL: владелец разрешил загрузку title/description/image сайта для link preview только14037. Переиспользовать mandatory pinned-DNS SSRF guard, bounded requests/redirects, inert HTML, raster normalization и tenant-scoped image cache через session guard; никаких запросов к внутренним адресам/прямых remote img в браузере. Узкие проверки нового network boundary обязательны; новая браузерная приёмка остаётся владельцу. Рабочий14007, DB/migrations/реальные отправки прежние.

Уточнение SOCIAL: владелец попросил сравнить открытые Chrome-вкладки и сделать именно Telegram preview как в PMP: фон, label, fixed bubble, отличия device font/insets/footer. Допускается это точечное браузерное сравнение mobile/desktop; остальные тестовые матрицы не повторять. Исходный unsaved draft не reload/save; новая сборка проверяется в отдельной вкладке14037. Остальные previews/ARTICLE/14007 прежние. Параметры/источники — docs/btty/TELEGRAM_PREVIEW.md.

Уточнение SOCIAL: добавить изменение ширины правой панели перетаскиванием её левой границы как в открытом PMP. Сохранить исходную ширину, компактный незаметный separator с подсветкой при наведении, независимость текста/версий/получателей, текущий mobile layout. Только14037; ARTICLE/главная/14007 и серверные механизмы без обновления. Проверка — точечный drag/collapse/mobile, без повторения прежних широких тестов; пользовательский unsaved draft не трогать.

Последнее поручение: сделать именно MAX feed preview по открытому PMP, mobile/desktop и обе темы, с такой же целевой проверкой, как Telegram. В референсе MAX использует одинаковую393,75px карточку/14px текст в двух режимах, отдельный однотонный фон и Max label. Сохранить Telegram/ARTICLE/главную/14007 и server gates. Тестовый MAX-аккаунт допускается только в существующей изолированной stage5-копии: UNKNOWN, без реального коннектора/учётных данных/подтверждения форматов или отправки. Проверять в отдельной вкладке, не изменять пользовательские unsaved drafts. Параметры/результаты — docs/btty/MAX_PREVIEW.md.

Последнее поручение: VK feed preview по открытому PMP, mobile/desktop и обе темы; целевая браузерная проверка как Telegram/MAX. Проверить и исправить MAX photo radius и Telegram photo composition по добавленной владельцем фотографии. Только14037; прежний запрет дополнительных проверок для этих задач superseded. Фото референса только в приватной изолированной тестовой медиатеке, не в Git/public. USER unsaved drafts не менять/не сохранять. Сохранять server gates, ARTICLE/главную/14007. Параметры/результаты — docs/btty/VK_PREVIEW.md.

Уточнение VK: после удаления фотографии владелец разрешил привести именно no-media link card к PMP в mobile/desktop и обеих темах. Mobile: отдельная1,2:1 карточка/рамка/закладка/заголовок+домен; desktop: обложка2,24:1 и подпись над body. Убрать лишние description/chevron, сохранить исходный URL и protected metadata/settings flow. Только14037; исходные unsaved drafts не reload/save. Целевая browser matrix и одна инкрементальная frontend build, без повторных широких suites. Photo preview/Telegram/MAX/ARTICLE/главную/14007/server gates не перерабатывать. Результат — VK_PREVIEW.md.

Последнее поручение: Instagram feed preview по открытому PMP, mobile/desktop × с фото/без × light/dark, только14037. Переиспользовать native media/slider/plain-text conversion, сохранить server capabilities/review/delivery; отсутствие фото в preview не подтверждает возможность отправки. Отдельная собственная reference-вкладка допускается для чтения пустого состояния без восстановления/редактирования пользовательского backup; исходный unsaved draft не менять/reload/save. Одна инкрементальная frontend build, целевая browser matrix; прежние VK/Telegram/MAX/API широкие проверки не повторять. Статические observed icons только в preview, BTTY шрифт/weight500/палитра других разделов прежние. Параметры/результаты — docs/btty/INSTAGRAM_PREVIEW.md.

Последнее поручение: Story previews Instagram/VK/Telegram по открытому PMP, mobile/desktop и обе темы, только14037. Разрешены одна инкрементальная frontend build и целевые browser проверки, включая предупреждения на аватаре/под редактором для неподдерживаемого или неподтверждённого Story. Не переносить автоматический fallback в feed: protected server capabilities/review/dispatch прежние. Исходный пользовательский reference draft не менять/save/reload; отдельная пустая reference-вкладка только для наблюдения. ARTICLE/главная/feed previews/14007/DB без обновления. Параметры/результаты — docs/btty/STORY_PREVIEW.md.

Уточнение Story25.12: владелец отклонил сообщение об unverified Instagram Story. Composer показывает только референсные recipient/media notices, server capability/save/review/dispatch guards не ослаблять. Без выбранных аккаунтов right preview пуст, сообщение «Пожалуйста, выберите аккаунты для публикации.». Telegram Story: wallpaper, contain с полями вместо crop, too-wide warning и >1 media error с avatar badge. Story upload row: Загрузить/clipboard/до10, без Создать историю. Miniatures natural ratio/102,617px high и native ReactSortable за всю картинку, только SOCIAL; ARTICLE/14007 прежние. Использовать именно вертикальное фото, полученное через observed page assets референса, только приватная stage5 media. Одна build и точечные проверки новых состояний/drag/upload, без повторения прежней24-state матрицы. Отчёт — STORY_PREVIEW.md, раздел исправлений.

Уточнение25.12 — upload/drag: заменить отдельный Editor Uppy Dashboard только в SOCIAL на pending thumbnails с локальной миниатюрой/preloader/тонкой per-file полосой, как attachment progress в референсе; транспорт/Uppy/ошибки/защищённое прикрепление прежние. Пока нет server result, pending не добавляется в material media. Blob URLs и listeners освобождать. При drag floating preview + полностью невидимый placeholder, без полупрозрачного дубликата; native ReactSortable переиспользовать с SOCIAL-only fallback. Только14037/одна сборка/целевые проверки, ARTICLE/14007 прежние. Если Chrome file permission отсутствует, не включать его и не объявлять end-to-end upload проверенным.

Уточнение25.12 — выбор аккаунтов/настройки: устранить двойной remount native editor при снятии последнего аккаунта; сохранение идентичного буфера при select/deselect не должно мерцать. Явное переключение разных версий пересоздаёт editor session, callbacks остаются latest-ref, независимые данные сохраняются. Reference preferences Telegram/VK/Instagram выводятся сразу под editor только активного аккаунта, сохраняются в его revision.settings через прежний protected save/approval hash. MAX без лишней панели, прочие native fields прежние. Это UI/preferences, не реализация реальных provider operations; real transport заблокирован. Разрешены одна build и узкие regression/browser checks только14037, без изменений пользовательских drafts/working DB.

Уточнение25.12 — объединённые настройки: владелец отклонил активную-площадочную панель и потребовал reference union всех выбранных аккаунтов. Заголовок h5/крестик над рамкой2px/radius7,29167/padding14; header36,75px/gap7/title15,75px. Закрытие только скрывает блок, шестерёнка в SOCIAL native toolbar открывает его обратно без изменения настроек. Общие ключи dedupe; изменение применяется только совместимым выбранным platform revisions, несовпадение показывается mixed. При смене активной вкладки состав блока не меняется. Защищённое сохранение/approval hash/real dispatch guards прежние, ARTICLE/14007 без обновления. Одна build и точечные union/mixed/close/browser проверки.

Уточнение Editor.js: владелец попросил подключить editorjs.io вместо штатного текстового редактора. Только SOCIAL/14037, без ARTICLE/главной/working14007/DB migration/real transport. Пакет @editorjs/editorjs2.31.7 закреплён в root manifest/lock; добавлен инкрементально в retained preview через pnpm10.6.1/Node22.23.4, scripts отключены. Не повторять установку и не запускать clean install. JSON blocks служат только UI; adapter сохраняет прежний HTML/format и protected snapshots/settings/media/history/review API. Медиа/Uppy/media reorder/emoji/preferences переиспользуются из native Editor через opt-in textEditor/commands slot. Старые HTML lists/quote/code/links/spoiler должны открываться без миграции; loader/readonly/stale callbacks и before-action flush защищают версии. Нужны узкие tests адаптера/DOM, одна production frontend build и browser checks/reopen только собственного isolated draft, затем docs/commit/push/остановка. Ресурсы перед build повторить: после npm ожидаемый расход оказался выше первоначального, normal40/emergency25/Docker4/6 прежние, новых downloads/очисток не делать.

Разовое разрешение завершения Editor.js: владелец явно разрешил дополнительно до1,5GiB на финальную incremental build и save/reopen только14037 при текущем диске ниже40GiB. Аварийный порог25GiB, Docker4CPU/6GiB, без новых downloads/install/очистки, без обновления14007. Постоянные40/25/60 и stock monitor не менять; приватный in-memory wrapper ограничивает дополнительный расход1,5GiB и закрывается с завершением.

Handoff Editor.js завершён: docs/btty/EDITORJS_SOCIAL.md.28 targeted tests/5 suites, frontend production build/types и targeted backend types PASS. Два save/reload цикла собственного isolated draft подтвердили независимые Telegram/VK text/media, spoiler/bold/link/quote/ol/photo/settings. Найдено удаление SOCIAL spoiler серверным canonicalArticle; canonicalSocial включает только tg-spoiler/data-btty-spoiler в прежний safety boundary и immutable revision/hash. ARTICLE default/approval gates/transport прежние; только API overlay14037, без backend image/DB migration/working14007 update. Light/dark и390px overflow0, screenshots/private acceptance.json. Последнее разрешение1,5GiB закрыто: final start39,83/min39,72/end40,71; API restart41,71; последний замер40,70GiB, pressure1–2, Docker4/6. Все7 working healthy/same IDs/images/volumes, monitors exit0; cleanup/downloads/merge/следующего этапа нет. Дальше ждать визуальной приёмки.

Уточнение Editor.js toolbar: владелец поручил только оформление по PMP на14037. Выполнен CSS-only overlay: rendered37,5px controls/21px icons/47px panel/radius10,5px/group5,25px/split1px и local light/dark palette/shadow/active accent. Нативные команды/набор инструментов/HTML bridge/save/ARTICLE/14007 прежние. Browser обеих тем/hover/active PASS на собственном saved fixture без data edits; узкий экран заново не заявлять (override не применился к измеряемой вкладке). Новой сборки/tests/install/restart/DB writes не было; disk40,64→40,61GiB. См. EDITORJS_SOCIAL.md, private editorjs-toolbar proofs.

Текущее поручение Editor.js: добавить inline buttons для bullet/numbered list, quote/preformatted block; панель строго над выделением, добавление блока слева перед текстом, placeholder «Напишите текст». Только14037; реальные sends/ARTICLE/14007 прежние. Владелец явно подтвердил ещё до1,5GiB на реализацию/одну incremental build/целевые tests+browser, emergency25GiB при текущих39,56GiB. Docker4/6, без install/download/очистки, stock monitor/постоянные40/25/60 не менять. Проверки на собственном isolated fixture, пользовательские drafts не трогать. Предыдущее исключение Editor.js закрыто; новое ограничено этим поручением.

Handoff расширения Editor.js: новые4 inline block formats/11 controls, panel над Range gap10px/clamp8, plus слева, placeholder «Напишите текст» работают только14037.7 tests/3 suites, одна production frontend build/types, browser4 formats/protected save+reload/light/dark PASS. Новый собственный fixture8b928942-62d3-4068-bc08-48063b54a7c6. Nested link popup привязан CSS anchors под @supports, проверен только Chrome. Source snapshots/settings/ARTICLE/working image/DB/real gates не менялись.

Разовое разрешение1,5GiB закрыто с фактом срабатывания guard: исходно39,557GiB, main compile/types PASS, первоначальный restore wait истёк на медленном ES. Resume restore sample37,39GiB/pressure1 пересёк дополнительный floor38,057 и остановил helper; следующий reserve38,39, перед единственным восстановлением прежнего gateway39,387, финально39,385. Наблюдавшийся кратковременный спад2,17GiB превысил выделенный резерв на0,67GiB; не заявлять соблюдение бюджета по финальному замеру. Источник колебания не установлен, очистки не было; emergency25 не достигнут. После возврата резерва только gateway стартован, all7 healthy/same IDs/images/volumes, новых build/restart основных сервисов не было. Мониторы закрыты, stock40/25/60/Docker4/6 неизменны. Подробности EDITORJS_SOCIAL.md/private editorjs-block-tools proofs. Дальше ждать визуального согласования.

Уточнение границ Editor.js: владелец разрешил CSS-only исправление только14037 с дополнительным бюджетом≤0,05GiB/emergency25, без сборки и остановки сервисов. Выполнено через прежний style overlay/nginx graceful reload: inline panel привязана к левому краю текстового контейнера CSS anchors, max-width ограничен его шириной; высота остаётся над Range с gap10px. Внутренний постоянный32px gutter для plus/settings, actions left0 вместо отрицательного смещения. Browser light/dark644px и узкий editor400px подтвердил границы; исходная тема/preview width565 возвращены, own fixture без записи. Все8 container ID/image/StartedAt совпали, working7 healthy. Артефакты≈52KB, итоговый диск39,34GiB; сборки/tests/install/cleanup/DB writes не было. Исключение закрыто, дальнейшие тяжёлые работы требуют обычного preflight или нового разрешения. Подробности EDITORJS_SOCIAL.md.

Коррекция центрирования Editor.js по следующему поручению владельца: панель предпочитает --b-inline-left (центр Range), CSS clamp сдвигает её только у границ редактора. Текущие фиксированные наборы11/4 controls задают width469/172px по существующей геометрии; обновлять expressions при изменении инструментов. Только14037 CSS overlay, без build/stop/install/DB writes; это завершение той же малой правки, без нового дополнительного расхода сверх0,05GiB. Nginx syntax/diff PASS, все8 ID/image/StartedAt/running прежние, диск41,33GiB. Browser центрирование не объявлять проверенным: соединение перестало отвечать после загрузки отдельного собственного fixture; save/send не выполнялись. Подробности EDITORJS_SOCIAL.md. Ждать визуальной приёмки.

Текущее поручение Threads: воспроизвести feed preview по открытому PMP только14037, mobile/desktop и обе темы. Владелец отдельно разрешил одну incremental frontend build с временной остановкой рабочих сервисов и возвратом тех же ID/images/volumes; рабочие приложение/БД14007 не обновлять. Оценка дополнительного расхода≤2GiB, постоянные40 normal/25 emergency/60 cold/Docker4CPU6GiB сохраняются; при недостаточном preflight остановиться. Без install/download/cleanup/реальных отправок/новых интеграций. Synthetic Threads fixture допускается только в существующей stage5-копии, UNKNOWN/scopes[] без credentials; server capabilities не расширять. Отдельная карточка только читает active version, ARTICLE/остальные previews не менять. Снятые размеры/проверки фиксировать в THREADS_PREVIEW.md; пользовательские reference drafts не сохранять. Первая сборка использована: compile/types/export и2 DOM tests PASS,4 browser device/theme состояния проверены; все7 working healthy/same IDs/images восстановлены. Runtime API стал доступен после истечения readiness wait, не запускать дубликаты. Найдено склеивание блоков Editor.js; исправление threads-preview-text.ts/source renderer готово,6 функциональных проверок PASS, но ещё не собрано/не развёрнуто. Владелец ответил «да» на повторную сборку только14037 с временной остановкой/возвратом прежних сервисов, расходом до3GiB и emergency25. Перед повторной фазой normal preflight вновь выше40GiB; разовое исключение входного порога не применяется. Повторно проверить startup floor непосредственно перед запуском. Во время новой нагрузки контролировать бюджет3GiB; при остановке обязательно вернуть прежние working containers, не пересоздавая их. Raw минимум37,268GiB при входе40,272 превысил оценку2GiB; не заявлять соблюдение бюджета по конечному остатку. Точный handoff — THREADS_PREVIEW.md; прежние исключения не переносить. Повторная фаза завершена:4 DOM tests/compile2,8мин/types36,9с/prerender/export/readiness/CSS PASS, monitor exit0; все7 working healthy/same IDs/images, volumes прежние. Исправленный renderer развёрнут только14037, browser desktop-dark/mobile-light подтвердил переносы и card393,75/font14/photo365,75; первая4-state геометрическая матрица переиспользована. Новые снимки/DOM proof приватные threads-preview/acceptance-fixed.json. Chrome не подключён, новая проверка во встроенном браузере; own fixture без Save/review/send. Тема dark/viewport возвращены, preview оставлен. Guard baseline40,566738/min38,566319/drop2,000420GiB; outer monitor earlier start41,569645 дал raw перепад3,003326GiB — не утверждать соблюдение3GiB для всех колебаний. End40,274891/pressure1–2/emergency25 не достигнут, монитор закрыт. Разрешение второй сборки использовано; остановиться до визуальной приёмки, без новой сборки/рабочего deployment/merge/отправки автоматически.

Текущее поручение YouTube: владелец принял Threads и разрешил отдельный YouTube feed preview по открытому PMP, mobile/desktop × light/dark, только14037. Явно разрешены до3GiB дополнительного расхода, одна сборка и временная остановка с возвратом прежних сервисов; emergency25GiB, рабочие версия/БД14007 прежние. Разовое исключение normal entry40: initial39,263439GiB, Docker4CPU/6GiB. Реальные отправки/рабочая миграция/новые внешние интеграции/install/download/cleanup/merge не разрешены. Reuse native media/settings.title, сохранить ACTIVE independent snapshot и protected server guards. Референс: mobile461,125px, desktop351,75px/cover147px, labelred, description отдельно600px. Уточнение владельца до сборки: сразу все3 режима Post/Story/Reels/Shorts/Clips и настройки площадки. Shorts411,25px/9:16, desktop aside63px вне media, mobile overlay внутри. Story в референсе остаётся feed-карточкой YouTube, без title/settings; это только отображение, не поддержка отправки/автоматический fallback. Родные DTO title/type/made_with_ai через прежний protected save; ключи остальных площадок не перезаписывать, при закрытии/смене типа сохранять настройки. Целевая проверка новых состояний/metadata duration/смены версии/настроек; прежние suites не повторять. После отчёта остановиться до визуальной приёмки. Не переносить исключение на последующие работы.

Handoff YouTube — завершён только14037:11 targeted tests/2 suites, одна compilation2,5мин/types26,9с/prerender/export/readiness/CSS PASS, monitor exit0. Browser12 состояний3 formats×2device×2themes, widths461,125/351,75/Shorts411,25, overflow0; local5s736×554 video paused/muted. Native title/type/made_with_ai сохранены через protected API в новом fixture f7baebf8-b102-49d8-bfdb-9f8eb9c6b93a, reload+GET подтвердили, закрытие/форматные переключения значения сохраняют. Финально Shorts/mobile/dark, preview tab оставлен. Capabilities youtubevideo/short_video прежние: контрактные post/story не разрешены, их previews не означают автоматический fallback или permission на отправку. Другие native provider keys сохраняются, но UI YouTube соответствует reference title/privacy/AI; server DTO/guards прежние. Рабочие7 healthy/same IDs/images/mounts,14007/DB/ARTICLE не обновлены, real sends/merge нет. Initial39,263439/min37,984520/maxdrop1,278919/end proof38,945343GiB, pressure1, emergency25 не достигнут; Docker4/6/постоянные40/25/60/stock scripts прежние. Разовое исключение3GiB и одна сборка закрыты, монитор завершён. Документ YOUTUBE_PREVIEW.md/private youtube-preview proofs; без новой сборки/рабочего deployment/merge/отправки автоматически, остановиться до визуальной приёмки.

Текущее поручение TikTok и YouTube title: разрешены до3GiB дополнительного расхода при initial38,944GiB, одна frontend build и временная остановка с возвратом прежних working containers. Обновляется только14037; emergency25GiB/Docker4CPU6GiB/постоянные40/25/60 прежние. Исправить floating title YouTube, TikTok Post/Story/Shorts mobile/desktop ×light/dark и native settings. Без install/download/cleanup/рабочих migrations/новых интеграций/real sends/merge. Preview synthetic TikTok только stage5-копия UNKNOWN/scopes[], без реального коннектора. Пустое media состояние — «Предпросмотр недоступен!», с медиа — reference TikTok player; Story отображение не разрешает отправку/автоматический fallback. Сохранять независимые версии и native DTO keys, чужие provider settings, protected save/review. Целевые проверки новых состояний/сохранения, предыдущие независимые suites не повторять. Исходные пользовательские unsaved tabs не reload/save; отдельные собственные вкладки. Ресурсный guard считать от исходного approved38,944GiB, не от позднего меньшего замера. После отчёта остановиться до визуальной приёмки.

Handoff TikTok/title — завершён только14037:11 tests/2 suites, одна compilation7,6мин/types67с/prerender/export/readiness/CSS PASS, monitor exit0. Browser12 фото-состояний3 formats×2device×2themes,3 empty formats, native local video mobile/desktop иdesktop light muted/paused; widths411,25/525/portrait358,75/radius0/14/font13,02/12,25/overflow0. YouTube floating field actual44,96875/outer48,96875, обе темы/empty/filled. Собственный fixture3ff872c7-7065-421a-8ed9-46e161415401 saved/reloaded/protected GET: native TikTok settings/privacy SELF_ONLY/AI/comment/duet/stitch, body/media1, UNKNOWN/formats[]; server guards/real send запрет прежние. Первый reload P2028 read timeout5000ms/5917ms, последующие GET/reloads PASS; timeouts не увеличивались. Декоративный audio label без загрузки музыки, видео без автозапуска/звука. Пользовательские unsaved tabs не reload/save. Все7 working healthy/same IDs/images/mounts,14007/DB/ARTICLE не обновлены. Approved38,944/min36,691788/max observed drop2,252212/end37,727364GiB, pressure1,25 не достигнут, Docker4/6/stock policy40/25/60 прежние. Монитор завершён, одна build и исключение3GiB закрыты; preview оставлен для визуальной приёмки. Не начинать новые build/deployment/merge/отправки автоматически. Отчёт TIKTOK_PREVIEW.md.

Текущее поручение Одноклассники: владелец явно разрешил до3GiB дополнительного расхода при initial38,728004GiB, одну frontend build и временную остановку с возвратом прежних working containers. Обновляется только14037; emergency25/Docker4CPU6GiB/постоянные40/25/60 прежние. Post/Story/Reels mobile/desktop ×light/dark по открытому PMP, целевые tests/browser/save-reload только собственного fixture. В референсе дополнительные настройки OK отсутствуют; не создавать фиктивные native fields. Пост — отдельная feed card, Story/Shorts — standalone body или unavailable, без автоперехода в ленту. Synthetic ok fixture только stage5-копия UNKNOWN/scopes[], без настоящего коннектора/credentials; capabilities/native validation/approval/dispatch прежние. Источники и пользовательские unsaved tabs не reload/save. Без install/pull/cleanup/рабочих migrations/новых интеграций/real sends/merge. После отчёта остановиться до визуальной приёмки.

Handoff Одноклассники — завершено только14037:7 tests/1 suite, одна compilation6,4мин/types2,6мин/prerender/export/readiness/CSS PASS, monitor exit0. Browser12 фото-состояний3 formats×2device×2themes,3 empty formats, local video4 device/theme states muted/paused/duration00:05, Story/Shorts standalone body и media сохраняются, Shorts warning badge. Card472,5/radius17,5 mobile/14 desktop/avatar31,5/28/body13,125/12,25, overflow0; scoped CSS correction icons21→14px без второй build. «Показать еще»1→2 media, settings union только совместимых платформ; дополнительных OK fields нет в reference. Собственный fixture3b54cf61-8643-46bf-ac65-cb15a0237b31 saved/reloaded с фото и видео, protected GET Post/body/media1/settings{}, UNKNOWN/formats[]; capabilities/validation/review/dispatch прежние. Вкладка Post/mobile/dark оставлена, user drafts не reload/save. Все7 working healthy/same IDs/images/mounts;14007/DB/ARTICLE не обновлены. Approved38,728004/min36,489128/max observed drop2,238876/end38,470726GiB, pressure1,25 не достигнут, Docker4/6/постоянные40/25/60/stock scripts прежние. Monitor завершён, исключение3GiB и одна build закрыты. Отчёт ODNOKLASSNIKI_PREVIEW.md; остановиться до визуальной приёмки, без новой build/working deployment/merge/send автоматически.

## Разрешение владельца — универсальный автопостинг, этап6

Этап5.1 принят после независимой визуальной проверки. Разрешены полные frontend/backend/orchestrator builds на существующих зависимостях, штатная авторизация без fixture issuer, свежая копия рабочей БД и обоих media volumes с проверкой восстановления, миграция на изолированной копии, затем рабочая миграция и deployment14007 после успешных проверок. Сохранить все существующие данные/историю и утверждённый UI; ARTICLE/SOCIAL/calendar/review/dispatch приёмка только через fake. Реальные отправки, ИИ/Make/внешние интеграции/DNS/VPS, merge btty/main и дальнейшие этапы не разрешены.

Постоянные40 normal/25 emergency/60 cold и Docker4CPU/6GiB сохраняются. После read-only аудита владелец отдельно разрешил удалить только Chrome Cache/Code Cache и четыре старых image tags editorial-a…d; другие caches/images/volumes/backups не трогать. Очистка выполнена адресно, без prune; после неё43,51GiB. Оценка этапа6≤8GiB (build6 + backup/restore/rehearsal/tests2). Перед каждой тяжёлой фазой повторять normal preflight, при недостатке остановиться. Предыдущие ресурсные исключения закрыты. После docs/tests/commit/push остановиться до итоговой приёмки.

## Handoff — этап6 реализован, ожидает итоговой приёмки

Рабочее14007 — universal-stage-6-readfix;7 healthy, normal AuthMiddleware/SessionGuard без fixture issuer/overlay,1048 runtime source hashes совпадают. Fresh backup/restore105 tables/957 rows/17 media, migrated copy107 и live migration прошли. Current107 tables/980 rows сохранены при backend-only read fix. Все первоначальные IDs/snapshots/media/history/review/commands сохранены; source v1/v2 совместимость и rollback12 SOCIAL tables проверены. Full frontend/backend/orchestrator builds,73 unit/10 suites,13 production HTTP-групп,8s PostgreSQL read regression HTTP200 и browser themes/widths/menu/panels/5 transitions прошли. Только read-only workspace snapshots получили RepeatableRead/15s после наблюдённого P2028; writer/review/dispatch limits и безопасность прежние. Отчёт — docs/btty/STAGE_UNIVERSAL_6.md.

Ресурсные исключения не использовались: все тяжёлые фазы прошли normal entry40, emergency25, cold60 и Docker4CPU/6GiB. Удалены только отдельно разрешённые Chrome cache/editorial-a…d; другие caches/images/volumes/backups не очищались. Real publishing/ИИ/Make/внешние интеграции/DNS/VPS/merge и новые этапы закрыты. Не оставлять resource watchdog после отчёта. Остановиться до решения владельца; ниже исторические разрешения/состояния, superseded текущим этапом.

## Разрешение — корректирующий этап 5.1

Дополнительное разрешение владельца на завершение5.1: до0,5GiB сверх первоначального бюджета для последней сборки исправления времени календаря и её проверки. При подтверждении свободно29,21GiB, ожидаемый остаток≥28,71GiB; emergency25GiB сохранён. Это разовое исключение обычного entry reserve, без install/pull/очистки/миграций и без изменения Docker4CPU/6GiB. После отчёта закрывается; этап6 не разрешён.

Этап5 прошёл ручную проверку. Разрешены исправление контракта каталога SOCIAL без каналов с браузерной регрессией, облегчение календаря/редактора и разделение согласования/планирования только в изолированном14037. Утверждённую главную, шрифт, иконки, палитру и архитектуру ARTICLE/SOCIAL сохранить. Working DB/14007 не обновлять, real sends/merge/этап6 не разрешены. Ресурсное исключение подтверждено отдельно: старт32,89GiB, дополнительный расход≤3GiB, emergency25GiB, Docker4CPU/6GiB, без install/pull/очистки/миграций. После отчёта исключение закрывается; оставить предпросмотр для повторной приёмки.

Область действия: весь отдельный репозиторий /Users/pavelletucka/Projects/btty. WordPress в Local Sites не входит в эту область. Исходная документация сохранена в старом каталоге btty-research.

## Текущее требование владельца — два равноправных сценария, 20.12.2026

Бэтти — универсальный сервис автопостинга. Обязательны два сценария: каноническая статья с производными и последующей ИИ-синхронизацией, а также самостоятельные посты, Stories, Reels/короткие и обычные видео, карусели для одного или нескольких каналов. Второй сценарий не требует WordPress, MASTER и карточки объекта работ. Не создавать фиктивные статьи или объекты ради обязательных связей. Проекты используют существующий Organization.

Оба сценария должны иметь единые версионирование, immutable media, согласование, контроль отправки и историю. Переиспользовать composer, общий/индивидуальный контент, preview, media и календарь Postiz через защищённые адаптеры. Все native writers, API/MCP и worker paths сохраняют серверные ограничения. Форматы выбирать по реальным возможностям провайдера и аккаунта, не по общему списку редакционных заготовок.

Архитектурное направление [UNIVERSAL_PUBLISHING_AUDIT.md](docs/btty/UNIVERSAL_PUBLISHING_AUDIT.md) согласовано. Разрешён только этап 1: отдельно зафиксировать накопленный перенос главной, реализовать независимые от persistence контракты ARTICLE/SOCIAL, правила общего/индивидуального контента и capabilities, подготовить отдельный интерактивный макет и проверить их. Рабочую схему/БД и серверные механизмы в этом этапе не менять. Утверждённый вид сохраняется: левая часть «Создать» открывает каноническую статью WordPress; стрелка — Пост, История, Reels / Shorts / Clips, каждый для самостоятельного материала без case/MASTER. Перечень допустимых форматов зависит от аккаунта/провайдера; обычное видео и карусель предусматриваются в редакторе, без новых пунктов основной кнопки.

Владелец отдельно разрешил этап 1 при запасе около35 GiB, ожидаемом росте до0,5 GiB и аварийной остановке при25 GiB. Разрешение ограничено этим этапом, без полной сборки и миграции; Docker4 CPU/6 GiB и постоянные пороги40/25/60 сохранены. После отчёта исключение закрывается. Этапы2–6 требуют следующего согласования. Перед миграцией — резервное копирование и проверка восстановления, сначала на изолированной копии. Реальные отправки заблокированы; тестирование доставки только fake. Merge в основную ветку запрещён.

## Разрешение владельца — универсальный автопостинг, этап 2

Этап1 принят. Разрешены BttyContentItem ARTICLE/SOCIAL, обобщение владельца существующих публикаций/версий/медиа/review/delivery/history, совместимость snapshot v1/v2, tenant/lock/conflict constraints и проверка безопасного отката. Миграция исключительно на изолированной восстановленной копии; до неё fresh backup и restore verification. Рабочую БД не мигрировать, runtime/утверждённый UI не менять, реальные отправки заблокированы. Изменения сохранить в btty/editorial-core без merge; этап3 не начинать без решения владельца.

Ресурсное исключение этапа2 прямо подтверждено: вход35,65 GiB, ожидаемый дополнительный расход≤2 GiB, аварийная остановка25 GiB, Docker4 CPU/6 GiB. Без полной сборки, скачивания образов и самостоятельной очистки. Прежнее исключение этапа1 закрыто. Это разрешение имеет приоритет над его историческим ограничением выше. Исключение этапа2 закрывается с отчётом; постоянные пороги40/25/60 не меняются.

## Разрешение — универсальный автопостинг, этап3

Этап2 принят. Разрешено единое session API ARTICLE/SOCIAL: drafts/create/read/edit, несколько аккаунтов одной/разных сетей, common/overrides, media/history/duplicate без approval/dispatch, server account capabilities и совместимость прежних ARTICLE API. Tenant/role/CSRF/revocation/idempotency/CAS обязательны; индивидуальные overrides не терять при common edit. Все испытания и нужные migrations только на изолированной копии, working DB/UI/runtime не менять, реальные отправки заблокированы. Сохранить в btty/editorial-core без merge; этап4 не начинать до подтверждения.

Владелец отдельно разрешил этап3 при35,46 GiB, ожидаемом дополнительном расходе≤3 GiB и emergency25 GiB. Docker4 CPU/6 GiB прежний, без полной сборки приложения, скачивания зависимостей/образов или очистки. Прежние исключения закрыты, это ограничено этапом3 и закрывается с отчётом. Постоянные40/25/60 сохранены.

## Разрешение — универсальный автопостинг, этап4

Этап3 принят. Разрешены общие ARTICLE/SOCIAL review previews/approval, fake now/schedule, common/individual plans, reschedule/cancel/time zones/history/partial results/dedup/CAS. Обязательны exact revision/account/settings/media, запрет COMMON/archived/unverified formats и blind retry UNKNOWN. Переиспользовать прежние review/delivery/worker, не создавать параллельный publisher. Только изолированная восстановленная копия/fake, working DB/UI/runtime не менять, real sends закрыты. После docs/tests/commit/push остановиться до приёмки; этап5 и merge не разрешены.

Владелец отдельно разрешил этап4 при текущем диске ниже40GiB: дополнительный расход≤3GiB, аварийная остановка25GiB, Docker4 CPU/6GiB. При запросе35,02GiB; повторный preflight34,02GiB, ожидаемый остаток≥31,02GiB, запас до emergency сохранён. Только существующие образы, без full application build/install/pull/очистки. Исключение этапа3 закрыто, новое ограничено этапом4 и закрывается с отчётом. Постоянные40/25/60 не меняются.

## Разрешение — универсальный автопостинг, этап5

Этап4 принят. Разрешены Postiz editor/media/provider settings/preview adapters, защищённые draft/review/schedule действия, ARTICLE+SOCIAL в главной/Контенте и календарь Postiz через BTTY API. Сохранить принятую композицию/DS и четыре логотипа владельца. Native content writers не должны обходить BTTY; TEST и UNKNOWN явно различать. Только изолированное окружение, interactive preview для визуальной приёмки, targeted tests/docs/commit/push btty/editorial-core. Working DB не мигрировать, новый source image на14007 не развёртывать. Real publishing/merge/этап6 запрещены до отдельного решения.

Владелец отдельно разрешил этап5 при33,46GiB, общий дополнительный бюджет≤5GiB, emergency25GiB, Docker4 CPU/6GiB, существующие images/dependencies без install/pull/очистки. Исключение этапа4 закрыто; новое ограничено этапом5, закрывается с отчётом. Нормальные40/25/60 сохранены. Сборка по прежней политике требует остановленного рабочего контура в6GiB VM; после неё восстановить прежние контейнеры/image14007, без новой рабочей миграции. Предпросмотр — отдельный localhost origin, чтобы его auth cookies не затрагивали127.0.0.1:14007.

## Контекст продукта

Бэтти (BTTY), btty.ru — самостоятельно размещаемая платформа контента на базе Postiz. Первый бренд — «Арбокультура»; архитектура поддерживает независимые проекты через Organization. Владелец продукта — Павел, он принимает окончательные решения о функциях, дизайне и бизнес-логике. Общаться по-русски, объяснять решения понятными словами.

Перед работой читать docs/btty/README.md, PRODUCT.md, ARCHITECTURE.md, DECISIONS.md, ROADMAP.md, LOCAL_DEVELOPMENT.md, MIGRATION.md, SECURITY.md, INTEGRATIONS.md в docs/btty. Уточнить текущий stage и ранее согласованный объём по журналу и разговору. Инструкции разрешают только уже подтверждённый этап; наличие дорожной карты само по себе не разрешает реализацию всех этапов.

## Принято владельцем: сначала полностью локально

Решение от 13.12.2026 (ADR-013): первоначальная разработка и основные тесты Бэтти выполняются на MacBook. VPS не арендовать, DNS/btty.ru и production не менять до отдельного решения. Не трактовать это как разрешение менять действующие Make или делать реальные публикации.

Проверенный компьютер: Intel x86_64, 8 ядер/16 потоков, 16 GiB RAM; более 86 GiB свободного места после очистки владельцем. Перед install/pull/build/start повторить disk/pressure/port preflight. Постоянные инженерные пороги (разрешение D): минимум40 GiB для обычной разработки/сборок на существующей базе, аварийная остановка при25 GiB; минимум60 GiB для чистой установки зависимостей, крупных операций и ресурсоёмких перестроений окружения. Перед каждой операцией оценить пиковый дополнительный расход и запас; если его недостаточно, запросить отдельное разрешение. Автоматически ничего не очищать для достижения порога. Наличие около 4 GiB занятого swap требует замера нагрузки, но само по себе не доказывает текущую нехватку RAM.

Использовать существующий Docker Desktop + Compose, dev-контейнер с Node/pnpm по закреплённому upstream и linux/amd64, не менять глобальные Node 24/pnpm 11. Docker VM настроена на 4 CPU/6 GiB RAM; Engine подтверждает 4 CPU и около 5,78 GiB доступной памяти. Один полный контур за раз; измерять CPU/RAM/swap/disk при старте и сборке, не увеличивать лимиты автоматически.

БД приложения, Temporal DB/visibility, Redis persistence, uploads и приватные исходники — явные именованные volumes/устойчивые paths. Они сохраняются при перезапуске, но требуют независимого export/backup. Запрещены down -v, volume prune, system prune --volumes и Docker reset без явного разрешения и проверенной копии.

Не использовать Local Sites для файлов, баз или сервисов Бэтти. Не менять Local app, hosts, router или занятые службы. Сохранять отдельные project names/сети/volumes; убрать глобальные container_name/network name из копии upstream. Предлагаемый вход приложения — 127.0.0.1:14007; технические сервисы не публиковать по умолчанию. Исключить настроенные порты Arbocult 10000–10004 и Local router 80/443; host 5000/7000 уже заняты. Всегда перепроверять lsof.

Dev/prod Compose и env разделены. Не хранить username-specific absolute paths и dev origin в бизнес-логике. Внутренние подключения идут по service DNS. Проверять итоговый merge конфигурации, не выводя secrets. NEXT_PUBLIC_* перепроверить при production build; Docker.raw/node_modules/dev caches на VPS не переносить.

Туннель выключен по умолчанию, только к Бэтти и для конкретной проверки; не открывать через него WordPress, БД и технические UI. Учитывать смену URL, OAuth/media callbacks и отсутствие SSE у Quick Tunnel. Установку новых инструментов и включение публичного доступа выполнять в согласованном объёме после ресурсной оценки.

Будущий перенос следует docs/btty/MIGRATION.md: зафиксированный release, freeze, логические DB dumps, media checksums, отдельно защищённые encryption keys, явный режим Temporal, dry-run адресов и сверка итогов перед dispatch. Синтетические локальные approvals не разрешают production отправку. До эксплуатации провести локальный restore rehearsal; не заявлять его выполненным заранее.

## Основной рабочий процесс

Существующие Make + Telegram + Google Drive готовят версии публикаций. Не заменять и не переписывать эту генерацию без отдельной необходимости и согласования. Бэтти принимает пакет, находит/создаёт объект, сохраняет источники и отдельные черновики площадок, позволяет владельцу редактировать, согласовывать и выбирать отправку.

Ни один автоматически импортированный материал не публикуется без явного человеческого разрешения. Поддержка площадки считается подтверждённой только после проверки кода, официальных API, прав конкретного аккаунта и согласованной приёмки.

## Обязательные инварианты

1. Любой автоматический импорт создаёт черновик/входящую версию. Импортёр не имеет approve/schedule/publish полномочий.
2. Approval содержит actor, UTC time, revision ID и hash неизменяемого снимка. Сохраняется история одобрения и отзыва.
3. Существенная правка текста, заголовка, медиа, порядка, адресата, комментариев/цепочки или provider settings требует нового approval. Подмена bytes по прежнему URL также является изменением.
4. Approval не запускает отправку сам по себе; нужна явная команда сейчас/расписание.
5. Проверка обязательна в общих путях backend и непосредственно перед внешними действиями worker/finalize/comment. Старые UI/API, MCP/CLI, autopost, repeats/plugs не должны обходить её.
6. Нет данных approval/нет доступа к проверке/неизвестный Post в управляемой организации — отправка запрещена.
7. Изоляция по organizationId распространяется на все объекты, варианты, медиа, каналы, события и ключи.
8. Повторный/параллельный импорт не создаёт дубликатов; новый импорт не затирает ручную правку и не возвращает опубликованный материал в очередь.
9. Для внешнего тайм-аута не обещать exactly-once. Неизвестный итог сначала сверяется с площадкой.
10. Dev/staging без рабочих publishing credentials и с fake provider по умолчанию.

## Работа с upstream

Максимально использовать Postiz; до правок изучать архитектуру, зависимости и все затронутые пути. Собственную логику держать в независимых модулях внутри существующего monorepo. Любая правка ядра должна иметь конкретную причину и запись точки интеграции для будущих обновлений.

Сохранять историю, LICENSE, юридические notices и оригинальную документацию. Код расширений первой версии — AGPL. Предлагать пользователям исходники реально работающей модифицированной версии; source archive содержит нужные scripts/templates, но не секреты и бизнес-данные.

origin — собственный форк, upstream — gitroomhq/postiz-app. Обновления через отдельную sync-ветку и проверки перед production. Не использовать latest для релизов. Не делать force-push/rebase опубликованной main и разрушительные Git-операции без явного указания.

Не менять замороженные Temporal workflow без анализа совместимости истории. Guard должен защищать также ранее начатые workflow, использующие общие activity. Отдельно проверять schema evolution и upstream prisma db push.

## Безопасность

Никаких ключей, паролей, токенов, реальных адресов клиентов и рабочих файлов в Git/fixtures/исходниках. Не выводить env, credentials и query-токены в логи. Проверять секреты в Temporal payload/history.

Использовать шифрование токенов Postiz и отдельно защищать ключи/backup. Проверять права независимо от UUID. Файлы ограничивать по размеру/типу/числу и bytes; входящий HTML очищать. URL fetch защищать от SSRF, включая redirects и DNS. Не делать исходные папки Drive публичными ради импорта.

Бот публикации Postiz отдельный от существующего Make-бота; разные среды не используют один TELEGRAM_TOKEN. Подключение может иметь внешние побочные действия, учитывать это до выполнения.

## Проверки и отчётность

### Экономный порядок работы — постоянное требование владельца

Беречь лимит OpenAI и время владельца. Эта политика уточняет порядок проверок в следующих задачах и имеет приоритет над историческими описаниями повторных прогонов ниже; обязательные меры безопасности и границы разрешённого этапа сохраняются.

- Сначала определить затронутое поведение и минимальный достаточный набор проверок. Во время разработки запускать целевые проверки; один полный прогон выполнять перед сдачей этапа, если он предусмотрен заданием или необходим по масштабу изменений. Небольшая задача сама по себе не требует полного прогона.
- Успешные результаты переиспользовать, пока относящиеся к ним код, зависимости, схема, конфигурация и условия выполнения не изменились. Кратко фиксировать, что проверено и на какой версии, чтобы не повторять исследование и тесты после продолжения задачи.
- Повторять проверку только после относящегося к ней изменения, сбоя или появления конкретного нерешённого риска. Повтор всего набора требует причины, затрагивающей весь набор; обычная правка текста, CSS или документации её не создаёт. После исправления ошибки тестового сценария повторять исправленный шаг и зависимые шаги, а не все уже успешные независимые проверки.
- Уточнение владельца: для мелких правок цвета, отступов и подписей достаточно просмотра diff; не запускать повторные frontend/API/browser тесты без конкретной причины. Владелец сам сообщает визуальные замечания. Обязательные проверки безопасности при изменении соответствующих путей сохраняются.
- Для изменения только документации достаточно проверить содержание и diff; не запускать сборки, приложение, БД или регрессионные тесты. Обновлять только относящиеся к задаче документы, без автоматического обхода всей документации проекта.
- Длительные сборки и тесты запускать один раз, сохранять вывод в лог и ждать завершения через уведомление или редкие опросы с учётом ожидаемой длительности (обычно30–60 секунд). Не перечитывать неизменный хвост лога каждые несколько секунд и не анализировать заново одно и то же состояние. Автоматический контроль ресурсов сохранять независимо от частоты обращений модели.
- Не повторять чтение уже изученных файлов, вывод больших логов и одинаковые диагностические команды без новой причины. Давать короткие обновления с новыми результатами, проблемами или решениями; не сопровождать ожидание повторными объяснениями и длинными внутренними рассуждениями.
- Обязательные проверки безопасности не сокращать: для затронутых путей согласования/отправки, авторизации, изоляции рабочих пространств, идемпотентности и параллельных операций сохранять содержательные положительные и отрицательные тесты, включая обходы ограничений. Изменение общей защиты требует проверки всей затронутой матрицы обходов. Реальные провайдеры не использовать вместо fake.
- Перед изменением рабочей БД сохранять проверенную резервную копию и необходимые проверки миграции/восстановления; перед отправкой изменений проверять секреты в отправляемом объёме. Сохранять ресурсные пороги, fail-closed, проверку разрешения непосредственно перед отправкой и запрет слепого повтора UNKNOWN. Экономия не является основанием пропускать эти меры или объявлять непроведённую проверку успешной.

Для изменения выбирать соответствующие тесты; для approval/idempotency/tenant isolation/concurrency обязательны meaningful негативные проверки. Считать внешние вызовы fake provider. Документировать точные выполненные команды и фактические результаты; не отмечать проверки выполненными по одному чтению кода.

После изменения описать поведение, причину, проверку и ограничения. Не объявлять platform supported, backup working или deployment successful без наблюдаемого результата.

Поддерживать PRODUCT, ARCHITECTURE, ROADMAP, INTEGRATIONS, API, DEPLOYMENT, SECURITY, DECISIONS, CHANGELOG и SOURCES. Помечать факт, предложение и открытую проверку. Для источников указывать дату и upstream SHA; проверять актуальную официальную документацию.

При завершении этапа оставить короткий handoff: разрешённый объём, выполненное, версия, тесты, известные проблемы и следующий шаг. После подтверждения владельцем обновлять статусы ADR/roadmap, не оставлять исследовательские предложения записанными как реализованные функции.

## Работа с владельцем и разрешениями

Самостоятельно выполнять доступные обратимые действия в согласованном объёме. Не задавать повторно уже решённые вопросы. Для необходимых решений предлагать небольшой конкретный следующий шаг и объяснять последствия.

Без отдельного разрешения запрещены:

- изменение действующих сценариев Make;
- реальные публикации, даже в приватных тестовых каналах, и отправка внешних сообщений;
- покупка VPS/подписок/платных ресурсов;
- production deployment/DNS и необратимые изменения;
- выход за согласованный исследовательский/разработческий этап.

Не скрывать ошибки, не выдумывать результаты, не трогать чужие незавершённые изменения и рабочий WordPress-сайт. При запросе подтверждения сначала подготовить доступную конкретную проверяемую часть работы, затем указать точный объём следующего действия.

## Текущий этап: первый локальный запуск исходного Postiz разрешён

Владелец завершил очистку Mac и прямо разрешил первый локальный запуск Postiz v2.26.4: Docker Desktop, лимиты 4 CPU/6 GiB, Compose, images pull, dependencies install, сборку, инициализацию схемы, локальную регистрацию/авторизацию, черновик, календарь/API и проверку сохранности при перезапуске. Тяжёлые операции выполнять поэтапно с ресурсными замерами; при угрозе исчерпания остановить собственную нагрузку. Работать в /Users/pavelletucka/Projects/btty, порт 127.0.0.1:14007.

Это разрешение не включает дизайн/русификацию/новые бизнес-модули, реальные соцсети/публикации, WordPress/Make/DNS/VPS или удаление данных других проектов. Все образы/контейнер/том Tuzemun и Docker.raw защищены. Секреты и локальные тестовые данные — только .secrets/.local, исключены из Git И Docker build context. Не выводить реальные значения в команды/логи/публичную документацию. Исходный Postiz пока не имеет будущего guard согласований: тестовые данные и отсутствие реальных publishing credentials обязательны.

После успешного первого запуска оставить приложение доступным, зафиксировать тесты/ресурсы/ограничения и остановить разработку до следующего подтверждения. Не считать текущий шаг разрешением на функции Бэтти. Старые запреты install/pull/start в исторических отчётах superseded прямым разрешением владельца; остальные ограничения действуют.

## Проверенная базовая точка

Форк https://github.com/ltchk/btty, ветка btty/main; origin — форк, upstream — официальный Postiz. Закреплён v2.26.4, commit 2174aebd2a17663f7617c6e84d481e81a67130d0. Локальный clone shallow: перед анализом исторических слияний получить достаточную историю. Исходники приложения не изменены; локальная конфигурация находится в compose.yaml, compose.local.yaml, infra/local и scripts/btty-local. Актуальная приёмка и следующий разрешённый шаг — PROJECT_STATUS.md и docs/btty/FIRST_LOCAL_RUN.md. Исторический отчёт очистки не определяет текущие разрешения.

## Handoff 14.12.2026 — первый запуск выполнен

Postiz v2.26.4 работает на 127.0.0.1:14007. Семь сервисов healthy, API bootstrap и 11 verify после down/up пройдены; UI глазами не проверен из-за отказа browser origin gate. Не пытаться обходить отказ другим браузером/автоматизацией. Реальных соцсетей/публикаций нет. Документы FIRST_LOCAL_RUN/PROJECT_STATUS актуальны. Оставить приложение доступным и ждать владельца перед собственными модулями. CLI `scripts/btty-local` нельзя редактировать во время выполнения того же файла. Приватные credentials и fixture state никогда не читать в публичные логи/коммит. Запас около 63 GiB после build; перед новой тяжёлой фазой повторить preflight.

## Разрешение 14.12.2026 — редакционное ядро, только этап A

Владелец утвердил EDITORIAL_CORE_PLAN и уточнил последовательность A–F. Сейчас разрешён только A: backup/проверка восстановления, baseline/версионированные миграции, серверный запрет отправки и отрицательные тесты. После A — отчёт и остановка до подтверждения B. Это заменяет прежний запрет собственной разработки только в указанном объёме. Реальные соцсети, Make/WordPress/DNS/production, разрушительные миграции и merge в btty/main запрещены. После этапа обновлять PROJECT_STATUS, BACKLOG, DECISIONS и точки изменения upstream; создавать логические коммиты. Варианты/редакции/медиа независимы от подключённого канала; импорт не затирает ручные изменения; approve и dispatch разделены. Целевая модель не требует реализации всех таблиц в A.

## Handoff — этап A выполнен

Актуальное состояние — PROJECT_STATUS и docs/btty/STAGE_A.md. Проверенный baseline принят, startup db push заменён миграциями; отправка полностью закрыта сервером. Ветка btty/editorial-core не слита. Не считать запрет A реализацией approval или разрешением реальных каналов. Объекты/версии/approval ещё впереди. Ждать подтверждения B; локальное приложение оставить доступным.

## Принято 14.12.2026 — Master Article и разрешение B

Владелец принял A и разрешил B после обновления архитектуры. MASTER — одна каноническая статья объекта, WordPress intended target не означает Integration dependency. Владелец в основном редактирует только её. DERIVED сохраняют собственный контент/медиа/approval/history, но revision ссылается на master revision. Content Sync Agent — фундаментальное требование, не optional AI; на B агент/OpenAI/tokens не реализуются. Manual derivative edits не терять, incoming/approved/published различать, restore создаёт revision. Freshness отдельно от editorial/delivery; master edit делает derivatives NEEDS_SYNC. Stale sync result никогда не overwrites newer revision; jobs dedup/CAS в будущем обязательны. A deny-all сохраняется.

Разрешён B: карточки/history/master/history/source pointers/session API/org isolation/additive migration/tests. Не реализовывать C–F и UI/agent заранее. Перед production обязательны off-Mac backup/restore и повтор clean install после восстановления Docker Hub. Проверить секреты и безопасно сохранить ветку в собственный origin без merge/force. После B отчёт и остановка. Детали — обновлённые PRODUCT/ARCHITECTURE/EDITORIAL_CORE_PLAN/BACKLOG.

## Handoff — этап B завершён, 14.12.2026

Master Article и session API реализованы, SQL migration применена, полная сборка и приёмочные tests пройдены. Актуальные результаты — PROJECT_STATUS и docs/btty/STAGE_B.md. Все семь сервисов оставлены healthy на loopback 14007. Постоянный инженерный минимум 60 GiB выше не изменён; разовое завершение B с аварийным floor 40 GiB разрешено владельцем и не является разрешением на C. Guard A/реальные каналы/Make/WordPress/DNS/production неизменны. Ждать подтверждения C. Перед first incoming writer выполнить revision-number allocator из ARCHITECTURE/BACKLOG; Agent/OpenAI пока не реализованы.


## Разрешение 14.12.2026 — этап C

Владелец принял B и разрешил только C: DERIVED для семи площадок и расширяемых форматов, rich revisions/provenance/restore, immutable common media, безопасные Postiz draft links, подготовительный импорт и sync contracts/CAS/dedup/no-change с fake в тестах. MASTER остаётся SSOT. ИИ/OpenAI, реальные Make/Drive/WordPress/social connections и UI/D не реализовывать. Все revision writers используют max(number)+1 под общей case lock, incoming не меняет working head. Ручные изменения защищать incoming/conflict. Guard A deny-all неизменен. Перед working migration проверенный backup; полный build/tests/negative/regression checks, docs/коммиты/scan/push в origin btty/editorial-core, без merge. Постоянные Docker и ресурсные пороги сохранены; разовое исключение B на C не переносится. После C отчёт и остановка.

## Handoff — этап C завершён локально, 14.12.2026

Актуальная приёмка — PROJECT_STATUS и docs/btty/STAGE_C.md. C models/API/rich revisions/immutable media/sync contracts/import/draft references реализованы, SQL применён после свежей verified копии, полный build и unit/PG/HTTP/safety/native regression/restart/persistence/restore пройдены. Все7 сервисов оставлены healthy на loopback14007. ИИ/реальные интеграции/UI/D не начаты, A deny-all сохранён.

Владелец отдельно разрешил только завершение C при59,5 GiB с аварийным55; explicit C flag не меняет постоянный minimum60/default emergency25 и не переносится на D. Docker4 CPU/6 GiB прежний. Read-only диск-аудит/рекомендация40/25 — docs/btty/DISK_USAGE.md; никаких pruning/deletion/перенастроек/удалений backup/volumes не выполнялось. Не применять рекомендации автоматически. До production off-Mac backup/restore и clean-install recheck остаются обязательными. После отчёта C ждать подтверждения владельца, без merge в btty/main.


## Разрешение — этап D, C принят владельцем

Разрешены только серверные review/approval/commands/attempts/audit/manual confirmation и fake delivery. MASTER остаётся SSOT. Approval привязан к immutable revision/content/media checksums/platform/recipient/settings; bulk подтверждается конкретным серверным view с проверкой изменения набора. Approval не отправляет. Отдельные commands now/schedule/reschedule/cancel, per-platform times/time zones, CAS/idempotency/worker claims/final gate/unknown result без blind retry. Все реальные провайдеры по-прежнему полностью закрыты A; fake не использует native provider allow path. ИИ/import не получают approve/dispatch capabilities. Новых UI/E, реальных соцсетей/ИИ/OpenAI/Make/Drive/WordPress/DNS/production не начинать. Temporal workflow не менять. Перед live migration свежий verified backup; full build/tests/regressions/restart/restore, docs/коммиты/scan/push без merge. Оставить7 healthy на14007 и ждать подтверждения E.

Утверждена постоянная политика40/25/60 выше; C55 exception завершён и не используется для D. Docker4 CPU/6 GiB прежний. Оценивать disk peak до операций, не удалять user data/backups/volumes/чужие ресурсы автоматически.


## Handoff — этап D завершён локально,14.12.2026

A/B/C приняты владельцем. D серверные review/approval/commands/attempts/audit/manual/fake реализованы и проверены; отчёт STAGE_D.md/PROJECT_STATUS. SQL применён после fresh verified backup,105-table/public/private restore, full stop/up и authenticated persistence прошли. Unit30,PG46,HTTP192,safety15/HTTP12/gate3,native11+11,canary2;56 runtime hashes match.7 healthy на14007,PM2 все online. Код782ae13,operators c421404, docs handoff — Git history.

Постоянные40 normal/25 emergency/60 cold-large и оценка peak действуют; Docker4/6 неизменен. Минимальный sample56,11/final≈56,25 GiB,pressure normal,очисток нет. Real providers полностью закрыты A без allow exceptions; fake standalone и не использует Temporal/native provider. UNKNOWN не retry автоматически, manual — USER_CONFIRMATION current approved snapshot, historical backfill/reconciliation real transport — будущие отдельные работы. Agent/OpenAI/Make/Drive/WordPress/DNS/production/UI не подключались/не менялись. Off-Mac backup/restore и clean install остаются до production. После отчёта D ждать владельца; E и merge в btty/main не разрешены.


## Разрешение — этап E, D принят владельцем

Разрешён только E1–E5: object-centric русский UI, обзор/каталог/карточка/master editor/derivatives/media/history/review/controlled fake-manual dispatch/calendar integration/responsive/light-dark. Использовать защищённые B–D API, дополнительные scoped read projections допустимы без дублирования write logic. MASTER остаётся SSOT; Save and Sync явно disabled до агента, no AI calls. Тесты/логический коммит после каждого E подэтапа, full build/API/security/native regression/browser/screenshots/manual acceptance/docs/scan/push в конце. Реальные провайдеры A закрыты без allow exceptions; Temporal/Make/Drive/WordPress/DNS/production не менять. Ресурсы40/25/60 и Docker4/6, без очисток. Браузер localhost доступен при новом прямом запросе владельца; не обходить будущий отказ. После E ждать приёмки, F/merge запрещены.


## Handoff E — интерфейс реализован

A–D приняты владельцем. E1–E5 реализованы; точный отчёт STAGE_E_RESULT.md, инструкция UI_ACCEPTANCE.md. Master остаётся главным редактором, Save and Sync явно disabled, Agent/OpenAI отсутствуют. Исходные Postiz функции сохранены, реальные провайдеры закрыты A. Schema/migrations/dependencies/frozen Temporal workflow на E не менялись. Frontend16/unit30/compiled65/HTTP216/native negatives12/regression11/gate3 и responsive56 проверены; сохранены реальные скриншоты. Повторный запуск и итоговый SHA — PROJECT_STATUS/Git history. Ресурсы40/25/60 и Docker4/6, очисток нет. После отчёта ждать приёмки владельца, F/merge запрещены. Off-Mac backup/restore и clean install остаются до production.


## Разрешение J0 — перепроектирование интерфейса перед F/G

Функциональность E предварительно принята владельцем; дизайн и UX отклонены. Новый порядок: J0 исследование авторизованного PostMyPost и самостоятельные интерактивные прототипы → выбор владельцем → отдельно согласованная реализация нового UI → последующие F/G/интеграции. Не трактовать готовые макеты как разрешение менять frontend.

В J0 разрешены только исследование, документация и изолированные HTML/CSS/JS в design/j0. Не менять apps/libraries/API/backend/Prisma/БД/Temporal/бизнес-логику A–E; не подключать ИИ/OpenAI/Make/Drive/WordPress/соцсети, не merge. Измеренные параметры отделять от предположений, не копировать закрытые шрифты/иконки/брендинг PostMyPost. Все прототипные данные/действия подписаны как demo, API отключено CSP connect-src none. Текущие гарантии безопасности и политика40/25/60/Docker4/6 сохраняются. Проверять только прототипы, diff и секреты затронутого объёма; неизменённые build/API/security proofs A–E не повторять. После J0 ждать выбора дизайна.


## Выбор владельца после J0 — A + C; пока только план

Владелец выбрал A как основной интерфейс и C как дополнительный режим статьи. B не реализовывать. План — docs/btty/UI_IMPLEMENTATION_PLAN.md, J1.1–J1.6. Это разрешение подготовить документацию, не менять код: J1 не начинать до отдельного подтверждения. Сохранять функциональность/защиту A–E, существующий Tiptap/API и единый draft при A↔C. Прототипные data/state handlers не переносить в приложение. Принятый выбор дизайна повторно не уточнять; архитектурные и технические детали плана пока предложены.


## Разрешение J1.1

Владелец утвердил план UI_IMPLEMENTATION_PLAN.md и разрешил только J1.1 в btty/editorial-core: оболочка A, scoped tokens/theme, навигация/mobile, сохранение контекстов и функций Postiz. Сохранить A–E, экономные проверки и ресурсные40/25/60/Docker4/6. После подэтапа tests/docs/логический commit, отчёт и остановка. J1.2 и последующие подэтапы пока не начинать.


## Handoff J1.1 — завершён

Результат — docs/btty/STAGE_J1_1.md. Оболочка A/одна навигация/scoped tokens/theme/mobile реализованы,33 frontend tests/tsc/production frontend build/14 HTTP/77 runtime hashes/17-table persistence/browser проверки прошли. Image editorial-j1-1,7 healthy на14007. Native chrome/providers/payment/impersonation/timezone/media overlays сохранены; server/Prisma/Temporal/API A–E неизменны. Медиа/настройки пока используют native routes. Новых зависимостей/working DB writes/реальных интеграций/очисток нет. Docker4/6,40/25/60 соблюдены. После отчёта ждать подтверждения J1.2; C относится к J1.3, не реализован сейчас. Полную матрицу A–E без изменения серверных путей не повторять; targeted proofs и границы в отчёте.


## Разрешение J1.2

J1.1 принят владельцем. Разрешён только J1.2: обзор/каталог/карточка A поверх существующих API, safe case edit/history и реальные данные. A–E/ресурсные40/25/60/Docker4/6/экономный порядок сохранить. Перед working DB writes — verified backup; нельзя перезаписывать принятые материалы. J1.3/C и следующие этапы не начинать. После targeted tests/browser/docs/commit/report остановка до подтверждения.


## Handoff J1.2 — завершён

Результат — docs/btty/STAGE_J1_2.md. Обзор/каталог/master-first карточка A реализованы поверх прежних API; CaseDetails/CaseHistory переиспользуются без копий,409 сохраняет пользовательские поля.46 frontend tests; frontend builds/typecheck;19 case HTTP +14 security +2 final restart canaries;80 runtime hashes; все718 прежних строк17 таблиц и17 файлов медиа сохранены.105-table backup/restore перед demo writes проверен.7 healthy на14007, image editorial-j1-2. Новые записи — только два demo объекта/история/master; accepted data не редактировались. Браузер:4 ширины, обе темы, реальные создание/edit/history, native calendar;13 JPEG в outputs/stage-j1-2 задачи. Upstream CopilotKit runtime info504/network отмечены в отчёте/backlog, не маскируются; Agent/OpenAI не подключён. Docker4/6,40/25/60 соблюдены, очисток нет. Общая серверная защита/API/schema/Temporal/dependencies A–E неизменны. После отчёта остановиться до подтверждения J1.3; C, F/G, интеграции и merge не начинать. Успешные независимые proofs не повторять без относящегося изменения.


## Разрешение J1.3

J1.2 принят владельцем. Разрешён только редактор статьи A + дополнительный режим C в btty/editorial-core. Один MasterForm/Tiptap/draft, переключение без PATCH/remount/setContent, история/undo/media/CAS/источники и защиты A–E сохраняются. Backend/schema/dependencies/Temporal/реальные интеграции не менять. Экономные целевые tests, verified backup до новых demo writes, ресурсные40/25/60 и Docker4/6; docs/commit/report и остановка до подтверждения J1.4.


## Handoff J1.3 — завершён

Результат — docs/btty/STAGE_J1_3.md. Редактор A + CSS режим C используют один MasterForm/Tiptap/draft: mode toggle без PATCH/remount/setContent, сохраняет media/title/undo/selection/dirty/CAS. Реальные sources/outline, icon toolbar, title autosize, existing history/diff/preview/restore;409 и busy guards усилены без смены API.24 targeted frontend tests; frontend builds/typecheck;18 article HTTP +14 security +2 final native canaries;83 runtime hashes;729 прежних строк17 таблиц и17 файлов сохранены.105-table backup/restore перед demo writes проверен. Новые данные только двух demo объектов, одна производная и protected media refs.7 healthy14007, editorial-j1-3. Browser16 A/C/theme/width комбинаций,10 JPEG в outputs/stage-j1-3 задачи, реальный save/undo/restore/frozen image; исходные вкладки не менялись. CopilotKit runtime info остаётся известным пунктом J1.6, ИИ не подключался. Ресурсы40/25/60 и Docker4/6, minimum44,19GiB; очисток нет. Backend/schema/dependencies/Temporal/отправка A–E неизменны. После отчёта остановка до подтверждения J1.4; merge/F/G/интеграции не начинать. Успешные независимые proofs не повторять без причины.


## Прямое визуальное исправление после J1.3

Владелец потребовал воспроизвести шрифты/палитру/поверхности/отступы/размеры и исходные SVG интерфейса PostMyPost, вместо самостоятельных токенов J0. Это разрешение на визуальную корректировку текущей Бэтти и импорт UI SVG со страницы; историческое ограничение J0 на копирование иконок не применять к этому прямо указанному объёму. Бренд/данные остаются Бэтти, модели/API/editor state/защита A–E сохраняются; J1.4/F/G/интеграции не начинаются. Проверять изменённое представление, SVG/приватность, обе темы/адаптивность и защищённые API; не повторять неизменную серверную матрицу. Working DB writes не нужны, миграций/новых интеграций/очисток нет.


## Handoff визуальной корректировки PostMyPost

Текущая визуальная цель — реальные параметры PostMyPost, не старая палитра J0. Результат/источник/SVG provenance — docs/btty/POSTMYPOST_VISUAL_MATCH.md. Scoped postmypost.css +34 static UI SVG; leaf Бэтти собственный.43 targeted frontend PASS;14 security +2 final native canaries; frontend build/typecheck;85 runtime hashes;750 строк17 таблиц и17 файлов идентичны baseline. Working DB writes/migration/restore в этой задаче не было.40 основных +8 auxiliary visual cases и8 финальных mobile CTA проверок passed.7 healthy14007, editorial-pmp-1, minimum43,38GiB, Docker4/6/40/25/60 сохранены; очисток нет. Общая защита/API/Prisma/Temporal/deps A–E неизменны. Native compatibility screens сохраняют штатную оболочку. После отчёта ждать дальнейшего указания; J1.4/F/G/интеграции/merge не начинать автоматически. Успешные независимые proofs повторно не гонять.


## Уточнение владельца — высота полосы и14px

Актуальная цель: измеренная открытая вкладка календаря PostMyPost в Chrome, не историческая плотность IAB16px. Верхняя полоса65,75px, базовый UI14/19,6px400 normal, dark#D1D6DC, SVG21×21px. Навигация/каталог/breadcrumbs «Главная»/«Посты», доменная модель Case без переименования. Результат в POSTMYPOST_VISUAL_MATCH.md:19 targeted tests, одна frontend build/typecheck, два native403 canaries,85 runtime hashes,750 строк/17 файлов сохранены; desktop/mobile390 обе темы, overflow0.7 healthy14007/editorial-pmp-2, minimum42,96GiB, Docker4/6. Сервер/Prisma/Temporal/lockfile A–E неизменны, успешные прежние security proofs переиспользуются. J1.4/F/G/merge/интеграции не начинать автоматически.

Последующее указание владельца: раздел называется «Контент» вместо «Посты»; панель226,5px/inset14px и create CTA36,75px по календарю PostMyPost. Реализация editorial-pmp-4; одна frontend сборка, без повторных tests/browser acceptance по прямому указанию владельца. Защита/API неизменны.

Указание владельца по UI: общие изменения отступов/hover/размеров текстовых кнопок применять сразу ко всем аналогичным .b-a-button/.b-button, включая диалоги/формы/обзор/согласование, а не только CTA «Создать». Icon-only controls сохранять компактными. Повторных тестов для этой CSS правки не требуется; защита не меняется.

Общие inputs/selects/textarea Бэтти оформляются единым scoped стилем по PostMyPost во всех разделах/диалогах, включая поиск и фильтры. Не вводить отдельные исключения для одинаковых полей; сохранять rich editor/source typography, native keyboard/validation и состояния readonly/disabled/focus. Последняя визуальная версия editorial-pmp-7, параметры в POSTMYPOST_VISUAL_MATCH.md; повторная визуальная приёмка/тесты для этой CSS задачи владельцем не запрошены.

Раскрывающиеся select меню оформляются общим CSS через @supports appearance:base-select (Chrome159); ::picker/option используют параметры PostMyPost, press:translateY(1px). В неподдерживаемых браузерах native fallback, datalist/date/time не становятся select. Не объявлять полную cross-browser приёмку выполненной; details/источники в POSTMYPOST_VISUAL_MATCH.md. Новых React/JS обработчиков выбора нет, защита API не менялась.


## Разрешение J1.4

Владелец принял визуальное оформление и разрешил продолжить функционал. Следующий согласованный подэтап — J1.4: производные публикации/история/медиа и /btty/media поверх существующих API. Внешние интеграции, ИИ/OpenAI, backend/schema/Temporal, J1.5/F/G и merge не разрешены автоматически. Сохранить принятую тему PostMyPost и экономные целевые проверки; после J1.4 отчёт и остановка.


## Handoff J1.4 — завершён локально

Результат — docs/btty/STAGE_J1_4.md.39 уникальных targeted frontend tests и production Turbopack compile/TypeScript/prerender/export PASS; они переиспользованы при завершении без повторной сборки.18/18 HTTP API checks и2/2 public native now/schedule canaries PASS; реальные отправки заблокированы.90 runtime source hashes,750 строк17 таблиц и17 файлов двух media volumes идентичны baseline. Все7 сервисов healthy на14007, image editorial-j1-4. Feature b19e866, local build config112a934. Backend/schema/Temporal/dependencies A–E неизменны; next.config.js имеет явный local build-only maps-off флаг с сохранением production defaults. Working DB writes/migration/новых интеграций/очисток не было, прежние verified backups сохранены.

Владелец отдельно разрешил разовое завершение при текущем диске, emergency25GiB, без новых сборок/очистки, Docker4/6. Временный приватный wrapper менял entry reserve только в памяти; stock run-monitored.py и постоянные40/25/60 не изменены. Фактический старт/минимум41,01GiB, конец41,64GiB, peak памяти BTTY контейнеров2,82GiB, pressure1. Разовое исключение закрыто; будущие операции используют обычную политику. После отчёта остановиться до подтверждения J1.5; F/G/merge/реальные интеграции не начинать. Успешные proofs не повторять без относящегося изменения.


## Разрешение J1.5

J1.4 принят. Владелец разрешил J1.5: согласование, планирование/календарь, журнал отправки и предусмотренные планом каналы/настройки поверх существующих API. Сохранить A–E, scope CSS/дизайн PostMyPost, экономные проверки и постоянные40/25/60/Docker4/6. Разовое исключение J1.4 не переносить. Backend/schema/Temporal/реальные интеграции не менять; без working DB writes миграция/новый backup не нужны. После подэтапа tests/docs/commit/push/отчёт и остановка до J1.6.

Разовое разрешение после сборки J1.5 получено явно: запуск и финальные API/security/data checks при текущем диске, emergency25GiB, без новых сборок/очистки, Docker4/6. Постоянные пороги не менять. Для этой фазы допускается приватный monitor wrapper с entry reserve25 +0,75 ожидаемого роста +5GiB запаса; stock script не изменять. Исключение закрывается после завершения J1.5.


## Handoff J1.5 — завершён локально

J1.4 принят. Отчёт — docs/btty/STAGE_J1_5.md.34 targeted frontend tests и одна production frontend compile/TypeScript/prerender/export PASS.27 HTTP API checks +2 public native now/schedule403 canaries PASS,94 runtime hashes,750 строк17 таблиц и17 файлов двух media volumes идентичны baseline. Все7 сервисов healthy14007, image editorial-j1-5. Feature89ebc8e/runtime1987015. Backend/schema/Temporal/dependencies/защита A–E не менялись; working DB writes/migration/новых интеграций/очистки не было. Exact preview/consent и отдельные fake/manual commands сохраняют прежний серверный контроль; receipt/target CAS не перебазируются автоматически, UNKNOWN не получает blind retry. Native calendar/theme/settings/routes сохранены.

Разовое исключение J1.5 получено явно и теперь закрыто. Только startup/final checks использовали приватный in-memory monitor wrapper; stock script и40/25/60/Docker4/6 не менялись. Start38,59/min38,57/end38,58GiB, peak памяти семи контейнеров2,35GiB, pressure1. Будущие операции используют обычную политику. После отчёта остановиться до подтверждения J1.6; F/G/merge/внешние интеграции не начинать. Успешные proofs не повторять без относящегося изменения. Полная browser/visual/cross-browser матрица остаётся J1.6, не заявлять её выполненной.


## Разрешение J1.6

J1.5 принят. Владелец разрешил итоговую приёмку J1.6 с сохранением A–E/экономного порядка/ресурсной политики и остановкой после отчёта. Успешные proofs неизменённого image editorial-j1-5 переиспользуются; новый build без изменения кода не требуется. Отдельно получено разовое разрешение выполнить backup/restore и приёмку нового демообъекта при текущем диске ниже40GiB, ожидаемый рост до1GiB, emergency25GiB, Docker4/6, без новых сборок/очистки. Stock monitor и постоянные40/25/60 не менять; исключение не переносить дальше. Перед working demo writes проверить свежий restore. Accepted cases/history/media не изменять. F/G/реальные интеграции/merge не начинать.


## Handoff J1.6 — локальный цикл завершён с ограничениями

Результат — docs/btty/STAGE_J1_6.md. J1.1–J1.5 приняты; J1.6 ждёт решения владельца. Код приложения/схема/backend/Temporal/deps не менялись, image editorial-j1-5 сохранён;34 frontend tests/build J1.5 не повторялись. Fresh backup/restore105 прикладных таблиц/17 файлов до demo writes проверен. Все822 прежние строки106 public tables и17 файлов сохранены,94 runtime hashes совпали;14 demo API/14 security/2 public native canaries/4 новых tenant denials PASS. Новый отдельный demo:8 производных/7 площадок, master history1–6,409 двух окон, restore append-only, no-change сохраняет approval, fake schedule/cancel/partial success/explicit retry/UNKNOWN и manual demo record.16 A/C/theme/width комбинаций overflow0. Все7 сервисов healthy14007.

Не объявлять закрытыми: browser upload (разрешение расширения не предоставлено),200% zoom, физическую mobile keyboard, reduced-motion OS/cross-browser. Принятые36/36,75px controls ниже touch44; изменение дизайна требует решения. CopilotKit504 исследован, не исправлен; не удалять provider/native hooks и не включать cloud fallback. Сводка delivery обновляется по явному refresh. Ошибочно созданный пустой btty-dev_btty_assets оставлен до отдельного согласования очистки; действующий btty-dev_btty-assets не трогать.

Разовое исключение J1.6 закрыто. Minimum36,49/end39,27GiB, peak BTTY RAM2,35GiB, pressure1, Docker4/6;40/25/60 и stock scripts неизменны. Watchdog завершён без остановки сервисов; новых сборок/pull/очистки/интеграций/merge нет. До следующего подтверждения остановиться; F/G не начинать. Off-Mac backup/restore и cold dependency install≥60GiB остаются. Успешные proofs не повторять без относящегося изменения.

## Handoff 20.12.2026 — универсальный автопостинг, этап1

Главная отдельно сохранена `d075ebb`, runtime `editorial-home-1` на14007 прежний. Новые чистые ARTICLE/SOCIAL контракты/overrides/capability protocol и отдельный макет14027/universal-stage-1 проверены;46 tests/5 suites и targeted TypeScript прошли. Схема и рабочая БД не менялись. В runtime standalone пока не реализован; не обещать это по успешной демонстрации localStorage. Отчёт — STAGE_UNIVERSAL_1.md, контракт — UNIVERSAL_CONTENT_CONTRACT.md. После отчёта остановка. Разовое ресурсное исключение первого этапа закрыто; этап2 требует согласования и нового preflight, перед migration обязательны backup/restore на изолированной копии. Real publishing заблокирован, merge запрещён.

## Handoff — универсальный автопостинг, этап2 завершён

Результат — STAGE_UNIVERSAL_2.md. BttyContentItem/ownership/snapshot v1/v2 и3 additive migrations проверены только на изолированной восстановленной копии.33 PG checks,57 tests/6 suites, targeted types, actual source snapshots (65 v1/1 v2), полный rollback12 SOCIAL-owned таблиц и конкурентный writer epoch пройдены. Старый клиент работает через совместимый schema/history package, startup gate не обходится. Безопасный откат сохраняет расширенную схему и SOCIAL; сначала остановить новые writer/claim запросы и завершить/разобрать EXECUTING, затем writerVersion=1; forward resume=2 не разрешает real publishing.

Working DB не мигрирована:105 таблиц/954 строки/17 файлов и4 старые migrations сохранены, schema drift0. Финальный forward dump восстановлен со совпадением107 таблиц. Runtime editorial-home-1 и UI/14027 прежние,7 healthy. Обе собственные PG-копии остановлены, volumes/backups не удалены. Ресурсное исключение этапа2 закрыто:91 samples,min33,65/end35,45GiB, pressure1, Docker4/6; постоянные40/25/60 сохранены. Остановиться после отчёта до приёмки и разрешения этапа3; никаких рабочих migrations/build/start нового source image/real sends/merge автоматически.


## Handoff — универсальный автопостинг, этап3 завершён, 21.12.2026

Этап2 принят. Реализован единый session draft API ARTICLE/SOCIAL, несколько аккаунтов/common/overrides/media/history/restore/duplicate/capabilities и совместимость прежних ARTICLE/DERIVED API. Отчёт — docs/btty/STAGE_UNIVERSAL_3.md; точные маршруты/DTO/CAS — CONTENT_API.md. Только изолированная восстановленная БД:24 различные HTTP-группы, targeted BTTY/controller TypeScript и strict contracts PASS;57 baseline unit tests/6 suites плюс затронутые29/2 suites с2 новыми тестами (59 различных). Common edit сохраняет overrides, duplicate переназначает frozen inline media без переноса approval/commands. Scope/role/revocation/idempotency/CAS проверены, native real send по-прежнему запрещён.

Одна additive account/overrides/archive migration, старые migrations/IDs не переписывались. Первый кандидат CASE атомарно откатился; штатный Prisma rolled-back/deploy после исправления, old columns107/107 и drift0 подтверждены. Финальные startup gate и restore107/107 прошли. Working DB105 таблиц/954 строки/17 файлов/исходная схема неизменны, editorial-home-1/14007 и утверждённые UI/макет14027 прежние,7 healthy. Новое API **не развёрнуто на14007**; полной сборки/production ApiModule bootstrap/новой browser матрицы в этом этапе не было. Собственные PostgreSQL-копии остановлены, volumes/dumps/media сохранены. Не запускать новый source image против рабочей БД автоматически.

Разовое ресурсное исключение этапа3 закрыто: вход35,46/min33,12/end34,02GiB,133 samples, pressure1, без аварийной остановки/очистки/install/pull/full build; Docker4 CPU/6 GiB и постоянные40/25/60 сохранены. Будущий этап требует нового preflight и при необходимости отдельного исключения. После отчёта остановиться до приёмки и явного разрешения этапа4 review/fake delivery; composer/UI/рабочее внедрение/real publishing/merge не начинать автоматически. Успешные независимые proofs повторно не гонять.


## Handoff — универсальный автопостинг, этап4 завершён, 21.12.2026

Этап3 принят. Реализованы общие ARTICLE/SOCIAL selected/all-in-content previews, submit/approve/return/revoke и fake now/schedule, common/individual plans, reschedule/cancel/UTC/IANA/DST, история и partial outcomes. Exact account/revision/media/settings, COMMON/archive/unverified запреты, соответствующий approval/READY invalidation и UNKNOWN без blind retry сохранены. Native DTO/checkValidity/maxLength переиспользуются offline, image dimensions только bound immutable local files; native provider mutation guards не менялись. Новый код source-only, не считать fake SENT проверенной работой реального коннектора. API — CONTENT_DELIVERY_API.md; отчёт — STAGE_UNIVERSAL_4.md.

21 различная API-группа PASS;63/63 unit tests в7 suites, targeted BTTY/controller TypeScript и strict contracts PASS. После последней worker правки отдельно проверены SOCIAL и ARTICLE MASTER/DERIVED: finish scoped по organization/contentItem/command/claimToken/STARTED, чужой attemptId не меняет чужую историю. Исправлен exact command-action receipt replay, DB unique/serialization/deadlock conflicts дают409. Текущие роли проверяются и для replay; concurrency/revocation/media bytes/partial/lease UNKNOWN проверены реально на копии. Полный production AuthMiddleware/login/ApiModule bootstrap и браузерная матрица не выполнялись, UI не менялся.

Новых schema/migrations/таблиц нет. Verified stage3 dump восстановлен в stage4 namespace, final dump/restore107/107 и прежний startup gate прошли. Working105 таблиц/954 строки/17 файлов/исходная схема неизменны; editorial-home-1 e919abf1f896… на14007 прежний,7 healthy. Новое API не развёрнуто на14007. Тестовые PG-копии остановлены, EXECUTING не оставлены, volumes/dumps/checkpoints сохранены. Не запускать новый source image на working DB автоматически; стадии2–3 там ещё не мигрированы.

Ресурсное исключение этапа4 закрыто: при запросе35,02GiB, непосредственный вход~34GiB,157 samples/min32,78GiB, monitor exit33,78GiB; pressure1, Docker4 CPU/6GiB, без аварийной остановки/очистки/install/pull/full build. Последующий замер после остановки нагрузки около34,72GiB. Постоянные40/25/60 и stock monitor не менялись. Будущий этап требует нового preflight и при необходимости отдельного исключения. После отчёта остановиться до приёмки и разрешения этапа5 Postiz composer/calendar/UI; working migration/deployment/real publishing/merge не начинать автоматически. Успешные независимые proofs не повторять.


## Логотип по файлам владельца — 21.12.2026

Владелец отдельно разрешил обновить логотип работающего сайта. Четыре исходных SVG скопированы без изменений в apps/frontend/public/btty-brand; theme/project-panel state выбирают full/icon black/wite. Единственный brand.css импортирован shell, для принятого работающего editorial-home-1 подключён статически Nginx, без Next build или запуска нового backend. Local Compose сохраняет brand directory readonly bind при последующем пересоздании. nginx -t/HTTP SHA совпадения/4 browser состояния passed; размеры панели/ссылки/aria label сохранены. Backend/схема/данные/реальные отправки не менялись. Эта визуальная замена не начинает этап5 универсального автопостинга и не разрешает сборку/миграцию текущего source image.

## Handoff — универсальный автопостинг, этап5

Этап5 реализован в изолированном контуре: см. docs/btty/STAGE_UNIVERSAL_5.md и PROJECT_STATUS.md. Предпросмотр localhost14037/preview, отдельная восстановленная БД/volumes, fixture session issuer только в infra/local и API source overlay; production frontend bundle, реальные BTTY services/guards/Prisma. Это не production bootstrap, не рабочая миграция и не разрешение реальных каналов. Native content writers закрыты и для drafts/update; UI использует Content API, native leaves/Calendar adapters.71 unit/9 suites,24 разные API-группы и types/build; screenshots/proofs в.local/reports/universal-stage-5. Working14007 сохраняет прежний image/контейнеры. Старый backup предшествует трём человеческим review events21.12,13:42UTC: не откатывать их и не объявлять workflow metadata совпадающей со старым backup. Все сведения о сохранности — preservation.json.

Разовое ресурсное исключение этапа5 закрывается с итоговым отчётом; новые тяжёлые работы требуют обычного preflight40/25/60 либо нового разрешения. Docker4CPU/6GiB не менять, ничего не очищать. Существующий приёмочный контур оставлен для пользователя; этап6, новая рабочая миграция/развёртывание14007, real sends и merge требуют отдельного решения после визуальной приёмки.


## Handoff — корректирующий этап5.1

Предпросмотр14037 готов к повторной приёмке: STAGE_UNIVERSAL_5_1.md. NULL platforms нормализован общим home/catalog DTO; protected Calendar grid/menu/command time и компактный SOCIAL editor исправлены без изменения главной/DS/схемы.11 целевых tests,4 HTTP-группы, browser create/save/catalog/reload и12 clock-комбинаций PASS; frontend build/types прошли. Исходные working containers/images возвращаются без миграции; результат — private completion-environment.json. Реальные отправки/merge/этап6 закрыты. Ресурсные исключения5.1 (включая дополнительные0,5GiB) закрываются с отчётом; постоянные40/25/60 и Docker4/6 сохранены. Фоновые resource watchdog после отчёта не оставлять: приёмочный контур должен остаться доступным.


## Handoff — фирменные цвета выбранных аккаунтов SOCIAL

По поручению владельца только14037: выбранные кнопки аккаунтов окрашены по существующим platform marks и палитре открытого PMP, Instagram с градиентом. Невыбранные кнопки/синие галочки/вертикальные вкладки/логика получателей и версий прежние. CSS-only overlay, nginx syntax check и плавное перечитывание стилей; сборки, остановки, миграций, скачивания/очистки нет. Целевое браузерное подтверждение обычного и вложенного YouTube icon layout: все10 подключённых аккаунтов, обе темы и возврат нейтрального фона при снятии выбора; собственная пустая вкладка без сохранения материала. Пользовательские черновики не изменялись. Рабочая версия/БД14007, ARTICLE и серверные ограничения отправки прежние, merge не выполняется.

Разовое разрешение≤0,05GiB получено явно при36,43GiB, завершение38,41GiB (свободное место хоста колеблется); порог25GiB не достигнут. Исключение закрыто с завершением задачи; постоянные40/25/60GiB и Docker4CPU/6GiB не менять. Приватные скриншоты/палитра/проверки — .local/reports/channel-colors, документация стиля — DESIGN_SYSTEM.md. Предпросмотр оставлен для приёмки.


## Handoff — пустое состояние SOCIAL Editor.js

Владелец разрешил≤0,05GiB, только14037, без сборки/остановки сервисов, emergency25GiB. Реализован CSS-only: одна подсказка «Напишите текст» лишь при полностью пустом документе; Enter не повторяет её, plus скрыт, настройки блока сохранены и открываются при наличии текста. Scope .b-social-block-editor, native data-empty, gutter/formatting/save/ARTICLE прежние. Целевой browser proof initial/text+Enter/settings/очистка/обе темы в собственной несохранённой вкладке; пользовательские черновики не менялись. В текущем vc.ru после Enter фактически есть Tab prompt/plus; отсутствие их в Бэтти — прямое требование владельца. Подробности EDITORJS_SOCIAL.md.

Overlay/nginx syntax/diff PASS;9 container ID/image/StartedAt/running прежние. Рабочий14007/DB/server gates/real send блокировка прежние; нет builds/stops/install/cleanup/миграций/merge. Private artifacts20KiB+малые CSS/docs, disk39,405→36,395GiB (источник колебаний хоста не установлен, это не измеренный расход задачи). Порог25GiB не достигнут; разовое исключение закрыто. Постоянные40/25/60/Docker4CPU6GiB прежние. Предпросмотр оставлен для приёмки.


## Разрешение — наведение настроек и вставка SOCIAL Editor.js

Владелец явно разрешил до3GiB, одну frontend build и временную остановку с возвратом прежних сервисов, только14037. Working version/DB14007 не обновлять, emergency25GiB/постоянные40/25/60/Docker4CPU6GiB прежние. Исходный подтверждённый baseline37,393078GiB, budget floor34,393078GiB; колебания свободного места не расширяют бюджет. Без install/pull/cleanup/миграций/real sends/merge. Вставка — отдельные native blocks через публичный синхронный Core API и прежний HTML sanitizer, с сохранением окружающего текста, индивидуальных версий и protected save. Plain-text HTML с явным block opening тоже распознаётся; обычный текст/код остаются текстом. Настройки показывать при наведении на блок/сам control, сохранять меню/keyboard path. Целевые проверки пасты/sanitizer/save и browser hover/обе темы в собственных fixture; пользовательские черновики не reload/save. После отчёта закрыть ресурсное исключение, оставить14037.


Handoff наведения/вставки — завершён только14037:7 tests/2 suites, одна compilation6,0мин/TypeScript57с/prerender/export/readiness/CSS PASS, monitor exit0. Browser full source/rich clipboard H2/p/p/UL/2li/2strong/link, hover разных blocks в обеих темах, открытие настроек, protected save+reload собственного fixture dc859849-2fd3-4299-ab05-9f576f059d33 PASS, final «Сохранено». Пользовательские drafts не изменялись/reload/save. Допустимые явные plain-text HTML block tags преобразуются, literal code/обычный текст остаются прежними; SSRF/HTML allowlist/server capabilities/review/dispatch прежние. Подробности EDITORJS_SOCIAL.md.7 working healthy/те же ID/images/mounts,3 source hashes совпали; Рабочие приложение/БД14007 не обновлялись. Предпросмотр оставлен dark для приёмки. Разовое≤3GiB исключение закрыто: baseline37.393/min37.121/final38.083GiB, baseline drop0.272GiB, pressure1.40/25/60/Docker4CPU6GiB неизменны, watcher завершён; без дополнительных build/install/pull/cleanup/migration/real sends/merge.


Handoff12px inset SOCIAL: владелец явно разрешил≤0,05GiB, без build/stop, только14037. CSS margin-inline-start:-12px сдвинул settings и текст с равенством визуальных отступов6,5px от cardedge до SVG и от SVG до текста. Правая граница/gutter/остальные controls прежние. Nginx syntax/diff и точечный browser geometry в отдельной read-only вкладке PASS, status«Сохранено»/overflowfalse; пользовательские drafts не reload/save.9 container ID/image/StartedAt/running неизменны,14007/DB/real gates прежние. Exception закрыто: start37.078/end37.083GiB; файлы существенно меньше0,05GiB, emergency25 не достигнут.40/25/60/Docker4CPU6GiB прежние. Предпросмотр оставлен для приёмки; без новых tests/build/install/cleanup/миграций/merge. Подробнее EDITORJS_SOCIAL.md.


Уточнение правого поля той же inset-итерации: владелец поручил равенство текстовых отступов. CSS-only14037 padding-inline-end:20px, browser left=right=34px/text604px/overflowfalse/status«Сохранено»,9 container ID/image/StartedAt/running прежние. Без build/stop/save/14007/DB updates/merge. В пределах ранее разрешённых0,05GiB на эту малую коррекцию, без нового дополнительного расхода;25GiB не достигнут,40/25/60/Docker4CPU6GiB прежние. Подробнее EDITORJS_SOCIAL.md.


SOCIAL selection visual correction: только14037 scoped .codex-editor ::selection background-color:revert устраняет встроенный светлый Core фон#d4ecff и наследование от оболочек, возвращая native browser/OS highlight как в открытом PMP. Обе темы/actual text selection/status«Сохранено» проверены в отдельной read-only вкладке, scripts/commands/save прежние. Nginx syntax/diff PASS,9 container ID/image/StartedAt/running прежние; нет build/stop/DB writes/merge. Продолжение малых CSS visual уточнений в рамках прежних0,05GiB,25GiB не достигнут;40/25/60/Docker4CPU6GiB/working14007 прежние. Подробности EDITORJS_SOCIAL.md, proofs .local/reports/editorjs-selection.


## Разрешение — SOCIAL лимиты текста

Владелец разрешил до3GiB, одну frontend build и временную остановку с возвратом прежних сервисов, только14037. Подтверждённый baseline37,06GiB, budget floor34,06GiB/emergency25, постоянные40/25/60/Docker4CPU6GiB прежние. Предупреждения/счётчик по каждому выбранному аккаунту и независимой версии, красный overflow в preview без обрезания или записи служебных span в материал. Используются native maximumCharacters metadata (в том числе VK2048), отдельные документированные MAX4000/Telegram caption1024; неизвестные ограничения/Story eligibility не выдумывать. Server capabilities/native validators/review/dispatch и real-send блокировка прежние; working14007/DB/backend/schema не обновлять. Только целевые frontend suites/browser/save-reload собственного fixture; пользовательский reference draft не редактировать/reload/save. Без install/pull/cleanup/новых интеграций/merge. После отчёта закрыть ресурсное исключение, оставить предпросмотр.

Handoff SOCIAL limits завершён только14037:52 tests/7 suites, одна compilation10,9мин/types2,8мин/prerender/export/readiness/monitor exit0 PASS. Browser9 аккаунтов/5000 символов: индивидуальные warnings/counters, точный красный suffix в VK/Telegram/Max/Instagram/Threads, обе темы/Threads mobile+desktop;0 overflow span в editor. Два Save/reopen собственного fixture f4355b45-d87d-4435-ada5-f3de3c383f15 подтвердили длинные версии и независимое сокращение одной TG до24 символов при второй5000. Прямой protected API save/read/update/history проверен отдельно, без approvals/commands. Не заявлять TikTok caption visual proof без медиа: там прежний unavailable preview. Неизвестные OK/Story ceilings не выдумываются. Подробнее EDITORJS_SOCIAL.md; private proofs .local/reports/social-text-limits.7 working healthy/те же ID/images/mounts,12 source hashes совпали; working14007/DB/backend/schema/native validators/real-send gates прежние. Исключение≤3GiB закрыто: baseline37,06/min36,052586/final37,822624GiB, спад1,007414GiB, pressure1, watcher завершён.40/25/60/Docker4CPU6GiB сохранены; без второй build/install/pull/cleanup/миграций/merge.14037 оставлен для приёмки.
