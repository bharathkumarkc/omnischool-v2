import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { GradebookService } from "./gradebook.service";
import { CreateGradebookDto, UpdateGradebookDto } from "./dto";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { TenantId } from "../../common/decorators/tenant.decorator";
import { RequireScope } from "../../common/decorators/require-scope.decorator";
import { Scopes } from "../../common/scopes";
import type { AuthenticatedUser } from "../../common/types";

@ApiBearerAuth()
@ApiTags("gradebook")
@Controller("gradebook")
export class GradebookController {
  constructor(private readonly svc: GradebookService) {}

  // ---- Admin write surface ----

  @RequireScope(Scopes.ADMIN_FULL)
  @Post()
  create(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateGradebookDto,
  ) {
    return this.svc.create(schoolId, user.id, dto);
  }

  @RequireScope(Scopes.ADMIN_FULL)
  @Patch(":id")
  update(
    @TenantId() schoolId: string,
    @Param("id") id: string,
    @Body() dto: UpdateGradebookDto,
  ) {
    return this.svc.update(schoolId, id, dto);
  }

  @RequireScope(Scopes.ADMIN_FULL)
  @Post(":id/submit")
  submit(@TenantId() schoolId: string, @Param("id") id: string) {
    return this.svc.submit(schoolId, id);
  }

  @RequireScope(Scopes.ADMIN_FULL)
  @Post(":id/publish")
  publish(@TenantId() schoolId: string, @Param("id") id: string) {
    return this.svc.publish(schoolId, id);
  }

  @RequireScope(Scopes.ADMIN_FULL)
  @Get("term/:termId")
  listForTerm(@TenantId() schoolId: string, @Param("termId") termId: string) {
    return this.svc.listForTerm(schoolId, termId);
  }

  // ---- Mobile read surface ----

  @RequireScope(Scopes.MOBILE_READ)
  @Get("student/:studentId")
  listForStudent(
    @TenantId() schoolId: string,
    @Param("studentId") studentId: string,
    @Query("termId") termId?: string,
  ) {
    return this.svc.listForStudent(schoolId, studentId, termId);
  }
}
