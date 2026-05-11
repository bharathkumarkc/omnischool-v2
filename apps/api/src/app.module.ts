import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import { ScheduleModule } from "@nestjs/schedule";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { BullModule } from "@nestjs/bullmq";

import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./modules/auth/auth.module";
import { GradebookModule } from "./modules/gradebook/gradebook.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { TransportModule } from "./modules/transport/transport.module";
import { AdmissionsModule } from "./modules/admissions/admissions.module";
import { RealtimeModule } from "./modules/realtime/realtime.module";
import { DoubtsModule } from "./modules/doubts/doubts.module";
import { LessonPlannerModule } from "./modules/lesson-planner/lesson-planner.module";
import { CoursesModule } from "./modules/courses/courses.module";
import { MobileModule } from "./modules/mobile/mobile.module";

import { JwtGuard } from "./common/guards/jwt.guard";
import { ScopeGuard } from "./common/guards/scope.guard";
import { TenantGuard } from "./common/guards/tenant.guard";
import { AuditInterceptor } from "./common/interceptors/audit.interceptor";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 200 }]),
    BullModule.forRoot({
      connection: parseRedisUrl(process.env.REDIS_URL ?? "redis://localhost:6379"),
    }),
    PrismaModule,
    AuthModule,
    GradebookModule,
    NotificationsModule,
    RealtimeModule,
    TransportModule,
    AdmissionsModule,
    DoubtsModule,
    LessonPlannerModule,
    CoursesModule,
    MobileModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtGuard },
    { provide: APP_GUARD, useClass: TenantGuard },
    { provide: APP_GUARD, useClass: ScopeGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule {}

function parseRedisUrl(url: string) {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    password: u.password || undefined,
    username: u.username || undefined,
  };
}
