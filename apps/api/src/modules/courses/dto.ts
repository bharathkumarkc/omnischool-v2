import { IsArray, IsBoolean, IsEnum, IsNumber, IsOptional, IsString, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { PrereqKind } from "@omnischool/database";

export class PrerequisiteInput {
  @IsString() prerequisiteId!: string;
  @IsOptional() @IsEnum(PrereqKind) kind?: PrereqKind;
  @IsOptional() @IsString() minGradeLetter?: string;
  @IsOptional() @IsNumber() minGradePoint?: number;
  @IsOptional() @IsBoolean() isStrict?: boolean;
  @IsOptional() @IsString() rationale?: string;
}

export class UpsertGraphDto {
  @IsString() courseId!: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsBoolean() allowOverride?: boolean;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => PrerequisiteInput)
  prerequisites?: PrerequisiteInput[];
}

export class EligibilityQuery {
  @IsString() courseId!: string;
  @IsString() studentId!: string;
}
