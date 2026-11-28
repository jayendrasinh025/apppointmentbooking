'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Eye,
  Search,
  X,
} from 'lucide-react';
import { useClinic } from '@/components/providers/ClinicProvider';
import {
  calculateAvailableSlots,
  formatDisplayDate,
  formatInr,
  formatTime12h,
  getNowInTimezone,
} from '@/lib/availability';
import {
  rescheduleAppointmentAtomic,
  subscribeSlotLocks,
  updateAppointmentStatus,
} from '@/lib/clinic-service';
import type { Appointment, AppointmentStatus, SlotLock } from '@/lib/types';

const PAGE_SIZE = 10;

const STATUS_META: Record<AppointmentStatus, { label: string; colorClass: string }> = {
  pending: { label: 'Pending', colorClass: 'text-[#B45309]' },
  confirmed: { label: 'Confirmed', colorClass: 'text-[#15803D]' },
  completed: { label: 'Completed', colorClass: 'text-[#334155]' },
  cancelled: { label: 'Cancelled', colorClass: 'text-[#B91C1C]' },
};

export function AppointmentsPanel({ appointments }: { appointments: Appointment[] }) {
  const { clinic, allDoctors, allServices, breaks, holidays } = useClinic();

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [page, setPage] = useState(1);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [viewingApt, setViewingApt] = useState<Appointment | null>(null);
  const [reschedulingApt, setReschedulingApt] = useState<Appointment | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (doctorFilter !== 'all' && a.doctorId !== doctorFilter) return false;
      if (dateFilter && a.appointmentDate !== dateFilter) return false;
      if (q) {
        const hay =
          `${a.patientName} ${a.patientPhone} ${a.bookingReference} ${a.doctorName} ${a.serviceName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [appointments, search, dateFilter, doctorFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  async function handleStatusAction(
    apt: Appointment,
    nextStatus: 'confirmed' | 'completed' | 'cancelled'
  ) {
    setActionError(null);
    setBusyId(apt.id);
    try {
      await updateAppointmentStatus(apt, nextStatus);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update appointment status.'
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="bg-white border border-[#D8E1E7] p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#8293A1] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search appointments"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search patient, phone, or reference (e.g. ARG-...)"
              className="w-full border border-[#CBD5DC] pl-9 pr-3 py-2 text-sm text-[#182631] focus:border-[#1F6E73] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by doctor"
            value={doctorFilter}
            onChange={(e) => {
              setDoctorFilter(e.target.value);
              setPage(1);
            }}
            className="border border-[#CBD5DC] bg-white px-3 py-2 text-sm text-[#182631] focus:border-[#1F6E73] focus:outline-none"
          >
            <option value="all">All doctors</option>
            {allDoctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <input
              type="date"
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="flex-1 border border-[#CBD5DC] px-3 py-2 font-mono text-xs tabular-nums text-[#182631] focus:border-[#1F6E73] focus:outline-none"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                aria-label="Clear date filter"
                className="border border-[#CBD5DC] px-2.5 text-xs text-[#4E6170] hover:bg-[#F2F5F7]"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Status segmented controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EEF2F5]">
          <div className="flex flex-wrap items-center gap-1 bg-[#F2F5F7] p-1">
            {(['all', 'pending', 'confirmed', 'completed', 'cancelled'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setStatusFilter(status);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-[#182631] shadow-xs'
                    : 'text-[#526472] hover:text-[#182631]'
                }`}
              >
                {status === 'all' ? 'All' : STATUS_META[status].label}
              </button>
            ))}
          </div>
          <p className="font-mono text-xs tabular-nums text-[#526472]">
            Showing {filtered.length} appointment{filtered.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* High-density clinical data table */}
      <div className="bg-white border border-[#D8E1E7] overflow-x-auto">
        {paged.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#526472]">
            No appointments match your current filter criteria.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[840px]">
            <thead>
              <tr className="border-b border-[#D8E1E7] bg-[#F7F9FA] text-xs font-medium text-[#526472]">
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Doctor</th>
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4">Date &amp; Time</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F5] text-sm">
              {paged.map((apt) => {
                const isBusy = busyId === apt.id;
                const meta = STATUS_META[apt.status];
                return (
                  <tr key={apt.id} className="hover:bg-[#FBFDFF] transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#182631]">{apt.patientName}</p>
                      <p className="font-mono text-[11px] tabular-nums text-[#8293A1]">
                        {apt.bookingReference}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#4E6170]">
                      {apt.patientPhone}
                    </td>
                    <td className="py-3.5 px-4 text-[#182631]">{apt.doctorName}</td>
                    <td className="py-3.5 px-4">
                      <p className="text-[#182631]">{apt.serviceName}</p>
                      <p className="font-mono text-[11px] tabular-nums text-[#8293A1]">
                        {apt.durationMinutes}m · {formatInr(apt.priceInr)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#182631]">
                      <p>{apt.appointmentDate}</p>
                      <p className="text-[#526472]">
                        {formatTime12h(apt.startTime)} – {formatTime12h(apt.endTime)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`text-xs font-medium ${meta.colorClass}`}>{meta.label}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingApt(apt)}
                          aria-label={`View appointment ${apt.bookingReference}`}
                          className="p-1.5 border border-[#D8E1E7] text-[#4E6170] hover:text-[#182631] hover:bg-[#F2F5F7]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {apt.status === 'pending' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusAction(apt, 'confirmed')}
                            className="inline-flex items-center gap-1 border border-[#15803D]/30 px-2.5 py-1 text-xs font-medium text-[#15803D] hover:bg-[#F0FDF4] disabled:opacity-50 whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Confirm
                          </button>
                        )}

                        {apt.status === 'confirmed' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusAction(apt, 'completed')}
                            className="inline-flex items-center gap-1 border border-[#334155]/30 px-2.5 py-1 text-xs font-medium text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-50 whitespace-nowrap"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            Complete
                          </button>
                        )}

                        {(apt.status === 'pending' || apt.status === 'confirmed') && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setReschedulingApt(apt)}
                              className="inline-flex items-center gap-1 border border-[#1F6E73]/30 px-2.5 py-1 text-xs font-medium text-[#1F6E73] hover:bg-[#1F6E73]/10 disabled:opacity-50 whitespace-nowrap"
                            >
                              <CalendarClock className="w-3.5 h-3.5" />
                              Reschedule
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleStatusAction(apt, 'cancelled')}
                              className="inline-flex items-center gap-1 border border-[#B91C1C]/30 px-2.5 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50 whitespace-nowrap"
                            >
                              <X className="w-3.5 h-3.5" />
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="border-t border-[#D8E1E7] px-4 py-3 flex items-center justify-between text-xs text-[#526472]">
            <span className="font-mono tabular-nums">
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 border border-[#CBD5DC] px-2.5 py-1 hover:bg-[#F2F5F7] disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 border border-[#CBD5DC] px-2.5 py-1 hover:bg-[#F2F5F7] disabled:opacity-40"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Appointment Detail Modal */}
      {viewingApt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Appointment Details"
          className="fixed inset-0 z-50 bg-[#182631]/45 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#D8E1E7] w-full max-w-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#D8E1E7]">
              <div>
                <p className="font-mono text-xs text-[#9A6B43]">{viewingApt.bookingReference}</p>
                <h3 className="font-display text-lg font-semibold text-[#182631]">
                  {viewingApt.patientName}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close detail dialog"
                onClick={() => setViewingApt(null)}
                className="p-1.5 text-[#526472] hover:text-[#182631]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <dl className="py-4 divide-y divide-[#EEF2F5] text-sm">
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#526472]">Status</dt>
                <dd className={`font-medium ${STATUS_META[viewingApt.status].colorClass}`}>
                  {STATUS_META[viewingApt.status].label}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#526472]">Phone</dt>
                <dd className="font-mono text-xs tabular-nums text-[#182631]">
                  {viewingApt.patientPhone}
                </dd>
              </div>
              {viewingApt.patientEmail && (
                <div className="py-2.5 flex justify-between">
                  <dt className="text-[#526472]">Email</dt>
                  <dd className="text-[#182631]">{viewingApt.patientEmail}</dd>
                </div>
              )}
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#526472]">Doctor</dt>
                <dd className="text-[#182631]">{viewingApt.doctorName}</dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#526472]">Service</dt>
                <dd className="text-[#182631]">
                  {viewingApt.serviceName} ({viewingApt.durationMinutes}m +{' '}
                  {viewingApt.bufferMinutes}m buffer)
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#526472]">Date &amp; Time</dt>
                <dd className="font-mono text-xs tabular-nums text-[#182631]">
                  {formatDisplayDate(viewingApt.appointmentDate)} ·{' '}
                  {formatTime12h(viewingApt.startTime)} – {formatTime12h(viewingApt.endTime)}
                </dd>
              </div>
              <div className="py-2.5">
                <dt className="text-[#526472] mb-1">Private Patient Notes</dt>
                <dd className="text-[#182631] bg-[#F7F9FA] border border-[#E6ECEF] p-3 text-xs leading-relaxed">
                  {viewingApt.notes || 'No notes provided.'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Atomic Reschedule Modal */}
      {reschedulingApt && (
        <RescheduleModal
          appointment={reschedulingApt}
          clinicTimezone={clinic.timezone}
          clinicId={clinic.id}
          doctors={allDoctors.filter(
            (d) => d.isActive && d.serviceIds.includes(reschedulingApt.serviceId)
          )}
          service={allServices.find((s) => s.id === reschedulingApt.serviceId) ?? null}
          breaks={breaks}
          holidays={holidays}
          onClose={() => setReschedulingApt(null)}
        />
      )}
    </div>
  );
}

function RescheduleModal({
  appointment,
  clinicTimezone,
  clinicId,
  doctors,
  service,
  breaks,
  holidays,
  onClose,
}: {
  appointment: Appointment;
  clinicTimezone: string;
  clinicId: string;
  doctors: ReturnType<typeof useClinic>['allDoctors'];
  service: ReturnType<typeof useClinic>['allServices'][number] | null;
  breaks: ReturnType<typeof useClinic>['breaks'];
  holidays: ReturnType<typeof useClinic>['holidays'];
  onClose: () => void;
}) {
  const { clinic } = useClinic();
  const [doctorId, setDoctorId] = useState(appointment.doctorId);
  const [date, setDate] = useState(appointment.appointmentDate);
  const [startTime, setStartTime] = useState('');
  const [locks, setLocks] = useState<SlotLock[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!doctorId || !date) return;
    const unsub = subscribeSlotLocks(clinicId, doctorId, date, setLocks);
    return () => unsub();
  }, [clinicId, doctorId, date]);

  const selectedDoctor = doctors.find((d) => d.id === doctorId) ?? null;

  const availability = useMemo(() => {
    if (!selectedDoctor || !service) {
      return { slots: [], reason: 'Doctor or service unavailable.' };
    }
    return calculateAvailableSlots({
      clinic,
      doctor: selectedDoctor,
      service,
      date,
      breaks,
      holidays,
      slotLocks: locks,
      ignoreAppointmentId: appointment.id,
    });
  }, [clinic, selectedDoctor, service, date, breaks, holidays, locks, appointment.id]);

  async function handleSave() {
    if (!startTime) return;
    setError(null);
    setSaving(true);
    try {
      await rescheduleAppointmentAtomic({
        appointment,
        newDoctorId: doctorId,
        newDate: date,
        newStartTime: startTime,
        breaks,
        holidays,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reschedule appointment.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reschedule Appointment"
      className="fixed inset-0 z-50 bg-[#182631]/45 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#D8E1E7] w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-[#D8E1E7]">
          <div>
            <p className="text-xs font-medium text-[#9A6B43]">Atomic Reschedule</p>
            <h3 className="font-display text-lg font-semibold text-[#182631]">
              {appointment.patientName} · {appointment.bookingReference}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close reschedule dialog"
            onClick={onClose}
            className="p-1.5 text-[#526472] hover:text-[#182631]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="resched-doctor"
                className="block text-xs font-medium text-[#182631] mb-1"
              >
                Specialist
              </label>
              <select
                id="resched-doctor"
                value={doctorId}
                onChange={(e) => {
                  setDoctorId(e.target.value);
                  setStartTime('');
                }}
                className="w-full border border-[#CBD5DC] px-3 py-2 text-sm text-[#182631]"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="resched-date"
                className="block text-xs font-medium text-[#182631] mb-1"
              >
                New Date ({clinicTimezone})
              </label>
              <input
                id="resched-date"
                type="date"
                min={getNowInTimezone(clinicTimezone).dateStr}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setStartTime('');
                }}
                className="w-full border border-[#CBD5DC] px-3 py-2 font-mono text-xs tabular-nums text-[#182631]"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#182631] mb-2">Available Time Slots</p>
            {availability.slots.length === 0 ? (
              <p className="text-xs text-[#526472] border border-[#E6ECEF] bg-[#F7F9FA] p-4">
                {availability.reason ?? 'No open slots on this date.'}
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                {availability.slots.map((s) => (
                  <button
                    key={s.startTime}
                    type="button"
                    onClick={() => setStartTime(s.startTime)}
                    className={`border px-2.5 py-2 font-mono text-xs tabular-nums ${
                      startTime === s.startTime
                        ? 'border-[#1F6E73] bg-[#1F6E73] text-white'
                        : 'border-[#CBD5DC] text-[#182631] hover:border-[#1F6E73]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2.5"
            >
              {error}
            </p>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-[#D8E1E7] flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="border border-[#CBD5DC] px-4 py-2 text-sm text-[#4E6170] hover:bg-[#F2F5F7]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!startTime || saving}
            onClick={() => void handleSave()}
            className="bg-[#1F6E73] px-5 py-2 text-sm font-medium text-white hover:bg-[#165458] disabled:opacity-50"
          >
            {saving ? 'Rescheduling...' : 'Confirm Reschedule'}
          </button>
        </div>
      </div>
    </div>
  );
}
