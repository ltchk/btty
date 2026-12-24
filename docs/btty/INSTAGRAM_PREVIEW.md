# Instagram — отдельный предпросмотр SOCIAL

Поручение владельца24.12.2026: Instagram feed по открытому PMP, mobile/desktop × с фото/без фото × light/dark, только изолированный14037. ARTICLE/главная/14007/рабочая БД/real sends не обновляются. Story/Reels остаются на прежнем native preview; текущий reference выбран в Post.

## Наблюдаемый референс

В исходной вкладке805690196 выбран rentastika, добавлено квадратное фото арбориста. Текст/медиа/получатели не менялись, draft не reload/save. Изучены4 photo mode/theme, исходные mobile/dark возвращены. Для no-media открыта собственная временная вкладка805690745 по тому же create=post URL: пустой редактор с баннером найденного backup; backup не восстанавливался и не удалялся, текст/аккаунты/медиа не редактировались. В этом пустом состоянии сняты4 режима/темы, затем вкладка закрыта без сохранения. Существующий пользовательский draft не затронут.

No-media в PMP не имеет ни фото, ни placeholder, ни зарезервированной области изображения. Шапка/иконки/дата сохраняются; caption появляется только с текстом. Photo reference использует текущие пропорции фотографии, без OpenGraph-карточки. Instagram caption — обычный текст, URL не кликабелен, rich marks не выводятся. Имя автора повторяется в начале caption полужирным. Результаты замеров — .local/reports/instagram-preview/reference.json.

| Параметр | Mobile | Desktop |
| --- | --- | --- |
| Feed width | 411,25px/max100% | тот же |
| Root padding / bottom border | 0 /0 | bottom14px /1px |
| Header padding | 0 10,5px 10,5px | 0 0 10,5px 3,5px |
| Avatar / right gap | 28 /10,5px | те же |
| Header name font / line / weight | 12,25 /17,15px /600 | те же |
| More SVG / left gap | 21 /7px | те же |
| Квадратное фото | 411,25px | frame411,25/IMG409,25px |
| Media border / radius | 0 /0 | 1px /3,5px |
| Body horizontal padding | 14px | 0 |
| Actions row / SVG | 35 /21px | те же |
| Caption font / line | 12,25 /15,7413px | те же |
| Caption top margin | 6,125px | тот же |
| Date | снизу10,5/14,7px | в header12,25/17,15px с разделителем• |
| Comment row | скрыт | «Добавьте комментарий…», emoji11,375px |

Stagepadding73,5px14, labelmargin-bottom14px. Label Instagram: linear-gradient45deg(#fabf6c,#e14987,#b33faf), white14/19,6px, padding3,5px10,5px/radius13,125px. Светлая stage#fff, ink#000, muted#737373, border#dbdbdb; тёмная stage#000, ink#f5f5f5, muted#a8a8a8, border#262626. Card background transparent, без собственной рамки/скругления, кроме нижней desktop линии. Media background#fff в обеих темах, object-fitcontain, внутренний IMG radius0.

Actions margin3,5px0, left group margin-left−7px; like/comment/share области35×35px, save21px справа. Caption name600; утверждённый BTTY обычный weight500 сохранён (PMP400). Mobile date margin-top3,4965px; desktop dot margin0 3,49125px. Desktop comment margin-top7px, line15,7413px, emoji margin-right5,25px. В reference нет demo likes/comments counters, их не добавлять.

## Реализация и границы

InstagramFeedPreview включается только для platformKey instagram/instagram-standalone + format post. Native VideoOrImage и SliderComponent Postiz переиспользуются; autoplay=false. Carousel key зависит от текущих media IDs/paths, чтобы удаление файла не оставляло невалидный индекс. Одно фото использует натуральное соотношение сторон; несколько файлов доступны через прежний native slider. Точное визуальное сравнение относится к текущему квадратному фото, не ко всем возможным carousel/video размерам.

Caption использует существующий stripHtmlValidation с plain-text flags и выводится React text nodes, без dangerouslySetInnerHTML. HTML/script handlers/links не исполняются, source body не переписывается. Native slider/text helper hashes сверены с retained preview sources, совпадают; повторной реализации этих механизмов нет. Статические наблюдаемые6 SVG symbols из PMP находятся в public/btty-preview/instagram/icons.svg, только внутри нового feed; глобальные BTTY icons прежние.

Имя/аватар берутся из текущего защищённого account projection. API сейчас предоставляет name/picture, отдельного username там нет: не придумывать handle и не подменять display name демонстрационным rentastika. Date берётся из material.createdAt либо времени открытия нового draft, формат «24 декабря». Preview не добавляет ИИ, внешние интеграции, реальные credentials, fake analytics или реальную отправку.

В no-media режиме не создавать фиктивное изображение. Возможность увидеть текстовый preview не подтверждает право отправить Instagram feed без медиа: server capability/media validation/review/hash/schedule/dispatch gates сохраняются. Новых HTTP endpoints/metadata fetch/DB schema/fixtures не добавлено; отсутствующие файлы не восстанавливаются. Существующее изолированное фото из предыдущей проверки переиспользуется только через штатную медиатеку, без перезаписи данных.

## Выполненные проверки

Одна production frontend-сборка и встроенный TypeScript PASS. Native slider/plain-text helper hashes совпали с исходниками retained preview. Source backend/БД/approval/schedule/dispatch и другие provider renderers не изменялись, прежние широкие suites не повторялись.

В собственной вкладке805690767 пройдены8/8: mobile/desktop × с одним фото/без фото × light/dark. Дополнительно измерены пустые mobile/desktop light:95,203/114,742px (PMP95,195/114,734; субпиксельное отклонение0,008px). Матрица измерений — btty-matrix.json. Численное сравнение с reference.json подтвердило46 свойств в каждом no-media состоянии и54 в каждом photo состоянии: geometry/header/body insets, fonts/colors/date/comment visibility, media border/radius и object-fit. Default weight400 референса намеренно не переносился: утверждённые500/600 сохранены. Длина строки и полная высота заполненного post зависят от реального account name/body и не сравниваются между разными текстами.

- Photo: frame411,25px, IMG411,25px mobile/409,25px desktop, natural1000×1000, contain, radius0 у IMG; desktop border1/radius3,5. Использован уже существующий тестовый Media из предыдущей проверки, без загрузки/перезаписи/новой fixture записи.
- No-photo: media отсутствует, нет placeholder/ложной обложки или OpenGraph. Caption выводится plain text, ссылки не кликабельны, rich marks отсутствуют; source editor strong/em/URL сохранены. Фиктивные счётчики лайков/комментариев не добавлены, SVG6 local symbols видимы на снимках.
- Фоны/foreground/muted в обеих темах совпали. Desktop дата с• в шапке, comment row внизу; mobile дата внизу и comment hidden. Profile display name/аватар берутся из реальных данных копии, без подмены на username референса.
- Viewport390: card/frame362px, IMG360px desktop/362px mobile, horizontal overflow0. Временный viewport сброшен; исходная light тема новой BTTY-вкладки возвращена, preview оставлен в mobile/light с фото.

Source formatting/URL не менялись при переключении preview mode/theme. Новые материалы/approval/schedule/delivery commands не сохранялись; старые пользовательские unsaved tabs не reload/save. Собственная reference-вкладка закрыта без восстановления найденного backup; оригинальный reference возвращён к mobile/dark. Начальная CDP navigation оставила пустую собственную about:blank вкладку; после чтения состояния выполнен обычный goto в этой же вкладке и preview штатно загрузился. Один тайм-аут screenshot не затронул функциональную матрицу; повторялось только сохранение итогового снимка, успешные независимые проверки не перезапускались.

Приватные артефакты: .local/reports/instagram-preview/reference.json, btty-matrix.json, verified-comparison.json, interaction-results.json; снимки no-photo-{mobile,desktop}-{light,dark}.jpg, photo-desktop-dark.jpg, photo-mobile-light.jpg. Фото и скриншоты не входят в Git. Остановиться до визуальной приёмки, без merge/рабочего deployment/разблокировки real sends.

Stock resource run instagram-reference-preview exit0: entry45,31/exit45,26GiB, minimum43,28GiB. Normal40/emergency25/cold60, Docker4CPU/6GiB соблюдены; install/pull/дополнительная очистка не выполнялись. Все7 исходных рабочих container IDs/images возвращены healthy; working-unchanged.json обновлён после завершения этого запуска, sameIdsAndImages=true/migrationOrDeployment=false. Монитор завершён, фоновых проверок не оставлено. Только14037, рабочий14007/его БД/real transport без обновления.
