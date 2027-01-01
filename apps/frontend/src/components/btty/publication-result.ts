import {errorText} from './api';
import {telegramActionLabel} from './telegram-action-label';
import type {Post} from './content-feed';

export function publicationResult(post:Post) {
  const partial=post.partialCount;
  const published=post.status==='SENT';
  const uncertain=post.status==='UNKNOWN';
  const errors=post.telegramActions?.filter(action=>action.outcome!=='SENT').map(telegramActionLabel) || [];
  const title=partial ? 'Публикация опубликована частично' : published && errors.length ? 'Пост опубликован с ошибкой' :
    published ? 'Публикация опубликована' :
    uncertain ? 'Результат публикации неизвестен' : 'Публикация не опубликована';
  const reason=post.errorCode==='WORKER_LEASE_EXPIRED'
    ? 'Истекло время ожидания подтверждения отправки. Проверьте публикацию в Telegram.'
    : post.errorCode ? errorText(422,post.errorCode) : '';
  const count=partial ? 'Опубликовано частично · '+partial+' '+(partial===1?'сообщение':partial<5?'сообщения':'сообщений')+'.' : '';
  const message=[count,reason,...errors].filter(Boolean).join(' ');
  return {title,message,failed:!published || errors.length>0};
}
