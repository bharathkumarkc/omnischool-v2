import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { TransportController } from "./transport.controller";
import { TransportService, TRANSPORT_QUEUE } from "./transport.service";
import { TransportProcessor } from "./transport.processor";
import { TransportScheduler } from "./transport.scheduler";
import { NotificationsModule } from "../notifications/notifications.module";

@Module({
  imports: [
    BullModule.registerQueue({ name: TRANSPORT_QUEUE }),
    NotificationsModule,
  ],
  controllers: [TransportController],
  providers: [TransportService, TransportProcessor, TransportScheduler],
  exports: [TransportService],
})
export class TransportModule {}
