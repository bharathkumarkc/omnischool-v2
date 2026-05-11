import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator";
import type { JwtPayload, AuthenticatedUser } from "../types";

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(), ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const auth = (req.headers["authorization"] ?? "") as string;
    if (!auth.toLowerCase().startsWith("bearer ")) {
      throw new UnauthorizedException("Missing bearer token.");
    }
    const token = auth.slice(7).trim();
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: process.env.JWT_ACCESS_SECRET,
      });
    } catch {
      throw new UnauthorizedException("Invalid or expired token.");
    }

    const user: AuthenticatedUser = {
      id: payload.sub,
      schoolId: payload.schoolId,
      email: "",
      roles: payload.roles,
      scopes: payload.scopes,
    };
    req.user = user;
    return true;
  }
}
