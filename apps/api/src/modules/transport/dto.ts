import {
  IsBoolean, IsLatitude, IsLongitude, IsNumber, IsOptional, IsString, Min, Max,
} from "class-validator";

export class IngestPingDto {
  @IsString() vehicleId!: string;
  @IsString() tripId!: string;
  @IsOptional() @IsString() routeId?: string;

  @IsLatitude() latitude!: number;
  @IsLongitude() longitude!: number;

  @IsOptional() @IsNumber() @Min(0) @Max(300) speedKmph?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(360) headingDeg?: number;
  @IsOptional() @IsNumber() @Min(0) accuracyM?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) batteryPct?: number;
  @IsOptional() @IsBoolean() ignitionOn?: boolean;
  @IsOptional() @IsString() deviceId?: string;
  @IsOptional() @IsString() pingedAt?: string;
}

export class CreateVehicleDto {
  @IsString() registration!: string;
  @IsOptional() @IsNumber() capacity?: number;
  @IsOptional() @IsString() make?: string;
  @IsOptional() @IsString() model?: string;
}

export class CreateRouteDto {
  @IsString() name!: string;
}
