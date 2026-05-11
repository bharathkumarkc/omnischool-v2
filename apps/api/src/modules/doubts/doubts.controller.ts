import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { DoubtsService } from "./doubts.service";
import {
  CreateDoubtDto, CreateResponseDto, AcceptAnswerDto, EscalateDto,
  TransitionDoubtDto, ListDoubtsQuery,
} from "./dto";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { TenantId } from "../../common/decorators/tenant.decorator";
import { RequireScope } from "../../common/decorators/require-scope.decorator";
import { Scopes } from "../../common/scopes";
import type { AuthenticatedUser } from "../../common/types";

@ApiBearerAuth()
@ApiTags("doubts")
@Controller("doubts")
export class DoubtsController {
  constructor(private readonly svc: DoubtsService) {}

  @RequireScope(Scopes.MOBILE_READ)
  @Get()
  list(@TenantId() schoolId: string, @Query() query: ListDoubtsQuery) {
    return this.svc.list(schoolId, query);
  }

  @RequireScope(Scopes.MOBILE_READ)
  @Get(":id")
  get(@TenantId() schoolId: string, @Param("id") id: string) {
    return this.svc.getOne(schoolId, id);
  }

  @RequireScope(Scopes.MOBILE_WRITE)
  @Post()
  create(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateDoubtDto,
  ) {
    return this.svc.create(schoolId, user.id, dto);
  }

  @RequireScope(Scopes.MOBILE_WRITE)
  @Post(":id/responses")
  reply(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: CreateResponseDto,
  ) {
    return this.svc.addResponse(schoolId, user.id, id, dto);
  }

  @RequireScope(Scopes.MOBILE_WRITE)
  @Post(":id/accept")
  accept(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: AcceptAnswerDto,
  ) {
    return this.svc.acceptAnswer(schoolId, user.id, id, dto);
  }

  @RequireScope(Scopes.MOBILE_WRITE)
  @Post(":id/transition")
  transition(
    @TenantId() schoolId: string,
    @Param("id") id: string,
    @Body() dto: TransitionDoubtDto,
  ) {
    return this.svc.transition(schoolId, id, dto);
  }

  @RequireScope(Scopes.MOBILE_WRITE)
  @Post(":id/escalate")
  escalate(
    @TenantId() schoolId: string,
    @Param("id") id: string,
    @Body() dto: EscalateDto,
  ) {
    return this.svc.escalate(schoolId, id, dto);
  }

  @RequireScope(Scopes.MOBILE_WRITE)
  @Post(":id/upvote")
  upvote(
    @TenantId() schoolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.svc.upvote(schoolId, user.id, id).then(upvoteCount => ({ upvoteCount }));
  }
}
