import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from "@nestjs/common";
import { Observable, tap } from "rxjs";
import { PrismaService } from "../../prisma/prisma.service";
import type { AuthenticatedUser } from "../types";

/**
 * Lightweight audit trail. Logs every mutating REST call (POST/PATCH/DELETE)
 * to the audit_events table with actor + tenant + endpoint + duration.
 * Heavier "before/after diff" auditing is the responsibility of individual
 * services that want it.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly log = new Logger("Audit");

  constructor(private readonly prisma: PrismaService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest();
    const method = req.method as string;
    if (!["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
      return next.handle();
    }
    const start = Date.now();
    const user = req.user as AuthenticatedUser | undefined;
    return next.handle().pipe(
      tap({
        next: () => this.write(req, user, "ok", Date.now() - start),
        error: (err) => this.write(req, user, `error:${err?.status ?? 500}`, Date.now() - start),
      }),
    );
  }

  private async write(req: any, user: AuthenticatedUser | undefined,
                      result: string, ms: number): Promise<void> {
    try {
      await this.prisma.auditEvent.create({
        data: {
          schoolId: user?.schoolId ?? null,
          actorUserId: user?.id ?? null,
          entity: "http",
          entityId: req.originalUrl ?? req.url,
          action: `${req.method} ${result} ${ms}ms`,
          ipAddress: req.ip,
          userAgent: req.headers?.["user-agent"] ?? null,
        },
      });
    } catch (e) {
      this.log.warn(`audit write failed: ${(e as Error).message}`);
    }
  }
}
