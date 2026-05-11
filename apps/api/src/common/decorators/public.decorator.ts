import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "omnischool:public";

/** Marks a route as guest-callable (login, OTP, health). The JwtGuard
 * short-circuits if it sees this metadata. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
