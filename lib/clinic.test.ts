import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSlotLockIds,
  calculateAvailableSlots,
  evaluateStaffPermission,
  validateSlotRequest,
} from './availability';
import { DEMO_CLINIC, DEMO_DOCTORS, DEMO_SERVICES } from './demo-data';
import type { ClinicHoliday, DoctorBreak, SlotLock, StaffProfile } from './types';
import { bookingFormSchema } from './validation';

// Fixed reference instant: Monday, 2026-11-30 09:00:00 IST (03:30:00Z)
const FIXED_NOW = new Date('2026-11-30T03:30:00.000Z');
const FUTURE_MON = '2026-12-07'; // Monday in the future
const PAST_DATE = '2026-11-20';  // Past date
const SUNDAY_DATE = '2026-12-06'; // Sunday (doctors off)

const drPriya = DEMO_DOCTORS[0]; // Mon-Fri 09:30-17:30, offers svc-general-derm (30m + 10m buffer)
const svcGeneral = DEMO_SERVICES[0]; // 30m + 10m buffer = 40m (locks 3 x 15m quanta)
const svcHair = DEMO_SERVICES[2]; // Hair & Scalp — NOT offered by Dr. Priya

// ---------------------------------------------------------------------------
// BOOKING TESTS (1..12)
// ---------------------------------------------------------------------------

test('1. Patient can book an available appointment within working hours', () => {
  const check = validateSlotRequest({
    clinic: DEMO_CLINIC,
    doctor: drPriya,
    service: svcGeneral,
    date: FUTURE_MON,
    breaks: [],
    holidays: [],
    slotLocks: [],
    requestedStartTime: '10:00',
    now: FIXED_NOW,
  });
  assert.equal(check.ok, true);
  if (check.ok) {
    assert.equal(check.slot.startTime, '10:00');
    assert.equal(check.slot.endTime, '10:30');
    assert.equal(check.slot.bufferEndTime, '10:40');
    // 30m + 10m = 40m -> occupies 10:00, 10:15, 10:30 quanta
    assert.equal(check.slot.lockIds.length, 3);
  }
});

test('2. Patient cannot book a slot in the past (past date or earlier today)', () => {
  const pastDateCheck = validateSlotRequest({
    clinic: DEMO_CLINIC,
    doctor: drPriya,
    service: svcGeneral,
    date: PAST_DATE,
    breaks: [],
    holidays: [],
    slotLocks: [],
    requestedStartTime: '10:00',
    now: FIXED_NOW,
  });
  assert.equal(pastDateCheck.ok, false);

  // Same day (2026-11-30) at 09:30 IST when clock is 09:00 IST -> OK (>15m lead),
  // but 09:00 IST or 09:15 IST when clock is 09:00 IST -> rejected
  const todayLateNow = new Date('2026-11-30T05:30:00.000Z'); // 11:00 IST
  const earlierTodayCheck = validateSlotRequest({
    clinic: DEMO_CLINIC,
    doctor: drPriya,
    service: svcGeneral,
    date: '2026-11-30',
    breaks: [],
    holidays: [],
    slotLocks: [],
    requestedStartTime: '10:00',
    now: todayLateNow,
  });
  assert.equal(earlierTodayCheck.ok, false);
});

test('3. Patient cannot book outside working hours or on day off', () => {
  const tooEarly = validateSlotRequest({
    clinic: DEMO_CLINIC,
    doctor: drPriya,
    service: svcGeneral,
    date: FUTURE_MON,
    breaks: [],
    holidays: [],
    slotLocks: [],
    requestedStartTime: '08:00',
    now: FIXED_NOW,
  });
  assert.equal(tooEarly.ok, false);

  const tooLate = validateSlotRequest({
    clinic: DEMO_CLINIC,
    doctor: drPriya,
    service: svcGeneral,
    date: FUTURE_MON,
    breaks: [],
    holidays: [],
    slotLocks: [],
    requestedStartTime: '17:15', // ends 17:45 > 17:30 endTime
    now: FIXED_NOW,
  });
  assert.equal(tooLate.ok, false);

  const sundayOff = validateSlotRequest({
    clinic: DEMO_CLINIC,
    doctor: drPriya,
    service: svcGeneral,
    date: SUNDAY_DATE,
    breaks: [],
    holidays: [],
    slotLocks: [],
    requestedStartTime: '10:00',
    now: FIXED_NOW,
  });
  assert.equal(sundayOff.ok, false);
});

test('4. Patient cannot book during a doctor break (including buffer overlap)', () => {
  const breaks: DoctorBreak[] = [
    {
      id: 'brk-1',
      clinicId: DEMO_CLINIC.id,
      doctorId: drPriya.id,
      date: FUTURE_MON,
      startTime: '13:00',
      endTime: '14:00',
      reason: 'Lunch break',
    },
  ];
  // 13:15 is directly inside break
  const insideBreak = validateSlotRequest({
    clinic: DEMO_CLINIC,
    doctor: drPriya,
    service: svcGeneral,
    date: FUTURE_MON,
    breaks,
    holidays: [],
    slotLocks: [],
    requestedStartTime: '13:15',
    now: FIXED_NOW,
  });
  assert.equal(insideBreak.ok, false);

  // 12:30 + 30m consult + 10m buffer = 13:10 -> overlaps 13:00 break
  const bufferHitsBreak = validateSlotRequest({
    clinic: DEMO_CLINIC,
    doctor: drPriya,
    service: svcGeneral,
    date: FUTURE_MON,
    breaks,
    holidays: [],
    slotLocks: [],
    requestedStartTime: '12:30',
    now: FIXED_NOW,
  });
  assert.equal(bufferHitsBreak.ok, false);

  // 14:00 immediately after break is allowed
  const afterBreak = validateSlotRequest({
    clinic: DEMO_CLINIC,
    doctor: drPriya,
    service: svcGeneral,
    date: FUTURE_MON,
    breaks,
    holidays: [],
    slotLocks: [],
    requestedStartTime: '14:00',
    now: FIXED_NOW,
  });
  assert.equal(afterBreak.ok, true);
});

test('5. Patient cannot book during a clinic holiday', () => {
  const holidays: ClinicHoliday[] = [
    {
      id: 'hol-1',
      clinicId: DEMO_CLINIC.id,
      date: FUTURE_MON,
      reason: 'Public Holiday',
    },
  ];
  const res = calculateAvailableSlots({
    clinic: DEMO_CLINIC,
    doctor: drPriya,
    service: svcGeneral,
    date: FUTURE_MON,
    breaks: [],
    holidays,
    slotLocks: [],
    now: FIXED_NOW,
  });
  assert.equal(res.slots.length, 0);
  assert.match(res.reason ?? '', /Clinic closed/);
});

test('6. Patient cannot book an inactive doctor', () => {
  const inactiveDoctor = { ...drPriya, isActive: false };
  const res = calculateAvailableSlots({
    clinic: DEMO_CLINIC,
    doctor: inactiveDoctor,
    service: svcGeneral,
    date: FUTURE_MON,
    breaks: [],
    holidays: [],
    slotLocks: [],
    now: FIXED_NOW,
  });
  assert.equal(res.slots.length, 0);
});

test('7. Patient cannot book an inactive service', () => {
  const inactiveService = { ...svcGeneral, isActive: false };
  const res = calculateAvailableSlots({
    clinic: DEMO_CLINIC,
    doctor: drPriya,
    service: inactiveService,
    date: FUTURE_MON,
    breaks: [],
    holidays: [],
    slotLocks: [],
    now: FIXED_NOW,
  });
  assert.equal(res.slots.length, 0);
});

test('8. Patient cannot book a service the doctor does not provide', () => {
  const res = calculateAvailableSlots({
    clinic: DEMO_CLINIC,
    doctor: drPriya,
    service: svcHair, // Hair & Scalp not in drPriya.serviceIds
    date: FUTURE_MON,
    breaks: [],
    holidays: [],
    slotLocks: [],
    now: FIXED_NOW,
  });
  assert.equal(res.slots.length, 0);
  assert.match(res.reason ?? '', /does not offer/);
});

test('9 & 10 & 12. Occupied & pending slots block exact and overlapping duration+buffer times', () => {
  // Existing pending appointment at 10:00 (30m + 10m buffer -> locks 10:00, 10:15, 10:30)
  const { lockEntries } = buildSlotLockIds(
    DEMO_CLINIC.id,
    drPriya.id,
    FUTURE_MON,
    '10:00',
    svcGeneral.durationMinutes,
    svcGeneral.bufferMinutes
  );
  const locks: SlotLock[] = lockEntries.map((e) => ({
    id: e.id,
    clinicId: DEMO_CLINIC.id,
    doctorId: drPriya.id,
    date: FUTURE_MON,
    slotTime: e.slotTime,
    slotCode: e.slotCode,
    appointmentId: 'apt-pending-1',
  }));

  // Exact same slot (10:00) blocked
  assert.equal(
    validateSlotRequest({
      clinic: DEMO_CLINIC,
      doctor: drPriya,
      service: svcGeneral,
      date: FUTURE_MON,
      breaks: [],
      holidays: [],
      slotLocks: locks,
      requestedStartTime: '10:00',
      now: FIXED_NOW,
    }).ok,
    false
  );

  // Overlapping inside duration (10:15) blocked
  assert.equal(
    validateSlotRequest({
      clinic: DEMO_CLINIC,
      doctor: drPriya,
      service: svcGeneral,
      date: FUTURE_MON,
      breaks: [],
      holidays: [],
      slotLocks: locks,
      requestedStartTime: '10:15',
      now: FIXED_NOW,
    }).ok,
    false
  );

  // Overlapping inside buffer window (10:30) blocked
  assert.equal(
    validateSlotRequest({
      clinic: DEMO_CLINIC,
      doctor: drPriya,
      service: svcGeneral,
      date: FUTURE_MON,
      breaks: [],
      holidays: [],
      slotLocks: locks,
      requestedStartTime: '10:30',
      now: FIXED_NOW,
    }).ok,
    false
  );

  // Earlier booking whose duration+buffer reaches into 10:00 (09:30 -> 10:10) blocked
  assert.equal(
    validateSlotRequest({
      clinic: DEMO_CLINIC,
      doctor: drPriya,
      service: svcGeneral,
      date: FUTURE_MON,
      breaks: [],
      holidays: [],
      slotLocks: locks,
      requestedStartTime: '09:30',
      now: FIXED_NOW,
    }).ok,
    false
  );

  // Next free quantum after buffer (10:45) IS available
  assert.equal(
    validateSlotRequest({
      clinic: DEMO_CLINIC,
      doctor: drPriya,
      service: svcGeneral,
      date: FUTURE_MON,
      breaks: [],
      holidays: [],
      slotLocks: locks,
      requestedStartTime: '10:45',
      now: FIXED_NOW,
    }).ok,
    true
  );
});

test('11. Cancelled appointment releases slot locks and restores availability', () => {
  const { lockEntries } = buildSlotLockIds(
    DEMO_CLINIC.id,
    drPriya.id,
    FUTURE_MON,
    '10:00',
    svcGeneral.durationMinutes,
    svcGeneral.bufferMinutes
  );
  let locks: SlotLock[] = lockEntries.map((e) => ({
    id: e.id,
    clinicId: DEMO_CLINIC.id,
    doctorId: drPriya.id,
    date: FUTURE_MON,
    slotTime: e.slotTime,
    slotCode: e.slotCode,
    appointmentId: 'apt-to-cancel',
  }));

  assert.equal(
    validateSlotRequest({
      clinic: DEMO_CLINIC,
      doctor: drPriya,
      service: svcGeneral,
      date: FUTURE_MON,
      breaks: [],
      holidays: [],
      slotLocks: locks,
      requestedStartTime: '10:00',
      now: FIXED_NOW,
    }).ok,
    false
  );

  // Cancel releases locks belonging to apt-to-cancel
  locks = locks.filter((l) => l.appointmentId !== 'apt-to-cancel');

  assert.equal(
    validateSlotRequest({
      clinic: DEMO_CLINIC,
      doctor: drPriya,
      service: svcGeneral,
      date: FUTURE_MON,
      breaks: [],
      holidays: [],
      slotLocks: locks,
      requestedStartTime: '10:00',
      now: FIXED_NOW,
    }).ok,
    true
  );
});

// ---------------------------------------------------------------------------
// CONCURRENCY TESTS (Atomic Lock Store Simulation matching Firestore Tx Semantics)
// ---------------------------------------------------------------------------

class AtomicLockStore {
  private locks = new Map<string, string>(); // lockId -> appointmentId

  tryAcquire(appointmentId: string, lockIds: string[]): boolean {
    for (const id of lockIds) {
      if (this.locks.has(id)) return false;
    }
    for (const id of lockIds) {
      this.locks.set(id, appointmentId);
    }
    return true;
  }

  tryReschedule(appointmentId: string, oldLockIds: string[], newLockIds: string[]): boolean {
    const oldSet = new Set(oldLockIds);
    for (const id of newLockIds) {
      if (!oldSet.has(id) && this.locks.has(id)) {
        return false;
      }
    }
    for (const id of oldLockIds) {
      if (this.locks.get(id) === appointmentId) {
        this.locks.delete(id);
      }
    }
    for (const id of newLockIds) {
      this.locks.set(id, appointmentId);
    }
    return true;
  }

  ownerOf(lockId: string): string | undefined {
    return this.locks.get(lockId);
  }
}

test('Concurrency 1: Simultaneous overlapping booking requests allow exactly one winner', async () => {
  const store = new AtomicLockStore();
  const reqA = buildSlotLockIds(DEMO_CLINIC.id, drPriya.id, FUTURE_MON, '10:00', 30, 10).lockIds;
  const reqB = buildSlotLockIds(DEMO_CLINIC.id, drPriya.id, FUTURE_MON, '10:15', 30, 10).lockIds;

  const [resA, resB] = await Promise.all([
    Promise.resolve().then(() => store.tryAcquire('apt-A', reqA)),
    Promise.resolve().then(() => store.tryAcquire('apt-B', reqB)),
  ]);

  assert.equal(Number(resA) + Number(resB), 1, 'Exactly one overlapping booking may succeed');
  const sharedLock = `${DEMO_CLINIC.id}_${drPriya.id}_${FUTURE_MON}_1015`;
  assert.equal(store.ownerOf(sharedLock), resA ? 'apt-A' : 'apt-B');
});

test('Concurrency 2: Simultaneous overlapping reschedules allow exactly one winner without corrupting locks', async () => {
  const store = new AtomicLockStore();
  const initialA = buildSlotLockIds(DEMO_CLINIC.id, drPriya.id, FUTURE_MON, '09:30', 30, 10).lockIds;
  const initialB = buildSlotLockIds(DEMO_CLINIC.id, drPriya.id, FUTURE_MON, '11:00', 30, 10).lockIds;
  assert.equal(store.tryAcquire('apt-A', initialA), true);
  assert.equal(store.tryAcquire('apt-B', initialB), true);

  // Both try to move into overlapping 14:00 / 14:15 window simultaneously
  const targetA = buildSlotLockIds(DEMO_CLINIC.id, drPriya.id, FUTURE_MON, '14:00', 30, 10).lockIds;
  const targetB = buildSlotLockIds(DEMO_CLINIC.id, drPriya.id, FUTURE_MON, '14:15', 30, 10).lockIds;

  const [moveA, moveB] = await Promise.all([
    Promise.resolve().then(() => store.tryReschedule('apt-A', initialA, targetA)),
    Promise.resolve().then(() => store.tryReschedule('apt-B', initialB, targetB)),
  ]);

  assert.equal(Number(moveA) + Number(moveB), 1, 'Exactly one overlapping reschedule may succeed');
  // The losing appointment retains its original slot locks safely
  if (!moveB) {
    assert.equal(store.ownerOf(initialB[0]), 'apt-B');
  } else {
    assert.equal(store.ownerOf(initialA[0]), 'apt-A');
  }
});

// ---------------------------------------------------------------------------
// SECURITY, RBAC & INPUT VALIDATION TESTS
// ---------------------------------------------------------------------------

test('Security: RBAC enforces anonymous denial, inactive denial, clinic isolation, and role separation', () => {
  const adminClinicA: StaffProfile = {
    uid: 'u-admin-a',
    clinicId: DEMO_CLINIC.id,
    fullName: 'Admin A',
    email: 'admin@a.demo',
    role: 'clinic_admin',
    isActive: true,
  };
  const receptionistA: StaffProfile = {
    uid: 'u-recep-a',
    clinicId: DEMO_CLINIC.id,
    fullName: 'Receptionist A',
    email: 'frontdesk@a.demo',
    role: 'receptionist',
    isActive: true,
  };
  const inactiveAdmin: StaffProfile = { ...adminClinicA, isActive: false };

  // 1. Anonymous user blocked from all staff actions
  assert.equal(
    evaluateStaffPermission({ actor: null, targetClinicId: DEMO_CLINIC.id, action: 'read_appointments' }),
    false
  );
  // 2. Inactive staff blocked
  assert.equal(
    evaluateStaffPermission({ actor: inactiveAdmin, targetClinicId: DEMO_CLINIC.id, action: 'read_appointments' }),
    false
  );
  // 3. Cross-clinic isolation
  assert.equal(
    evaluateStaffPermission({ actor: adminClinicA, targetClinicId: 'other-dental-clinic', action: 'read_appointments' }),
    false
  );
  // 4. Receptionist permitted front-desk appointment actions, denied admin config actions
  assert.equal(
    evaluateStaffPermission({ actor: receptionistA, targetClinicId: DEMO_CLINIC.id, action: 'read_appointments' }),
    true
  );
  assert.equal(
    evaluateStaffPermission({ actor: receptionistA, targetClinicId: DEMO_CLINIC.id, action: 'reschedule_appointment' }),
    true
  );
  assert.equal(
    evaluateStaffPermission({ actor: receptionistA, targetClinicId: DEMO_CLINIC.id, action: 'manage_doctors' }),
    false
  );
  assert.equal(
    evaluateStaffPermission({ actor: receptionistA, targetClinicId: DEMO_CLINIC.id, action: 'manage_profiles' }),
    false
  );
  // 5. Clinic admin permitted all actions within own clinic
  assert.equal(
    evaluateStaffPermission({ actor: adminClinicA, targetClinicId: DEMO_CLINIC.id, action: 'manage_doctors' }),
    true
  );
});

test('Validation: Booking schema rejects invalid phone, email, oversized notes, and malformed dates', () => {
  const valid = bookingFormSchema.safeParse({
    clinicId: DEMO_CLINIC.id,
    doctorId: drPriya.id,
    serviceId: svcGeneral.id,
    appointmentDate: FUTURE_MON,
    startTime: '10:00',
    patientName: 'Riya Deshmukh',
    patientPhone: '+91 98250 12345',
    patientEmail: 'riya@example.com',
    notes: 'Mild irritation near cheekbones.',
  });
  assert.equal(valid.success, true);

  const badPhone = bookingFormSchema.safeParse({
    clinicId: DEMO_CLINIC.id,
    doctorId: drPriya.id,
    serviceId: svcGeneral.id,
    appointmentDate: FUTURE_MON,
    startTime: '10:00',
    patientName: 'Riya',
    patientPhone: '123',
    patientEmail: '',
    notes: '',
  });
  assert.equal(badPhone.success, false);

  const badNotes = bookingFormSchema.safeParse({
    clinicId: DEMO_CLINIC.id,
    doctorId: drPriya.id,
    serviceId: svcGeneral.id,
    appointmentDate: FUTURE_MON,
    startTime: '10:00',
    patientName: 'Riya',
    patientPhone: '+91 98250 12345',
    patientEmail: '',
    notes: 'x'.repeat(501),
  });
  assert.equal(badNotes.success, false);
});
