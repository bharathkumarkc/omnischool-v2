import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import type { AuthenticatedUser } from "../types";

/**
 * Pins every authenticated request to the user's schoolId.
 * Downstream services read `req.user.schoolId` and inject it into every
 * Prisma `where`. Cross-tenant access is therefore physically impossible
 * unless a service explicitly bypasses (which we audit).
 *
 * Super-admins can pass `?asSchoolId=...` to query other schools.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const user = req.user as AuthenticatedUser | undefined;
    if (!user) return true;

    const override = req.query?.asSchoolId as string | undefined;
    if (override && user.roles.includes("SUPER_ADMIN")) {
      req.tenantSchoolId = override;
    } else {
      req.tenantSchoolId = user.schoolId;
    }

    if (!req.tenantSchoolId) {
      throw new ForbiddenException("No tenant resolved for this request.");
    }
    return true;
  }
}
