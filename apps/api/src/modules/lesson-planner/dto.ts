import { IsBoolean, IsEnum, IsInt, IsNumber, IsOptional, IsString, Min, Max } from "class-validator";
import { AiProvider, Curriculum } from "@omnischool/database";

export class CreateLessonPlanDto {
  @IsString() title!: string;
  @IsString() instructorId!: string;
  @IsString() courseId!: string;
  @IsString() topic!: string;
  @IsString() gradeLevel!: string;
  @IsOptional() @IsEnum(Curriculum) curriculum?: Curriculum;
  @IsOptional() @IsInt() @Min(5) @Max(240) durationMinutes?: number;
  @IsOptional() @IsString() subtopics?: string;
  @IsOptional() @IsString() learningObjectives?: string;
  @IsOptional() @IsString() prerequisites?: string;
  @IsOptional() @IsString() language?: string;
  @IsOptional() @IsString() tone?: string;
  @IsOptional() @IsEnum(AiProvider) modelProvider?: AiProvider;
  @IsOptional() @IsString() modelName?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(2) temperature?: number;
  @IsOptional() @IsString() promptSeed?: string;
  @IsOptional() @IsBoolean() includeAssessment?: boolean;
  @IsOptional() @IsBoolean() includeHomework?: boolean;
}

export class GenerateOptionsDto {
  @IsOptional() @IsBoolean() sync?: boolean;
}
