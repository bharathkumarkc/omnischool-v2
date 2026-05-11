import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength, IsArray } from "class-validator";

export class LoginDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(6) password!: string;
  @IsOptional() @IsArray() @IsString({ each: true }) scopes?: string[];
}

export class RequestOtpDto {
  @IsString() @IsNotEmpty() phone!: string;
}

export class VerifyOtpDto {
  @IsString() @IsNotEmpty() phone!: string;
  @IsString() @MinLength(4) code!: string;
}

export class RefreshDto {
  @IsString() @IsNotEmpty() refreshToken!: string;
}

export class RegisterDeviceDto {
  @IsString() @IsNotEmpty() token!: string;
  @IsString() @IsNotEmpty() platform!: "ANDROID" | "IOS" | "WEB";
  @IsOptional() @IsString() appVersion?: string;
}
