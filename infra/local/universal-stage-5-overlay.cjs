// Acceptance-only source overlay on the existing installed runtime. Matches
// the server test harness used in stages 2-4; never loaded by working 14007.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('/app/node_modules/typescript');
const dist='/app/apps/backend/dist/',repo='/app/';
const originalResolve=Module._resolveFilename,originalJs=Module._extensions['.js'],virtual=new Map();
function candidate(file){let source;
 for(const prefix of ['libraries/btty/src/','apps/backend/src/btty/'])if(file.startsWith(dist+prefix))source=repo+prefix+file.slice((dist+prefix).length).replace(/\.js$/,'.ts');
 if(file===dist+'libraries/nestjs-libraries/src/database/prisma/posts/posts.repository.js')source=repo+'libraries/nestjs-libraries/src/database/prisma/posts/posts.repository.ts';
 if(source&&fs.existsSync(source)){virtual.set(file,source);return file;}
}
Module._resolveFilename=function(request,parent,...args){let target=request;
 for(const [a,b]of [['@btty/','libraries/btty/src/'],['@gitroom/nestjs-libraries/','libraries/nestjs-libraries/src/'],['@gitroom/helpers/','libraries/helpers/src/'],['@gitroom/backend/','apps/backend/src/']])if(request.startsWith(a)){target=dist+b+request.slice(a.length);break;}
 if((target.startsWith('./')||target.startsWith('../')))target=path.resolve(path.dirname(parent.filename),target);
 if(target.startsWith(dist)){const f=target.endsWith('.js')?target:target+'.js';if(candidate(f))return f;}
 return originalResolve.call(this,target,parent,...args);
};
Module._extensions['.js']=function(m,file){if(!virtual.has(file))return originalJs(m,file);m._compile(ts.transpileModule(fs.readFileSync(virtual.get(file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021,experimentalDecorators:true,emitDecoratorMetadata:true,esModuleInterop:true}}).outputText,file);};
