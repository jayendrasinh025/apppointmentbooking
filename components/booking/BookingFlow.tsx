'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { useClinic } from '@/components/providers/ClinicProvider';
import {
  addDaysToDateStr,
  calculateAvailableSlots,
  formatDisplayDate,
  formatInr,
  formatTime12h,
  getDayOfWeekKey,
  getNowInTimezone,
} from '@/lib/availability';
import { createAppointmentAtomic, subscribeSlotLocks } from '@/lib/clinic-service';
import type { Appointment, SlotLock } from '@/lib/types';
import { bookingFormSchema } from '@/lib/validation';

type StepNumber = 1 | 2 | 3 | 4 | 5;

const STEPS: Array<{ num: StepNumber; label: string }> = [
  { num: 1, label: 'Service' },
  { num: 2, label: 'Doctor' },
  { num: 3, label: 'Date & Time' },
  { num: 4, label: 'Your Details' },
  { num: 5, label: 'Review' },
];

export function BookingFlow() {
  const searchParams = useSearchParams();
  const { clinic, doctors, services, breaks, holidays, isDatabaseSeeded } = useClinic();

  const initialServiceId = searchParams.get('service') ?? '';
  const initialDoctorId = searchParams.get('doctor') ?? '';

  const [userStep, setUserStep] = useState<StepNumber | null>(null);
  const [userServiceId, setUserServiceId] = useState<string | null>(null);
  const [userDoctorId, setUserDoctorId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const { dateStr } = getNowInTimezone(clinic.timezone);
    return addDaysToDateStr(dateStr, 1);
  });
  const [selectedStartTime, setSelectedStartTime] = useState<string>('');

  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [notes, setNotes] = useState('');

  const [slotLocksState, setSlotLocksState] = useState<{
    key: string;
    locks: SlotLock[];
    error: string | null;
  }>({ key: '', locks: [], error: null });
  const [refreshTick, setRefreshTick] = useState(0);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<Appointment | null>(null);

  // Derive effective service & doctor from user choice or URL query params
  const selectedServiceId = useMemo(() => {
    if (userServiceId !== null) return userServiceId;
    if (initialServiceId && services.some((s) => s.id === initialServiceId)) {
      return initialServiceId;
    }
    if (initialDoctorId) {
      const doc = doctors.find((d) => d.id === initialDoctorId && d.isActive);
      if (doc && doc.serviceIds.length > 0) {
        const validSvc = services.find((s) => doc.serviceIds.includes(s.id));
        if (validSvc) return validSvc.id;
      }
    }
    return '';
  }, [userServiceId, initialServiceId, initialDoctorId, services, doctors]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? null,
    [services, selectedServiceId]
  );

  const eligibleDoctors = useMemo(() => {
    if (!selectedService) return doctors;
    return doctors.filter((d) => d.isActive && d.serviceIds.includes(selectedService.id));
  }, [doctors, selectedService]);

  const selectedDoctorId = useMemo(() => {
    if (userDoctorId !== null) return userDoctorId;
    if (initialDoctorId && eligibleDoctors.some((d) => d.id === initialDoctorId)) {
      return initialDoctorId;
    }
    return '';
  }, [userDoctorId, initialDoctorId, eligibleDoctors]);

  const selectedDoctor = useMemo(
    () => eligibleDoctors.find((d) => d.id === selectedDoctorId) ?? null,
    [eligibleDoctors, selectedDoctorId]
  );

  const step: StepNumber = useMemo(() => {
    if (userStep !== null) return userStep;
    if (selectedServiceId && selectedDoctorId) return 3;
    if (selectedServiceId) return 2;
    return 1;
  }, [userStep, selectedServiceId, selectedDoctorId]);

  const locksKey =
    selectedDoctor && selectedDate
      ? `${clinic.id}:${selectedDoctor.id}:${selectedDate}:${refreshTick}`
      : '';

  // Subscribe to real-time PII-free slot locks for selected (doctor, date)
  useEffect(() => {
    if (!selectedDoctor || !selectedDate || !locksKey) {
      return;
    }
    const activeKey = locksKey;

    const unsub = subscribeSlotLocks(
      clinic.id,
      selectedDoctor.id,
      selectedDate,
      (locks) => {
        setSlotLocksState({ key: activeKey, locks, error: null });
      },
      () => {
        setSlotLocksState({
          key: activeKey,
          locks: [],
          error: 'Real-time slot sync paused. Click Refresh to check current times.',
        });
      }
    );

    const safetyTimeout = setTimeout(() => {
      setSlotLocksState((prev) =>
        prev.key === activeKey ? prev : { key: activeKey, locks: [], error: null }
      );
    }, 2000);

    return () => {
      clearTimeout(safetyTimeout);
      unsub();
    };
  }, [clinic.id, selectedDoctor, selectedDate, locksKey]);

  const slotLocks = useMemo(
    () => (locksKey && slotLocksState.key === locksKey ? slotLocksState.locks : []),
    [locksKey, slotLocksState]
  );
  const slotsLoading = Boolean(locksKey) && slotLocksState.key !== locksKey;
  const slotsError = locksKey && slotLocksState.key === locksKey ? slotLocksState.error : null;

  // Compute live available slots from authoritative availability engine
  const availability = useMemo(() => {
    if (!selectedDoctor || !selectedService || !selectedDate) {
      return { slots: [], reason: 'Select a service, doctor, and date to view open times.' };
    }
    return calculateAvailableSlots({
      clinic,
      doctor: selectedDoctor,
      service: selectedService,
      date: selectedDate,
      breaks,
      holidays,
      slotLocks,
    });
  }, [clinic, selectedDoctor, selectedService, selectedDate, breaks, holidays, slotLocks]);

  // Build rolling 14-day quick calendar strip in clinic timezone
  const quickDates = useMemo(() => {
    const { dateStr: todayStr } = getNowInTimezone(clinic.timezone);
    const holidaySet = new Set(holidays.map((h) => h.date));
    return Array.from({ length: 14 }, (_, idx) => {
      const dateStr = addDaysToDateStr(todayStr, idx);
      const dayKey = getDayOfWeekKey(dateStr);
      const isHoliday = holidaySet.has(dateStr);
      const doctorOff = selectedDoctor ? !selectedDoctor.weeklySchedule[dayKey]?.enabled : false;
      const [y, m, d] = dateStr.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(
        dt
      );
      const dayNum = String(d);
      const monthShort = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(
        dt
      );
      return {
        dateStr,
        weekday,
        dayNum,
        monthShort,
        isHoliday,
        doctorOff,
        disabled: isHoliday || doctorOff,
      };
    });
  }, [clinic.timezone, holidays, selectedDoctor]);

  const selectedSlot = useMemo(
    () => availability.slots.find((s) => s.startTime === selectedStartTime) ?? null,
    [availability.slots, selectedStartTime]
  );

  // Real-time stale-slot indicator when another patient claims the currently selected slot
  const slotNotice =
    selectedStartTime && !slotsLoading && !selectedSlot
      ? 'Your previously selected time slot is no longer available. Please choose another open time.'
      : null;

  const topRef = useRef<HTMLDivElement>(null);

  function goToStep(nextStep: StepNumber) {
    setUserStep(nextStep);
    if (typeof window !== 'undefined') {
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleSelectService(serviceId: string) {
    setUserServiceId(serviceId);
    setSelectedStartTime('');
    // Keep doctor only if they offer this service
    const stillEligible = doctors.some(
      (d) => d.id === selectedDoctorId && d.isActive && d.serviceIds.includes(serviceId)
    );
    if (!stillEligible) {
      setUserDoctorId('');
    }
    goToStep(2);
  }

  function handleSelectDoctor(doctorId: string) {
    setUserDoctorId(doctorId);
    setSelectedStartTime('');
    goToStep(3);
  }

  function handleContinueToReview() {
    setFieldErrors({});
    setSubmitError(null);
    const parsed = bookingFormSchema.safeParse({
      clinicId: clinic.id,
      doctorId: selectedDoctorId,
      serviceId: selectedServiceId,
      appointmentDate: selectedDate,
      startTime: selectedStartTime,
      patientName,
      patientPhone,
      patientEmail,
      notes,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }
    if (!selectedSlot) {
      goToStep(3);
      return;
    }
    goToStep(5);
  }

  async function handleConfirmBooking() {
    if (submitting) return;
    if (!selectedSlot) {
      setUserStep(3);
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    try {
      const created = await createAppointmentAtomic(
        {
          clinicId: clinic.id,
          doctorId: selectedDoctorId,
          serviceId: selectedServiceId,
          appointmentDate: selectedDate,
          startTime: selectedStartTime,
          patientName,
          patientPhone,
          patientEmail,
          notes,
        },
        breaks,
        holidays
      );
      setConfirmation(created);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to complete your booking right now.';
      setSubmitError(message);
      // If slot conflict occurred, trigger fresh read
      if (message.includes('claimed') || message.includes('available')) {
        setSelectedStartTime('');
        setRefreshTick((t) => t + 1);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetBooking() {
    setConfirmation(null);
    setUserServiceId('');
    setUserDoctorId('');
    setSelectedStartTime('');
    setPatientName('');
    setPatientPhone('');
    setPatientEmail('');
    setNotes('');
    setFieldErrors({});
    setSubmitError(null);
    setUserStep(1);
  }

  // ---------------------------------------------------------------------------
  // Step 7: Appointment Confirmation Screen
  // ---------------------------------------------------------------------------
  if (confirmation) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-[#D8E1E7] p-8 sm:p-10">
        <div className="flex items-start gap-3.5 pb-6 border-b border-[#D8E1E7]">
          <CheckCircle2 className="w-6 h-6 text-[#15803D] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-medium tracking-wide text-[#15803D]">
              Appointment Request Saved
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#182631]">
              Booking Confirmed
            </h1>
            <p className="mt-2 text-sm text-[#4E6170]">
              Your consultation window has been reserved on the clinic calendar. Our reception desk
              will confirm arrival instructions via phone if needed.
            </p>
          </div>
        </div>

        <div className="py-6 border-b border-[#D8E1E7] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#526472]">Booking Reference</p>
            <p className="mt-0.5 font-mono text-xl font-semibold text-[#182631] tabular-nums">
              {confirmation.bookingReference}
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-[#B45309]">
            Status: Pending Front-Desk Confirmation
          </div>
        </div>

        <dl className="py-6 divide-y divide-[#EEF2F5] text-sm">
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[#526472]">Patient</dt>
            <dd className="font-medium text-[#182631] text-right">{confirmation.patientName}</dd>
          </div>
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[#526472]">Phone</dt>
            <dd className="font-mono text-xs tabular-nums text-[#182631] text-right">
              {confirmation.patientPhone}
            </dd>
          </div>
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[#526472]">Consultation</dt>
            <dd className="font-medium text-[#182631] text-right">{confirmation.serviceName}</dd>
          </div>
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[#526472]">Specialist</dt>
            <dd className="font-medium text-[#182631] text-right">{confirmation.doctorName}</dd>
          </div>
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[#526472]">Date &amp; Time</dt>
            <dd className="font-mono text-xs tabular-nums text-[#182631] text-right">
              {formatDisplayDate(confirmation.appointmentDate)} ·{' '}
              {formatTime12h(confirmation.startTime)} – {formatTime12h(confirmation.endTime)} IST
            </dd>
          </div>
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[#526472]">Consultation Fee</dt>
            <dd className="font-mono text-xs font-medium tabular-nums text-[#182631] text-right">
              {formatInr(confirmation.priceInr)} (payable at clinic)
            </dd>
          </div>
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[#526472]">Location</dt>
            <dd className="text-[#4E6170] text-right max-w-sm">{clinic.address}</dd>
          </div>
        </dl>

        <div className="pt-6 border-t border-[#D8E1E7] flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') window.print();
            }}
            className="inline-flex items-center gap-2 border border-[#CBD5DC] bg-white px-4 py-2.5 text-sm font-medium text-[#182631] hover:bg-[#F2F5F7] transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print Confirmation
          </button>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleResetBooking}
              className="text-sm font-medium text-[#1F6E73] hover:underline"
            >
              Book another visit
            </button>
            <Link
              href="/"
              className="inline-flex items-center bg-[#1F6E73] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#165458] transition-colors"
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={topRef} className="space-y-8 scroll-mt-24">
      {/* Honest banner if Firestore catalog hasn't been initialized by admin yet */}
      {!isDatabaseSeeded && (
        <div className="border border-[#D8E1E7] bg-[#EEF2F5] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-sm text-[#182631]">
            <Info className="w-4 h-4 text-[#1F6E73] shrink-0 mt-0.5" />
            <p>
              <strong>Clinic database initialization pending:</strong> You can explore the complete
              booking schedule below, and once an administrator signs in at the Staff Portal once,
              live bookings save directly to Firestore.
            </p>
          </div>
          <Link
            href="/admin"
            className="text-xs font-medium text-[#1F6E73] underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Open Staff Portal
          </Link>
        </div>
      )}

      {/* Clean horizontal step indicator */}
      <nav aria-label="Booking progress" className="border-b border-[#D8E1E7] pb-4 overflow-x-auto">
        <ol className="flex items-center gap-6 sm:gap-10 min-w-max">
          {STEPS.map((item) => {
            const isCurrent = step === item.num;
            const isComplete = step > item.num;
            const canJump =
              item.num === 1 ||
              (item.num === 2 && Boolean(selectedServiceId)) ||
              (item.num === 3 && Boolean(selectedServiceId && selectedDoctorId)) ||
              (item.num === 4 && Boolean(selectedServiceId && selectedDoctorId && selectedSlot));
            return (
              <li key={item.num}>
                <button
                  type="button"
                  disabled={!canJump}
                  onClick={() => canJump && setUserStep(item.num)}
                  className={`flex items-center gap-2.5 text-sm transition-colors whitespace-nowrap ${
                    isCurrent
                      ? 'text-[#182631] font-semibold'
                      : isComplete
                        ? 'text-[#1F6E73] font-medium hover:text-[#165458]'
                        : 'text-[#8293A1] cursor-not-allowed'
                  }`}
                >
                  <span
                    className={`w-6 h-6 inline-flex items-center justify-center font-mono text-xs tabular-nums border ${
                      isCurrent
                        ? 'border-[#1F6E73] bg-[#1F6E73] text-white'
                        : isComplete
                          ? 'border-[#1F6E73] text-[#1F6E73]'
                          : 'border-[#CBD5DC] text-[#8293A1]'
                    }`}
                  >
                    {isComplete ? <Check className="w-3.5 h-3.5" /> : item.num}
                  </span>
                  <span>{item.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Main Step Workspace */}
        <div className="lg:col-span-8 bg-white border border-[#D8E1E7] p-6 sm:p-9">
          {/* STEP 1: Select Service */}
          {step === 1 && (
            <div>
              <h2 className="font-display text-xl font-semibold text-[#182631]">
                1. Choose a Consultation Service
              </h2>
              <p className="mt-1 text-sm text-[#4E6170]">
                Each service includes clinical buffer time to guarantee unhurried appointments.
              </p>

              <div className="mt-6 divide-y divide-[#D8E1E7] border-t border-b border-[#D8E1E7]">
                {services.map((service) => {
                  const selected = selectedServiceId === service.id;
                  return (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => handleSelectService(service.id)}
                      className={`w-full text-left py-5 px-4 -mx-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        selected ? 'bg-[#1F6E73]/8' : 'hover:bg-[#F7F9FA]'
                      }`}
                    >
                      <div>
                        <p className="font-display text-base font-semibold text-[#182631]">
                          {service.name}
                        </p>
                        <p className="mt-1 text-sm text-[#4E6170] max-w-[54ch]">
                          {service.description}
                        </p>
                        <p className="mt-2 font-mono text-xs tabular-nums text-[#526472]">
                          {service.durationMinutes} min consult · {service.bufferMinutes} min buffer
                        </p>
                      </div>
                      <div className="sm:text-right shrink-0">
                        <p className="font-mono text-base font-medium tabular-nums text-[#182631]">
                          {formatInr(service.priceInr)}
                        </p>
                        <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#1F6E73]">
                          Select <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: Select Eligible Doctor */}
          {step === 2 && (
            <div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#182631]">
                    2. Choose Your Specialist
                  </h2>
                  <p className="mt-1 text-sm text-[#4E6170]">
                    Showing active doctors who perform{' '}
                    <span className="font-medium text-[#182631]">{selectedService?.name}</span>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUserStep(1)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4E6170] hover:text-[#182631]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Change service
                </button>
              </div>

              {eligibleDoctors.length === 0 ? (
                <div className="mt-6 border border-[#D8E1E7] bg-[#F7F9FA] p-6 text-sm text-[#4E6170]">
                  No active specialists currently offer this service. Please select another service.
                </div>
              ) : (
                <div className="mt-6 divide-y divide-[#D8E1E7] border-t border-b border-[#D8E1E7]">
                  {eligibleDoctors.map((doctor) => {
                    const selected = selectedDoctorId === doctor.id;
                    return (
                      <button
                        key={doctor.id}
                        type="button"
                        onClick={() => handleSelectDoctor(doctor.id)}
                        className={`w-full text-left py-5 px-4 -mx-4 transition-colors flex flex-col sm:flex-row items-start sm:items-center gap-5 ${
                          selected ? 'bg-[#1F6E73]/8' : 'hover:bg-[#F7F9FA]'
                        }`}
                      >
                        <div className="relative w-20 h-24 shrink-0 bg-[#DCE3E8] overflow-hidden">
                          <Image
                            src={doctor.imageUrl}
                            alt={doctor.name}
                            fill
                            sizes="80px"
                            className="object-cover object-top"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className="flex-1">
                          <p className="font-display text-base font-semibold text-[#182631]">
                            {doctor.name}
                          </p>
                          <p className="text-xs font-medium text-[#1F6E73] mt-0.5">
                            {doctor.specialty}
                          </p>
                          <p className="text-xs text-[#526472] mt-0.5">{doctor.qualifications}</p>
                          <p className="text-sm text-[#4E6170] mt-2 line-clamp-2">
                            {doctor.description}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F6E73] whitespace-nowrap shrink-0">
                          View times <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Select Date & Live Slot */}
          {step === 3 && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#182631]">
                    3. Pick Date &amp; Available Time
                  </h2>
                  <p className="mt-1 text-sm text-[#4E6170]">
                    Live availability for{' '}
                    <span className="font-medium text-[#182631]">{selectedDoctor?.name}</span> (
                    {clinic.timezone}).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUserStep(2)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4E6170] hover:text-[#182631]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Change doctor
                </button>
              </div>

              {/* Date Selection Strip + Custom Date Input */}
              <div className="mt-6">
                <div className="flex items-center justify-between gap-4 mb-3">
                  <label htmlFor="booking-date-input" className="text-xs font-medium text-[#182631]">
                    Select Date
                  </label>
                  <input
                    id="booking-date-input"
                    type="date"
                    min={getNowInTimezone(clinic.timezone).dateStr}
                    value={selectedDate}
                    onChange={(e) => {
                      setSelectedDate(e.target.value);
                      setSelectedStartTime('');
                    }}
                    className="border border-[#CBD5DC] px-3 py-1.5 font-mono text-xs tabular-nums text-[#182631] focus:border-[#1F6E73] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {quickDates.map((d) => {
                    const active = selectedDate === d.dateStr;
                    return (
                      <button
                        key={d.dateStr}
                        type="button"
                        onClick={() => {
                          setSelectedDate(d.dateStr);
                          setSelectedStartTime('');
                        }}
                        className={`border px-2 py-2.5 text-center transition-colors ${
                          active
                            ? 'border-[#1F6E73] bg-[#1F6E73] text-white'
                            : d.disabled
                              ? 'border-[#E6ECEF] bg-[#F5F7F9] text-[#95A4B0] hover:border-[#CBD5DC]'
                              : 'border-[#D8E1E7] bg-white text-[#182631] hover:border-[#1F6E73]'
                        }`}
                      >
                        <p className="text-[11px] opacity-80">{d.weekday}</p>
                        <p className="font-mono text-sm font-semibold tabular-nums mt-0.5">
                          {d.dayNum}
                        </p>
                        <p className="text-[10px] opacity-75">
                          {d.isHoliday ? 'Closed' : d.doctorOff ? 'Off' : d.monthShort}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Real-Time Slots Grid */}
              <div className="mt-8 pt-6 border-t border-[#D8E1E7]">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <p className="text-sm font-medium text-[#182631]">
                    Open slots on {formatDisplayDate(selectedDate)}
                  </p>
                  <button
                    type="button"
                    onClick={() => setRefreshTick((t) => t + 1)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F6E73] hover:text-[#165458]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Refresh
                  </button>
                </div>

                {slotNotice && (
                  <div
                    role="status"
                    className="mb-4 border border-[#D97706]/40 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]"
                  >
                    {slotNotice}
                  </div>
                )}

                {slotsError && (
                  <div
                    role="alert"
                    className="mb-4 border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#B91C1C]"
                  >
                    {slotsError}
                  </div>
                )}

                {slotsLoading ? (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="h-11 bg-[#EEF2F5] animate-pulse" />
                    ))}
                  </div>
                ) : availability.slots.length === 0 ? (
                  <div className="border border-[#D8E1E7] bg-[#F7F9FA] p-6 text-sm text-[#4E6170]">
                    {availability.reason ?? 'No available times for this date.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {availability.slots.map((slot) => {
                      const active = selectedStartTime === slot.startTime;
                      return (
                        <button
                          key={slot.startTime}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedStartTime(slot.startTime);
                          }}
                          className={`border px-3 py-2.5 font-mono text-xs tabular-nums flex items-center justify-center gap-1.5 ${
                            active
                              ? 'border-[#1F6E73] bg-[#1F6E73] text-white font-medium'
                              : 'border-[#CBD5DC] bg-white text-[#182631] hover:border-[#1F6E73]'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span>{slot.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-8 pt-6 border-t border-[#D8E1E7] flex justify-end">
                <button
                  type="button"
                  disabled={!selectedSlot}
                  onClick={() => goToStep(4)}
                  className="inline-flex items-center gap-2 bg-[#1F6E73] px-6 py-3 text-sm font-medium text-white hover:bg-[#165458] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  Continue to Patient Details
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Patient Details */}
          {step === 4 && (
            <div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#182631]">
                    4. Patient Contact Details
                  </h2>
                  <p className="mt-1 text-sm text-[#4E6170]">
                    No account needed. Only essential booking contact details are collected.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUserStep(3)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4E6170] hover:text-[#182631]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Change time
                </button>
              </div>

              {slotNotice && (
                <div
                  role="status"
                  className="mt-5 flex items-center justify-between gap-4 border border-[#D97706]/40 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]"
                >
                  <span>{slotNotice}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStartTime('');
                      setUserStep(3);
                    }}
                    className="font-medium underline shrink-0"
                  >
                    Pick another slot
                  </button>
                </div>
              )}

              <div className="mt-6 space-y-5">
                <div>
                  <label
                    htmlFor="patient-name"
                    className="block text-xs font-medium text-[#182631] mb-1.5"
                  >
                    Full Name *
                  </label>
                  <input
                    id="patient-name"
                    type="text"
                    required
                    maxLength={120}
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="e.g. Riya Deshmukh"
                    className="w-full border border-[#CBD5DC] bg-[#FBFDFF] px-3.5 py-2.5 text-sm text-[#182631] focus:border-[#1F6E73] focus:outline-none"
                  />
                  {fieldErrors.patientName && (
                    <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.patientName}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="patient-phone"
                      className="block text-xs font-medium text-[#182631] mb-1.5"
                    >
                      Phone Number *
                    </label>
                    <input
                      id="patient-phone"
                      type="tel"
                      required
                      maxLength={24}
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      placeholder="+91 98250 12345"
                      className="w-full border border-[#CBD5DC] bg-[#FBFDFF] px-3.5 py-2.5 text-sm text-[#182631] focus:border-[#1F6E73] focus:outline-none"
                    />
                    {fieldErrors.patientPhone && (
                      <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.patientPhone}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="patient-email"
                      className="block text-xs font-medium text-[#182631] mb-1.5"
                    >
                      Email Address (Optional)
                    </label>
                    <input
                      id="patient-email"
                      type="email"
                      maxLength={120}
                      value={patientEmail}
                      onChange={(e) => setPatientEmail(e.target.value)}
                      placeholder="riya@example.com"
                      className="w-full border border-[#CBD5DC] bg-[#FBFDFF] px-3.5 py-2.5 text-sm text-[#182631] focus:border-[#1F6E73] focus:outline-none"
                    />
                    {fieldErrors.patientEmail && (
                      <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.patientEmail}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="patient-notes"
                    className="block text-xs font-medium text-[#182631] mb-1.5"
                  >
                    Appointment Notes (Optional)
                  </label>
                  <textarea
                    id="patient-notes"
                    rows={3}
                    maxLength={500}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Brief visit reason (e.g., first consultation, follow-up review)"
                    className="w-full border border-[#CBD5DC] bg-[#FBFDFF] px-3.5 py-2.5 text-sm text-[#182631] focus:border-[#1F6E73] focus:outline-none"
                  />
                  {fieldErrors.notes && (
                    <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.notes}</p>
                  )}
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-[#D8E1E7] flex justify-end">
                <button
                  type="button"
                  onClick={handleContinueToReview}
                  className="inline-flex items-center gap-2 bg-[#1F6E73] px-6 py-3 text-sm font-medium text-white hover:bg-[#165458] transition-colors"
                >
                  Review Appointment
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: Review & Atomic Submission */}
          {step === 5 && selectedService && selectedDoctor && selectedSlot && (
            <div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#182631]">
                    5. Review &amp; Confirm Booking
                  </h2>
                  <p className="mt-1 text-sm text-[#4E6170]">
                    Verify your appointment details before locking the slot in our database.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setUserStep(4)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4E6170] hover:text-[#182631]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Edit details
                </button>
              </div>

              <dl className="mt-6 divide-y divide-[#EEF2F5] border-t border-b border-[#D8E1E7] text-sm">
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-[#526472]">Service</dt>
                  <dd className="font-medium text-[#182631] text-right">{selectedService.name}</dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-[#526472]">Doctor</dt>
                  <dd className="font-medium text-[#182631] text-right">{selectedDoctor.name}</dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-[#526472]">Date &amp; Time</dt>
                  <dd className="font-mono text-xs tabular-nums text-[#182631] text-right">
                    {formatDisplayDate(selectedDate)} · {selectedSlot.label} –{' '}
                    {formatTime12h(selectedSlot.endTime)} IST
                  </dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-[#526472]">Duration &amp; Fee</dt>
                  <dd className="font-mono text-xs tabular-nums text-[#182631] text-right">
                    {selectedService.durationMinutes} min · {formatInr(selectedService.priceInr)}
                  </dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-[#526472]">Patient</dt>
                  <dd className="text-[#182631] text-right">
                    {patientName} · <span className="font-mono text-xs">{patientPhone}</span>
                  </dd>
                </div>
                {patientEmail && (
                  <div className="py-3.5 flex justify-between gap-4">
                    <dt className="text-[#526472]">Email</dt>
                    <dd className="text-[#4E6170] text-right">{patientEmail}</dd>
                  </div>
                )}
                {notes && (
                  <div className="py-3.5 flex justify-between gap-4">
                    <dt className="text-[#526472]">Notes</dt>
                    <dd className="text-[#4E6170] text-right max-w-md">{notes}</dd>
                  </div>
                )}
              </dl>

              {submitError && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-[#526472] max-w-sm">
                  Price, duration, and slot availability are independently validated by the
                  database during booking.
                </p>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmBooking}
                  className="inline-flex items-center gap-2 bg-[#1F6E73] px-6 py-3 text-sm font-medium text-white hover:bg-[#165458] disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Reserving slot...' : 'Confirm Appointment'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Summary Rail */}
        <aside className="lg:col-span-4 border border-[#D8E1E7] bg-[#EEF2F5] p-6 space-y-5">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#9A6B43]">Booking Summary</p>
            <h3 className="mt-1 font-display text-lg font-semibold text-[#182631]">
              {clinic.name}
            </h3>
          </div>

          <dl className="divide-y divide-[#CFD9E0] border-t border-b border-[#CFD9E0] text-sm">
            <div className="py-3">
              <dt className="text-xs text-[#526472]">Service</dt>
              <dd className="mt-0.5 font-medium text-[#182631]">
                {selectedService ? selectedService.name : 'Not selected yet'}
              </dd>
              {selectedService && (
                <p className="mt-1 font-mono text-xs tabular-nums text-[#526472]">
                  {selectedService.durationMinutes} min + {selectedService.bufferMinutes} min buffer
                  · {formatInr(selectedService.priceInr)}
                </p>
              )}
            </div>

            <div className="py-3">
              <dt className="text-xs text-[#526472]">Specialist</dt>
              <dd className="mt-0.5 font-medium text-[#182631]">
                {selectedDoctor ? selectedDoctor.name : 'Not selected yet'}
              </dd>
              {selectedDoctor && (
                <p className="mt-0.5 text-xs text-[#526472]">{selectedDoctor.specialty}</p>
              )}
            </div>

            <div className="py-3">
              <dt className="text-xs text-[#526472]">Date &amp; Time</dt>
              <dd className="mt-0.5 font-mono text-xs tabular-nums text-[#182631]">
                {selectedSlot ? (
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#1F6E73]" />
                    {formatDisplayDate(selectedDate)} · {selectedSlot.label}
                  </span>
                ) : (
                  'Choose an open time slot'
                )}
              </dd>
            </div>
          </dl>

          <div className="text-xs text-[#526472] space-y-1.5">
            <p className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#9A6B43]" />
              <span>All times shown in {clinic.timezone}</span>
            </p>
            <p>Need assistance? Call {clinic.phone}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
