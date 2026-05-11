import { createParamDecorator, ExecutionContext, BadRequestException } from "@nestjs/common";

/** Resolves the tenant scoping schoolId for the current request.
 *  Always pin Prisma queries to this value. */
export const TenantId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const req = ctx.switchToHttp().getRequest();
    if (!req.tenantSchoolId) throw new BadRequestException("Tenant not resolved.");
    return req.tenantSchoolId as string;
  },
);
