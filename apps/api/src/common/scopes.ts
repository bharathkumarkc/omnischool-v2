/**
 * Scope catalogue. Single source of truth for what each JWT token may do.
 * Mirrors the Frappe-era contract so existing FlutterFlow / Appsmith
 * integrations keep working unchanged.
 */
export const Scopes = {
  MOBILE_READ:    "mobile.read",
  MOBILE_WRITE:   "mobile.write",
  TRANSPORT_LIVE: "transport.live",
  ADMIN_FULL:     "admin.full",
  FCM_PUBLISH:    "fcm.publish",
} as const;

export type Scope = typeof Scopes[keyof typeof Scopes];

export const ALL_SCOPES: Scope[] = Object.values(Scopes);

/** Default scope sets per role. The auth module reads this at login time. */
export const DEFAULT_SCOPES_FOR_ROLES: Record<string, Scope[]> = {
  SUPER_ADMIN:          [...ALL_SCOPES],
  SCHOOL_ADMIN:         ["admin.full", "mobile.read", "mobile.write", "transport.live", "fcm.publish"],
  ACADEMIC_HEAD:        ["admin.full", "mobile.read"],
  ADMISSION_COUNSELLOR: ["admin.full", "mobile.read"],
  TRANSPORT_MANAGER:    ["admin.full", "transport.live", "mobile.read"],
  INSTRUCTOR:           ["mobile.read", "mobile.write", "fcm.publish"],
  PARENT:               ["mobile.read", "mobile.write", "transport.live", "fcm.publish"],
  STUDENT:              ["mobile.read", "mobile.write", "fcm.publish"],
};
