# Telegram — отдельный предпросмотр SOCIAL

24.12.2026 владелец попросил сравнить открытые Chrome-вкладки PMP и14037, mobile/desktop, затем воспроизвести Telegram preview. После перезапуска Codex доступ восстановился. Прочитаны computed styles/DOM обоих режимов и обеих тем; theme/device toggles в пользовательских вкладках возвращены в исходные dark/mobile, текст/аккаунты/черновики не сохранялись и не менялись.

До: native GeneralPreview Postiz (Twitter-like avatar/@username), body14px/19,6px в обоих режимах, frame393,75px mobile и536px desktop на текущем экране, без Telegram wallpaper/label/footer. После: TelegramPreview только для selected telegram+post; остальные provider/Story/short-video previews, главная и ARTICLE прежние.

Замеры:

| Параметр | Mobile | Desktop |
| --- | --- | --- |
| Ряд с пустым avatar gutter | 413px | 413px |
| Bubble | 374,5px | 376,25px |
| Gutter скрытого аватара канала | 38,5px | 36,75px |
| Body font / line | 14,875 / 19,2482px | 12,25 / 15,7413px |
| Header font / top padding | 12,25 / 6,125px | 11,375 / 9,62325px |
| Боковой inset текста | 8,7465px | 9,61625px |
| Footer time | 9,625px | 11,375px |
| Radius | 14px | 14px14px14px0 |
| Dark bubble | #212121 | #33393e |

Label Telegram#3f9ed9/white,14px/19,6px, padding3,5px10,5px, radius13,125px. Stage73,5px14px, pattern repeat446,25px. Light basebg cover + pattern; dark#0f0f0f+dark pattern. На узком viewport ряд ограничен доступной шириной, gutter уменьшается до5vw. Переключатель device показывает разные font/inset/footer/bubble, а не растягивает пост на всю колонку. BTTY500 для обычного текста и согласованный шрифт сохранены; provider colors ограничены Telegram simulation.

Файлы из observed pageAssets текущей вкладки app.postmypost.io:
- /assets/preview/img/telegram/bg.png → public/btty-preview/telegram/bg.png
- /assets/preview/img/telegram/bg-pattern.png → одноимённый local asset
- /assets/preview/img/telegram/bg-pattern-dark.png → одноимённый local asset

Сохранены без изменений через browser pageAssets bundle. Только запрошенный visual reference; логотипы/код/данные проекта PMP не переносились. Статические SVG символы ico-preview-tg-view/mobile и ico-preview-tg-corner/mobile добавлены в прежний BttyIcon dictionary. Preview не грузит background с внешнего сайта во время использования.

RichPreview переиспользуется как безопасный React renderer, detached DOM linkifier делает обычные http/https видимыми ссылками без изменения body. Новых HTML/media writers нет; разрешённые локальные медиа выводит прежний VideoOrImage с autoplay=false. SocialLinkCard внутри bubble использует прежний защищённый metadata/image API; удаление блока по-прежнему лишь отключает превью. Семантика последних трёх formatting buttons отложена ранее и не менялась.

Время — createdAt материала, иначе время открытия этого нового preview, фиксируется при mount; не обновляется при каждом ререндере. По последующему прямому указанию владельца при отсутствии метрики views показывается условное «1» (title «Условный счётчик в предпросмотре»). Известное число, включая0, не заменяется. Это только визуальный пример, без запросов реальной Telegram аналитики/отправки и без изменения материала.

Проверки этого шага ограничены необходимой frontend-сборкой и запрошенным сравнением Telegram mobile/desktop; широкие тесты не повторяются. Рабочий14007/DB/backend/security/real sends не изменяются. Существующий пользовательский unsaved draft не перезагружать; для визуальной проверки новой сборки открыть отдельную вкладку14037 и не сохранять проверочный черновик.

Результат: frontend build/встроенный TypeScript PASS; Telegram mobile/desktop в dark/light проверены в отдельной Chrome-вкладке805690647 (после поправки пустых абзацев итоговая805690651). Фактические bubble374,5/376,25px, body14,875/12,25px, time9,625/11,375px совпали с замерами. Картинка Editor.js загружена из защищённого локального API, naturalWidth1000. Добавлен min-height пустых p:19,2482px mobile, без изменения body. Новые материалы/согласования/команды не сохранялись. Скриншоты — .local/reports/telegram-preview/*.jpg; итоговые mobile-dark/desktop-dark после исправления абзацев.

Stock resource run telegram-reference-preview exit0: entry45.60GiB, exit45.68GiB;7 рабочих ID/images возвращены,14007 не обновлялся, DB/real sends прежние, watchdog завершён. Базовые40/25/60 и Docker4CPU/6GiB соблюдены.

В необходимом acceptance runtime helper исправлен transient RemoteDisconnected на readiness: retry вместо падения; запущенный BUILD_ID фиксируется до probes, чтобы последующий вызов не дублировал supervisor/frontend. После раннего startup disconnect готовый frontend был проверен существующим health probe и помечен текущим build; финальный оператор завершился успешно. Только localhost14037, без изменений рабочего startup/auth.

## Последние три инструмента форматирования

Последующее поручение владельца отменяет прежнюю отсрочку этих трёх команд. В открытом PMP наблюдались сохранённые tg-spoiler, code и pre: dots соответствуют spoiler, фигурные скобки — inline code, угловые — preformatted block. Это не исходный HTML редактор. Текст пользовательского референса не менялся; проверялись выделение, DOM и готовый preview. В Telegram spoiler computed color transparent/background#828d94, code/pre — monospace с dark background#1f2428. Нажатие на spoiler в референсе не раскрыло текст.

SOCIAL toolbar сохраняет прежнюю компактную геометрию, меняет только соответствие последних двух команд и понятные русские подписи. Новый spoiler сериализуется в tg-spoiler, прежний span[data-btty-spoiler] продолжает читаться. Разметка остаётся в body активной версии и проходит прежний protected save/review hash; никакого нового writer/transport нет.

Безопасный RichPreview получает опциональный telegramSpoilers=false по умолчанию. Только TelegramPreview включает преобразование двух допустимых spoiler-разметок в собственный span с фиксированным классом; пользовательские class/style/handlers не переносятся. Вложенные ссылки/начертания также скрыты; текст/переносы сохранены. ARTICLE и другие вызовы RichPreview по умолчанию прежние. Настоящая отправка Telegram и её HTML converter в этом шаге не проверяются и не разблокируются.

После уточнения владельца отдельно сверено наведение: в PMP :hover даёт transparent background и обычный foreground (#f5f5f5 desktop dark). Так же реализовано в14037 через CSS :not(:hover): при наведении текст видим, при уходе снова закрыт, вложенные ссылки получают собственное оформление. Click не требуется, body/settings/history не меняются. Обновление hover применено штатным scoped CSS overlay без повторной сборки.

Результат: production frontend compile/встроенный TypeScript PASS, stock monitor social-formatting-reference exit0, entry45,66/exit45,70GiB. Все7 исходных рабочих ID/images возвращены healthy без deployment/migration; watchdog завершён. Браузерная точечная проверка в отдельной вкладке805690655: все три кнопки включаются/снимаются без потери текста, вторая даёт inline code, третья pre отдельного выбранного абзаца, ширина toolbar482px. Spoiler скрыт в mobile/desktop и dark/light; hover в mobile dark показывает текст/transparent background, уход курсора снова даёт transparent text/#828d94. Legacy span вставлен через обычный paste и прочитан как tg-spoiler. Новых материалов, approval или delivery commands не сохранялось. Скриншоты — .local/reports/social-formatting/telegram-{dark,light,hover}.jpg. Прежние широкие тесты и отдельный tsc не повторялись.

Замена «—» на условное «1» применена отдельно через штатный scoped CSS overlay14037 без новой тяжёлой сборки: legacy span определяется по прежнему title, его текст скрыт и показан numeric placeholder. Source renderer уже содержит views??1 и новый поясняющий title; после следующей обычной сборки legacy CSS selector перестанет совпадать. Фактические views не подменяются. Для этой мелкой правки выполнен просмотр diff/обновление CSS, новые тесты/браузерная проверка не запускались;14007/DB/рабочие контейнеры не менялись.

Следующая обычная сборка social-preview-resize включила numeric fallback в bundle, временный legacy CSS selector удалён. В браузере отображается настоящий текстовый узел «1» с title «Условный счётчик в предпросмотре». Ширина Telegram bubble374,5px сохранена при ручном растягивании панели565→745px; подложка занимает изменяемую область. Остальные параметры Telegram прежние.

## Single-photo уточнение по новому фото владельца

При реализации VK повторно измерено добавленное квадратное фото. Mobile single-photo bubble334,5px (включая2px border), frame332,5px, channel header hidden; desktop bubble/frame376,25px, header visible. Media до body, без старого top5px, нижний gap5,754/4,998px. IMG radius0, contain и backdrop cover/scale1,3/blur30px/brightness.75; outer clip14px. Mobile footer15,75px, desktop19,25px. На узком экране max-width100%; для других натуральных пропорций используются замеренные max dimensions, без растягивания foreground. Text-only bubble374,5/376,25px и все прежние typography/spoiler/eye/time/link settings сохранены. Photo/private fixture и результаты текущей приёмки — VK_PREVIEW.md.
