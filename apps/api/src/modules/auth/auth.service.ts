import { Injectable, UnauthorizedException, BadRequestException, Logger } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import * as crypto from "crypto";
import Redis from "ioredis";
import { PrismaService } from "../../prisma/prisma.service";
import { Scopes, DEFAULT_SCOPES_FOR_ROLES, type Scope } from "../../common/scopes";
import type { JwtPayload } from "../../common/types";

const OTP_TTL_SECONDS = 300;
const OTP_MAX_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  private readonly log = new Logger("AuthService");
  private readonly redis: Redis;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {
    this.redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379");
  }

  async login(email: string, password: string, requestedScopes?: string[]) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { roles: true },
    });
    if (!user || !user.passwordHash || !user.isActive) {
      throw new UnauthorizedException("Invalid credentials.");
    }
    const ok = await argon2.verify(user.passwordHash, password);
    if (!ok) throw new UnauthorizedException("Invalid credentials.");

    const roles = user.roles.map(r => r.role);
    const grantedScopes = this.resolveScopes(roles, requestedScopes);
    return this.issueTokenPair(user.id, user.schoolId, roles, grantedScopes);
  }

  async requestOtp(phone: string) {
    const normalized = phone.trim();
    if (normalized.length < 8) throw new BadRequestException("Invalid phone.");
    const user = await this.prisma.user.findUnique({ where: { phone: normalized } });
    // Generate even when no user — don't leak account presence.
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
    if (user) {
      await this.redis.setex(
        `omnischool:otp:${normalized}`,
        OTP_TTL_SECONDS,
        JSON.stringify({ code, userId: user.id, attempts: 0 }),
      );
      // Real SMS dispatch is queued in the SMS module; logging here for dev.
      this.log.log(`OTP for ${normalized}: ${code}`);
    }
    return { sent: true, channel: "sms", expiresInSec: OTP_TTL_SECONDS };
  }

  async verifyOtp(phone: string, code: string) {
    const normalized = phone.trim();
    const key = `omnischool:otp:${normalized}`;
    const raw = await this.redis.get(key);
    if (!raw) throw new UnauthorizedException("OTP expired.");
    const record = JSON.parse(raw) as { code: string; userId: string; attempts: number };
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await this.redis.del(key);
      throw new UnauthorizedException("Too many failed attempts.");
    }
    if (record.code !== code) {
      record.attempts += 1;
      await this.redis.setex(key, OTP_TTL_SECONDS, JSON.stringify(record));
      throw new UnauthorizedException("Incorrect OTP.");
    }
    await this.redis.del(key);

    const user = await this.prisma.user.findUnique({
      where: { id: record.userId },
      include: { roles: true },
    });
    if (!user) throw new UnauthorizedException("User not found.");
    const roles = user.roles.map(r => r.role);
    const scopes = this.resolveScopes(roles);
    return this.issueTokenPair(user.id, user.schoolId, roles, scopes);
  }

  async refresh(refreshToken: string) {
    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { include: { roles: true } } },
    });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException("Invalid refresh token.");
    }
    // Rotate: revoke the old, issue a new pair.
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
    const roles = stored.user.roles.map(r => r.role);
    return this.issueTokenPair(stored.user.id, stored.user.schoolId, roles,
                               stored.scopes as Scope[]);
  }

  async logoutDevice(userId: string, fcmToken: string) {
    await this.prisma.fcmDeviceToken.updateMany({
      where: { userId, token: fcmToken },
      data: { isActive: false },
    });
    return { ok: true };
  }

  // ---- Internals ---------------------------------------------------------

  private resolveScopes(roles: string[], requested?: string[]): Scope[] {
    const allowed = new Set<Scope>();
    for (const r of roles) {
      for (const s of DEFAULT_SCOPES_FOR_ROLES[r] ?? []) allowed.add(s);
    }
    if (!requested?.length) return [...allowed];
    return requested.filter((s): s is Scope => allowed.has(s as Scope));
  }

  private async issueTokenPair(userId: string, schoolId: string,
                               roles: string[], scopes: Scope[]) {
    const accessTtl = Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 43200);
    const refreshTtl = Number(process.env.JWT_REFRESH_TTL_SECONDS ?? 2_592_000);

    const payload: JwtPayload = { sub: userId, schoolId, scopes, roles: roles as JwtPayload["roles"] };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: process.env.JWT_ACCESS_SECRET, expiresIn: accessTtl,
    });
    const refreshToken = crypto.randomBytes(48).toString("base64url");
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hashToken(refreshToken),
        scopes: scopes as string[],
        expiresAt: new Date(Date.now() + refreshTtl * 1000),
      },
    });
    return {
      accessToken,
      refreshToken,
      tokenType: "Bearer",
      expiresIn: accessTtl,
      scopes,
      userId,
      schoolId,
      roles,
    };
  }

  private hashToken(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
  }
}
