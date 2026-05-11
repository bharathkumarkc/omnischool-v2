import { Logger } from "@nestjs/common";
import { Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job } from "bullmq";
import type { AlertKind } from "@omnischool/database";

import { PrismaService } from "../../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";
import { TRANSPORT_QUEUE } from "./transport.service";

interface TransportAlertJob {
  pingId: string;
  vehicleId: string;
  schoolId: string;
  alertKind: AlertKind;
  proximityStopId: string | null;
  distanceM: number | null;
}

const ALERT_TITLE: Record<AlertKind, string> = {
  APPROACHING_STOP: "Bus approaching",
  GEOFENCE_EXIT:    "Bus off route",
  OVERSPEED:        "Bus overspeed",
  IDLE_TOO_LONG:    "Bus idle",
  DEVICE_OFFLINE:   "Bus tracker offline",
};

const ALERT_BODY: Record<AlertKind, (stopName: string | null, dist: number | null) => string> = {
  APPROACHING_STOP: (stop, d) => `Arriving at ${stop ?? "your stop"} (~${Math.round(d ?? 0)}m)`,
  GEOFENCE_EXIT:    () => "Bus has left the expected route",
  OVERSPEED:        () => "Bus is exceeding the speed limit",
  IDLE_TOO_LONG:    () => "Bus has been idle longer than expected",
  DEVICE_OFFLINE:   () => "Bus tracker is offline — last known location stored",
};

/**
 * Async dispatcher for transport alerts. Decoupled from the ingest path so
 * a tracker device pushing 1 Hz isn't slowed by FCM round-trips.
 */
@Processor(TRANSPORT_QUEUE)
export class TransportProcessor extends WorkerHost {
  private readonly log = new Logger("TransportProcessor");

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {
    super();
  }

  async process(job: Job<TransportAlertJob>): Promise<void> {
    if (job.name !== "transport-alert") return;
    const { pingId, vehicleId, schoolId, alertKind, proximityStopId, distanceM } = job.data;

    const subscribers = await this.prisma.busSubscription.findMany({
      where: { vehicleId, isActive: true },
      include: { student: { include: { guardians: { select: { userId: true } } } } },
    });

    const userIds = new Set<string>();
    for (const sub of subscribers) {
      if (sub.student.userId) userIds.add(sub.student.userId);
      for (const g of sub.student.guardians) userIds.add(g.userId);
    }
    if (userIds.size === 0) {
      this.log.debug(`No subscribers for vehicle ${vehicleId}; skipping FCM.`);
      return;
    }

    const stopName = proximityStopId
      ? (await this.prisma.busStop.findUnique({
          where: { id: proximityStopId }, select: { name: true },
        }))?.name ?? null
      : null;

    await this.notifications.sendToUsers({
      userIds: [...userIds],
      schoolId,
      kind: "TRANSPORT_ALERT",
      title: ALERT_TITLE[alertKind],
      body: ALERT_BODY[alertKind](stopName, distanceM),
      data: { vehicleId, alertKind, pingId, stopId: proximityStopId ?? "" },
    });

    await this.prisma.gpsPing.update({
      where: { id: pingId },
      data: { alertDispatched: true },
    });
  }
}
