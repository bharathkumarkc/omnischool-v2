import { SetMetadata } from "@nestjs/common";
import type { Scope } from "../scopes";

export const SCOPE_KEY = "omnischool:required_scopes";

/** Attach one or more required scopes to a route. The ScopeGuard reads them. */
export const RequireScope = (...scopes: Scope[]) => SetMetadata(SCOPE_KEY, scopes);
