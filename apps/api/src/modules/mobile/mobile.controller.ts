import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { MobileService } from "./mobile.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { TenantId } from "../../common/decorators/tenant.decorator";
import { RequireScope } from "../../common/decorators/require-scope.decorator";
import { Scopes } from "../../common/scopes";
import type { AuthenticatedUser } from "../../common/types";

@ApiBearerAuth()
@ApiTags("mobile")
@Controller("mobile")
export class MobileController {
  constructor(private readonly svc: MobileService) {}

  @RequireScope(Scopes.MOBILE_READ)
  @Get("me")
  me(@CurrentUser() u: AuthenticatedUser) {
    return this.svc.myProfile(u.id);
  }

  @RequireScope(Scopes.MOBILE_READ)
  @Get("home")
  home(
    @TenantId() schoolId: string,
    @CurrentUser() u: AuthenticatedUser,
    @Query("studentId") studentId?: string,
  ) {
    return this.svc.homeDashboard(schoolId, u.id, studentId);
  }

  @RequireScope(Scopes.MOBILE_READ)
  @Get("attendance/:studentId/history")
  attendanceHistory(
    @CurrentUser() u: AuthenticatedUser,
    @Param("studentId") studentId: string,
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    return this.svc.attendanceHistory(u.id, studentId, from, to);
  }

  @RequireScope(Scopes.MOBILE_READ)
  @Get("attendance/:studentId/summary")
  attendanceSummary(
    @CurrentUser() u: AuthenticatedUser,
    @Param("studentId") studentId: string,
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    return this.svc.attendanceSummary(u.id, studentId, from, to);
  }

  @RequireScope(Scopes.MOBILE_READ)
  @Get("fees/:studentId/pending")
  pendingFees(
    @CurrentUser() u: AuthenticatedUser,
    @Param("studentId") studentId: string,
  ) {
    return this.svc.pendingFees(u.id, studentId);
  }

  @RequireScope(Scopes.MOBILE_READ)
  @Get("fees/:studentId/paid")
  paidFees(
    @CurrentUser() u: AuthenticatedUser,
    @Param("studentId") studentId: string,
    @Query("limit") limit?: string,
  ) {
    return this.svc.paidFees(u.id, studentId, limit ? Number(limit) : undefined);
  }

  @RequireScope(Scopes.MOBILE_READ)
  @Get("notifications")
  notifications(
    @CurrentUser() u: AuthenticatedUser,
    @Query("unreadOnly") unreadOnly?: string,
    @Query("limit") limit?: string,
  ) {
    return this.svc.listNotifications(
      u.id, unreadOnly === "1" || unreadOnly === "true",
      limit ? Number(limit) : undefined,
    );
  }

  @RequireScope(Scopes.MOBILE_WRITE)
  @Post("notifications/read")
  markRead(@CurrentUser() u: AuthenticatedUser, @Body() body: { ids: string[] }) {
    return this.svc.markRead(u.id, body?.ids ?? []);
  }

  @RequireScope(Scopes.MOBILE_READ)
  @Get("announcements")
  announcements(@TenantId() schoolId: string, @Query("limit") limit?: string) {
    return this.svc.announcements(schoolId, limit ? Number(limit) : undefined);
  }
}
