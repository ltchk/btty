import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
export async function assertContentMember(tx: Prisma.TransactionClient,org:string,actor:string,write=false) {
  await tx.$queryRaw`SELECT "userId" FROM "UserOrganization" WHERE "userId"=${actor} AND "organizationId"=${org} FOR SHARE`;
  const member=await tx.userOrganization.findUnique({where:{userId_organizationId:{userId:actor,organizationId:org}},include:{organization:{select:{deletedAt:true}}}});
  if(!member || member.disabled || member.organization.deletedAt || write&&!['ADMIN','SUPERADMIN'].includes(member.role))throw new ForbiddenException();
}
