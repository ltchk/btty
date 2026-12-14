# Изменения компонентов Postiz: этап A

База v2.26.4 / 2174aebd2a17663f7617c6e84d481e81a67130d0.

| Путь | Причина | Проверка |
| --- | --- | --- |
| apps/backend/src/api/routes/posts.controller.ts; public-api/routes/v1/public.integrations.controller.ts | Отказ now/schedule до подготовки содержимого | stage-a-http.py |
| libraries/nestjs-libraries/src/database/prisma/posts/posts.service.ts | Запрет schedule/status/date/repeat/automation/workflow | compiled-safety.test.cjs + HTTP |
| тот же каталог, posts.repository.ts | Защита прямой записи QUEUE; новый update создаёт DRAFT | compiled-safety.test.cjs |
| libraries/nestjs-libraries/src/integrations/integration.manager.ts | Защитить сами экспортируемые экземпляры, включая MCP | Матрица всех provider methods |
| libraries/nestjs-libraries/src/database/prisma/integrations/integration.service.ts | Запрет direct plugs | compiled-safety.test.cjs |
| .../automations/automation.service.ts; .../autopost/autopost.service.ts | Запрет обходов через автоматизацию | compiled-safety.test.cjs |
| apps/orchestrator/src/activities/post.activity.ts | Терминальный запрет post/comment/pending/finalize/plugs; missing sweep не запускает очередь | compiled-safety.test.cjs |
| activities/automation.activity.ts; autopost.activity.ts | Non-retryable отказ до сервиса | compiled-safety.test.cjs |
| package.json | Миграционный запуск; блокировка push/reset; отдельные тесты | startup gate + build |
| tsconfig.base.json | Alias @btty/* | Полная сборка |

Существующий schema.prisma, State enum и все frozen Temporal workflow не изменены. Добавлена SQL baseline migration. Изолированные новые policy/test файлы — libraries/btty. Прочие изменения infra/local и compose.local принадлежат локальной инфраструктуре Бэтти. После каждого upstream merge проверять новые provider mutation methods, динамические tools и write paths; отсутствие текстовых конфликтов не доказывает безопасность.
