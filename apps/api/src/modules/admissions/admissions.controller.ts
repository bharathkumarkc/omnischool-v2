import {
  Body, Controller, Get, Param, Patch, Post, Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { AdmissionsService } from "./admissions.service";
import {
  CreateLeadDto, ListLeadsQuery, MakeOfferDto, EnrollLeadDto,
  RejectLeadDto, ScheduleInterviewDto, RecordInterviewDto,
  TransitionLeadDto, UpdateLeadDto,
} from "./dto";

import { TenantId } from "../../common/decorators/tenant.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequireScope } from "../../common/decorators/require-scope.decorator";
import { Scopes } from "../../common/scopes";
import type { AuthenticatedUser } from "../../common/types";

@ApiBearerAuth()
@ApiTags("admissions")
@Controller("admissions/leads")
@RequireScope(Scopes.ADMIN_FULL)
export class AdmissionsController {
  constructor(private readonly svc: AdmissionsService) {}

  @Get()
  list(@TenantId() schoolId: string, @Query() query: ListLeadsQuery) {
    return this.svc.list(schoolId, query);
  }

  @Get("breached")
  listBreached(@TenantId() schoolId: string, @Query() query: ListLeadsQuery) {
    return this.svc.list(schoolId, query, { slaBreached: true });
  }

  @Get(":id")
  get(@TenantId() schoolId: string, @Param("id") id: string) {
    return this.svc.getOne(schoolId, id);
  }

  @Post()
  create(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateLeadDto,
  ) {
    return this.svc.create(schoolId, user.id, dto);
  }

  @Patch(":id")
  update(
    @TenantId() schoolId: string,
    @Param("id") id: string,
    @Body() dto: UpdateLeadDto,
  ) {
    return this.svc.update(schoolId, id, dto);
  }

  @Post(":id/transition")
  transition(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: TransitionLeadDto,
  ) {
    return this.svc.transition(schoolId, user.id, id, dto);
  }

  @Post(":id/offer")
  makeOffer(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: MakeOfferDto,
  ) {
    return this.svc.makeOffer(schoolId, user.id, id, dto);
  }

  @Post(":id/offer/accept")
  acceptOffer(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.svc.acceptOffer(schoolId, user.id, id);
  }

  @Post(":id/enrol")
  enrol(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: EnrollLeadDto,
  ) {
    return this.svc.enrol(schoolId, user.id, id, dto);
  }

  @Post(":id/reject")
  reject(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: RejectLeadDto,
  ) {
    return this.svc.reject(schoolId, user.id, id, dto);
  }

  @Post(":id/interview/schedule")
  scheduleInterview(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: ScheduleInterviewDto,
  ) {
    return this.svc.scheduleInterview(schoolId, user.id, id, dto);
  }

  @Post(":id/interview/record")
  recordInterview(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: RecordInterviewDto,
  ) {
    return this.svc.recordInterview(schoolId, user.id, id, dto);
  }
}
