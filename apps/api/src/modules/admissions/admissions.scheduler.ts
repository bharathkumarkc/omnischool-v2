import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { AdmissionsService } from "./admissions.service";

/** Hourly SLA breach sweeper. Informational only — never auto-transitions. */
@Injectable()
export class AdmissionsScheduler {
  private readonly log = new Logger("AdmissionsScheduler");

  constructor(private readonly svc: AdmissionsService) {}

  @Cron(CronExpression.EVERY_HOUR)
  async sweep(): Promise<void> {
    try {
      await this.svc.sweepSlaBreaches();
    } catch (e) {
      this.log.error(`SLA sweep failed: ${(e as Error).message}`);
    }
  }
}
