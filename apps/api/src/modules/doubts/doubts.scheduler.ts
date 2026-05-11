import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { DoubtsService } from "./doubts.service";

/**
 * Daily sweep: any doubt that's been ANSWERED for 7+ days with no further
 * activity gets auto-closed. Cleans up the instructor queue without
 * pestering the student.
 */
@Injectable()
export class DoubtsScheduler {
  private readonly log = new Logger("DoubtsScheduler");

  constructor(private readonly svc: DoubtsService) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async sweep(): Promise<void> {
    try {
      await this.svc.autoCloseStaleAnswered();
    } catch (e) {
      this.log.error(`autoClose failed: ${(e as Error).message}`);
    }
  }
}
