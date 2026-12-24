import React from 'react';
import {render,screen,act,cleanup} from '@testing-library/react';
import {EventEmitter} from 'events';
import {SocialUploadProgress} from './social-upload-progress';
afterEach(cleanup);
test('native queue progress stays on each pending thumbnail and releases resources on completion',()=>{
 const revoke=jest.fn();Object.defineProperty(URL,'createObjectURL',{configurable:true,value:jest.fn(()=> 'blob:pending')});Object.defineProperty(URL,'revokeObjectURL',{configurable:true,value:revoke});
 const uppy=new EventEmitter() as any;let files:any[]=[];uppy.getFiles=()=>files;
 const {container,unmount}=render(<SocialUploadProgress uppy={uppy}/>);
 expect(container.querySelector('.b-social-pending-media')).toBeNull();
 act(()=>{files=[{id:'one',name:'Фото.jpg',type:'image/jpeg',data:new Blob(['image']),progress:{percentage:25}}];uppy.emit('file-added');});
 expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('25');
 expect(container.querySelector('img')?.src).toBe('blob:pending');
 act(()=>{files[0].progress.percentage=75;uppy.emit('upload-progress');});
 expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('75');
 act(()=>{files=[];uppy.emit('file-removed');});
 expect(container.querySelector('.b-social-pending-media')).toBeNull();expect(revoke).toHaveBeenCalledWith('blob:pending');
 unmount();expect(uppy.listenerCount('file-added')).toBe(0);
});
test('unmount releases a pending preview without changing the native upload queue',()=>{
 const revoke=jest.fn();Object.defineProperty(URL,'createObjectURL',{configurable:true,value:()=> 'blob:still-uploading'});Object.defineProperty(URL,'revokeObjectURL',{configurable:true,value:revoke});
 const uppy=new EventEmitter() as any;const files=[{id:'one',name:'Видео.mp4',type:'video/mp4',data:new Blob(['video']),progress:{percentage:50}}];uppy.getFiles=()=>files;
 const {container,unmount}=render(<SocialUploadProgress uppy={uppy}/>);
 expect(container.querySelector('video')?.autoplay).toBe(false);unmount();
 expect(revoke).toHaveBeenCalledWith('blob:still-uploading');expect(files).toHaveLength(1);
});
