import { Module } from "@nestjs/common";
import { AdmissionsController } from "./admissions.controller";
import { AdmissionsService } from "./admissions.service";
import { AdmissionsScheduler } from "./admissions.scheduler";
import { NotificationsModule } from "../notifications/notifications.module";

@Module({
  imports: [NotificationsModule],
  controllers: [AdmissionsController],
  providers: [AdmissionsService, AdmissionsScheduler],
  exports: [AdmissionsService],
})
export class AdmissionsModule {}
