/**
 * Room naming. Centralised so producers and consumers can never drift
 * apart. Every room name is namespaced and tenant-scoped.
 */

export const Rooms = {
  school:    (schoolId: string) => `school:${schoolId}`,
  classGroup: (classGroupId: string) => `class:${classGroupId}`,
  doubt:     (doubtId: string)        => `doubt:${doubtId}`,
  doubtClass: (classGroupId: string)  => `doubts:class:${classGroupId}`,
  vehicle:   (vehicleId: string)      => `vehicle:${vehicleId}`,
  user:      (userId: string)         => `user:${userId}`,
} as const;

export type RoomName = string;
