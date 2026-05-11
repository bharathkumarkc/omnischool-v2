import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { LessonPlannerController } from "./lesson-planner.controller";
import { LessonPlannerService, LESSON_QUEUE } from "./lesson-planner.service";
import { LessonPlannerProcessor } from "./lesson-planner.processor";

@Module({
  imports: [BullModule.registerQueue({ name: LESSON_QUEUE })],
  controllers: [LessonPlannerController],
  providers: [LessonPlannerService, LessonPlannerProcessor],
  exports: [LessonPlannerService],
})
export class LessonPlannerModule {}
