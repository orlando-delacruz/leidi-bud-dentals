export interface SnapshotAppointment {
  id: string;
  startsAt: string;
  endsAt: string;
  status: 'pending' | 'confirmed';
}

export interface SnapshotDay {
  date: string;
  appointments: SnapshotAppointment[];
}

export interface ScheduleSnapshot {
  branch: {
    id: string;
    name: string;
    timeZone: string;
  };
  from: string;
  to: string;
  generatedAt: string;
  days: SnapshotDay[];
}

export function isScheduleSnapshot(value: unknown): value is ScheduleSnapshot {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;

  const record = value as Record<string, unknown>;
  const branch = record.branch;

  if (!branch || typeof branch !== 'object' || Array.isArray(branch)) return false;

  const branchRecord = branch as Record<string, unknown>;
  if (
    typeof branchRecord.id !== 'string' ||
    typeof branchRecord.name !== 'string' ||
    typeof branchRecord.timeZone !== 'string'
  ) {
    return false;
  }

  if (
    typeof record.from !== 'string' ||
    typeof record.to !== 'string' ||
    typeof record.generatedAt !== 'string' ||
    !Array.isArray(record.days)
  ) {
    return false;
  }

  return record.days.every((day) => {
    if (!day || typeof day !== 'object' || Array.isArray(day)) return false;
    const dayRecord = day as Record<string, unknown>;
    if (typeof dayRecord.date !== 'string' || !Array.isArray(dayRecord.appointments)) {
      return false;
    }

    return dayRecord.appointments.every((appointment) => {
      if (!appointment || typeof appointment !== 'object' || Array.isArray(appointment)) {
        return false;
      }
      const item = appointment as Record<string, unknown>;
      return (
        typeof item.id === 'string' &&
        typeof item.startsAt === 'string' &&
        typeof item.endsAt === 'string' &&
        (item.status === 'pending' || item.status === 'confirmed')
      );
    });
  });
}
