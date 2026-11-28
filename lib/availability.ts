import type {
  AvailabilityResult,
  AvailableSlot,
  Clinic,
  ClinicHoliday,
  DayKey,
  Doctor,
  DoctorBreak,
  Service,
  SlotLock,
  StaffProfile,
} from './types';

export const SLOT_QUANTUM_MINUTES = 15;

export function timeToMinutes(time: string): number {
  const match = /^([0-2]\d):([0-5]\d)$/.exec(time);
  if (!match) return -1;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return -1;
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function timeToSlotCode(time: string): string {
  return time.replace(':', '');
}

export function formatTime12h(time: string): string {
  const mins = timeToMinutes(time);
  if (mins < 0) return time;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

/**
 * Returns current date (YYYY-MM-DD) and minutes-since-midnight in the specified IANA timezone.
 */
export function getNowInTimezone(timezone: string, now: Date = new Date()): {
  dateStr: string;
  minutesOfDay: number;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(now);
  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  const dateStr = `${map.year}-${map.month}-${map.day}`;
  const hour = Number(map.hour ?? '0') % 24;
  const minute = Number(map.minute ?? '0');
  return {
    dateStr,
    minutesOfDay: hour * 60 + minute,
  };
}

/**
 * Returns day of week ("0" Sunday .. "6" Saturday) for a calendar date string YYYY-MM-DD.
 */
export function getDayOfWeekKey(dateStr: string): DayKey {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  return String(utcDate.getUTCDay()) as DayKey;
}

/**
 * Adds N calendar days to a YYYY-MM-DD date string safely in UTC.
 */
export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d + days));
  const yy = utcDate.getUTCFullYear();
  const mm = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate);
}

/**
 * Computes deterministic 15-minute atomic lock IDs covering [startTime, startTime + duration + buffer).
 */
export function buildSlotLockIds(
  clinicId: string,
  doctorId: string,
  date: string,
  startTime: string,
  durationMinutes: number,
  bufferMinutes: number
): { lockIds: string[]; lockEntries: Array<{ id: string; slotTime: string; slotCode: string }> } {
  const startMin = timeToMinutes(startTime);
  const totalOccupied = durationMinutes + bufferMinutes;
  const endOccupied = startMin + totalOccupied;
  const lockIds: string[] = [];
  const lockEntries: Array<{ id: string; slotTime: string; slotCode: string }> = [];

  // Lock every 15-minute quantum intersecting [startMin, endOccupied)
  const firstQuantum = Math.floor(startMin / SLOT_QUANTUM_MINUTES) * SLOT_QUANTUM_MINUTES;
  for (let m = firstQuantum; m < endOccupied; m += SLOT_QUANTUM_MINUTES) {
    const slotTime = minutesToTime(m);
    const slotCode = timeToSlotCode(slotTime);
    const id = `${clinicId}_${doctorId}_${date}_${slotCode}`;
    lockIds.push(id);
    lockEntries.push({ id, slotTime, slotCode });
  }

  return { lockIds, lockEntries };
}

export function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export interface CalculateAvailabilityParams {
  clinic: Clinic;
  doctor: Doctor;
  service: Service;
  date: string;
  breaks: DoctorBreak[];
  holidays: ClinicHoliday[];
  slotLocks: SlotLock[];
  ignoreAppointmentId?: string;
  now?: Date;
}

/**
 * Pure, authoritative availability calculation engine.
 * Accounts for clinic active status, timezone, doctor active status, service active status,
 * doctor-service mapping, weekly working hours, clinic holidays, doctor breaks,
 * full service duration + buffer time, existing occupied locks, and current clock time.
 */
export function calculateAvailableSlots(params: CalculateAvailabilityParams): AvailabilityResult {
  const {
    clinic,
    doctor,
    service,
    date,
    breaks,
    holidays,
    slotLocks,
    ignoreAppointmentId,
    now = new Date(),
  } = params;

  if (!clinic.isActive) {
    return { slots: [], reason: 'Clinic is currently not accepting online bookings.' };
  }
  if (!doctor.isActive) {
    return { slots: [], reason: 'Selected doctor is currently unavailable for bookings.' };
  }
  if (!service.isActive) {
    return { slots: [], reason: 'Selected service is currently unavailable.' };
  }
  if (doctor.clinicId !== clinic.id || service.clinicId !== clinic.id) {
    return { slots: [], reason: 'Doctor or service does not belong to this clinic.' };
  }
  if (!doctor.serviceIds.includes(service.id)) {
    return { slots: [], reason: 'Selected doctor does not offer this consultation service.' };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { slots: [], reason: 'Invalid appointment date format.' };
  }

  const { dateStr: todayStr, minutesOfDay: nowMinutes } = getNowInTimezone(clinic.timezone, now);
  if (date < todayStr) {
    return { slots: [], reason: 'Appointments cannot be booked in the past.' };
  }

  const holiday = holidays.find((h) => h.clinicId === clinic.id && h.date === date);
  if (holiday) {
    return { slots: [], reason: `Clinic closed: ${holiday.reason}` };
  }

  const dayKey = getDayOfWeekKey(date);
  const schedule = doctor.weeklySchedule[dayKey];
  if (!schedule || !schedule.enabled) {
    return { slots: [], reason: 'Doctor does not have consulting hours on this day.' };
  }

  const workStart = timeToMinutes(schedule.startTime);
  const workEnd = timeToMinutes(schedule.endTime);
  if (workStart < 0 || workEnd <= workStart) {
    return { slots: [], reason: 'Doctor working hours are not configured for this day.' };
  }

  const dayBreaks = breaks
    .filter((b) => b.clinicId === clinic.id && b.doctorId === doctor.id && b.date === date)
    .map((b) => ({
      start: timeToMinutes(b.startTime),
      end: timeToMinutes(b.endTime),
    }))
    .filter((b) => b.start >= 0 && b.end > b.start);

  const occupiedLockSet = new Set(
    slotLocks
      .filter(
        (l) =>
          l.clinicId === clinic.id &&
          l.doctorId === doctor.id &&
          l.date === date &&
          (!ignoreAppointmentId || l.appointmentId !== ignoreAppointmentId)
      )
      .map((l) => l.id)
  );

  const duration = service.durationMinutes;
  const buffer = service.bufferMinutes;
  const totalBlock = duration + buffer;
  const slots: AvailableSlot[] = [];

  for (let start = workStart; start + duration <= workEnd; start += SLOT_QUANTUM_MINUTES) {
    const end = start + duration;
    const bufferEnd = start + totalBlock;

    // Must be strictly in the future in clinic timezone (15-min lead buffer for same-day bookings)
    if (date === todayStr && start <= nowMinutes + 15) {
      continue;
    }

    // Do not overlap any doctor break (either during consult or buffer)
    const hitsBreak = dayBreaks.some((brk) => intervalsOverlap(start, bufferEnd, brk.start, brk.end));
    if (hitsBreak) {
      continue;
    }

    const startTime = minutesToTime(start);
    const endTime = minutesToTime(end);
    const bufferEndTime = minutesToTime(Math.min(23 * 60 + 59, bufferEnd));
    const { lockIds } = buildSlotLockIds(clinic.id, doctor.id, date, startTime, duration, buffer);

    // Must not collide with any existing active slot lock
    const hasCollision = lockIds.some((id) => occupiedLockSet.has(id));
    if (hasCollision) {
      continue;
    }

    slots.push({
      startTime,
      startCode: timeToSlotCode(startTime),
      endTime,
      bufferEndTime,
      label: formatTime12h(startTime),
      lockIds,
    });
  }

  if (slots.length === 0) {
    return { slots: [], reason: 'No open slots remain for this date.' };
  }

  return { slots };
}

/**
 * Validates whether a requested startTime is bookable right now using the availability engine.
 */
export function validateSlotRequest(
  params: CalculateAvailabilityParams & { requestedStartTime: string }
): { ok: true; slot: AvailableSlot } | { ok: false; error: string } {
  const result = calculateAvailableSlots(params);
  if (result.slots.length === 0) {
    return { ok: false, error: result.reason ?? 'Selected time slot is not available.' };
  }
  const match = result.slots.find((s) => s.startTime === params.requestedStartTime);
  if (!match) {
    return {
      ok: false,
      error: 'This time slot is no longer available or falls outside working hours.',
    };
  }
  return { ok: true, slot: match };
}

/**
 * Pure RBAC policy evaluator mirrored by firestore.rules and Supabase RLS policies.
 * Used both in UI guards and automated security unit tests.
 */
export function evaluateStaffPermission(params: {
  actor: StaffProfile | null;
  targetClinicId: string;
  action:
    | 'read_appointments'
    | 'update_appointment_status'
    | 'reschedule_appointment'
    | 'manage_doctors'
    | 'manage_services'
    | 'manage_availability'
    | 'manage_profiles';
}): boolean {
  const { actor, targetClinicId, action } = params;
  if (!actor || !actor.isActive) return false;
  if (actor.clinicId !== targetClinicId) return false;

  if (actor.role === 'clinic_admin') {
    return true;
  }

  if (actor.role === 'receptionist') {
    return (
      action === 'read_appointments' ||
      action === 'update_appointment_status' ||
      action === 'reschedule_appointment'
    );
  }

  return false;
}
