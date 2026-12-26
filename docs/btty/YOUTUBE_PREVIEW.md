# Предпросмотр YouTube

Готово на14037: Post, Story и Shorts, mobile/desktop × light/dark, настройки и сохранение проверены. Тестовый материал: http://localhost:14037/btty/content/f7baebf8-b102-49d8-bfdb-9f8eb9c6b93a. Это новый собственный isolated fixture; материалы владельца не редактировались.

Поручение владельца: YouTube по открытому PostMyPost, мобильный/настольный режимы и обе темы, только14037. До сборки объём уточнён: Post, Story, Reels/Shorts/Clips и настройки площадки. Отдельно разрешены до3GiB дополнительного расхода, одна сборка и временная остановка с возвратом прежних сервисов. Initial preflight39,263439GiB — разовое исключение40GiB; emergency25GiB/Docker4CPU6GiB. Версия и БД14007, ARTICLE, реальные отправки, migrations, внешние интеграции и merge не разрешены.

## Референс

Открытая вкладка проекта384225; владелец подготовил YouTube title/description/video, затем сам переключил её в Shorts и добавил второе видео. Основная вкладка изучалась без изменения текста, заголовка, получателей, порядка media или настроек. Временные переключения mobile/desktop и темы возвращены к mobile/dark. Story изучена в отдельной пустой вкладке: backup не восстанавливался, Save/approval/publish не нажимались, вкладка закрыта. Приватные DOM proofs — .local/reports/youtube-preview/reference.json, shorts-reference.json, story-reference.json, story-desktop-reference.json.

Post mobile: width461,125px/max100%, cover1,77:1/crop, gap10,5px, avatar35px, insetbody10,5px, title12,25px/15,3125px/weight500, info10,5px/15,75px. Duration bottom/right3,4965px/font10,5px/bgblack60%. Desktop: width351,75px, cover147px/radius7px, gap7px, avatar скрыт, title line17,395px, меню21px. Label red#f00/white14px, padding3,5×10,5px/radius13,125; stage padding73,5px14px. Description отдельно max600px/font14px/19,6px/margin-top14px.

Shorts: общая ширина411,25px. Mobile media9:16/contain/radius0, actions42px внутри справа7px/снизу14px, gap14px; overlay title и handle снизу. Desktop: media348,25px/radius10,5px, actions63px отдельно справа, вертикальные media/actions height619,11px. Тёмные desktop controlswhite10%, светлыеblack5%; mobile controlsblack30%/white в обеих темах. Title/handle12,25px, header avatar28px, aside avatar35px; SVG like/comment/share/menu/verified сняты с наблюдаемого symbol DOM. Реакции/счётчики — статический макет с доступной подписью примера, не полученная аналитика опубликованного материала.

Light stagewhite/title#0f0f0f/muted#606060/description#454545. Dark stage#0f0f0f/title#f1f1f1/muted#aaa/description#d1d6dc. Шрифт Бэтти/weight500 сохранены.

Story у YouTube в референсе остаётся обычной feed-карточкой, без заголовка и блока настроек в редакторе. Отдельной отправки Story и автоматического преобразования формата в Бэтти это не добавляет: возможности/валидация сервером прежние. Выбранный пользователем формат не заменяется автоматически. Переключение обратно возвращает прежние локальные значения, содержимое не стирается.

## Реализация

YoutubeFeedPreview/YoutubeShortsPreview читают активную индивидуальную версию. Родной VideoOrImage, autoplayfalse/mutedtrue, только первый media без изменения порядка; duration берётся из фактической video metadata и сбрасывается при смене media. Пустая обложка не создаёт видео, длительность или название. Description использует уже установленный parse5 helper из Threads с сохранением семантических переносов и React text, без изменения исходного HTML. Новых зависимостей/remote metadata запросов нет. Несколько media дают notice/значок на аккаунте, не удаляют вложения.

YouTube settings.title расположен над редактором, max100; новый YouTube-аккаунт получает native typepublic. Settings union расширен только для YouTube: made_with_ai boolean и typepublic/private/unlisted, с прежней рамкой/закрытием/mixed values. Другие сохранённые provider keys не удаляются, изменение ограничено совместимыми выбранными YouTube-версиями. На Story поля скрыты; state сохраняется. Native delivery/DTO/approval hash/сохранение через защищённый API прежние. Это изменение SOCIAL; канонический ARTICLE и native provider вне SOCIAL не менялись.

## Проверки

Подготовлены7 новых целевых preview tests и2 новых settings tests; повторяются только2 существующих settings tests затронутого компонента. Все11 tests/2 suites PASS за8,52с, одна frontend compilation PASS за2,5мин, TypeScript PASS за26,9с, prerender/export PASS. Readiness/CSS overlay/nginx syntax PASS, монитор завершён с exit0. Все7 working healthy, исходные container ID/images/mounts совпали (mounts сравниваются по destination, без зависимости от порядка ответа Docker). Новые образы/миграции/версия14007 не устанавливались. Прежние независимые suites не повторять.

Браузерная матрица:12 состояний (3 формата ×2 режима ×2 темы), реальное локальное видео736×554/5с из уже существующей isolated медиатеки. Post/Story mobile461,125px, desktop351,75px/cover147px; Shorts411,25px, mobile media411,25px, desktop348,25px. Ширины/радиусы/цвета совпали с замерами референса, documentOverflowfalse во всех12 состояниях. Video pausedtrue/mutedtrue, duration0:05 из actual metadata. Shorts сохраняет горизонтальный ролик с полями в9:16/contain; отдельный end-to-end пример с вертикальным видео не создавался. Пустая обложка, native metadata reset, разные активные версии и лимит1 media покрыты целевыми tests. Реальный upload не выполнялся: выбрано существующее видео через медиатеку.

Сохранение: в собственном Shorts fixture введены title «Тест YouTube — обрезка дуба», описание, typeunlisted и made_with_aitrue; нажато «В черновик», получен новый content ID, затем реальная перезагрузка подтвердила все значения и media. После12 переключений title/body/media/settings сохранились; закрытие/открытие настроек подтвердило те же значения. Финальный round-trip сохранён в том же собственном fixture, оставлены Shorts/mobile/dark. Отдельный авторизованный GET защищённого Content API подтвердил short_video, native title/type/made_with_ai и один immutable media reference. Приватный proof — api-proof.json; никаких approve/schedule/send/dispatch commands не создавалось.

Ограничение прежнего контракта: capabilities тестового YouTube VERIFIED с форматами video/short_video. Контрактные post и story не добавлены, автоматическое преобразование Post/Story в video не вводилось; UI сохраняет прежние предупреждения для неподдерживаемого формата. Здесь реализованы их предпросмотры. Story показывает feed shell как референс и скрывает title/settings в редакторе; это не подтверждает возможность отправки Story. Для обычного видео поддержан существующий контракт video, который использует тот же feed renderer. Согласование конкретной редакции, capability/media/settings validation и запрет real transport не ослаблялись.

Приватные снимки: post-mobile-light.jpg, shorts-desktop-dark.jpg, settings-light.jpg;12 DOM measurements — acceptance.json. Временный reference Story tab закрыт без Save/восстановления backup. Пользовательская reference-вкладка сохранила Shorts/media/title/description, mobile/dark восстановлены; рабочие пользовательские BTTY-вкладки не перезагружались. На собственной проверочной вкладке native ввод и сохранение подтверждены; первоначальный автоматический multiline fill Editor.js не дал ожидаемого ввода и не считается PASS. Текст затем введён штатным способом и проверен до/после сохранения.

## Ресурсы и передача

Разовое исключение использовано только для YouTube: approved baseline39.263439GiB, minimum всей фазы37.984520GiB, максимальный наблюдаемый спад1.278919GiB — меньше выделенных3GiB. При подготовке итогового proof свободно38.945343GiB. Pressure1,25GiB не достигнут. Одна frontend build, без install/pull/очистки, Docker4CPU/6GiB.

Stock resource/start/build helpers не изменены. Приватная обёртка применяла согласованное исключение входного порога и guard3GiB относительно исходного baseline, сохраняла предыдущий deployable frontend без cache для восстановления, при остановке возвращала прежние working containers. Для наблюдавшегося медленного старта сохранены20 минут на restore и600 попыток readiness без дубликатов процессов. Монитор завершён, фоновых watchdog не оставлено. Предпросмотр оставлен для визуальной приёмки. Исключение и одна сборка использованы; последующие тяжёлые работы требуют обычного preflight и нового решения владельца при недостатке ресурсов. Merge/следующие этапы автоматически не начинать.

## Коррекция высоты заголовка в задаче TikTok

После замечания владельца обнаружено пересечение native generic !important field sizing с floating label: input38,5px и сброшенный top padding. Исправлено scoped SOCIAL rule: input44,975px/outer48,975px, padding20,125/12,25/5,25; empty label14px, focused/filled10,5px. В обеих темах браузер подтвердил actual44,96875/48,96875px и сохранение title ввода без наложения. Эта узкая проверка выполнена в собственном новом composer без сохранения/перезагрузки пользовательского YouTube-черновика; build общий с TikTok, одна. Подробности и ресурсы — TIKTOK_PREVIEW.md.
