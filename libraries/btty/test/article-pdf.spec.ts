import {BttyAssetsService,validateArticlePdf} from '../src/editorial/assets.service';
import {ForbiddenException,NotFoundException,UnprocessableEntityException} from '@nestjs/common';

jest.mock('@gitroom/nestjs-libraries/database/prisma/prisma.service',()=>({}),{virtual:true});
jest.mock('../src/editorial/editorial.service',()=>({}));
jest.mock('@gitroom/nestjs-libraries/upload/media-inspection',()=>({}),{virtual:true});
jest.mock('@gitroom/nestjs-libraries/upload/custom.upload.validation',()=>({}),{virtual:true});
jest.mock('file-type',()=>({fileTypeFromBuffer:jest.fn().mockResolvedValue({mime:'application/pdf'})}));

const pdf=Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');

test('PDF validation checks the actual bytes and rejects truncated, oversized and disguised files',async()=>{
  await expect(validateArticlePdf(pdf)).resolves.toBeUndefined();
  for(const bytes of [Buffer.from('renamed.png'),Buffer.from('%PDF-1.4\n'),Buffer.alloc(10*1024*1024+1)]){
    await expect(validateArticlePdf(bytes)).rejects.toBeInstanceOf(UnprocessableEntityException);
  }
  require('file-type').fileTypeFromBuffer.mockResolvedValueOnce({mime:'image/png'});
  await expect(validateArticlePdf(pdf)).rejects.toBeInstanceOf(UnprocessableEntityException);
});

test('a disabled member or a foreign content owner cannot register an attachment',async()=>{
  const db={$queryRaw:jest.fn(),userOrganization:{findUnique:jest.fn()},bttyContentItem:{findFirst:jest.fn()},$transaction:jest.fn()};
  const service=new BttyAssetsService(db as any,{} as any);
  db.userOrganization.findUnique.mockResolvedValue({role:'ADMIN',disabled:true,organization:{deletedAt:null}});
  await expect(service.registerArticlePdf('org','user','item',pdf)).rejects.toBeInstanceOf(ForbiddenException);
  db.userOrganization.findUnique.mockResolvedValue({role:'ADMIN',disabled:false,organization:{deletedAt:null}});
  await expect(service.registerArticlePdf('org','user','item',pdf)).rejects.toBeInstanceOf(NotFoundException);
  expect(db.bttyContentItem.findFirst).toHaveBeenCalledWith({where:{id:'item',organizationId:'org',type:'SOCIAL'}});
  expect(db.$transaction).not.toHaveBeenCalled();
});
