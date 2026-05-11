import {
  IsEnum, IsNumber, IsOptional, IsString, Min, Max, IsObject,
} from "class-validator";
import { Curriculum } from "@omnischool/database";

export class CreateGradebookDto {
  @IsString() studentId!: string;
  @IsString() courseId!: string;
  @IsString() termId!: string;
  @IsEnum(Curriculum) curriculum!: Curriculum;
  @IsNumber() @Min(0) rawMarks!: number;
  @IsNumber() @Min(0.0001) maxMarks!: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) weightage?: number;
  @IsOptional() @IsObject() components?: Record<string, { raw: number; max: number }>;
  @IsOptional() @IsString() remarks?: string;
}

export class UpdateGradebookDto {
  @IsOptional() @IsNumber() @Min(0) rawMarks?: number;
  @IsOptional() @IsNumber() @Min(0.0001) maxMarks?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) weightage?: number;
  @IsOptional() @IsObject() components?: Record<string, { raw: number; max: number }>;
  @IsOptional() @IsString() remarks?: string;
}

export class PublishGradebookDto {
  @IsString() id!: string;
}
