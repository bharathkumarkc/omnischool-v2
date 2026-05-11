import { Logger } from "@nestjs/common";
import { Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job } from "bullmq";
import { LessonPlannerService, LESSON_QUEUE } from "./lesson-planner.service";

interface GenerateJob { schoolId: string; planId: string }

@Processor(LESSON_QUEUE)
export class LessonPlannerProcessor extends WorkerHost {
  private readonly log = new Logger("LessonPlannerProcessor");

  constructor(private readonly svc: LessonPlannerService) { super(); }

  async process(job: Job<GenerateJob>): Promise<void> {
    if (job.name !== "generate") return;
    this.log.debug(`generating plan ${job.data.planId}`);
    await this.svc.runGeneration(job.data.planId);
  }
}
