import { Prisma } from '@prisma/client';
import { fingerprint } from '../cases/contracts';
import { assertContentEditable } from '../delivery/write-lock';
export const revisionContent=(r:any)=>({title:r.title,body:r.body,format:r.format,summary:'',hashtags:[],links:[],settings:{},media:[],...r.content});
// All callers hold the content owner lock, including the legacy case adapter.
export async function appendContentRevision(tx:Prisma.TransactionClient,org:string,actor:string,p:any,content:any,extra:any={}) {
  await assertContentEditable(tx,org,p.contentItemId);
  const number=((await tx.bttyRevision.aggregate({where:{organizationId:org,publicationId:p.id},_max:{number:true}}))._max.number||0)+1;
  const previous=number>1?await tx.bttyRevision.findUnique({where:{organizationId_publicationId_number:{organizationId:org,publicationId:p.id,number:p.version}}}):null;
  const provenance={...extra.provenance,previousWorkingRevisionId:previous?.id||null,changedFields:Object.keys(content).filter(k=>!previous||fingerprint(content[k])!==fingerprint(revisionContent(previous)[k]))};
  const {title,body,format,...rich}=content;
  const revision=await tx.bttyRevision.create({data:{organizationId:org,contentItemId:p.contentItemId,caseId:p.caseId,publicationId:p.id,number,title,body,format,content:rich,contentHash:fingerprint(content),actorId:actor,...extra,provenance}});
  if(rich.media?.length)await tx.bttyRevisionAsset.createMany({data:rich.media.map((m:any,position:number)=>({organizationId:org,contentItemId:p.contentItemId,caseId:p.caseId,revisionId:revision.id,assetVersionId:m.assetVersionId,position,cover:m.cover}))});
  return revision;
}
