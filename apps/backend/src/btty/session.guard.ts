import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';

export function csrfFor(req: any): string {
  return createHmac('sha256', process.env.JWT_SECRET!).update(JSON.stringify(['btty-session-v1', req.cookies.auth, req.org.id, req.user.id])).digest('hex');
}
@Injectable()
export class BttySessionGuard implements CanActivate {
  constructor(private readonly db: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    if (!req.user?.id || !req.org?.id || !req.cookies?.auth || req.isOAuthApp) throw new UnauthorizedException();
    if (req.cookies.impersonate || req.headers.impersonate) throw new ForbiddenException();
    const member = await this.db.userOrganization.findUnique({ where: { userId_organizationId: { userId: req.user.id, organizationId: req.org.id } } });
    if (!member || member.disabled) throw new ForbiddenException();
    req.bttyRole = member.role;
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
    if (!['ADMIN', 'SUPERADMIN'].includes(member.role)) throw new ForbiddenException();
    const supplied = req.headers['x-btty-csrf'];
    const expected = csrfFor(req);
    if (req.headers.origin !== new URL(process.env.FRONTEND_URL!).origin || typeof supplied !== 'string'
      || supplied.length !== expected.length || !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) {
      throw new ForbiddenException({ code: 'BTTY_CSRF_REQUIRED' });
    }
    return true;
  }
}
