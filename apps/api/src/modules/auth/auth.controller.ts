import { Body, Controller, Post, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { AuthService } from "./auth.service";
import {
  LoginDto, RequestOtpDto, VerifyOtpDto, RefreshDto, RegisterDeviceDto,
} from "./dto";
import { Public } from "../../common/decorators/public.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequireScope } from "../../common/decorators/require-scope.decorator";
import { Scopes } from "../../common/scopes";
import { ScopeGuard } from "../../common/guards/scope.guard";
import type { AuthenticatedUser } from "../../common/types";
import { PrismaService } from "../../prisma/prisma.service";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Post("login")
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password, dto.scopes);
  }

  @Public()
  @Post("otp/request")
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.auth.requestOtp(dto.phone);
  }

  @Public()
  @Post("otp/verify")
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.auth.verifyOtp(dto.phone, dto.code);
  }

  @Public()
  @Post("refresh")
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @UseGuards(ScopeGuard)
  @RequireScope(Scopes.FCM_PUBLISH)
  @Post("device/register")
  async registerDevice(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterDeviceDto,
  ) {
    const existing = await this.prisma.fcmDeviceToken.findUnique({
      where: { userId_token: { userId: user.id, token: dto.token } },
    });
    if (existing) {
      return this.prisma.fcmDeviceToken.update({
        where: { id: existing.id },
        data: { isActive: true, appVersion: dto.appVersion ?? null },
      });
    }
    return this.prisma.fcmDeviceToken.create({
      data: {
        userId: user.id,
        token: dto.token,
        platform: dto.platform,
        appVersion: dto.appVersion ?? null,
      },
    });
  }

  @UseGuards(ScopeGuard)
  @RequireScope(Scopes.MOBILE_WRITE)
  @Post("device/logout")
  logoutDevice(@CurrentUser() user: AuthenticatedUser, @Body() dto: { token: string }) {
    return this.auth.logoutDevice(user.id, dto.token);
  }
}
