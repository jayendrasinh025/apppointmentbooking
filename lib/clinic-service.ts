'use client';

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  addDaysToDateStr,
  buildSlotLockIds,
  getDayOfWeekKey,
  getNowInTimezone,
  validateSlotRequest,
} from './availability';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  buildDemoBreaks,
  buildDemoHolidays,
  DEMO_APPOINTMENT_SEEDS,
  DEMO_CLINIC,
  DEMO_CLINIC_ID,
  DEMO_DOCTORS,
  DEMO_SERVICES,
} from './demo-data';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  Appointment,
  AppointmentStatus,
  BookingInput,
  Clinic,
  ClinicHoliday,
  ContactInquiry,
  Doctor,
  DoctorBreak,
  Service,
  SlotLock,
  StaffProfile,
  WeeklySchedule,
} from './types';
import {
  bookingFormSchema,
  breakFormSchema,
  contactInquirySchema,
  doctorFormSchema,
  holidayFormSchema,
  serviceFormSchema,
} from './validation';

function tsToIso(val: unknown): string | undefined {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return undefined;
}

function generateId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}-${rand}`;
}

function generateBookingReference(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ARG-${code}`;
}

function docToClinic(data: Record<string, unknown>): Clinic {
  return {
    id: String(data.id),
    name: String(data.name),
    slug: String(data.slug),
    timezone: String(data.timezone),
    phone: String(data.phone),
    email: String(data.email),
    address: String(data.address),
    hoursSummary: String(data.hoursSummary),
    isActive: Boolean(data.isActive),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function docToDoctor(data: Record<string, unknown>): Doctor {
  return {
    id: String(data.id),
    clinicId: String(data.clinicId),
    name: String(data.name),
    qualifications: String(data.qualifications),
    specialty: String(data.specialty),
    description: String(data.description),
    imageUrl: String(data.imageUrl),
    serviceIds: Array.isArray(data.serviceIds) ? data.serviceIds.map(String) : [],
    weeklySchedule: data.weeklySchedule as WeeklySchedule,
    isActive: Boolean(data.isActive),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function docToService(data: Record<string, unknown>): Service {
  return {
    id: String(data.id),
    clinicId: String(data.clinicId),
    name: String(data.name),
    description: String(data.description),
    durationMinutes: Number(data.durationMinutes),
    bufferMinutes: Number(data.bufferMinutes),
    priceInr: Number(data.priceInr),
    isActive: Boolean(data.isActive),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function docToBreak(data: Record<string, unknown>): DoctorBreak {
  return {
    id: String(data.id),
    clinicId: String(data.clinicId),
    doctorId: String(data.doctorId),
    date: String(data.date),
    startTime: String(data.startTime),
    endTime: String(data.endTime),
    reason: String(data.reason),
    createdAt: tsToIso(data.createdAt),
  };
}

function docToHoliday(data: Record<string, unknown>): ClinicHoliday {
  return {
    id: String(data.id),
    clinicId: String(data.clinicId),
    date: String(data.date),
    reason: String(data.reason),
    createdAt: tsToIso(data.createdAt),
  };
}

function docToSlotLock(id: string, data: Record<string, unknown>): SlotLock {
  return {
    id,
    clinicId: String(data.clinicId),
    doctorId: String(data.doctorId),
    date: String(data.date),
    slotTime: String(data.slotTime),
    slotCode: String(data.slotCode),
    appointmentId: String(data.appointmentId),
    createdAt: tsToIso(data.createdAt),
  };
}

function docToAppointment(data: Record<string, unknown>): Appointment {
  return {
    id: String(data.id),
    bookingReference: String(data.bookingReference),
    clinicId: String(data.clinicId),
    doctorId: String(data.doctorId),
    serviceId: String(data.serviceId),
    doctorName: String(data.doctorName),
    serviceName: String(data.serviceName),
    durationMinutes: Number(data.durationMinutes),
    bufferMinutes: Number(data.bufferMinutes),
    priceInr: Number(data.priceInr),
    patientName: String(data.patientName),
    patientPhone: String(data.patientPhone),
    patientEmail: String(data.patientEmail ?? ''),
    appointmentDate: String(data.appointmentDate),
    startTime: String(data.startTime),
    startCode: String(data.startCode),
    endTime: String(data.endTime),
    bufferEndTime: String(data.bufferEndTime),
    lockIds: Array.isArray(data.lockIds) ? data.lockIds.map(String) : [],
    status: data.status as AppointmentStatus,
    notes: String(data.notes ?? ''),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function docToProfile(data: Record<string, unknown>): StaffProfile {
  return {
    uid: String(data.uid),
    clinicId: String(data.clinicId),
    fullName: String(data.fullName),
    email: String(data.email),
    role: data.role as StaffProfile['role'],
    isActive: Boolean(data.isActive),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

// -----------------------------------------------------------------------------
// Real-Time Public Subscriptions (Zero Patient PII)
// -----------------------------------------------------------------------------

export function subscribeClinicCatalog(
  clinicId: string,
  callbacks: {
    onClinic: (clinic: Clinic | null) => void;
    onDoctors: (doctors: Doctor[]) => void;
    onServices: (services: Service[]) => void;
    onBreaks: (breaks: DoctorBreak[]) => void;
    onHolidays: (holidays: ClinicHoliday[]) => void;
    onError?: (err: Error) => void;
  },
  includeInactive = false
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'clinics', clinicId),
      (snap) => {
        callbacks.onClinic(snap.exists() ? docToClinic(snap.data()) : null);
      },
      (err) => {
        callbacks.onError?.(err);
      }
    )
  );

  const doctorsQ = includeInactive
    ? query(collection(db, 'doctors'), where('clinicId', '==', clinicId))
    : query(
        collection(db, 'doctors'),
        where('clinicId', '==', clinicId),
        where('isActive', '==', true)
      );

  unsubs.push(
    onSnapshot(
      doctorsQ,
      (snap) => {
        callbacks.onDoctors(
          snap.docs
            .map((d) => docToDoctor(d.data()))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      },
      (err) => {
        callbacks.onError?.(err);
      }
    )
  );

  const servicesQ = includeInactive
    ? query(collection(db, 'services'), where('clinicId', '==', clinicId))
    : query(
        collection(db, 'services'),
        where('clinicId', '==', clinicId),
        where('isActive', '==', true)
      );

  unsubs.push(
    onSnapshot(
      servicesQ,
      (snap) => {
        callbacks.onServices(
          snap.docs
            .map((d) => docToService(d.data()))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      },
      (err) => {
        callbacks.onError?.(err);
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'doctor_breaks'), where('clinicId', '==', clinicId)),
      (snap) => {
        callbacks.onBreaks(snap.docs.map((d) => docToBreak(d.data())));
      },
      (err) => {
        callbacks.onError?.(err);
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'clinic_holidays'), where('clinicId', '==', clinicId)),
      (snap) => {
        callbacks.onHolidays(snap.docs.map((d) => docToHoliday(d.data())));
      },
      (err) => {
        callbacks.onError?.(err);
      }
    )
  );

  return () => {
    for (const u of unsubs) u();
  };
}

export function subscribeSlotLocks(
  clinicId: string,
  doctorId: string,
  date: string,
  onLocks: (locks: SlotLock[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'slot_locks'),
    where('clinicId', '==', clinicId),
    where('doctorId', '==', doctorId),
    where('date', '==', date)
  );
  return onSnapshot(
    q,
    (snap) => {
      onLocks(snap.docs.map((d) => docToSlotLock(d.id, d.data())));
    },
    (err) => {
      onError?.(err);
    }
  );
}

// -----------------------------------------------------------------------------
// Atomic Public Appointment Booking (Double-Booking Proof)
// -----------------------------------------------------------------------------

export async function createAppointmentAtomic(
  rawInput: BookingInput,
  breaks: DoctorBreak[],
  holidays: ClinicHoliday[]
): Promise<Appointment> {
  const parsed = bookingFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new Error(firstIssue?.message ?? 'Please review the booking fields.');
  }

  const input = parsed.data;
  const appointmentId = generateId('apt');
  const bookingReference = generateBookingReference();

  try {
    const createdAppointment = await runTransaction(db, async (tx) => {
      // 1. Independently fetch Clinic, Doctor, and Service inside transaction
      //    (never trust client-submitted price, duration, or active status)
      const clinicSnap = await tx.get(doc(db, 'clinics', input.clinicId));
      if (!clinicSnap.exists()) {
        throw new Error('BOOKING_NOT_SEEDED');
      }
      const clinic = docToClinic(clinicSnap.data());
      if (!clinic.isActive) {
        throw new Error('This clinic is not currently accepting online appointments.');
      }

      const doctorSnap = await tx.get(doc(db, 'doctors', input.doctorId));
      if (!doctorSnap.exists()) {
        throw new Error('Selected doctor could not be found.');
      }
      const doctor = docToDoctor(doctorSnap.data());
      if (!doctor.isActive || doctor.clinicId !== clinic.id) {
        throw new Error('Selected doctor is currently unavailable.');
      }

      const serviceSnap = await tx.get(doc(db, 'services', input.serviceId));
      if (!serviceSnap.exists()) {
        throw new Error('Selected service could not be found.');
      }
      const service = docToService(serviceSnap.data());
      if (!service.isActive || service.clinicId !== clinic.id) {
        throw new Error('Selected service is currently unavailable.');
      }

      if (!doctor.serviceIds.includes(service.id)) {
        throw new Error('Selected doctor does not perform this consultation service.');
      }

      // 2. Validate working hours, future date/time, clinic holidays, and breaks
      const slotCheck = validateSlotRequest({
        clinic,
        doctor,
        service,
        date: input.appointmentDate,
        breaks,
        holidays,
        slotLocks: [],
        requestedStartTime: input.startTime,
      });

      if (!slotCheck.ok) {
        throw new Error(slotCheck.error);
      }

      const { lockIds, lockEntries } = buildSlotLockIds(
        clinic.id,
        doctor.id,
        input.appointmentDate,
        slotCheck.slot.startTime,
        service.durationMinutes,
        service.bufferMinutes
      );

      // 3. Read EVERY 15-min slot lock document inside the atomic transaction
      for (const entry of lockEntries) {
        const lockRef = doc(db, 'slot_locks', entry.id);
        const lockSnap = await tx.get(lockRef);
        if (lockSnap.exists()) {
          throw new Error(
            'This time slot was just claimed by another patient. Please select another available time.'
          );
        }
      }

      // 4. Write all slot_locks + appointment atomically
      const nowTs = serverTimestamp();

      for (const entry of lockEntries) {
        tx.set(doc(db, 'slot_locks', entry.id), {
          clinicId: clinic.id,
          doctorId: doctor.id,
          date: input.appointmentDate,
          slotTime: entry.slotTime,
          slotCode: entry.slotCode,
          appointmentId,
          createdAt: nowTs,
        });
      }

      const appointmentPayload = {
        id: appointmentId,
        bookingReference,
        clinicId: clinic.id,
        doctorId: doctor.id,
        serviceId: service.id,
        doctorName: doctor.name,
        serviceName: service.name,
        durationMinutes: service.durationMinutes,
        bufferMinutes: service.bufferMinutes,
        priceInr: service.priceInr,
        patientName: input.patientName,
        patientPhone: input.patientPhone,
        patientEmail: input.patientEmail,
        appointmentDate: input.appointmentDate,
        startTime: slotCheck.slot.startTime,
        startCode: slotCheck.slot.startCode,
        endTime: slotCheck.slot.endTime,
        bufferEndTime: slotCheck.slot.bufferEndTime,
        lockIds,
        status: 'pending' as const,
        notes: input.notes,
        createdAt: nowTs,
        updatedAt: nowTs,
      };

      tx.set(doc(db, 'appointments', appointmentId), appointmentPayload);

      return {
        ...appointmentPayload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    });

    return createdAppointment;
  } catch (error) {
    if (error instanceof Error && error.message === 'BOOKING_NOT_SEEDED') {
      throw new Error(
        'The clinic database has not been initialized yet. An administrator must sign in at /admin once to seed the clinic catalog.'
      );
    }
    if (
      error instanceof Error &&
      (error.message.includes('just claimed') ||
        error.message.includes('unavailable') ||
        error.message.includes('working hours') ||
        error.message.includes('past') ||
        error.message.includes('Clinic closed') ||
        error.message.includes('does not perform'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `appointments/${appointmentId}`);
  }
}

export async function submitContactInquiry(
  clinicId: string,
  rawInput: { name: string; phone: string; email: string; message: string }
): Promise<void> {
  const parsed = contactInquirySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Please check your contact form fields.');
  }

  const inquiryId = generateId('inq');
  const clinicSnap = await getDoc(doc(db, 'clinics', clinicId));
  if (!clinicSnap.exists()) {
    throw new Error(
      'Clinic database has not been initialized yet. Please sign in at /admin once to seed clinic records.'
    );
  }

  try {
    await setDoc(doc(db, 'contact_inquiries', inquiryId), {
      id: inquiryId,
      clinicId,
      name: parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email,
      message: parsed.data.message,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contact_inquiries/${inquiryId}`);
  }
}

// -----------------------------------------------------------------------------
// Staff Auth & Admin Operations (Authenticated + RBAC Enforced by Rules)
// -----------------------------------------------------------------------------

export async function fetchOrBootstrapStaffProfile(user: {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
}): Promise<StaffProfile | null> {
  if (!user.emailVerified || !user.email) return null;
  const profileRef = doc(db, 'profiles', user.uid);
  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      return docToProfile(snap.data());
    }
    // Only the verified bootstrapped owner can initialize the clinic + first admin profile
    if (user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      await ensureDemoClinicSeeded();
      const nowTs = serverTimestamp();
      const newProfile = {
        uid: user.uid,
        clinicId: DEMO_CLINIC_ID,
        fullName: user.displayName?.trim() || 'Clinic Administrator',
        email: user.email,
        role: 'clinic_admin' as const,
        isActive: true,
        createdAt: nowTs,
        updatedAt: nowTs,
      };
      await setDoc(profileRef, newProfile);
      return {
        ...newProfile,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `profiles/${user.uid}`);
  }
}

/**
 * Idempotently seeds Aarogyam Skin & Laser Clinic demo data into Firestore
 * (only callable by an authenticated clinic_admin / bootstrapped owner).
 */
export async function ensureDemoClinicSeeded(): Promise<{ seeded: boolean }> {
  const clinicRef = doc(db, 'clinics', DEMO_CLINIC_ID);
  const existingClinic = await getDoc(clinicRef);
  const firstDoctorSnap = await getDoc(doc(db, 'doctors', DEMO_DOCTORS[0].id));

  if (existingClinic.exists() && firstDoctorSnap.exists()) {
    return { seeded: false };
  }

  let currentStagePath = `clinics/${DEMO_CLINIC_ID}`;
  try {
    // Stage 1: Create parent clinic document first so Firestore rules `exists(/clinics/...)` checks pass
    if (!existingClinic.exists()) {
      await setDoc(clinicRef, {
        ...DEMO_CLINIC,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Stage 2: Create services, doctors, and clinic holidays (all require parent clinic to exist)
    currentStagePath = `clinics/${DEMO_CLINIC_ID}/catalog`;
    const catalogBatch = writeBatch(db);
    const catalogTs = serverTimestamp();

    for (const service of DEMO_SERVICES) {
      catalogBatch.set(doc(db, 'services', service.id), {
        ...service,
        createdAt: catalogTs,
        updatedAt: catalogTs,
      });
    }

    for (const doctor of DEMO_DOCTORS) {
      catalogBatch.set(doc(db, 'doctors', doctor.id), {
        ...doctor,
        createdAt: catalogTs,
        updatedAt: catalogTs,
      });
    }

    for (const holiday of buildDemoHolidays()) {
      catalogBatch.set(doc(db, 'clinic_holidays', holiday.id), {
        ...holiday,
        createdAt: catalogTs,
      });
    }

    await catalogBatch.commit();

    // Stage 3: Create doctor breaks (require parent doctor documents to already exist)
    currentStagePath = 'doctor_breaks';
    const breaksBatch = writeBatch(db);
    const breaksTs = serverTimestamp();

    for (const brk of buildDemoBreaks()) {
      breaksBatch.set(doc(db, 'doctor_breaks', brk.id), {
        ...brk,
        createdAt: breaksTs,
      });
    }

    await breaksBatch.commit();

    // Stage 4: Seed sample demonstration appointments atomically with their slot_locks
    currentStagePath = 'appointments';
    const { dateStr: today } = getNowInTimezone(DEMO_CLINIC.timezone);
    const doctorMap = new Map(DEMO_DOCTORS.map((d) => [d.id, d]));
    const serviceMap = new Map(DEMO_SERVICES.map((s) => [s.id, s]));

    for (const seed of DEMO_APPOINTMENT_SEEDS) {
      const doctor = doctorMap.get(seed.doctorId);
      const service = serviceMap.get(seed.serviceId);
      if (!doctor || !service) continue;

      // Pick the next enabled working day >= today + daysFromToday
      let targetDate = addDaysToDateStr(today, seed.daysFromToday);
      for (let i = 0; i < 7; i += 1) {
        const dayKey = getDayOfWeekKey(targetDate);
        if (doctor.weeklySchedule[dayKey]?.enabled) break;
        targetDate = addDaysToDateStr(targetDate, 1);
      }

      const aptBatch = writeBatch(db);
      const aptId = generateId('apt');
      const { lockIds, lockEntries } = buildSlotLockIds(
        DEMO_CLINIC_ID,
        doctor.id,
        targetDate,
        seed.startTime,
        service.durationMinutes,
        service.bufferMinutes
      );

      const startParts = seed.startTime.split(':').map(Number);
      const startTotal = startParts[0] * 60 + startParts[1];
      const endTotal = startTotal + service.durationMinutes;
      const bufTotal = endTotal + service.bufferMinutes;
      const fmt = (m: number) =>
        `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

      for (const entry of lockEntries) {
        aptBatch.set(doc(db, 'slot_locks', entry.id), {
          clinicId: DEMO_CLINIC_ID,
          doctorId: doctor.id,
          date: targetDate,
          slotTime: entry.slotTime,
          slotCode: entry.slotCode,
          appointmentId: aptId,
          createdAt: serverTimestamp(),
        });
      }

      aptBatch.set(doc(db, 'appointments', aptId), {
        id: aptId,
        bookingReference: generateBookingReference(),
        clinicId: DEMO_CLINIC_ID,
        doctorId: doctor.id,
        serviceId: service.id,
        doctorName: doctor.name,
        serviceName: service.name,
        durationMinutes: service.durationMinutes,
        bufferMinutes: service.bufferMinutes,
        priceInr: service.priceInr,
        patientName: seed.patientName,
        patientPhone: seed.patientPhone,
        patientEmail: seed.patientEmail,
        appointmentDate: targetDate,
        startTime: seed.startTime,
        startCode: seed.startTime.replace(':', ''),
        endTime: fmt(endTotal),
        bufferEndTime: fmt(bufTotal),
        lockIds,
        status: seed.status,
        notes: seed.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await aptBatch.commit();
    }

    return { seeded: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, currentStagePath);
  }
}

export function subscribeStaffAppointments(
  clinicId: string,
  onAppointments: (appointments: Appointment[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'appointments'), where('clinicId', '==', clinicId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => docToAppointment(d.data()))
        .sort((a, b) => {
          const cmpDate = b.appointmentDate.localeCompare(a.appointmentDate);
          if (cmpDate !== 0) return cmpDate;
          return a.startTime.localeCompare(b.startTime);
        });
      onAppointments(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeContactInquiries(
  clinicId: string,
  onInquiries: (inquiries: ContactInquiry[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'contact_inquiries'), where('clinicId', '==', clinicId));
  return onSnapshot(
    q,
    (snap) => {
      const list: ContactInquiry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id),
          clinicId: String(data.clinicId),
          name: String(data.name),
          phone: String(data.phone),
          email: String(data.email ?? ''),
          message: String(data.message),
          createdAt: tsToIso(data.createdAt),
        };
      });
      onInquiries(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function updateAppointmentStatus(
  appointment: Appointment,
  nextStatus: 'confirmed' | 'completed' | 'cancelled'
): Promise<void> {
  const aptRef = doc(db, 'appointments', appointment.id);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(aptRef);
      if (!snap.exists()) {
        throw new Error('Appointment not found.');
      }
      const current = docToAppointment(snap.data());

      // Release existing slot_locks atomically when cancelling
      if (nextStatus === 'cancelled') {
        const lockSnaps = await Promise.all(
          current.lockIds.map((lockId) => tx.get(doc(db, 'slot_locks', lockId)))
        );
        for (const lockSnap of lockSnaps) {
          if (lockSnap.exists()) {
            tx.delete(lockSnap.ref);
          }
        }
      }

      tx.update(aptRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${appointment.id}`);
  }
}

export async function rescheduleAppointmentAtomic(params: {
  appointment: Appointment;
  newDoctorId: string;
  newDate: string;
  newStartTime: string;
  breaks: DoctorBreak[];
  holidays: ClinicHoliday[];
}): Promise<void> {
  const { appointment, newDoctorId, newDate, newStartTime, breaks, holidays } = params;
  const aptRef = doc(db, 'appointments', appointment.id);

  try {
    await runTransaction(db, async (tx) => {
      const aptSnap = await tx.get(aptRef);
      if (!aptSnap.exists()) throw new Error('Appointment not found.');
      const current = docToAppointment(aptSnap.data());
      if (current.status === 'cancelled' || current.status === 'completed') {
        throw new Error('Cancelled or completed appointments cannot be rescheduled.');
      }

      const clinicSnap = await tx.get(doc(db, 'clinics', current.clinicId));
      const doctorSnap = await tx.get(doc(db, 'doctors', newDoctorId));
      const serviceSnap = await tx.get(doc(db, 'services', current.serviceId));

      if (!clinicSnap.exists() || !doctorSnap.exists() || !serviceSnap.exists()) {
        throw new Error('Clinic, doctor, or service record no longer exists.');
      }

      const clinic = docToClinic(clinicSnap.data());
      const doctor = docToDoctor(doctorSnap.data());
      const service = docToService(serviceSnap.data());

      const slotCheck = validateSlotRequest({
        clinic,
        doctor,
        service,
        date: newDate,
        breaks,
        holidays,
        slotLocks: [],
        requestedStartTime: newStartTime,
      });

      if (!slotCheck.ok) {
        throw new Error(slotCheck.error);
      }

      const { lockIds: newLockIds, lockEntries } = buildSlotLockIds(
        clinic.id,
        doctor.id,
        newDate,
        slotCheck.slot.startTime,
        current.durationMinutes,
        current.bufferMinutes
      );

      const oldLockSet = new Set(current.lockIds);
      const newLockSet = new Set(newLockIds);

      // Verify no OTHER appointment holds any target lock
      for (const entry of lockEntries) {
        if (oldLockSet.has(entry.id)) continue;
        const lockSnap = await tx.get(doc(db, 'slot_locks', entry.id));
        if (lockSnap.exists()) {
          throw new Error(
            'The selected reschedule slot overlaps another active appointment. Please choose a different time.'
          );
        }
      }

      // Delete old locks no longer needed
      for (const oldId of current.lockIds) {
        if (!newLockSet.has(oldId)) {
          tx.delete(doc(db, 'slot_locks', oldId));
        }
      }

      // Create new locks not already owned by this appointment
      const nowTs = serverTimestamp();
      for (const entry of lockEntries) {
        if (!oldLockSet.has(entry.id)) {
          tx.set(doc(db, 'slot_locks', entry.id), {
            clinicId: clinic.id,
            doctorId: doctor.id,
            date: newDate,
            slotTime: entry.slotTime,
            slotCode: entry.slotCode,
            appointmentId: current.id,
            createdAt: nowTs,
          });
        }
      }

      tx.update(aptRef, {
        doctorId: doctor.id,
        doctorName: doctor.name,
        appointmentDate: newDate,
        startTime: slotCheck.slot.startTime,
        startCode: slotCheck.slot.startCode,
        endTime: slotCheck.slot.endTime,
        bufferEndTime: slotCheck.slot.bufferEndTime,
        lockIds: newLockIds,
        status: current.status,
        updatedAt: nowTs,
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('overlaps') ||
        error.message.includes('cannot be rescheduled') ||
        error.message.includes('working hours') ||
        error.message.includes('Clinic closed') ||
        error.message.includes('past'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${appointment.id}`);
  }
}

export async function saveDoctor(
  clinicId: string,
  input: {
    id?: string;
    name: string;
    qualifications: string;
    specialty: string;
    description: string;
    imageUrl: string;
    serviceIds: string[];
    weeklySchedule: WeeklySchedule;
    isActive: boolean;
  }
): Promise<void> {
  const parsed = doctorFormSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid doctor fields.');
  }

  const doctorId = input.id || generateId('dr');
  const doctorRef = doc(db, 'doctors', doctorId);
  try {
    const existing = await getDoc(doctorRef);
    const nowTs = serverTimestamp();
    if (existing.exists()) {
      await setDoc(
        doctorRef,
        {
          ...existing.data(),
          name: parsed.data.name,
          qualifications: parsed.data.qualifications,
          specialty: parsed.data.specialty,
          description: parsed.data.description,
          imageUrl: parsed.data.imageUrl,
          serviceIds: parsed.data.serviceIds,
          weeklySchedule: input.weeklySchedule,
          isActive: parsed.data.isActive,
          updatedAt: nowTs,
        },
        { merge: true }
      );
    } else {
      await setDoc(doctorRef, {
        id: doctorId,
        clinicId,
        name: parsed.data.name,
        qualifications: parsed.data.qualifications,
        specialty: parsed.data.specialty,
        description: parsed.data.description,
        imageUrl: parsed.data.imageUrl,
        serviceIds: parsed.data.serviceIds,
        weeklySchedule: input.weeklySchedule,
        isActive: parsed.data.isActive,
        createdAt: nowTs,
        updatedAt: nowTs,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `doctors/${doctorId}`);
  }
}

export async function saveService(
  clinicId: string,
  input: {
    id?: string;
    name: string;
    description: string;
    durationMinutes: number;
    bufferMinutes: number;
    priceInr: number;
    isActive: boolean;
  }
): Promise<void> {
  const parsed = serviceFormSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid service fields.');
  }

  const serviceId = input.id || generateId('svc');
  const serviceRef = doc(db, 'services', serviceId);
  try {
    const existing = await getDoc(serviceRef);
    const nowTs = serverTimestamp();
    if (existing.exists()) {
      await setDoc(
        serviceRef,
        {
          ...existing.data(),
          name: parsed.data.name,
          description: parsed.data.description,
          durationMinutes: parsed.data.durationMinutes,
          bufferMinutes: parsed.data.bufferMinutes,
          priceInr: parsed.data.priceInr,
          isActive: parsed.data.isActive,
          updatedAt: nowTs,
        },
        { merge: true }
      );
    } else {
      await setDoc(serviceRef, {
        id: serviceId,
        clinicId,
        name: parsed.data.name,
        description: parsed.data.description,
        durationMinutes: parsed.data.durationMinutes,
        bufferMinutes: parsed.data.bufferMinutes,
        priceInr: parsed.data.priceInr,
        isActive: parsed.data.isActive,
        createdAt: nowTs,
        updatedAt: nowTs,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `services/${serviceId}`);
  }
}

export async function addDoctorBreak(
  clinicId: string,
  input: { doctorId: string; date: string; startTime: string; endTime: string; reason: string }
): Promise<void> {
  const parsed = breakFormSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid break details.');
  }
  const breakId = generateId('brk');
  try {
    await setDoc(doc(db, 'doctor_breaks', breakId), {
      id: breakId,
      clinicId,
      doctorId: parsed.data.doctorId,
      date: parsed.data.date,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      reason: parsed.data.reason,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `doctor_breaks/${breakId}`);
  }
}

export async function removeDoctorBreak(breakId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'doctor_breaks', breakId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `doctor_breaks/${breakId}`);
  }
}

export async function addClinicHoliday(
  clinicId: string,
  input: { date: string; reason: string }
): Promise<void> {
  const parsed = holidayFormSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid holiday details.');
  }
  const holidayId = generateId('hol');
  try {
    await setDoc(doc(db, 'clinic_holidays', holidayId), {
      id: holidayId,
      clinicId,
      date: parsed.data.date,
      reason: parsed.data.reason,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clinic_holidays/${holidayId}`);
  }
}

export async function removeClinicHoliday(holidayId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'clinic_holidays', holidayId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `clinic_holidays/${holidayId}`);
  }
}
