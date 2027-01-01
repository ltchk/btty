import {errorText} from './api';

export function telegramActionLabel(item:{action:string;outcome:string;errorCode?:string}) {
  const title=item.action==='pin' ? 'Закрепление' : 'Первый комментарий';
  if (item.outcome==='SENT') return item.action==='pin' ? 'Пост закреплён' : 'Первый комментарий отправлен';
  if (item.outcome==='UNKNOWN') return title+' · результат неизвестен';
  return title+' · '+(item.errorCode ? errorText(422,item.errorCode) : 'Ошибка');
}
