import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { TransportService } from "./transport.service";

/** Fires every 2 minutes — cheap query, no FCM (the ingest path handles
 *  alert dispatch already; this just keeps the `isStale` flag accurate
 *  for the parent map view). */
@Injectable()
export class TransportScheduler {
  private readonly log = new Logger("TransportScheduler");

  constructor(private readonly transport: TransportService) {}

  @Cron(CronExpression.EVERY_2ND_MINUTE)
  async markStaleDevices(): Promise<void> {
    try {
      const n = await this.transport.detectOfflineDevices();
      if (n > 0) this.log.log(`Marked ${n} ping(s) as offline.`);
    } catch (e) {
      this.log.error(`detectOfflineDevices failed: ${(e as Error).message}`);
    }
  }
}
