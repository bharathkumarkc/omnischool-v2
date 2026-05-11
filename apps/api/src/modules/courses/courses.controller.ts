import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CoursesService } from "./courses.service";
import { UpsertGraphDto } from "./dto";
import { TenantId } from "../../common/decorators/tenant.decorator";
import { RequireScope } from "../../common/decorators/require-scope.decorator";
import { Scopes } from "../../common/scopes";

@ApiBearerAuth()
@ApiTags("courses")
@Controller("courses")
export class CoursesController {
  constructor(private readonly svc: CoursesService) {}

  @RequireScope(Scopes.ADMIN_FULL)
  @Post("graph")
  upsertGraph(@TenantId() schoolId: string, @Body() dto: UpsertGraphDto) {
    return this.svc.upsertGraph(schoolId, dto);
  }

  @RequireScope(Scopes.ADMIN_FULL)
  @Get("graph/snapshot")
  snapshot(@TenantId() schoolId: string) {
    return this.svc.snapshot(schoolId);
  }

  @RequireScope(Scopes.MOBILE_READ)
  @Get(":courseId/study-path")
  studyPath(@TenantId() schoolId: string, @Param("courseId") courseId: string) {
    return this.svc.studyPath(schoolId, courseId);
  }

  @RequireScope(Scopes.MOBILE_READ)
  @Get(":courseId/eligibility")
  eligibility(
    @TenantId() schoolId: string,
    @Param("courseId") courseId: string,
    @Query("studentId") studentId: string,
  ) {
    return this.svc.checkEligibility(schoolId, courseId, studentId);
  }
}
