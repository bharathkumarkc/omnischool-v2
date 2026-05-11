import { Module } from "@nestjs/common";
import { DoubtsController } from "./doubts.controller";
import { DoubtsService } from "./doubts.service";
import { DoubtsScheduler } from "./doubts.scheduler";
import { NotificationsModule } from "../notifications/notifications.module";
import { RealtimeModule } from "../realtime/realtime.module";

@Module({
  imports: [NotificationsModule, RealtimeModule],
  controllers: [DoubtsController],
  providers: [DoubtsService, DoubtsScheduler],
  exports: [DoubtsService],
})
export class DoubtsModule {}
