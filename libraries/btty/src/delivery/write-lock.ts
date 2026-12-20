import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
