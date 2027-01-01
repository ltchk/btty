'use client';
import React, {useEffect, useId, useRef, useState} from 'react';
import {Dialog} from './dialog';
import {readLocationPoint, type LocationPoint} from './social-versions';

const tileSize = 256;
export type PreviewLocation = {name: string; point?: LocationPoint};
type Place = {name: string; point: LocationPoint};

const placeKinds: Record<string,string> = {
  hamlet:'Населённый пункт', village:'Село или деревня', town:'Город', city:'Город',
  bus_stop:'Остановка', station:'Станция', subway_entrance:'Вход в метро',
  river:'Река', park:'Парк', neighbourhood:'Район', state:'Регион',
};

function readPlaces(data: unknown): Place[] {
  const features = (data as {features?: unknown})?.features;
  if (!Array.isArray(features)) throw new Error('Invalid place response');
  const places: Place[] = [];
  for (const feature of features.slice(0,8)) {
    const properties = feature?.properties;
    const coordinates = feature?.geometry?.coordinates;
    if (!properties || !Array.isArray(coordinates) || feature.geometry.type!=='Point') continue;
    const label = (key:string) => typeof properties[key]==='string' ? properties[key].trim() : '';
    const street = [label('street'),label('housenumber')].filter(Boolean).join(', ');
    const name = (label('name') || street || label('city')).slice(0,256);
    if (!name) continue;
    const kind = placeKinds[label('osm_value')];
    const parts = [kind,street,label('district'),label('city'),label('county'),label('state'),label('country')];
    const address = Array.from(new Set(parts.filter(part=>part && part!==name))).join(', ');
    const zoom = ({country:5,state:8,county:10,city:12,district:14,street:16} as Record<string,number>)[label('type')] ?? 16;
    const point = readLocationPoint({lat:coordinates[1],lon:coordinates[0],zoom,address});
    if (point) places.push({name,point});
  }
  return places;
}

async function searchPlaces(endpoint:string,query:string,signal:AbortSignal) {
  const url = new URL(endpoint);
  url.searchParams.set('q',query);
  url.searchParams.set('limit','8');
  url.searchParams.set('lang','default');
  const response = await fetch(url,{signal,credentials:'omit',redirect:'error',referrerPolicy:'origin'});
  if (!response.ok) throw new Error('Place lookup failed');
  return readPlaces(await response.json());
}

function mapTiles(tileUrl:string,point:LocationPoint,zoom:number,width:number,height:number) {
  if (!width || !height) return [];
  // Web Mercator. Wrap longitude across the date line and clip the polar caps.
  const count = 2**zoom;
  const lat = Math.max(-85.05112878,Math.min(85.05112878,point.lat))*Math.PI/180;
  const x = (point.lon+180)/360*count;
  const y = (1-Math.asinh(Math.tan(lat))/Math.PI)/2*count;
  const left = x*tileSize-width/2;
  const top = y*tileSize-height/2;
  const tiles = [];
  for (let row=Math.floor(top/tileSize); row<Math.ceil((top+height)/tileSize); row++) {
    if (row<0 || row>=count) continue;
    for (let col=Math.floor(left/tileSize); col<Math.ceil((left+width)/tileSize); col++) {
      const src = tileUrl.replace('{z}',String(zoom)).replace('{x}',String((col+count)%count)).replace('{y}',String(row));
      tiles.push({src,left:col*tileSize-left,top:row*tileSize-top});
    }
  }
  return tiles;
}

export function LocationMap({name,point,preview=false}: {name:string;point:LocationPoint;preview?:boolean}) {
  const tileUrl = process.env.NEXT_PUBLIC_BTTY_TILE_URL;
  const frame = useRef<HTMLDivElement>(null);
  const [size,setSize] = useState({width:0,height:0});
  const [zoom,setZoom] = useState(point.zoom);
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    const element = frame.current;
    if (!element) return;
    const resize = ()=>setSize({width:element.clientWidth,height:element.clientHeight});
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return ()=>observer.disconnect();
  },[]);
  if (!tileUrl) return null;
  const tiles = mapTiles(tileUrl,point,preview ? point.zoom : zoom,size.width,size.height);
  return <div ref={frame} className="b-social-location-map" data-preview={preview||undefined} role="group" aria-label={'Карта · '+name}>
    {tiles.map(({src,left,top})=><img key={src} src={src} alt="" draggable={false}
      referrerPolicy="origin" crossOrigin="anonymous" style={{left,top}} onError={preview?undefined:()=>setFailed(true)}/>)}
    <span className="b-social-map-pin" role="img" aria-label={'Метка · '+name}>
      <svg viewBox="0 0 32 44" aria-hidden="true">
        <path d="M16 43C14 37 1 25 1 16a15 15 0 1 1 30 0c0 9-13 21-15 27Z" fill="#e94235" stroke="#fff"/>
        <circle cx="16" cy="16" r="6" fill="#fff"/>
      </svg>
    </span>
    {!preview && <div className="b-social-map-zoom">
      <button type="button" aria-label="Приблизить" disabled={zoom===18} onClick={()=>{setFailed(false);setZoom(zoom+1);}}>+</button>
      <button type="button" aria-label="Отдалить" disabled={zoom===2} onClick={()=>{setFailed(false);setZoom(zoom-1);}}>−</button>
    </div>}
    {!preview && failed && <span className="b-social-map-error" role="status">Не удалось загрузить часть карты</span>}
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>
  </div>;
}

export function LocationDialog({requirePoint,value,point,disabled,close,save}: {
  value:string;
  requirePoint?:boolean;
  point?:LocationPoint;
  disabled:boolean;
  close:()=>void;
  save:(name:string,point?:LocationPoint)=>void;
}) {
  const placeSearchUrl = process.env.NEXT_PUBLIC_BTTY_PHOTON_URL;
  const id = useId();
  const [place,setPlace] = useState(value);
  const [selected,setSelected] = useState(point);
  const [results,setResults] = useState<Place[]>([]);
  const [status,setStatus] = useState('');
  const [active,setActive] = useState(-1);
  const query = place.trim();
  const searching = !!placeSearchUrl && !disabled && !selected && query.length>=2;
  const canSave = !disabled && !!query && (!!selected || !requirePoint && (!placeSearchUrl || (query===value && !point)));

  useEffect(()=>{
    if (!searching || !placeSearchUrl) return;
    const controller = new AbortController();
    let timeout: number;
    let disposed = false;
    const delay = window.setTimeout(async()=>{
      setStatus('Ищем места…');
      timeout = window.setTimeout(()=>controller.abort(),9000);
      try {
        const places = await searchPlaces(placeSearchUrl,query,controller.signal);
        if (controller.signal.aborted) return;
        setResults(places);
        setStatus(places.length ? '' : 'Мест не найдено. Уточните название или адрес.');
      } catch {
        if (!disposed) setStatus('Поиск недоступен. Попробуйте ещё раз.');
      } finally {
        window.clearTimeout(timeout);
      }
    },450);
    return ()=>{
      window.clearTimeout(delay);
      window.clearTimeout(timeout);
      disposed=true;
      controller.abort();
    };
  },[query,searching,placeSearchUrl]);

  const select = (item:Place)=>{
    setPlace(item.name);
    setSelected(item.point);
    setResults([]);
    setActive(-1);
    setStatus('');
  };
  return <Dialog title="Геопозиция" close={close}>
    <form className="b-social-location-form" onSubmit={event=>{
      event.preventDefault();
      if (!canSave) return;
      save(query,selected);
      close();
    }}>
      <div className="b-social-place-search">
        <label>
          <input value={place} disabled={disabled} maxLength={256} placeholder=" " autoComplete="off"
            role={placeSearchUrl ? 'combobox' : undefined} aria-autocomplete={placeSearchUrl ? 'list' : undefined}
            aria-expanded={placeSearchUrl ? !!results.length : undefined} aria-controls={results.length ? id : undefined}
            aria-activedescendant={active>=0 ? id+'-'+active : undefined}
            onChange={event=>{
              setPlace(event.target.value);
              if (!selected && query===event.target.value.trim()) return;
              setSelected(undefined);
              setResults([]);
              setActive(-1);
              setStatus('');
            }}
            onKeyDown={event=>{
              if (!results.length) return;
              if (event.key==='ArrowDown' || event.key==='ArrowUp') {
                event.preventDefault();
                const index = event.key==='ArrowDown' ? Math.min(active+1,results.length-1) : Math.max(active-1,0);
                setActive(index);
                document.getElementById(id+'-'+index)?.scrollIntoView({block:'nearest'});
              } else if (event.key==='Enter' && active>=0) {
                event.preventDefault();
                select(results[active]);
              }
            }}/>
          <span>Найти место</span>
        </label>
        {status && <div role="status">{status}</div>}
        {!!results.length && <div id={id} role="listbox" aria-label="Найденные места">
          {results.map((item,index)=><button type="button" key={index} id={id+'-'+index} role="option"
            aria-selected={index===active} onClick={()=>select(item)}>
            {item.name}
            {item.point.address && <small>{item.point.address}</small>}
          </button>)}
        </div>}
        {selected?.address && <div className="b-social-place-address">{selected.address}</div>}
        {selected && <LocationMap name={query} point={selected}/>}
      </div>
      <button type="submit" disabled={!canSave}>Сохранить</button>
    </form>
  </Dialog>;
}
