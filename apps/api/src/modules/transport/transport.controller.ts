import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { TransportService } from "./transport.service";
import {
  IngestPingDto, CreateVehicleDto, CreateRouteDto,
} from "./dto";
import { TenantId } from "../../common/decorators/tenant.decorator";
import { RequireScope } from "../../common/decorators/require-scope.decorator";
import { Scopes } from "../../common/scopes";

@ApiBearerAuth()
@ApiTags("transport")
@Controller("transport")
export class TransportController {
  constructor(private readonly svc: TransportService) {}

  // ---- Ingest path (on-bus tracker device) -------------------------------

  @RequireScope(Scopes.TRANSPORT_LIVE)
  @Post("pings")
  ingest(@TenantId() schoolId: string, @Body() dto: IngestPingDto) {
    return this.svc.ingestPing(schoolId, dto);
  }

  // ---- Read path (parent app polls this every 3 seconds) -----------------

  @RequireScope(Scopes.TRANSPORT_LIVE)
  @Get("vehicles/:vehicleId/location")
  getLocation(
    @TenantId() schoolId: string,
    @Param("vehicleId") vehicleId: string,
  ) {
    return this.svc.getLatestForVehicle(schoolId, vehicleId);
  }

  @RequireScope(Scopes.TRANSPORT_LIVE)
  @Get("vehicles/active")
  listActive(@TenantId() schoolId: string) {
    return this.svc.listActiveForSchool(schoolId);
  }

  // ---- CRUD (admin) ------------------------------------------------------

  @RequireScope(Scopes.ADMIN_FULL)
  @Get("vehicles")
  listVehicles(@TenantId() schoolId: string) {
    return this.svc.listVehicles(schoolId);
  }

  @RequireScope(Scopes.ADMIN_FULL)
  @Post("vehicles")
  createVehicle(@TenantId() schoolId: string, @Body() dto: CreateVehicleDto) {
    return this.svc.createVehicle(schoolId, dto);
  }

  @RequireScope(Scopes.ADMIN_FULL)
  @Post("routes")
  createRoute(@TenantId() schoolId: string, @Body() dto: CreateRouteDto) {
    return this.svc.createRoute(schoolId, dto);
  }
}
