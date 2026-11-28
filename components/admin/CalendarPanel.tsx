'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useClinic } from '@/components/providers/ClinicProvider';
import {
  addDaysToDateStr,
  formatDisplayDate,
  formatTime12h,
  getNowInTimezone,
} from '@/lib/availability';
import type { Appointment } from '@/lib/types';

type CalendarMode = 'day' | 'week' | 'month';

function getStartOfWeek(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day; // Start week on Monday
  return addDaysToDateStr(dateStr, diff);
}

function getMonthGrid(dateStr: string): { monthLabel: string; days: Array<{ date: string; inMonth: boolean }> } {
  const [y, m] = dateStr.split('-').map(Number);
  const firstOfMonth = new Date(Date.UTC(y, m - 1, 1));
  const monthLabel = new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(firstOfMonth);
  const firstDateStr = `${y}-${String(m).padStart(2, '0')}-01`;
  const gridStart = getStartOfWeek(firstDateStr);
  const days = Array.from({ length: 42 }, (_, idx) => {
    const dtStr = addDaysToDateStr(gridStart, idx);
    const [, mm] = dtStr.split('-').map(Number);
    return { date: dtStr, inMonth: mm === m };
  });
  return { monthLabel, days };
}

export function CalendarPanel({ appointments }: { appointments: Appointment[] }) {
  const { clinic, allDoctors } = useClinic();
  const todayStr = getNowInTimezone(clinic.timezone).dateStr;

  const [mode, setMode] = useState<CalendarMode>('week');
  const [cursorDate, setCursorDate] = useState<string>(todayStr);
  const [doctorFilter, setDoctorFilter] = useState<string>('all');

  const visibleAppointments = useMemo(() => {
    return appointments
      .filter((a) => (doctorFilter === 'all' ? true : a.doctorId === doctorFilter))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [appointments, doctorFilter]);

  const byDate = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const apt of visibleAppointments) {
      const list = map.get(apt.appointmentDate) ?? [];
      list.push(apt);
      map.set(apt.appointmentDate, list);
    }
    return map;
  }, [visibleAppointments]);

  function stepCursor(delta: number) {
    if (mode === 'day') {
      setCursorDate(addDaysToDateStr(cursorDate, delta));
    } else if (mode === 'week') {
      setCursorDate(addDaysToDateStr(cursorDate, delta * 7));
    } else {
      const [y, m] = cursorDate.split('-').map(Number);
      const next = new Date(Date.UTC(y, m - 1 + delta, 1));
      setCursorDate(
        `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-01`
      );
    }
  }

  const weekStart = getStartOfWeek(cursorDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysToDateStr(weekStart, i));
  const monthData = getMonthGrid(cursorDate);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-[#D8E1E7] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => stepCursor(-1)}
            aria-label="Previous period"
            className="border border-[#CBD5DC] p-2 hover:bg-[#F2F5F7]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursorDate(todayStr)}
            className="border border-[#CBD5DC] px-3 py-1.5 text-xs font-medium text-[#182631] hover:bg-[#F2F5F7]"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => stepCursor(1)}
            aria-label="Next period"
            className="border border-[#CBD5DC] p-2 hover:bg-[#F2F5F7]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="ml-2 font-display text-sm font-semibold text-[#182631]">
            {mode === 'day'
              ? formatDisplayDate(cursorDate)
              : mode === 'week'
                ? `${formatDisplayDate(weekDays[0])} — ${formatDisplayDate(weekDays[6])}`
                : monthData.monthLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter calendar by doctor"
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="border border-[#CBD5DC] bg-white px-3 py-1.5 text-xs text-[#182631]"
          >
            <option value="all">All doctors</option>
            {allDoctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 bg-[#F2F5F7] p-1">
            {(['day', 'week', 'month'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3 py-1 text-xs font-medium capitalize transition-colors ${
                  mode === m ? 'bg-white text-[#182631]' : 'text-[#526472] hover:text-[#182631]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* DAY VIEW */}
      {mode === 'day' && (
        <div className="bg-white border border-[#D8E1E7]">
          <div className="px-5 py-3.5 border-b border-[#D8E1E7] bg-[#F7F9FA] flex items-center justify-between text-xs text-[#526472]">
            <span>Daily Schedule · {formatDisplayDate(cursorDate)}</span>
            <span className="font-mono tabular-nums">
              {(byDate.get(cursorDate) ?? []).length} appointments
            </span>
          </div>
          {(byDate.get(cursorDate) ?? []).length === 0 ? (
            <div className="p-10 text-center text-sm text-[#526472]">
              No appointments scheduled for this date.
            </div>
          ) : (
            <div className="divide-y divide-[#EEF2F5]">
              {(byDate.get(cursorDate) ?? []).map((apt) => (
                <div
                  key={apt.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-5">
                    <div className="font-mono text-xs tabular-nums text-[#1F6E73] w-28 shrink-0 pt-0.5">
                      {formatTime12h(apt.startTime)} – {formatTime12h(apt.endTime)}
                    </div>
                    <div>
                      <p className="font-medium text-sm text-[#182631]">{apt.patientName}</p>
                      <p className="text-xs text-[#4E6170] mt-0.5">
                        {apt.serviceName} · {apt.doctorName}
                      </p>
                      <p className="font-mono text-[11px] text-[#8293A1] mt-0.5">
                        {apt.patientPhone} · Ref {apt.bookingReference}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-medium capitalize text-[#4E6170]">
                    {apt.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* WEEK VIEW */}
      {mode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 border-t border-l border-[#D8E1E7] bg-white">
          {weekDays.map((dayStr) => {
            const list = byDate.get(dayStr) ?? [];
            const isToday = dayStr === todayStr;
            return (
              <div
                key={dayStr}
                className="border-r border-b border-[#D8E1E7] min-h-[240px] flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => {
                    setCursorDate(dayStr);
                    setMode('day');
                  }}
                  className={`px-3 py-2.5 border-b border-[#EEF2F5] text-left text-xs ${
                    isToday ? 'bg-[#1F6E73]/10 text-[#1F6E73] font-semibold' : 'bg-[#F7F9FA] text-[#182631]'
                  }`}
                >
                  <p className="font-mono tabular-nums">{dayStr.slice(5)}</p>
                  <p className="text-[11px] opacity-75">{formatDisplayDate(dayStr).split(',')[0]}</p>
                </button>
                <div className="p-2 space-y-2 flex-1">
                  {list.length === 0 ? (
                    <p className="text-[11px] text-[#95A4B0] p-1">Open</p>
                  ) : (
                    list.map((apt) => (
                      <div
                        key={apt.id}
                        className={`border p-2 text-[11px] ${
                          apt.status === 'cancelled'
                            ? 'border-[#FECACA] bg-[#FEF2F2]/60 text-[#991B1B] line-through'
                            : apt.status === 'confirmed'
                              ? 'border-[#1F6E73]/30 bg-[#1F6E73]/8 text-[#182631]'
                              : 'border-[#D8E1E7] bg-[#F7F9FA] text-[#182631]'
                        }`}
                      >
                        <p className="font-mono tabular-nums font-medium">
                          {formatTime12h(apt.startTime)}
                        </p>
                        <p className="font-medium truncate mt-0.5">{apt.patientName}</p>
                        <p className="text-[#526472] truncate">{apt.doctorName}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MONTH VIEW */}
      {mode === 'month' && (
        <div className="bg-white border-t border-l border-[#D8E1E7]">
          <div className="grid grid-cols-7 border-b border-[#D8E1E7] bg-[#F7F9FA]">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div
                key={d}
                className="border-r border-[#D8E1E7] px-3 py-2 text-xs font-medium text-[#526472]"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthData.days.map(({ date, inMonth }) => {
              const list = byDate.get(date) ?? [];
              const isToday = date === todayStr;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => {
                    setCursorDate(date);
                    setMode('day');
                  }}
                  className={`border-r border-b border-[#D8E1E7] min-h-[88px] p-2 text-left align-top transition-colors hover:bg-[#F7F9FA] ${
                    inMonth ? 'bg-white' : 'bg-[#F5F7F9] text-[#95A4B0]'
                  }`}
                >
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isToday ? 'font-bold text-[#1F6E73]' : ''
                    }`}
                  >
                    {Number(date.slice(8))}
                  </span>
                  {list.length > 0 && (
                    <div className="mt-1.5 space-y-1">
                      {list.slice(0, 2).map((apt) => (
                        <p
                          key={apt.id}
                          className="truncate text-[10px] font-mono bg-[#EEF2F5] px-1.5 py-0.5 text-[#182631]"
                        >
                          {apt.startTime} {apt.patientName.split(' ')[0]}
                        </p>
                      ))}
                      {list.length > 2 && (
                        <p className="text-[10px] text-[#1F6E73] font-medium">
                          +{list.length - 2} more
                        </p>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
