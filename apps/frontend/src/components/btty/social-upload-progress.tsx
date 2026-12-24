'use client';
import React,{useEffect,useState} from 'react';

type Pending={id:string;name:string;type:string;src?:string;percentage:number};
// Present the existing Uppy queue only. Pending files never become material
// media until the native uploader has returned its normal server result.
export function SocialUploadProgress({uppy}:{uppy:any}){
  const [files,setFiles]=useState<Pending[]>([]);
  useEffect(()=>{
    const urls=new Map<string,{data:Blob;src:string}>();
    const sync=()=>{
      const current=uppy.getFiles();
      const ids=new Set(current.map((file:any)=>file.id));
      for(const [id,value] of urls)if(!ids.has(id)){URL.revokeObjectURL(value.src);urls.delete(id);}
      setFiles(current.map((file:any)=>{
        let cached=urls.get(file.id);
        if(file.data instanceof Blob&&/^(image|video)\//.test(file.type||'')){
          if(cached?.data!==file.data){if(cached)URL.revokeObjectURL(cached.src);cached={data:file.data,src:URL.createObjectURL(file.data)};urls.set(file.id,cached);}
        }
        return{id:file.id,name:file.name||'Медиа',type:file.type||'',src:cached?.src,percentage:Math.max(0,Math.min(100,Number(file.progress?.percentage)||0))};
      }));
    };
    const events=['file-added','file-removed','upload-progress','upload-success','upload-error','complete','cancel-all'];
    events.forEach(event=>uppy.on(event,sync));sync();
    return()=>{events.forEach(event=>uppy.off(event,sync));urls.forEach(value=>URL.revokeObjectURL(value.src));};
  },[uppy]);
  return <>{files.map(file=><PendingThumbnail key={file.id} file={file}/>)}</>;
}
function PendingThumbnail({file}:{file:Pending}){
  const [ratio,setRatio]=useState(1);
  const [ready,setReady]=useState(false);
  return <div className="b-social-media-thumb b-social-pending-media" style={{aspectRatio:ratio}} role="status" aria-label={'Загрузка: '+file.name}>
    {file.src&&file.type.startsWith('image/')&&<img src={file.src} alt="" onLoad={event=>{const image=event.currentTarget;if(image.naturalWidth&&image.naturalHeight)setRatio(image.naturalWidth/image.naturalHeight);setReady(true);}}/>}
    {file.src&&file.type.startsWith('video/')&&<video src={file.src} muted preload="metadata" onLoadedMetadata={event=>{const video=event.currentTarget;if(video.videoWidth&&video.videoHeight)setRatio(video.videoWidth/video.videoHeight);setReady(true);}}/>}
    {!ready&&<span className="b-social-upload-spinner" aria-hidden="true"/>}
    <div className="b-social-upload-progress" role="progressbar" aria-label={'Загрузка '+file.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={file.percentage}><span style={{width:file.percentage+'%'}}/></div>
  </div>;
}
