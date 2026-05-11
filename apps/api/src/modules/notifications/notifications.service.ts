import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import * as admin from "firebase-admin";
import * as fs from "node:fs";
import { PrismaService } from "../../prisma/prisma.service";
import type { NotificationKind } from "@omnischool/database";

interface DispatchInput {
  userIds: string[];
  schoolId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  data?: Record<string, string | number | boolean | null>;
}

/**
 * Single dispatch surface for both push (FCM) and in-app (Notification table).
 * Modules call `sendToUsers` and don't think about provider plumbing.
 */
@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly log = new Logger("NotificationsService");
  private app: admin.app.App | null = null;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    const path = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
    if (!path || !fs.existsSync(path)) {
      this.log.warn("FCM credentials not configured — push notifications disabled.");
      return;
    }
    if (admin.apps.length) {
      this.app = admin.app();
      return;
    }
    this.app = admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(fs.readFileSync(path, "utf8"))),
    });
    this.log.log("Firebase Admin initialised.");
  }

  async sendToUsers(input: DispatchInput): Promise<void> {
    if (!input.userIds.length) return;

    // 1. Persist to in-app inbox.
    await this.prisma.notification.createMany({
      data: input.userIds.map(userId => ({
        userId,
        kind: input.kind,
        title: input.title,
        body: input.body,
        data: input.data ? (input.data as object) : null,
      })),
    });

    // 2. Push via FCM (if configured + tokens exist).
    if (!this.app) return;
    const tokens = await this.prisma.fcmDeviceToken.findMany({
      where: { userId: { in: input.userIds }, isActive: true },
      select: { token: true },
    });
    if (!tokens.length) return;

    try {
      const stringData: Record<string, string> = {};
      for (const [k, v] of Object.entries(input.data ?? {})) {
        stringData[k] = String(v ?? "");
      }
      const response = await admin.messaging().sendEachForMulticast({
        tokens: tokens.map(t => t.token),
        notification: { title: input.title, body: input.body },
        data: stringData,
      });
      if (response.failureCount > 0) {
        await this.deactivateFailedTokens(tokens.map(t => t.token), response);
      }
    } catch (e) {
      this.log.error(`FCM dispatch failed: ${(e as Error).message}`);
    }
  }

  private async deactivateFailedTokens(
    tokens: string[],
    response: admin.messaging.BatchResponse,
  ): Promise<void> {
    const dead: string[] = [];
    response.responses.forEach((r, idx) => {
      const code = r.error?.code ?? "";
      if (code === "messaging/registration-token-not-registered" ||
          code === "messaging/invalid-registration-token") {
        const tk = tokens[idx];
        if (tk) dead.push(tk);
      }
    });
    if (dead.length) {
      await this.prisma.fcmDeviceToken.updateMany({
        where: { token: { in: dead } },
        data: { isActive: false },
      });
    }
  }
}
