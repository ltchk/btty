'use client';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {telegramIssues} from '@gitroom/helpers/utils/telegram-plan';
import { useVariables } from '@gitroom/react/helpers/variable.context';
export const errorText = (status: number, code = '') => {
  if (status === 401)
    return 'Сессия завершена. Войдите снова, затем повторите действие.';
  if (status === 403)
    return 'Недостаточно прав или сессия изменилась. Обновите страницу.';
  if (status === 404)
    return 'Материал не найден или недоступен в этом рабочем пространстве.';
  if (code === 'BTTY_EXTERNAL_MAY_HAVE_STARTED')
    return 'Попытка отправки уже началась. Отмена больше не гарантируется. Проверьте журнал.';
  if (code === 'BTTY_RECONCILIATION_REQUIRED')
    return 'Результат неизвестен. Сначала нужна сверка; повторная отправка заблокирована.';
  if (code === 'BTTY_PUBLICATION_STALE')
    return 'Материал устарел относительно основной статьи. Сначала подтвердите его актуальность.';
  if (code === 'BTTY_EMBEDDED_MEDIA_UNFROZEN')
    return 'В тексте есть изображения без защищённой версии файла. Выберите медиа объекта вместо внешнего изображения.';
  if (code === 'BTTY_MEDIA_INTEGRITY')
    return 'Контрольная сумма файла не совпала. Действие остановлено.';
  if (code === 'BTTY_DELIVERY_DUPLICATE')
    return 'Для этого материала уже есть команда или зафиксированная публикация. Проверьте журнал.';
  if (code === 'BTTY_RECIPIENT_REQUIRED')
    return 'Сначала выберите способ публикации и получателя материала.';
  if (code === 'BTTY_VIEW_EXPIRED')
    return 'Перечень устарел. Откройте новый просмотр перед подтверждением.';
  if (code === 'BTTY_SCHEDULE_IN_PAST')
    return 'Выберите время публикации в будущем.';
  if (code === 'BTTY_SCHEDULE_RECONFIRM_REQUIRED')
    return 'Измените дату в редакторе и проверьте настройки расписания.';
  if (code === 'BTTY_PLAN_SELECTION_MISMATCH')
    return 'Расписание должно быть заполнено для каждого выбранного материала.';
  if (code === 'BTTY_APPROVAL_REQUIRED')
    return 'Сначала одобрите актуальную редакцию материала.';
  if (code === 'BTTY_TIMEZONE_OFFSET_MISMATCH')
    return 'Выбранное время не соответствует часовому поясу.';
  const issue = code.replace(/^BTTY_TELEGRAM_/, '');
  if (code.startsWith('BTTY_TELEGRAM_') && Object.prototype.hasOwnProperty.call(telegramIssues,issue))
    return telegramIssues[issue as keyof typeof telegramIssues];
  const guidance: Record<string, string> = {
    BTTY_INVALID_PDF: 'PDF повреждён или защищён паролем. Проверьте, что документ открывается, и загрузите его заново.',
    BTTY_INVALID_VIDEO: 'Видео повреждено. Проверьте контейнер, дорожки и длительность.',
    BTTY_INVALID_AUDIO: 'Не удалось прочитать аудио. Проверьте формат, дорожку и длительность.',
    BTTY_INVALID_ARCHIVE: 'Не удалось прочитать архив. Проверьте целостность ZIP и его содержимое.',
    BTTY_INVALID_POST_DOCUMENT: 'Проверьте имя, формат и содержимое файла. Максимальный размер — 50 МБ.',
    BTTY_INVALID_IMAGE: 'Не удалось прочитать изображение. Проверьте файл и загрузите его заново.',
    BTTY_MEDIA_VALIDATION_TIMEOUT: 'Проверка файла заняла слишком много времени. Выберите файл меньшего размера.',
    BTTY_MEDIA_VALIDATION_BUSY: 'Другой файл ещё проверяется. Повторите загрузку позже.',
    BTTY_MEDIA_TYPE_OR_SIZE: 'Проверьте размер и фактический формат файла.',
    BTTY_TELEGRAM_TOKEN: 'Проверьте токен бота в @BotFather.',
    BTTY_TELEGRAM_CHAT: 'Укажите ссылку на канал или группу в Telegram.',
    BTTY_TELEGRAM_INVITE: 'Для приватного канала или группы скопируйте ссылку на любое сообщение внутри чата.',
    BTTY_TELEGRAM_ACCESS: 'Проверьте адрес и убедитесь, что бот добавлен в канал или группу.',
    BTTY_TELEGRAM_RIGHTS: 'У бота нет права публиковать сообщения. Проверьте его права в Telegram.',
    BTTY_TELEGRAM_UNAVAILABLE: 'Не удалось связаться с Telegram. Повторите попытку позже.',
    BTTY_TELEGRAM_BUSY: 'Telegram ограничил частоту запросов. Повторите попытку позже.',
    BTTY_TELEGRAM_CONFLICT: 'Этот идентификатор уже занят другим аккаунтом проекта.',
    BTTY_TELEGRAM_UNSUPPORTED: 'Выберите формат «Пост» и уберите дополнительные действия, повторы и удаление по расписанию.',
    BTTY_TELEGRAM_REJECTED: 'Telegram отклонил публикацию. Проверьте текст, форматирование и файлы.',
    BTTY_TELEGRAM_DELETE_UNKNOWN: 'Telegram не подтвердил удаление. Проверьте сообщение в канале.',
    BTTY_TELEGRAM_DELETE_EXPIRED: 'Telegram разрешает удалять сообщения через бота в течение 48 часов.',
    BTTY_TELEGRAM_ALBUM_IDS_MISSING: 'Для этого альбома сохранён только номер первого сообщения. Удалите альбом в Telegram.',
    BTTY_UNKNOWN_EXTERNAL_RESULT: 'Проверьте канал в Telegram перед повторной отправкой. Подтверждение публикации не получено.',
    BTTY_POLZA_DISABLED: 'Polza.ai не подключена для этого проекта.',
    BTTY_POLZA_LIMIT: 'Проверьте баланс и лимит ключа Polza.ai.',
    BTTY_POLZA_BUSY: 'Запрос уже выполняется или превышен лимит частоты. Повторите позже.',
    BTTY_POLZA_UNAVAILABLE: 'Polza.ai не вернула результат. Повторите позже.',
    BTTY_FORMAT_UNSUPPORTED: 'Аккаунт не поддерживает выбранный тип публикации. Выберите другой формат или снимите выбор аккаунта.',
    BTTY_FORMAT_UNVERIFIED_OR_UNSUPPORTED:
      'Формат не подтверждён для выбранного аккаунта. Можно сохранить черновик или выбрать другой формат.',
    BTTY_FORMAT_MEDIA_MISMATCH:
      'Проверьте медиа: видео требует один видеофайл, карусель — несколько файлов, история — один файл.',
    BTTY_FORMAT_SETTINGS_MISMATCH:
      'Настройки площадки не соответствуют выбранному формату.',
    BTTY_PROVIDER_SETTINGS_INVALID:
      'Заполните обязательные настройки выбранной площадки.',
    BTTY_PROVIDER_MEDIA_INVALID:
      'Медиа не соответствуют требованиям выбранной площадки.',
    BTTY_EMPTY_CONTENT: 'Добавьте текст или медиа перед согласованием.',
    BTTY_EMPTY_SELECTION:
      'Нет подходящих публикаций. Проверьте аккаунты, форматы и сохранённый контент.',
    BTTY_ACCOUNT_REQUIRED: 'Выберите конкретный аккаунт для публикации.',
    BTTY_ACCOUNT_UNAVAILABLE:
      'Аккаунт недоступен. Проверьте подключение канала.',
    BTTY_ACCOUNT_CAPABILITIES_UNKNOWN:
      'Возможности аккаунта пока не подтверждены. Черновик можно сохранить.',
    BTTY_ACCOUNT_CAPABILITIES_UNAVAILABLE:
      'Подключение аккаунта требует проверки.',
    BTTY_NATIVE_WRITER_DISABLED:
      'Откройте редактор Бэтти: сохранение через штатный редактор Postiz закрыто.',
  };
  if (guidance[code]) return guidance[code];
  if (status === 409)
    return 'Данные изменились в другом окне или операция конфликтует с отправкой. Ваш текст сохранён на экране. Обновите данные и сравните редакции.';
  if (status === 413) return 'Файл или запрос слишком большой.';
  if (status === 422 || status === 400)
    return 'Проверьте заполненные поля, формат ссылок и выбранные материалы.';
  if (status === 429) return 'Слишком много запросов. Повторите немного позже.';
  return 'Сервер недоступен. Изменения на экране сохранены. Проверьте соединение и повторите действие.';
};
export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(errorText(status, code));
  }
}
type Request = (
  path: string,
  method?: string,
  body?: unknown,
  key?: string
) => Promise<any>;
const Context = createContext<{
  request: Request;
  role: string;
  busy: boolean;
  run: (fn: () => Promise<void>, success?: string) => Promise<void>;
  message: string;
  error: string;
}>({} as any);
export function BttyProvider({ children }: { children: React.ReactNode }) {
  const { backendUrl } = useVariables();
  const [role, setRole] = useState(''),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [error, setError] = useState('');
  const locked = useRef(false);
  const request = useCallback<Request>(
    async (path, method = 'GET', body, key) => {
      const controller = new AbortController(),
        timer = setTimeout(() => controller.abort(), 30000);
      try {
        let csrf = '';
        if (method !== 'GET') {
          const s = await window.fetch(backendUrl + '/btty/v1/session', {
            credentials: 'include',
            cache: 'no-store',
            signal: controller.signal,
          });
          if (!s.ok) throw new ApiError(s.status, '');
          const session = await s.json();
          csrf = session.csrfToken;
          setRole(session.role);
        }
        const response = await window.fetch(backendUrl + '/btty/v1' + path, {
          method,
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            ...(body !== undefined
              ? { 'Content-Type': 'application/json' }
              : {}),
            ...(csrf ? { 'x-btty-csrf': csrf } : {}),
            ...(key ? { 'idempotency-key': key } : {}),
          },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
        const text = await response.text();
        let data: any = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {}
        if (!response.ok) throw new ApiError(response.status, data?.code || '');
        return data;
      } catch (e) {
        if (e instanceof ApiError) throw e;
        throw new Error(errorText(0));
      } finally {
        clearTimeout(timer);
      }
    },
    [backendUrl]
  );
  useEffect(() => {
    let active = true;
    request('/session')
      .then((v) => {
        if (active) setRole(v.role);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [request]);
  const run = useCallback(
    async (fn: () => Promise<void>, success = 'Изменения сохранены') => {
      if (locked.current) return;
      locked.current = true;
      setBusy(true);
      setError('');
      setMessage('');
      try {
        await fn();
        setMessage(success);
      } catch (e) {
        setError(e instanceof Error ? e.message : errorText(0));
      } finally {
        locked.current = false;
        setBusy(false);
      }
    },
    []
  );
  return (
    <Context.Provider value={{ request, role, busy, run, message, error }}>
      {error && (
        <div className="b-alert b-danger" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="b-alert" role="status">
          {message}
        </div>
      )}
      {children}
    </Context.Provider>
  );
}
export const useBtty = () => useContext(Context);
export function useBttyData<T = any>(path: string | null) {
  const { request } = useBtty();
  const [state, setState] = useState<{
    path: string | null;
    data?: T;
    error: string;
    loading: boolean;
  }>({ path, error: '', loading: !!path });
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const n = ++seq.current;
    if (!path) {
      setState({ path, error: '', loading: false });
      return;
    }
    setState(previous => ({
      path, data: previous.path === path ? previous.data : undefined, error: '', loading: true,
    }));
    try {
      const data = await request(path);
      if (n === seq.current) setState({ path, data, error: '', loading: false });
    } catch (e) {
      if (n === seq.current) setState(previous => ({
        ...previous, error: (e as Error).message, loading: false,
      }));
    }
  }, [request, path]);
  useEffect(() => {
    void reload();
    return () => {
      seq.current++;
    };
  }, [reload]);
  // A new route must never render the previous material while its effect is pending.
  if (state.path !== path) return { data: undefined, error: '', loading: !!path, reload };
  return { data: state.data, error: state.error, loading: state.loading, reload };
}
