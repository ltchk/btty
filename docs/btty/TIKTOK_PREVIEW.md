# TikTok preview и исправление заголовка YouTube

Изменение только изолированного предпросмотра localhost:14037. ARTICLE, главная, рабочая версия/БД14007 и серверные capability/review/dispatch guards не обновляются. Реальные отправки заблокированы; новые интеграции, зависимости, миграции и merge не выполняются.

## Референс

В собственной временной Chrome-вкладке проверены Post, Story и Reels/Shorts/Clips, mobile/desktop × light/dark. Пользовательские несохранённые вкладки не перезагружались и не сохранялись. Пустое состояние TikTok во всех форматах — «Предпросмотр недоступен!». После выбора существующего материала с медиа референс показывает полноценную карточку: одинаковый player для трёх форматов. Story сопровождается сообщением о неподдерживаемом формате; обещание автоматической публикации в ленту из референса не переносится. Формат и серверные запреты не меняются.

Stage padding73,5×14px, label TikTok чёрный/белый. Mobile card411,25px/9:16; белые реакции поверх справа, bookmark скрыт, диск снизу. Desktop card525px, portrait media max358,75px/radius14px, отдельные действия42px/gap7px, bookmark виден. Caption13,02/15,624 mobile и12,25/15,68 desktop; дата и login только desktop. Фактическое отношение сторон берётся из локальной media metadata, при смене вложения сбрасывается. Новых metadata-запросов к соцсетям нет. Статистика/дата — явно обозначенный пример, не реальные показатели. Надпись «оригинальное аудио» и диск декоративные: музыка не загружается и не генерируется, видео остаётся muted/paused. Шрифт и weight500 Бэтти сохранены.

## Интеграция

`tiktok-preview.tsx` читает активную индивидуальную SOCIAL-версию и первое вложение, использует native VideoOrImage и прежний parse5 plaintext helper с семантическими переносами. Изменения текста/медиа/формата, переключение устройства и metadata не переписывают источник, получателей или соседние версии. Символы реакций взяты из наблюдённого reference sprite и ограничены новым preview.

Компактные настройки используют native TikTok DTO keys: privacy_level, video_made_with_ai, comment, duet, stitch. Дополнительные ранее сохранённые provider keys не удаляются. Новая версия получает commenttrue/duetfalse/stitchfalse/autoAddMusicno/brand flagsfalse/DIRECT_POST; privacy не выбирается за пользователя. Story скрывает настройки, сохраняя значения. Другие совместимые выбранные площадки продолжают добавлять свои настройки; Story TikTok не изменяется скрытой общей настройкой другой версии.

Синтетический аккаунт создаётся идемпотентным `infra/local/tiktok-preview-fixture.cjs` только после assertions stage5 database и FRONTEND_URL14037. UNKNOWN/scopes[], без реального коннектора и publishing credentials. Это не подтверждённая поддержка отправки TikTok. Native validation и запрет real transport прежние.

YouTube title: общий important-стиль полей уменьшал высоту до38,5px и сбрасывал верхний отступ под floating label. Scoped override возвращает input44,975px, внешний блок48,975px, padding20,125/12,25/5,25px. Пустая неактивная подпись14px, заполненная/в фокусе10,5px. Другая типографика/поля приложения не меняются.

## Приёмка

11 целевых tests/2 suites PASS за10,60с:4 новых TikTok preview и7 затронутого settings компонента (3 новых/4 прежних). Одна frontend compilation PASS7,6мин, TypeScript67с, prerender/export/readiness/CSS PASS; monitor exit0. Прежние независимые suites не повторялись.

Браузер:12 состояний3 formats×2device×2themes с ранее загруженным вертикальным фото Story. Mobile411,25px/font13,02px/radius0, desktop525px/media358,75px/font12,25px/radius14px; light white/dark black, documentOverflowfalse во всех12. Пустое состояние отдельно проверено в3 форматах. Story notice и aria-describedby предупреждения аккаунта проверены; settings скрыты только в Story, возвращаются со всеми значениями. YouTube title: empty/filled/focused/blurred в двух темах, actual input44,96875px/outer48,96875px и требуемые отступы; наложение устранено.

После фото в собственной тестовой версии выбрано существующее локальное видео736×554/5с через медиатеку. Mobile/desktop проверены, дополнительно desktop light; mutedtrue/pausedtrue. Desktop landscape472,5px внутри525px, mobile contain в9:16. Вертикальное видео отдельно не загружалось: портретная композиция проверена на фото. Новый upload не выполнялся. Login использует доступное имя аккаунта, если отдельный username отсутствует; внешний профиль не запрашивается.

Protected UI save создал собственный fixture3ff872c7-7065-421a-8ed9-46e161415401; перезагрузка и отдельный authenticated Content GET подтвердили short_video, body, один immutable media reference и native settings SELF_ONLY/video_made_with_ai/comment/duet/stitch. autoAddMusicno, brand flagsfalse/DIRECT_POST сохранены. Закрытие/открытие настроек не меняет значения. Промежуточный первый reload получил Prisma P2028: read transaction5000ms истекла на5917ms. Это не считается успешной проверкой; последующие protected GET и browser reloads с фото и видео прошли без изменения timeouts/guards. Приёмка сохраняет это ограничение: разовый read timeout зафиксирован, его системная причина в рамках preview UI не устранялась.

Synthetic TikTok остаётся UNKNOWN/formats[]; draft save не подтверждает real publishing. Approve/schedule/send не выполнялись. Исходные пользовательские BTTY/PMP drafts не reload/save; временная reference-вкладка закрыта без Save. Собственная вкладка оставлена Shorts/mobile/dark с открытыми настройками и сохранённым видео. Приватные title-proof.json/acceptance.json/api-proof.json, снимки post-mobile-light.jpg/shorts-desktop-dark.jpg/youtube-title-light.jpg/video-desktop-light.jpg не входят в Git.

## Ресурсы

Разовое разрешение владельца: до3GiB при исходном38,944GiB, одна сборка и временная остановка с возвратом прежних сервисов. Emergency25GiB, Docker4CPU/6GiB, постоянные40/25/60 сохранены. Поздний меньший замер37,928GiB не расширяет бюджет: guard установлен относительно исходного38,944GiB (floor35,944GiB). Stock scripts не изменяются; частная обёртка сохраняет предыдущий deployable frontend для восстановления и не запускает дубликаты runtime при медленном readiness. Наблюдаемый минимум36,691788GiB, максимальный измеренный спад от approved baseline2,252212GiB (<3), финальный proof37,727364GiB; pressure1. Все7 working containers healthy с прежними ID/images/mounts (сравнение mounts по destination), версия14007 и БД не обновлены. Никаких install/pull/очисток/миграций/новых интеграций/real sends/merge. Фоновый monitor завершён. Разовое исключение и одна сборка использованы и закрыты; предпросмотр оставлен для визуальной приёмки, дальнейший deployment/этапы автоматически не начинать.
