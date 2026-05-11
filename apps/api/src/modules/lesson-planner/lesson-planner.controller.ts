import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { LessonPlannerService } from "./lesson-planner.service";
import { CreateLessonPlanDto, GenerateOptionsDto } from "./dto";
import { TenantId } from "../../common/decorators/tenant.decorator";
import { RequireScope } from "../../common/decorators/require-scope.decorator";
import { Scopes } from "../../common/scopes";

@ApiBearerAuth()
@ApiTags("lesson-plans")
@Controller("lesson-plans")
export class LessonPlannerController {
  constructor(private readonly svc: LessonPlannerService) {}

  @RequireScope(Scopes.ADMIN_FULL)
  @Get()
  list(
    @TenantId() schoolId: string,
    @Query("instructorId") instructorId?: string,
    @Query("courseId") courseId?: string,
    @Query("status") status?: string,
  ) {
    return this.svc.list(schoolId, { instructorId, courseId, status });
  }

  @RequireScope(Scopes.MOBILE_READ)
  @Get("course/:courseId/published")
  listPublishedForCourse(
    @TenantId() schoolId: string,
    @Param("courseId") courseId: string,
  ) {
    return this.svc.listPublishedForCourse(schoolId, courseId);
  }

  @RequireScope(Scopes.ADMIN_FULL)
  @Get(":id")
  get(@TenantId() schoolId: string, @Param("id") id: string) {
    return this.svc.getOne(schoolId, id);
  }

  @RequireScope(Scopes.ADMIN_FULL)
  @Post()
  create(@TenantId() schoolId: string, @Body() dto: CreateLessonPlanDto) {
    return this.svc.create(schoolId, dto);
  }

  @RequireScope(Scopes.ADMIN_FULL)
  @Post(":id/generate")
  async generate(
    @TenantId() schoolId: string,
    @Param("id") id: string,
    @Query() opts: GenerateOptionsDto,
  ) {
    if (opts.sync) {
      await this.svc.runGeneration(id);
      return { ok: true };
    }
    return this.svc.queueGeneration(schoolId, id);
  }

  @RequireScope(Scopes.ADMIN_FULL)
  @Post(":id/approve")
  approve(@TenantId() schoolId: string, @Param("id") id: string) {
    return this.svc.approve(schoolId, id);
  }

  @RequireScope(Scopes.ADMIN_FULL)
  @Post(":id/publish")
  publish(@TenantId() schoolId: string, @Param("id") id: string) {
    return this.svc.publish(schoolId, id);
  }
}
