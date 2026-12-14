import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
export async function lockCase(tx: Prisma.TransactionClient,org:string,caseId:string) {
  const rows=await tx.$queryRaw`SELECT id FROM btty_cases WHERE id=${caseId} AND "organizationId"=${org} FOR UPDATE`;
  if (!(rows as any[]).length) throw new NotFoundException();
}
export async function assertCaseEditable(tx: Prisma.TransactionClient,org:string,caseId:string) {
  if (await tx.bttyDispatchCommand.count({where:{organizationId:org,caseId,status:'EXECUTING'}}))
    throw new ConflictException({code:'BTTY_EXTERNAL_MAY_HAVE_STARTED',cancellationGuaranteed:false});
}
