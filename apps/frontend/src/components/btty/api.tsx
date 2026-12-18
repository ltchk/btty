'use client';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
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
  if (code === 'BTTY_PLAN_SELECTION_MISMATCH')
    return 'Расписание должно быть заполнено для каждого выбранного материала.';
  if (code === 'BTTY_APPROVAL_REQUIRED')
    return 'Сначала одобрите актуальную редакцию материала.';
  if (code === 'BTTY_TIMEZONE_OFFSET_MISMATCH')
    return 'Выбранное время не соответствует часовому поясу.';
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
  const [data, setData] = useState<T>(),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const n = ++seq.current;
    if (!path) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const v = await request(path);
      if (n === seq.current) setData(v);
    } catch (e) {
      if (n === seq.current) setError((e as Error).message);
    } finally {
      if (n === seq.current) setLoading(false);
    }
  }, [request, path]);
  useEffect(() => {
    setData(undefined);
    void reload();
    return () => {
      seq.current++;
    };
  }, [reload]);
  return { data, error, loading, reload };
}
