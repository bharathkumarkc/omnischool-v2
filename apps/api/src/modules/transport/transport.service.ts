import {
  ForbiddenException, Injectable, Logger, NotFoundException,
} from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import Redis from "ioredis";
import type { GpsPing } from "@omnischool/database";

import { PrismaService } from "../../prisma/prisma.service";
import { IngestPingDto, CreateVehicleDto, CreateRouteDto } from "./dto";
import { haversineMetres, nearestStop } from "./haversine";
import {
  classifyAlert, IDLE_DWELL_SECONDS, STALE_PING_SECONDS,
} from "./alert-classifier";

const LOCATION_CACHE_TTL_S = 3;
const ROUTE_STOPS_CACHE_TTL_S = 60;

export const TRANSPORT_QUEUE = "transport";

@Injectable()
export class TransportService {
  private readonly log = new Logger("TransportService");
  private readonly redis: Redis;

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(TRANSPORT_QUEUE) private readonly queue: Queue,
  ) {
    this.redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379");
  }

  // ---- Write path: telemetry ingest --------------------------------------

  async ingestPing(schoolId: string, dto: IngestPingDto): Promise<GpsPing> {
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: dto.vehicleId },
      select: { id: true, schoolId: true, isActive: true },
    });
    if (!vehicle || vehicle.schoolId !== schoolId) {
      throw new ForbiddenException("Vehicle does not belong to this school.");
    }
    if (!vehicle.isActive) {
      throw new ForbiddenException("Vehicle is not active.");
    }

    const pingedAt = dto.pingedAt ? new Date(dto.pingedAt) : new Date();
    const isStale = (Date.now() - pingedAt.getTime()) / 1000 > STALE_PING_SECONDS;

    const proximity = dto.routeId
      ? await this.computeProximity(dto.routeId, dto.latitude, dto.longitude)
      : null;

    const isIdleTooLong = dto.tripId
      ? await this.detectIdleTooLong(dto.tripId, dto.speedKmph ?? 0, pingedAt)
      : false;

    const alertKind = classifyAlert({
      speedKmph: dto.speedKmph ?? 0,
      proximityDistanceM: proximity?.distanceM ?? null,
      isStale,
      isIdleTooLong,
    });

    const ping = await this.prisma.gpsPing.create({
      data: {
        vehicleId: dto.vehicleId,
        tripId: dto.tripId,
        pingedAt,
        latitude: dto.latitude,
        longitude: dto.longitude,
        speedKmph: dto.speedKmph ?? 0,
        headingDeg: dto.headingDeg ?? null,
        accuracyM: dto.accuracyM ?? null,
        batteryPct: dto.batteryPct ?? null,
        ignitionOn: dto.ignitionOn ?? true,
        isStale,
        proximityStopId: proximity?.stopId ?? null,
        proximityDistanceM: proximity?.distanceM ?? null,
        alertKind,
      },
    });

    await this.invalidateLocationCache(dto.vehicleId);

    if (alertKind) {
      await this.queue.add("transport-alert", {
        pingId: ping.id,
        vehicleId: dto.vehicleId,
        schoolId,
        alertKind,
        proximityStopId: proximity?.stopId ?? null,
        distanceM: proximity?.distanceM ?? null,
      }, { attempts: 3, backoff: { type: "exponential", delay: 5_000 } });
    }

    return ping;
  }

  // ---- Read path: cached lookups -----------------------------------------

  async getLatestForVehicle(schoolId: string, vehicleId: string) {
    await this.assertVehicleInSchool(schoolId, vehicleId);

    const cacheKey = `omnischool:bus:${vehicleId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const row = await this.prisma.gpsPing.findFirst({
      where: { vehicleId },
      orderBy: { pingedAt: "desc" },
      include: { vehicle: { select: { registration: true } } },
    });
    if (!row) return null;

    await this.redis.setex(cacheKey, LOCATION_CACHE_TTL_S, JSON.stringify(row));
    return row;
  }

  /** All buses for a school with a non-stale recent ping. */
  async listActiveForSchool(schoolId: string) {
    return this.prisma.$queryRaw<Array<{
      vehicleId: string; registration: string; tripId: string | null;
      latitude: number; longitude: number; speedKmph: number;
      alertKind: string | null; pingedAt: Date;
    }>>`
      SELECT DISTINCT ON (p."vehicleId")
        p."vehicleId"            AS "vehicleId",
        v."registration"         AS "registration",
        p."tripId"               AS "tripId",
        p."latitude"             AS "latitude",
        p."longitude"            AS "longitude",
        p."speedKmph"            AS "speedKmph",
        p."alertKind"            AS "alertKind",
        p."pingedAt"             AS "pingedAt"
      FROM "gps_pings" p
      INNER JOIN "vehicles" v ON v.id = p."vehicleId"
      WHERE v."schoolId" = ${schoolId}
        AND p."isStale" = false
      ORDER BY p."vehicleId", p."pingedAt" DESC
    `;
  }

  // ---- CRUD --------------------------------------------------------------

  async createVehicle(schoolId: string, dto: CreateVehicleDto) {
    return this.prisma.vehicle.create({
      data: {
        schoolId,
        registration: dto.registration,
        capacity: dto.capacity ?? 40,
        make: dto.make ?? null,
        model: dto.model ?? null,
      },
    });
  }

  async createRoute(schoolId: string, dto: CreateRouteDto) {
    return this.prisma.route.create({
      data: { schoolId, name: dto.name },
    });
  }

  async listVehicles(schoolId: string) {
    return this.prisma.vehicle.findMany({ where: { schoolId } });
  }

  // ---- Internals ---------------------------------------------------------

  private async computeProximity(
    routeId: string, lat: number, lon: number,
  ): Promise<{ stopId: string; distanceM: number } | null> {
    const stops = await this.loadRouteStops(routeId);
    if (!stops.length) return null;
    const nearest = nearestStop(lat, lon, stops);
    if (!nearest) return null;
    return {
      stopId: nearest.stop.id,
      distanceM: Math.round(nearest.distanceM * 100) / 100,
    };
  }

  private async loadRouteStops(routeId: string) {
    const cacheKey = `omnischool:route_stops:${routeId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached) as Array<{
      id: string; latitude: number; longitude: number;
    }>;

    const rows = await this.prisma.routeStop.findMany({
      where: { routeId },
      include: { stop: { select: { id: true, latitude: true, longitude: true } } },
      orderBy: { sequence: "asc" },
    });
    const stops = rows.map(r => r.stop);
    await this.redis.setex(cacheKey, ROUTE_STOPS_CACHE_TTL_S, JSON.stringify(stops));
    return stops;
  }

  private async detectIdleTooLong(
    tripId: string, currentSpeed: number, pingedAt: Date,
  ): Promise<boolean> {
    if (currentSpeed > 1) return false;
    const lastMoving = await this.prisma.gpsPing.findFirst({
      where: { tripId, speedKmph: { gt: 1 } },
      orderBy: { pingedAt: "desc" },
      select: { pingedAt: true },
    });
    if (!lastMoving) return false;
    const dwellSec = (pingedAt.getTime() - lastMoving.pingedAt.getTime()) / 1000;
    return dwellSec >= IDLE_DWELL_SECONDS;
  }

  private async assertVehicleInSchool(schoolId: string, vehicleId: string) {
    const v = await this.prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: { schoolId: true },
    });
    if (!v) throw new NotFoundException("Vehicle not found.");
    if (v.schoolId !== schoolId) throw new ForbiddenException("Cross-tenant access denied.");
  }

  private async invalidateLocationCache(vehicleId: string) {
    await this.redis.del(`omnischool:bus:${vehicleId}`);
  }

  /** Scheduler hook: flips ignition_off vehicles to is_stale on their last
   * ping when the ping is older than STALE_PING_SECONDS. */
  async detectOfflineDevices(): Promise<number> {
    const cutoff = new Date(Date.now() - STALE_PING_SECONDS * 1000);
    const result = await this.prisma.$executeRaw`
      UPDATE "gps_pings" SET "isStale" = true, "alertKind" = 'DEVICE_OFFLINE'
      WHERE "isStale" = false
        AND "pingedAt" < ${cutoff}
        AND id IN (
          SELECT DISTINCT ON ("vehicleId") id
          FROM "gps_pings"
          ORDER BY "vehicleId", "pingedAt" DESC
        )
    `;
    if (result > 0) {
      this.log.log(`Marked ${result} vehicles as offline.`);
    }
    return Number(result);
  }
}
