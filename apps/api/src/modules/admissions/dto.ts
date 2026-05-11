import {
  IsBoolean, IsDateString, IsEmail, IsEnum, IsInt, IsNumber, IsOptional,
  IsString, Min, MaxLength,
} from "class-validator";
import { LeadSource, LeadState, ActivityChannel } from "@omnischool/database";

export class CreateLeadDto {
  @IsString() @MaxLength(120) leadName!: string;
  @IsString() @MaxLength(120) guardianName!: string;
  @IsString() phone!: string;
  @IsOptional() @IsEmail() email?: string;
  @IsString() targetGrade!: string;
  @IsString() academicYear!: string;
  @IsOptional() @IsEnum(LeadSource) source?: LeadSource;
  @IsOptional() @IsString() campaign?: string;
  @IsOptional() @IsString() ownerUserId?: string;
  @IsOptional() @IsString() previousSchool?: string;
  @IsOptional() @IsInt() @Min(0) siblingsAlreadyEnrolled?: number;
  @IsOptional() @IsString() notes?: string;
}

export class TransitionLeadDto {
  @IsEnum(LeadState) toState!: LeadState;
  @IsOptional() @IsString() note?: string;
  @IsOptional() @IsEnum(ActivityChannel) channel?: ActivityChannel;
}

export class MakeOfferDto {
  @IsNumber() @Min(0) amount!: number;
  @IsOptional() @IsString() note?: string;
}

export class EnrollLeadDto {
  @IsOptional() @IsString() existingStudentId?: string;
}

export class RejectLeadDto {
  @IsString() reason!: string;
}

export class ScheduleInterviewDto {
  @IsDateString() interviewAt!: string;
  @IsOptional() @IsString() interviewerId?: string;
}

export class RecordInterviewDto {
  @IsNumber() @Min(0) interviewScore!: number;
  @IsOptional() @IsString() interviewRemarks?: string;
}

export class UpdateLeadDto {
  @IsOptional() @IsString() ownerUserId?: string;
  @IsOptional() @IsBoolean() documentsVerified?: boolean;
  @IsOptional() @IsString() applicationFormUrl?: string;
  @IsOptional() @IsString() idProofUrl?: string;
  @IsOptional() @IsString() reportCardUrl?: string;
  @IsOptional() @IsString() nextAction?: string;
  @IsOptional() @IsDateString() nextActionDue?: string;
  @IsOptional() @IsString() notes?: string;
}

export class ListLeadsQuery {
  @IsOptional() @IsEnum(LeadState) state?: LeadState;
  @IsOptional() @IsString() ownerUserId?: string;
  @IsOptional() @IsString() targetGrade?: string;
  @IsOptional() @IsString() academicYear?: string;
}
