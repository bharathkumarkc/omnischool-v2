import {
  IsArray, IsBoolean, IsEnum, IsOptional, IsString, MinLength, MaxLength,
} from "class-validator";
import { DoubtStatus, DoubtPriority } from "@omnischool/database";

export class CreateDoubtDto {
  @IsString() studentId!: string;
  @IsOptional() @IsString() classGroupId?: string;
  @IsOptional() @IsString() courseId?: string;
  @IsOptional() @IsString() topic?: string;
  @IsString() @MinLength(3) @MaxLength(4000) question!: string;
  @IsOptional() @IsString() attachmentUrl?: string;
  @IsOptional() @IsString() attachmentKind?: string;
  @IsOptional() @IsBoolean() isAnonymous?: boolean;
  @IsOptional() @IsEnum(DoubtPriority) priority?: DoubtPriority;
  @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
}

export class CreateResponseDto {
  @IsString() @MinLength(1) @MaxLength(4000) body!: string;
  @IsOptional() @IsString() attachmentUrl?: string;
}

export class TransitionDoubtDto {
  @IsEnum(DoubtStatus) toStatus!: DoubtStatus;
  @IsOptional() @IsString() note?: string;
}

export class AcceptAnswerDto {
  @IsString() @MinLength(1) answer!: string;
  @IsOptional() @IsString() responseId?: string;
}

export class EscalateDto {
  @IsOptional() @IsString() reason?: string;
}

export class ListDoubtsQuery {
  @IsOptional() @IsString() classGroupId?: string;
  @IsOptional() @IsString() courseId?: string;
  @IsOptional() @IsEnum(DoubtStatus) status?: DoubtStatus;
}
