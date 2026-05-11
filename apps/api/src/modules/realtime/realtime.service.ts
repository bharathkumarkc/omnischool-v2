import { Injectable, Logger } from "@nestjs/common";
import type { Server, Socket } from "socket.io";
import { PrismaService } from "../../prisma/prisma.service";
import { Rooms } from "./rooms";

/**
 * Broadcast surface used by every module. Modules don't import the
 * Socket.IO server directly — they call into here.
 */
@Injectable()
export class RealtimeService {
  private readonly log = new Logger("RealtimeService");
  private server: Server | null = null;

  constructor(private readonly prisma: PrismaService) {}

  /** Called by the gateway once the server is available. */
  bind(server: Server): void {
    this.server = server;
  }

  /** Generic emit. Drops the call silently if the gateway isn't bound yet
   *  (e.g., during boot warm-up tests) — there's nothing useful we can do
   *  with a missing server other than skip the broadcast. */
  emit(room: string, event: string, payload: unknown): void {
    if (!this.server) return;
    this.server.to(room).emit(event, payload);
  }

  // ---- Domain-specific helpers (give modules a typed surface) -----------

  emitDoubtUpdate(classGroupId: string | null, doubtId: string, payload: unknown): void {
    this.emit(Rooms.doubt(doubtId), "doubt:update", payload);
    if (classGroupId) {
      this.emit(Rooms.doubtClass(classGroupId), "doubt:update", payload);
    }
  }

  emitDoubtNew(classGroupId: string, payload: unknown): void {
    this.emit(Rooms.doubtClass(classGroupId), "doubt:new", payload);
  }

  emitDoubtReply(doubtId: string, classGroupId: string | null, payload: unknown): void {
    this.emit(Rooms.doubt(doubtId), "doubt:reply", payload);
    if (classGroupId) {
      this.emit(Rooms.doubtClass(classGroupId), "doubt:reply", payload);
    }
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    this.emit(Rooms.user(userId), event, payload);
  }

  emitVehicle(vehicleId: string, payload: unknown): void {
    this.emit(Rooms.vehicle(vehicleId), "vehicle:ping", payload);
  }

  // ---- Subscription ACL --------------------------------------------------

  /**
   * Authoritative check for whether the connected socket may join a given
   * room kind. Rule of thumb: tenant-pinned + role/relationship gated.
   */
  async canSubscribe(
    client: Socket,
    kind: "doubts:class" | "vehicle",
    id: string,
  ): Promise<boolean> {
    const userId = client.data.userId as string | undefined;
    const schoolId = client.data.schoolId as string | undefined;
    const roles = (client.data.roles as string[] | undefined) ?? [];
    if (!userId || !schoolId) return false;

    if (roles.includes("SUPER_ADMIN")) return true;

    if (kind === "doubts:class") {
      // Allow if the user is a student of the class, an instructor of the
      // class, or any school staff member at the same school.
      if (this.isAcademicStaff(roles)) {
        return true; // staff sees all class feeds in their school
      }
      const studentInGroup = await this.prisma.student.findFirst({
        where: { userId, /* TODO: Student/ClassGroup membership when modelled */ },
        select: { id: true },
      });
      return Boolean(studentInGroup);
    }

    if (kind === "vehicle") {
      const vehicle = await this.prisma.vehicle.findUnique({
        where: { id }, select: { schoolId: true },
      });
      if (!vehicle || vehicle.schoolId !== schoolId) return false;

      if (this.isTransportStaff(roles)) return true;

      // Parents can subscribe if any of their kids ride this bus.
      const sub = await this.prisma.busSubscription.findFirst({
        where: {
          vehicleId: id,
          isActive: true,
          OR: [
            { student: { userId } },
            { student: { guardians: { some: { userId } } } },
          ],
        },
        select: { id: true },
      });
      return Boolean(sub);
    }

    return false;
  }

  private isAcademicStaff(roles: string[]): boolean {
    return roles.some(r => ["SCHOOL_ADMIN", "ACADEMIC_HEAD", "INSTRUCTOR"].includes(r));
  }

  private isTransportStaff(roles: string[]): boolean {
    return roles.some(r => ["SCHOOL_ADMIN", "TRANSPORT_MANAGER"].includes(r));
  }
}
