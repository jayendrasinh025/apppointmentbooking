'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useClinic } from '@/components/providers/ClinicProvider';
import { formatTime12h, getNowInTimezone } from '@/lib/availability';
import {
  addClinicHoliday,
  addDoctorBreak,
  removeClinicHoliday,
  removeDoctorBreak,
  saveDoctor,
} from '@/lib/clinic-service';
import type { DayKey, WeeklySchedule } from '@/lib/types';

const DAYS: Array<{ key: DayKey; label: string }> = [
  { key: '1', label: 'Monday' },
  { key: '2', label: 'Tuesday' },
  { key: '3', label: 'Wednesday' },
  { key: '4', label: 'Thursday' },
  { key: '5', label: 'Friday' },
  { key: '6', label: 'Saturday' },
  { key: '0', label: 'Sunday' },
];

export function AvailabilityPanel({ canEdit }: { canEdit: boolean }) {
  const { clinic, allDoctors, breaks, holidays } = useClinic();
  const todayStr = getNowInTimezone(clinic.timezone).dateStr;

  const [selectedDoctorId, setSelectedDoctorId] = useState(allDoctors[0]?.id ?? '');
  const selectedDoctor = allDoctors.find((d) => d.id === selectedDoctorId) ?? allDoctors[0] ?? null;

  const [scheduleDraft, setScheduleDraft] = useState<WeeklySchedule | null>(null);
  const activeSchedule = scheduleDraft ?? selectedDoctor?.weeklySchedule ?? null;

  const [savingHours, setSavingHours] = useState(false);
  const [hoursFeedback, setHoursFeedback] = useState<string | null>(null);

  // Break form
  const [breakDoctorId, setBreakDoctorId] = useState(allDoctors[0]?.id ?? '');
  const [breakDate, setBreakDate] = useState(todayStr);
  const [breakStart, setBreakStart] = useState('13:00');
  const [breakEnd, setBreakEnd] = useState('14:00');
  const [breakReason, setBreakReason] = useState('');
  const [breakError, setBreakError] = useState<string | null>(null);

  // Holiday form
  const [holidayDate, setHolidayDate] = useState(todayStr);
  const [holidayReason, setHolidayReason] = useState('');
  const [holidayError, setHolidayError] = useState<string | null>(null);

  function handleDoctorSwitch(id: string) {
    setSelectedDoctorId(id);
    setScheduleDraft(null);
    setHoursFeedback(null);
  }

  function updateDay(day: DayKey, patch: Partial<WeeklySchedule[DayKey]>) {
    if (!activeSchedule) return;
    setScheduleDraft({
      ...activeSchedule,
      [day]: { ...activeSchedule[day], ...patch },
    });
  }

  async function handleSaveWorkingHours() {
    if (!selectedDoctor || !activeSchedule || !canEdit) return;
    setSavingHours(true);
    setHoursFeedback(null);
    try {
      await saveDoctor(clinic.id, {
        ...selectedDoctor,
        weeklySchedule: activeSchedule,
      });
      setScheduleDraft(null);
      setHoursFeedback('Working hours updated in database.');
    } catch (err) {
      setHoursFeedback(err instanceof Error ? err.message : 'Unable to save working hours.');
    } finally {
      setSavingHours(false);
    }
  }

  async function handleAddBreak(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setBreakError(null);
    try {
      await addDoctorBreak(clinic.id, {
        doctorId: breakDoctorId || allDoctors[0]?.id || '',
        date: breakDate,
        startTime: breakStart,
        endTime: breakEnd,
        reason: breakReason,
      });
      setBreakReason('');
    } catch (err) {
      setBreakError(err instanceof Error ? err.message : 'Unable to add break.');
    }
  }

  async function handleAddHoliday(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setHolidayError(null);
    try {
      await addClinicHoliday(clinic.id, {
        date: holidayDate,
        reason: holidayReason,
      });
      setHolidayReason('');
    } catch (err) {
      setHolidayError(err instanceof Error ? err.message : 'Unable to add holiday.');
    }
  }

  const doctorNameMap = new Map(allDoctors.map((d) => [d.id, d.name]));

  return (
    <div className="space-y-8">
      {!canEdit && (
        <div className="border border-[#D8E1E7] bg-[#EEF2F5] px-4 py-3 text-xs text-[#4E6170]">
          Read-only view: Only a clinic administrator may modify doctor schedules, breaks, or
          holidays.
        </div>
      )}

      {/* Weekly Working Hours */}
      <section className="bg-white border border-[#D8E1E7] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#D8E1E7]">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#182631]">
              Doctor Weekly Working Hours
            </h2>
            <p className="text-xs text-[#526472] mt-0.5">
              Changes immediately update live bookable time slots ({clinic.timezone}).
            </p>
          </div>
          <select
            aria-label="Select doctor for schedule"
            value={selectedDoctor?.id ?? ''}
            onChange={(e) => handleDoctorSwitch(e.target.value)}
            className="border border-[#CBD5DC] bg-white px-3 py-2 text-sm text-[#182631]"
          >
            {allDoctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        {activeSchedule && (
          <div className="mt-5 divide-y divide-[#EEF2F5]">
            {DAYS.map(({ key, label }) => {
              const row = activeSchedule[key];
              return (
                <div
                  key={key}
                  className="py-3 flex flex-wrap items-center justify-between gap-4 text-sm"
                >
                  <label className="flex items-center gap-3 w-36 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={row.enabled}
                      onChange={(e) => updateDay(key, { enabled: e.target.checked })}
                      className="accent-[#1F6E73]"
                    />
                    <span className={row.enabled ? 'font-medium text-[#182631]' : 'text-[#8293A1]'}>
                      {label}
                    </span>
                  </label>

                  {row.enabled ? (
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <input
                        type="time"
                        disabled={!canEdit}
                        value={row.startTime}
                        onChange={(e) => updateDay(key, { startTime: e.target.value })}
                        className="border border-[#CBD5DC] px-2.5 py-1.5 text-[#182631]"
                      />
                      <span className="text-[#8293A1]">to</span>
                      <input
                        type="time"
                        disabled={!canEdit}
                        value={row.endTime}
                        onChange={(e) => updateDay(key, { endTime: e.target.value })}
                        className="border border-[#CBD5DC] px-2.5 py-1.5 text-[#182631]"
                      />
                    </div>
                  ) : (
                    <span className="text-xs text-[#8293A1]">Day off</span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {canEdit && (
          <div className="mt-5 pt-4 border-t border-[#D8E1E7] flex items-center justify-between gap-4">
            <span className="text-xs text-[#1F6E73]">{hoursFeedback ?? ''}</span>
            <button
              type="button"
              disabled={savingHours || !scheduleDraft}
              onClick={() => void handleSaveWorkingHours()}
              className="bg-[#1F6E73] px-5 py-2 text-sm font-medium text-white hover:bg-[#165458] disabled:opacity-45"
            >
              {savingHours ? 'Saving...' : 'Save Working Hours'}
            </button>
          </div>
        )}
      </section>

      {/* Breaks & Clinic Holidays side-by-side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Doctor Breaks */}
        <section className="bg-white border border-[#D8E1E7] p-6">
          <h2 className="font-display text-lg font-semibold text-[#182631]">
            Doctor Breaks &amp; Blocked Windows
          </h2>

          {canEdit && (
            <form onSubmit={handleAddBreak} className="mt-4 space-y-3 pb-5 border-b border-[#D8E1E7]">
              <div className="grid grid-cols-2 gap-3">
                <select
                  aria-label="Break doctor"
                  value={breakDoctorId || allDoctors[0]?.id || ''}
                  onChange={(e) => setBreakDoctorId(e.target.value)}
                  className="border border-[#CBD5DC] px-3 py-2 text-xs text-[#182631]"
                >
                  {allDoctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  min={todayStr}
                  value={breakDate}
                  onChange={(e) => setBreakDate(e.target.value)}
                  className="border border-[#CBD5DC] px-3 py-2 font-mono text-xs text-[#182631]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="time"
                  value={breakStart}
                  onChange={(e) => setBreakStart(e.target.value)}
                  className="border border-[#CBD5DC] px-3 py-2 font-mono text-xs text-[#182631]"
                />
                <input
                  type="time"
                  value={breakEnd}
                  onChange={(e) => setBreakEnd(e.target.value)}
                  className="border border-[#CBD5DC] px-3 py-2 font-mono text-xs text-[#182631]"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Reason (e.g. Lunch break, Laser maintenance)"
                value={breakReason}
                onChange={(e) => setBreakReason(e.target.value)}
                className="w-full border border-[#CBD5DC] px-3 py-2 text-xs text-[#182631]"
              />
              {breakError && <p className="text-xs text-[#B91C1C]">{breakError}</p>}
              <button
                type="submit"
                className="bg-[#1F6E73] px-4 py-2 text-xs font-medium text-white hover:bg-[#165458]"
              >
                Add Break
              </button>
            </form>
          )}

          <div className="mt-4 divide-y divide-[#EEF2F5] text-xs">
            {breaks.length === 0 ? (
              <p className="text-[#8293A1] py-3">No breaks scheduled.</p>
            ) : (
              breaks.map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-[#182631]">
                      {doctorNameMap.get(b.doctorId) ?? b.doctorId}
                    </p>
                    <p className="font-mono tabular-nums text-[#526472] mt-0.5">
                      {b.date} · {formatTime12h(b.startTime)} – {formatTime12h(b.endTime)}
                    </p>
                    <p className="text-[#4E6170] mt-0.5">{b.reason}</p>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      aria-label={`Remove break ${b.reason}`}
                      onClick={() => void removeDoctorBreak(b.id)}
                      className="p-1.5 text-[#8293A1] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Clinic Holidays */}
        <section className="bg-white border border-[#D8E1E7] p-6">
          <h2 className="font-display text-lg font-semibold text-[#182631]">
            Clinic Holidays &amp; Blocked Dates
          </h2>

          {canEdit && (
            <form
              onSubmit={handleAddHoliday}
              className="mt-4 space-y-3 pb-5 border-b border-[#D8E1E7]"
            >
              <input
                type="date"
                min={todayStr}
                value={holidayDate}
                onChange={(e) => setHolidayDate(e.target.value)}
                className="w-full border border-[#CBD5DC] px-3 py-2 font-mono text-xs text-[#182631]"
              />
              <input
                type="text"
                required
                placeholder="Holiday reason (e.g. Republic Day, Clinic Calibration)"
                value={holidayReason}
                onChange={(e) => setHolidayReason(e.target.value)}
                className="w-full border border-[#CBD5DC] px-3 py-2 text-xs text-[#182631]"
              />
              {holidayError && <p className="text-xs text-[#B91C1C]">{holidayError}</p>}
              <button
                type="submit"
                className="bg-[#1F6E73] px-4 py-2 text-xs font-medium text-white hover:bg-[#165458]"
              >
                Add Holiday
              </button>
            </form>
          )}

          <div className="mt-4 divide-y divide-[#EEF2F5] text-xs">
            {holidays.length === 0 ? (
              <p className="text-[#8293A1] py-3">No clinic holidays scheduled.</p>
            ) : (
              holidays.map((h) => (
                <div key={h.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono font-medium tabular-nums text-[#182631]">{h.date}</p>
                    <p className="text-[#4E6170] mt-0.5">{h.reason}</p>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      aria-label={`Remove holiday ${h.reason}`}
                      onClick={() => void removeClinicHoliday(h.id)}
                      className="p-1.5 text-[#8293A1] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
