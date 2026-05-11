import type { Role } from "@omnischool/database";
import type { Scope } from "./scopes";

export interface JwtPayload {
  sub: string;            // user id
  schoolId: string;
  scopes: Scope[];
  roles: Role[];
  iat?: number;
  exp?: number;
}

export interface AuthenticatedUser {
  id: string;
  schoolId: string;
  email: string;
  roles: Role[];
  scopes: Scope[];
}

declare module "express" {
  interface Request {
    user?: AuthenticatedUser;
  }
}
