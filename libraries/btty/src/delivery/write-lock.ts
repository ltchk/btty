import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
export function isTransactionConflict(error:any){
  return error instanceof Prisma.PrismaClientKnownRequestError && (error.code==='P2034'||error.code==='P2010'&&['40P01','40001'].includes(String(error.meta?.code)));
}
export function rethrowWriteConflict(error:unknown):never {
  if(isTransactionConflict(error))throw new ConflictException({code:'BTTY_VERSION_CONFLICT'});
  if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002')throw new ConflictException({code:'BTTY_UNIQUE_CONFLICT'});
  throw error;
}
export async function lockCase(tx: Prisma.TransactionClient,org:string,caseId:string) {
  const owners=await tx.$queryRaw`SELECT "contentItemId" FROM btty_cases WHERE id=${caseId} AND "organizationId"=${org}` as {contentItemId:string}[];
  if (!owners.length) throw new NotFoundException();
  await lockContent(tx,org,owners[0].contentItemId);
  const rows=await tx.$queryRaw`SELECT id FROM btty_cases WHERE id=${caseId} AND "organizationId"=${org} FOR UPDATE`;
  if (!(rows as any[]).length) throw new NotFoundException();
}
export async function assertCaseEditable(tx: Prisma.TransactionClient,org:string,caseId:string) {
  const owners=await tx.$queryRaw`SELECT "contentItemId" FROM btty_cases WHERE id=${caseId} AND "organizationId"=${org}` as {contentItemId:string}[];
  if (!owners.length) throw new NotFoundException();
  await assertContentEditable(tx,org,owners[0].contentItemId);
}
export async function lockContent(tx: Prisma.TransactionClient,org:string,contentItemId:string) {
  const rows=await tx.$queryRaw`SELECT id FROM btty_content_items WHERE id=${contentItemId} AND "organizationId"=${org} FOR UPDATE`;
  if (!(rows as any[]).length) throw new NotFoundException();
}
export async function assertContentEditable(tx: Prisma.TransactionClient,org:string,contentItemId:string) {
  if (await tx.bttyDispatchCommand.count({where:{organizationId:org,contentItemId,status:'EXECUTING'}}))
    throw new ConflictException({code:'BTTY_EXTERNAL_MAY_HAVE_STARTED',cancellationGuaranteed:false});
}
