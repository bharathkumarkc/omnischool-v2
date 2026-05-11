import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { SCOPE_KEY } from "../decorators/require-scope.decorator";
import type { Scope } from "../scopes";
import type { AuthenticatedUser } from "../types";

@Injectable()
export class ScopeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Scope[]>(SCOPE_KEY, [
      ctx.getHandler(), ctx.getClass(),
    ]);
    if (!required?.length) return true;

    const req = ctx.switchToHttp().getRequest();
    const user = req.user as AuthenticatedUser | undefined;
    if (!user) throw new ForbiddenException("Unauthenticated.");

    const missing = required.filter(s => !user.scopes.includes(s));
    if (missing.length > 0) {
      throw new ForbiddenException(`Missing scope: ${missing.join(", ")}`);
    }
    return true;
  }
}
