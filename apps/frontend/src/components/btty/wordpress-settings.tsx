import React from 'react';
import {BttyIcon} from './icons';

export type WordpressSite = {
  categories?: string[];
  locations?: string[];
  geocoderAddress?: boolean;
  postFormats?: boolean;
  seo?: boolean;
};

type ArticleSettings = {
  categories?: string[];
  primaryCategory?: string;
  location?: string;
  geocoderAddress?: string;
  postFormat?: string;
  seoTitle?: string;
  metaDescription?: string;
};

export type WordpressSettingValue = string | ArticleSettings;

export const wordpressDefaults = {type: 'posts', status: 'draft'};

function CategoryPicker({categories, selected, onToggle}: {
  categories: string[];
  selected: string[];
  onToggle: (category: string, checked: boolean) => void;
}) {
  const root = React.useRef<HTMLDivElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const id = React.useId();
  const close = () => {
    setOpen(false);
    setQuery('');
  };
  React.useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  const search = query.trim().toLowerCase();
  const matches = categories.filter(category => category.toLowerCase().includes(search));
  const summary = selected.join(', ') || 'Выберите рубрики';

  return <div ref={root} className="b-wp-categories" onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
  }} onKeyDown={event => {
    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      close();
      trigger.current?.focus();
    }
  }}>
    <button ref={trigger} type="button" aria-label="Рубрики" aria-expanded={open} aria-controls={open ? id : undefined}
      title={summary} onClick={() => open ? close() : setOpen(true)}>
      <span>{summary}</span>
      <BttyIcon name="down"/>
    </button>
    {open && <div id={id} className="b-wp-category-menu">
      <input autoFocus type="search" aria-label="Поиск по рубрикам" placeholder="Поиск по рубрикам"
        value={query} onChange={event => setQuery(event.target.value)}/>
      <div className="b-wp-category-list" role="group" aria-label="Рубрики WordPress">
        {matches.map(category => <label key={category} className="b-social-setting-row">
          <input type="checkbox" checked={selected.includes(category)}
            onChange={event => onToggle(category, event.target.checked)}/>
          <span className="b-social-setting-check" aria-hidden="true">
            <svg viewBox="0 0 16 16"><path d="m3 8 3 3 7-7"/></svg>
          </span>
          <span>{category}</span>
        </label>)}
        {!matches.length && <span role="status">Рубрики не найдены</span>}
      </div>
    </div>}
  </div>;
}

export function WordpressSettings({target, onChange}: {
  target: {
    name?: string;
    publicationTitle?: string;
    wordpressSite?: WordpressSite;
    settings?: {type?: string; status?: string; bttyWordpress?: ArticleSettings};
  };
  onChange: (key: string, value: WordpressSettingValue) => void;
}) {
  const {type = wordpressDefaults.type, status = wordpressDefaults.status, bttyWordpress = {}} = target.settings ?? {};
  const site = target.wordpressSite;
  const categories = site?.categories ?? [];
  const selected = categories.filter(category => bttyWordpress.categories?.includes(category));
  const primary = selected.find(category => category === bttyWordpress.primaryCategory) ?? selected[0];
  const change = (patch: ArticleSettings) => onChange('bttyWordpress', {...bttyWordpress, ...patch});
  const toggleCategory = (category: string, checked: boolean) => {
    const next = checked ? [...selected, category] : selected.filter(item => item !== category);
    change({categories: next, primaryCategory: primary && next.includes(primary) ? primary : next[0] ?? ''});
  };
  const name = target.name || 'WordPress';

  return <div className="b-social-wordpress-settings" role="group" aria-label={name}>
    <strong>{name}</strong>
    <div className="b-wp-fields">
      <label>Тип материала
        <select value={type} onChange={event => onChange('type', event.target.value)}>
          <option value="posts">Запись</option>
          <option value="pages">Страница</option>
          {!['posts', 'pages'].includes(type) && <option value={type}>{type}</option>}
        </select>
      </label>
      <label>Статус
        <select value={status} onChange={event => onChange('status', event.target.value)}>
          <option value="draft">Черновик</option>
          <option value="publish">Опубликовать</option>
          <option value="pending">На проверку</option>
          <option value="private">Приватная запись</option>
        </select>
      </label>
      {type === 'posts' && site?.postFormats && <label>Формат
        <select value={bttyWordpress.postFormat ?? 'standard'} onChange={event => change({postFormat: event.target.value})}>
          <option value="standard">Стандартный</option>
          <option value="video">Видео</option>
          <option value="gallery">Галерея</option>
        </select>
      </label>}
    </div>
    {type === 'posts' && categories.length > 0 && <div className="b-wp-section" role="group" aria-label="Рубрики">
      <strong>Рубрики</strong>
      <CategoryPicker categories={categories} selected={selected} onToggle={toggleCategory}/>
      <label>Основная рубрика
        <select disabled={selected.length < 2} value={primary ?? ''} onChange={event => change({primaryCategory: event.target.value})}>
          {!selected.length && <option value="">Выберите рубрику</option>}
          {selected.map(category => <option key={category}>{category}</option>)}
        </select>
      </label>
    </div>}
    {(site?.geocoderAddress || site?.locations?.length) && <div className="b-wp-section">
      <strong>Геолокация</strong>
      {site.geocoderAddress && <label>Адрес для геокодера
        <textarea rows={2} value={bttyWordpress.geocoderAddress ?? ''} maxLength={4000}
          placeholder="Область, район, населённый пункт, улица, дом"
          onChange={event => change({geocoderAddress: event.target.value})}/>
      </label>}
      {!!site.locations?.length && <label>Локация
        <select value={bttyWordpress.location ?? ''} onChange={event => change({location: event.target.value})}>
          <option value="">Выберите ближайший город</option>
          {site.locations.map(city => <option key={city}>{city}</option>)}
        </select>
      </label>}
    </div>}
    {site?.seo && <div className="b-wp-section">
      <strong>Yoast SEO</strong>
      <label>SEO-заголовок
        <textarea rows={2} value={bttyWordpress.seoTitle ?? ''} maxLength={4000}
          placeholder={target.publicationTitle || 'Заголовок статьи (H1)'}
          onChange={event => change({seoTitle: event.target.value})}/>
      </label>
      <label>Метаописание
        <textarea rows={3} value={bttyWordpress.metaDescription ?? ''} maxLength={4000}
          placeholder="Кратко опишите содержание статьи"
          onChange={event => change({metaDescription: event.target.value})}/>
      </label>
    </div>}
  </div>;
}
