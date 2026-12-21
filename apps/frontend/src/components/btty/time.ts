import { getTimezone } from '@gitroom/frontend/components/layout/set.timezone';
export const defaultZone = () => getTimezone();
function parts(date: Date, zone: string) {
  return Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );
}
export function localInput(value: string | Date, zone = defaultZone()) {
  const p = parts(new Date(value), zone);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export function zonedISO(local: string, zone: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(local))
    throw new Error('Укажите дату и время.');
  const normalized = local.length === 16 ? local + ':00' : local,
    wall = Date.parse(normalized + 'Z');
  if (!Number.isFinite(wall)) throw new Error('Некорректная дата.');
  let candidate = wall;
  try {
    for (let i = 0; i < 4; i++) {
      const p = parts(new Date(candidate), zone),
        observed = Date.parse(
          `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`
        );
      if (observed === wall) break;
      candidate += wall - observed;
    }
  } catch {
    throw new Error('Укажите действительный часовой пояс IANA.');
  }
  const p = parts(new Date(candidate), zone),
    check = `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
  if (check !== normalized)
    throw new Error(
      'Такого местного времени нет из-за перевода часов. Выберите другое время.'
    );
  const offset = Math.round((wall - candidate) / 60000),
    abs = Math.abs(offset),
    sign = offset < 0 ? '-' : '+';
  return (
    normalized +
    sign +
    String(Math.floor(abs / 60)).padStart(2, '0') +
    ':' +
    String(abs % 60).padStart(2, '0')
  );
}
export const timeZones = [
  'Europe/Moscow',
  'UTC',
  'Europe/Berlin',
  'Europe/London',
  'Asia/Yekaterinburg',
  'Asia/Novosibirsk',
  'Asia/Vladivostok',
  'America/New_York',
];

// A repeated autumn hour has two valid instants. Keep the explicit offset in
// the human-selected plan; the server independently verifies IANA + offset.
export function zonedAlternatives(local: string, zone: string) {
  const first = zonedISO(local, zone),
    wall = local.length === 16 ? local + ':00' : local,
    stamp = Date.parse(wall + 'Z'),
    base = Date.parse(first),
    values: string[] = [];
  for (const delta of [
    0, -7200000, -3600000, -1800000, 1800000, 3600000, 7200000,
  ]) {
    const instant = base + delta;
    if (localInput(new Date(instant), zone) !== wall.slice(0, 16)) continue;
    const offset = Math.round((stamp - instant) / 60000),
      abs = Math.abs(offset);
    values.push(
      wall +
        (offset < 0 ? '-' : '+') +
        String(Math.floor(abs / 60)).padStart(2, '0') +
        ':' +
        String(abs % 60).padStart(2, '0')
    );
  }
  return [...new Set(values)].sort((a, b) => Date.parse(a) - Date.parse(b));
}
