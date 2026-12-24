# MAX — отдельный предпросмотр SOCIAL

Поручение владельца24.12.2026: воспроизвести MAX из открытого PMP для mobile/desktop, проверить как Telegram, только в изолированном14037. Рабочий14007, ARTICLE, главная и серверные механизмы отправки не обновляются.

## Наблюдаемый референс

Открытая вкладка app.postmypost.io/ru/project/384225/publications/all/board с текущим create=post использована без редактирования/сохранения текста. Переключены device/theme controls, после исследования возвращены исходные dark/desktop. Дополнительная исследовательская вкладка ранее указанного материала34471590 открыта только для чтения медиа и закрыта без изменений. Снимок light desktop — .local/reports/max-preview/reference-desktop-light.jpg.

| Параметр | Mobile | Desktop |
| --- | --- | --- |
| Карточка | 393,75px | 393,75px |
| Body font / line | 14 /19,6px | 14 /19,6px |
| Padding / radius | 14 /8,75px | 14 /8,75px |
| Shadow | 0 0 7px rgba(0,0,0,.1) | тот же |
| Фото перед текстом | квадрат365,75px | тот же |
| Скругление фото / gap | 5,83333 /14px | те же |

Два device режима в текущем PMP MAX используют один generic post layout; искусственные отличия между ними не добавляются. BTTY шрифт и weight500 сохранены, хотя computed reference weight400.

Label «Max» #3b3eed/white,14px/19,6px, padding3,5px10,5px/radius13,125px, margin-bottom14px. Stagepadding73,5px14px, однотонный фон. Light stage/card#fff/text#454545, dark stage#21262b/card#282e34/text#d1d6dc. Ссылки light#1a8cff/dark#1f8cf9. Inline code/pre используют monospace14px/19,6px, background light#e8e8e8/dark#1f2428; code radius4,375px; pre padding5,25px и white-spacepre. Длинный pre прокручивается внутри карточки, не расширяет страницу. У контента есть нижний14px отступ, у карточки28px внешний. В просмотренном примере MAX нет channel header, wallpaper, tail, eye/time или OpenGraph-карточки. Telegram spoiler в MAX раскрыт обычным текстом как в референсе.

## Реализация и границы

MaxPreview подключён только к active platformKey=max + formatKey=post. Используются текущие safe RichPreview и VideoOrImage с autoplay=false. Чистый detached-DOM linkifier перенесён из TelegramPreview в общий social-preview-body без изменения алгоритма; source body/settings/media не переписываются. Script/style/iframe/handlers и произвольные пользовательские классы по-прежнему не выводятся. Нет raw HTML injection и новых сетевых запросов. Фото берётся только из текущего набора медиаматериалов. Один файл имеет точную квадратную геометрию референса; несколько файлов выводятся ограниченной сеткой из существующих media, без создания/восстановления отсутствующих файлов. Видео использует прежний native renderer, без автозапуска.

Max icon — статический path ico-max из DOM открытого PMP, на фирменном круге#3b3eed. Файл public/btty-preview/max/icon.svg, путь подключён в существующий PlatformIcon только для max; остальные сети/логотипы прежние. Предпросмотр не получает картинку с внешнего сайта во время использования. Ресайзер панели и размер карточки независимы; на узком экране карточка ограничена доступной шириной.

В штатном Postiz этой версии нет подтверждённого MAX adapter. В изолированной stage5-копии добавляется один идемпотентный аккаунт MAX · предпросмотр с synthetic token и пустыми scopes. Сохраняются прежние account/content IDs; fixture metadata до добавления копируется в fixtures-before-max-preview.json без перезаписи. Harness имеет существующие DATABASE_URL/FRONTEND_URL assertions, не импортируется production bootstrap. Capabilities/review/eligibility не менялись: MAX остаётся UNKNOWN с пустыми formats, это только визуальная проверка. Никакого реального MAX-подключения или разблокировки отправки этот шаг не выполняет.

## Выполненные проверки

Production frontend build/встроенный TypeScript PASS. Stock run max-reference-preview exit0: entry45,59/exit44,49GiB,40/25/60 и Docker4CPU/6GiB соблюдены, без install/pull/очистки. Все7 исходных рабочих container IDs/images восстановлены healthy, migrationOrDeployment=false; watchdog завершён. Одна исходная сборка, без повторного полного прогона и отдельного tsc.

Прямое session API чтение capabilities подтвердило ровно один MAX fixture, statusUNKNOWN/formats[]; proof — .local/reports/max-preview/capabilities.json. Guard/CSRF/review/eligibility не изменялись, реальные transport вызовы не выполнялись.

Точечная Chrome-проверка проведена в собственных вкладках805690689/805690692, без reload/save пользовательских unsaved drafts:

- Mobile/desktop × dark/light:4/4. Карточка393,75px, padding14px/radius8,75px, текст14px/19,6px, утверждённый weight500, светлый/тёмный foreground/background соответствуют замерам. Матрица фактических computed values — matrix.json.
- Пустой MAX: label есть, ложной карточки/статистики/сервисных заголовков нет. Две MAX-иконки загружены из local SVG.
- Bold/italic/inline code/pre, кликабельный https URL, видимый текст tg-spoiler. Длинный pre прокручивается внутри карточки, page overflow0.
- Фото выбрано штатной медиатекой:365,75×365,75px, object-fitcover, media перед текстом. Первоначальные fixture файлы оказались1×1px; для проверки реального изображения отдельный идемпотентный max-preview-media-fixture.cjs добавил копию существующего public/auth/avatars/maria.jpg (100×100px) в собственный UUID path/новый Media. Ничего прежнего не перезаписывалось. Это bundled test photo, не медиа реального материала.
- Ресайзер565→745px не меняет карточку393,75px и содержимое. После double-click исходная565px восстановлена.
- Viewport390px: карточка362px, фото334px, overflow0, separator отсутствует, переключение в preview работает. Viewport и тема возвращены к исходным.
- Переключение MAX→Telegram: mobile font14,875px/desktop12,25px, URL и счётчик1 прежние, tg-spoiler скрыт. Отдельная правка Telegram не изменила HTML MAX (проверено сравнением DOM редактора). После проверки Telegram снят с тестовых получателей, активен MAX.

Проверочные материалы/согласования/расписание не сохранялись, отправки не выполнялись. Итоговый живой пример — вкладка805690692; исходный MAX-empty/длинный pre проверялись отдельно. Видео и многомедийная сетка переиспользуют native renderer, отдельная визуальная приёмка этих вариантов в этом шаге не заявляется. Прежние широкие frontend/API/security suites не повторялись: guard/schema/provider transport не менялись.

Скриншоты в .local/reports/max-preview/: mobile-dark.jpg, desktop-dark.jpg, mobile-light.jpg, desktop-light.jpg, narrow-390.jpg. Предпросмотр остаётся localhost14037/preview; в аккаунтах доступен MAX · предпросмотр. Рабочий14007/DB/ARTICLE/реальные отправки прежние, merge не выполняется.

## Повторная сверка скругления фото

В текущем поручении VK владелец заметил расхождение фото MAX. У контейнера правильные5,83333px, но дочерний native IMG наследовал10px из общего BTTY stylesheet. Scoped override выставляет IMG/video radius0 внутри клипующего контейнера; внешний radius и вся прежняя геометрия MAX сохранены. Сверка на добавленном владельцем квадратном фото и результаты — VK_PREVIEW.md. Исходное фото остаётся только в приватной тестовой медиатеке14037, без включения в Git/public.
