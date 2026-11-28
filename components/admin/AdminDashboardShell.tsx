'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  Clock,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { AdminLoginGate } from '@/components/admin/AdminLoginGate';
import { AppointmentsPanel } from '@/components/admin/AppointmentsPanel';
import { AvailabilityPanel } from '@/components/admin/AvailabilityPanel';
import { CalendarPanel } from '@/components/admin/CalendarPanel';
import { DoctorsPanel, ServicesPanel } from '@/components/admin/DoctorsServicesPanel';
import { useClinic } from '@/components/providers/ClinicProvider';
import { formatTime12h, getNowInTimezone } from '@/lib/availability';
import { subscribeContactInquiries, subscribeStaffAppointments } from '@/lib/clinic-service';
import type { Appointment, ContactInquiry } from '@/lib/types';

type AdminTab =
  | 'overview'
  | 'appointments'
  | 'calendar'
  | 'doctors'
  | 'services'
  | 'availability';

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'appointments', label: 'Appointments', icon: Calendar },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'doctors', label: 'Doctors', icon: Users },
  { id: 'services', label: 'Services', icon: Stethoscope },
  { id: 'availability', label: 'Availability', icon: Clock },
];

export function AdminDashboardShell() {
  const {
    clinic,
    authReady,
    staffProfile,
    staffLoading,
    signOut,
    isDatabaseSeeded,
    initializeDemoDatabase,
  } = useClinic();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [seeding, setSeeding] = useState(false);

  const isAuthorized = Boolean(staffProfile && staffProfile.isActive);
  const isAdmin = staffProfile?.role === 'clinic_admin';

  // Subscribe ONLY when authenticated & verified active staff
  useEffect(() => {
    if (!isAuthorized || !staffProfile) {
      return;
    }

    const unsubApts = subscribeStaffAppointments(staffProfile.clinicId, setAppointments);
    const unsubInq = subscribeContactInquiries(staffProfile.clinicId, setInquiries);

    return () => {
      unsubApts();
      unsubInq();
    };
  }, [isAuthorized, staffProfile]);

  const visibleAppointments = useMemo(
    () => (isAuthorized && staffProfile ? appointments : []),
    [appointments, isAuthorized, staffProfile]
  );

  const visibleInquiries = useMemo(
    () => (isAuthorized && staffProfile ? inquiries : []),
    [inquiries, isAuthorized, staffProfile]
  );

  const metrics = useMemo(() => {
    const { dateStr: todayStr } = getNowInTimezone(clinic.timezone);
    const today = visibleAppointments.filter(
      (a) => a.appointmentDate === todayStr && a.status !== 'cancelled'
    ).length;
    const upcoming = visibleAppointments.filter(
      (a) => a.appointmentDate >= todayStr && (a.status === 'pending' || a.status === 'confirmed')
    ).length;
    const pending = visibleAppointments.filter((a) => a.status === 'pending').length;
    const confirmed = visibleAppointments.filter((a) => a.status === 'confirmed').length;
    const cancelled = visibleAppointments.filter((a) => a.status === 'cancelled').length;
    const total = visibleAppointments.length;
    return { today, upcoming, pending, confirmed, cancelled, total, todayStr };
  }, [visibleAppointments, clinic.timezone]);

  if (!authReady || staffLoading) {
    return (
      <div className="min-h-screen bg-[#F7F9FA] flex items-center justify-center text-sm text-[#4E6170]">
        Verifying staff session...
      </div>
    );
  }

  if (!isAuthorized || !staffProfile) {
    return <AdminLoginGate />;
  }

  async function handleSeedClick() {
    setSeeding(true);
    try {
      await initializeDemoDatabase();
    } finally {
      setSeeding(false);
    }
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen bg-[#F7F9FA] flex">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#182631] text-[#D8E1E7] border-r border-[#273847]">
        <div className="h-16 px-6 flex items-center border-b border-[#273847]">
          <span className="font-display text-sm font-semibold text-white tracking-tight truncate">
            {clinic.name}
          </span>
        </div>

        <nav aria-label="Admin workspace navigation" className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm transition-colors ${
                  active
                    ? 'bg-[#1F6E73] text-white font-medium'
                    : 'text-[#B4C4D0] hover:bg-[#233442] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#273847] space-y-3 text-xs">
          <div>
            <p className="font-medium text-white truncate">{staffProfile.fullName}</p>
            <p className="text-[#899DAC] truncate">{staffProfile.email}</p>
            <p className="font-mono text-[11px] text-[#9A6B43] mt-0.5">{staffProfile.role}</p>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-[#273847]">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-[#B4C4D0] hover:text-white"
            >
              Public Site <ExternalLink className="w-3 h-3" />
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1 text-[#FCA5A5] hover:text-white"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-[#182631] text-[#D8E1E7] flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#273847]">
              <span className="font-display text-sm font-semibold text-white truncate">
                {clinic.name}
              </span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setSidebarOpen(false)}
                className="p-1 text-[#B4C4D0]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm ${
                      active ? 'bg-[#1F6E73] text-white font-medium' : 'text-[#B4C4D0]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#273847]">
              <button
                type="button"
                onClick={() => void signOut()}
                className="w-full flex items-center justify-center gap-2 border border-[#34495A] py-2 text-xs text-white"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign out
              </button>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss drawer backdrop"
            onClick={() => setSidebarOpen(false)}
            className="flex-1 bg-black/40"
          />
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="h-16 bg-white border-b border-[#D8E1E7] px-5 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open staff menu"
              className="lg:hidden p-2 -ml-2 text-[#182631]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-[#526472] truncate">
              Staff Portal <span aria-hidden="true">/</span>{' '}
              <span className="font-semibold text-[#182631]">{currentNav.label}</span>
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!isDatabaseSeeded && isAdmin && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedClick()}
                className="border border-[#1F6E73] px-3.5 py-2 text-xs font-medium text-[#1F6E73] hover:bg-[#1F6E73]/10 whitespace-nowrap"
              >
                {seeding ? 'Seeding demo clinic...' : 'Seed Demo Clinic Data'}
              </button>
            )}
            <Link
              href="/book"
              className="bg-[#1F6E73] px-4 py-2 text-xs font-medium text-white hover:bg-[#165458] transition-colors whitespace-nowrap"
            >
              New Patient Booking
            </Link>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1280px] w-full mx-auto space-y-8">
          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* 6-Metric Ledger Row (single-elevation bordered grid, tabular numerals) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border-t border-l border-[#D8E1E7] bg-white">
                {[
                  { label: "Today's", value: metrics.today, tone: 'text-[#1F6E73]' },
                  { label: 'Upcoming', value: metrics.upcoming, tone: 'text-[#182631]' },
                  { label: 'Pending', value: metrics.pending, tone: 'text-[#B45309]' },
                  { label: 'Confirmed', value: metrics.confirmed, tone: 'text-[#15803D]' },
                  { label: 'Cancelled', value: metrics.cancelled, tone: 'text-[#B91C1C]' },
                  { label: 'Total', value: metrics.total, tone: 'text-[#182631]' },
                ].map((kpi) => (
                  <div key={kpi.label} className="border-r border-b border-[#D8E1E7] p-5">
                    <p className="text-xs text-[#526472]">{kpi.label}</p>
                    <p className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${kpi.tone}`}>
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Upcoming Appointments Queue */}
                <section className="lg:col-span-8 bg-white border border-[#D8E1E7]">
                  <div className="px-5 py-4 border-b border-[#D8E1E7] flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-[#182631]">
                      Recent &amp; Upcoming Appointments
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('appointments')}
                      className="text-xs font-medium text-[#1F6E73] hover:underline"
                    >
                      Manage all
                    </button>
                  </div>
                  {visibleAppointments.length === 0 ? (
                    <div className="p-8 text-sm text-[#526472]">
                      No appointments recorded in Firestore yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#EEF2F5]">
                      {visibleAppointments.slice(0, 6).map((apt) => (
                        <div
                          key={apt.id}
                          className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                        >
                          <div>
                            <p className="font-medium text-[#182631]">{apt.patientName}</p>
                            <p className="text-xs text-[#526472]">
                              {apt.serviceName} · {apt.doctorName}
                            </p>
                          </div>
                          <div className="text-right font-mono text-xs tabular-nums">
                            <p className="text-[#182631]">
                              {apt.appointmentDate} · {formatTime12h(apt.startTime)}
                            </p>
                            <p className="capitalize text-[#526472]">{apt.status}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Front-Desk Contact Inquiries */}
                <section className="lg:col-span-4 bg-white border border-[#D8E1E7]">
                  <div className="px-5 py-4 border-b border-[#D8E1E7]">
                    <h2 className="font-display text-base font-semibold text-[#182631]">
                      Patient Inquiries
                    </h2>
                  </div>
                  {visibleInquiries.length === 0 ? (
                    <div className="p-6 text-xs text-[#526472]">
                      No contact inquiries submitted yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#EEF2F5]">
                      {visibleInquiries.slice(0, 5).map((inq) => (
                        <div key={inq.id} className="p-4 text-xs">
                          <p className="font-medium text-[#182631]">{inq.name}</p>
                          <p className="font-mono text-[11px] text-[#526472]">{inq.phone}</p>
                          <p className="mt-1.5 text-[#4E6170] leading-relaxed">{inq.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {activeTab === 'appointments' && <AppointmentsPanel appointments={visibleAppointments} />}
          {activeTab === 'calendar' && <CalendarPanel appointments={visibleAppointments} />}
          {activeTab === 'doctors' && <DoctorsPanel canEdit={isAdmin} />}
          {activeTab === 'services' && <ServicesPanel canEdit={isAdmin} />}
          {activeTab === 'availability' && <AvailabilityPanel canEdit={isAdmin} />}
        </main>
      </div>
    </div>
  );
}
