'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Calendar, Clock } from 'lucide-react';
import { motion } from 'motion/react';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { useClinic } from '@/components/providers/ClinicProvider';
import { formatInr, formatTime12h } from '@/lib/availability';
import type { DayKey, WeeklySchedule } from '@/lib/types';

const DAY_LABELS: Array<{ key: DayKey; short: string }> = [
  { key: '1', short: 'Mon' },
  { key: '2', short: 'Tue' },
  { key: '3', short: 'Wed' },
  { key: '4', short: 'Thu' },
  { key: '5', short: 'Fri' },
  { key: '6', short: 'Sat' },
  { key: '0', short: 'Sun' },
];

function summarizeSchedule(schedule: WeeklySchedule): string {
  const activeDays = DAY_LABELS.filter((d) => schedule[d.key]?.enabled);
  if (activeDays.length === 0) return 'Schedule unavailable';
  const first = schedule[activeDays[0].key];
  const dayNames = activeDays.map((d) => d.short).join(', ');
  return `${dayNames} · ${formatTime12h(first.startTime)} – ${formatTime12h(first.endTime)}`;
}

export function HomeView() {
  const { clinic, doctors, services } = useClinic();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FA]">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero: Asymmetric editorial split anchored by the real consultation room photo */}
        <section className="border-b border-[#D8E1E7] bg-[#F7F9FA]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-5 flex flex-col justify-between py-1"
              >
                <div>
                  <p className="text-xs font-medium tracking-wide text-[#9A6B43]">
                    Medical Dermatology &amp; Laser Care · Demonstration Clinic
                  </p>
                  <h1 className="mt-4 font-display text-[clamp(2.25rem,4vw,3.35rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#182631]">
                    Calm, evidence-led skin care with live specialist scheduling.
                  </h1>
                  <p className="mt-6 text-[16px] leading-[1.65] text-[#4E6170] max-w-[46ch]">
                    {clinic.name} brings clinical dermatology, acne management, trichology, and
                    calibrated laser assessments together under one roof. Choose your specialist and
                    reserve an exact consultation window in real time—no patient account required.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-6">
                    <Link
                      href="/book"
                      className="inline-flex items-center gap-2.5 bg-[#1F6E73] px-6 py-3.5 text-sm font-medium text-white hover:bg-[#165458] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F6E73]"
                    >
                      Book Appointment
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      href="/doctors"
                      className="text-sm font-medium text-[#182631] underline underline-offset-4 decoration-[#9A6B43] hover:text-[#1F6E73] transition-colors whitespace-nowrap"
                    >
                      Meet our specialists
                    </Link>
                  </div>
                </div>

                <div className="mt-12 pt-6 border-t border-[#D8E1E7] space-y-1.5 text-xs text-[#4E6170]">
                  <p className="font-medium text-[#182631]">{clinic.hoursSummary}</p>
                  <p className="font-mono tabular-nums text-[#526472]">
                    {clinic.phone} · Timezone {clinic.timezone}
                  </p>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-7 flex flex-col"
              >
                <div className="relative w-full min-h-[300px] sm:min-h-[380px] lg:h-full bg-[#DCE3E8] overflow-hidden">
                  <Image
                    src="/assets/aistudio/unnamed__7__3da01fb6.jpg"
                    alt="Consultation suite inside Aarogyam Skin and Laser Clinic featuring slate walls, seafoam consultation desk, and examination table"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    className="object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-[#526472]">
                  <span>Consultation Room 01 — Clinical Dermatology Suite</span>
                  <span className="font-mono tabular-nums">Surat · IST</span>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Full-width quiet ruled clinical strip (replaces generic floating stat boxes) */}
        <section className="bg-white border-b border-[#D8E1E7]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-8 grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-0 sm:divide-x divide-[#D8E1E7]">
            <div className="sm:pr-8">
              <p className="font-mono text-2xl font-medium text-[#182631] tabular-nums">
                {doctors.length}
              </p>
              <p className="mt-1 text-sm text-[#4E6170]">
                Active dermatologists with independent weekly schedules
              </p>
            </div>
            <div className="sm:px-8">
              <p className="font-mono text-2xl font-medium text-[#182631] tabular-nums">
                {services.length}
              </p>
              <p className="mt-1 text-sm text-[#4E6170]">
                Structured consultation protocols with built-in clinical buffer times
              </p>
            </div>
            <div className="sm:pl-8">
              <p className="font-mono text-2xl font-medium text-[#1F6E73] tabular-nums">Zero</p>
              <p className="mt-1 text-sm text-[#4E6170]">
                Double bookings — enforced atomically at the database layer
              </p>
            </div>
          </div>
        </section>

        {/* Editorial Services Index: Asymmetric sticky left heading + ruled numbered list */}
        <section className="bg-[#F7F9FA] py-16 sm:py-24 border-b border-[#D8E1E7]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
              <p className="text-xs font-medium tracking-wide text-[#9A6B43]">
                Consultations &amp; Procedures
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#182631]">
                Dedicated time for every skin and scalp concern.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#4E6170]">
                Each consultation includes dedicated clinical buffer time for room preparation and
                unhurried prescription review so appointments run on time.
              </p>
              <Link
                href="/services"
                className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-[#1F6E73] hover:text-[#165458] transition-colors"
              >
                Explore all services
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-8 divide-y divide-[#D8E1E7] border-t border-b border-[#D8E1E7]">
              {services.map((service, index) => (
                <div
                  key={service.id}
                  className="py-7 flex flex-col sm:flex-row sm:items-start justify-between gap-5 group"
                >
                  <div className="flex gap-5">
                    <span className="font-mono text-sm text-[#9A6B43] tabular-nums pt-0.5 shrink-0">
                      {String(index + 1).padStart(2, '0')}.
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-semibold text-[#182631]">
                        {service.name}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#4E6170] max-w-[54ch]">
                        {service.description}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-[#526472]">
                        <span>{service.durationMinutes} min consult</span>
                        <span aria-hidden="true">·</span>
                        <span>{service.bufferMinutes} min clinical buffer</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#182631] font-medium">
                          {formatInr(service.priceInr)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/book?service=${encodeURIComponent(service.id)}`}
                    className="sm:self-center inline-flex items-center gap-1.5 text-sm font-medium text-[#1F6E73] hover:text-[#165458] whitespace-nowrap shrink-0 transition-colors"
                  >
                    Book
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Specialists Band: Soft slate mist with unboxed editorial 3:4 portraits */}
        <section className="bg-[#EEF2F5] py-16 sm:py-24 border-b border-[#D8E1E7]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[#CFD9E0]">
              <div>
                <p className="text-xs font-medium tracking-wide text-[#9A6B43]">
                  Medical Team (Demonstration Profiles)
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#182631]">
                  Board-certified dermatologists.
                </h2>
              </div>
              <p className="text-sm text-[#4E6170] max-w-md">
                Every physician manages an individualized weekly schedule, break calendar, and
                service specialization—directly synced to live patient availability.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-10">
              {doctors.map((doctor) => (
                <article key={doctor.id} className="flex flex-col">
                  <div className="relative aspect-[3/4] w-full bg-[#DCE3E8] overflow-hidden">
                    <Image
                      src={doctor.imageUrl}
                      alt={`${doctor.name}, ${doctor.specialty}`}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover object-top"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="mt-5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-display text-xl font-semibold text-[#182631]">
                        {doctor.name}
                      </h3>
                      <p className="mt-1 text-sm font-medium text-[#1F6E73]">{doctor.specialty}</p>
                      <p className="mt-1 text-xs text-[#526472]">{doctor.qualifications}</p>
                      <p className="mt-3 text-sm leading-relaxed text-[#4E6170]">
                        {doctor.description}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#CFD9E0] flex flex-col gap-3">
                      <p className="text-xs font-mono tabular-nums text-[#526472] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-[#9A6B43]" />
                        <span>{summarizeSchedule(doctor.weeklySchedule)}</span>
                      </p>
                      <Link
                        href={`/book?doctor=${encodeURIComponent(doctor.id)}`}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#182631] hover:text-[#1F6E73] transition-colors"
                      >
                        <Calendar className="w-4 h-4 text-[#1F6E73]" />
                        Schedule with {doctor.name.split(' ').slice(0, 2).join(' ')}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Architectural Clinic Environment & Conversion Section */}
        <section className="bg-white py-16 sm:py-24">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <div className="lg:col-span-7">
                <div className="relative aspect-[16/10] w-full bg-[#DCE3E8] overflow-hidden">
                  <Image
                    src="/images/clinic-laser-suite.jpg"
                    alt="Modern reception and laser dermatology treatment suite with seafoam cabinetry and oak millwork"
                    fill
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    className="object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>

              <div className="lg:col-span-5">
                <p className="text-xs font-medium tracking-wide text-[#9A6B43]">
                  The Clinical Experience
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#182631]">
                  Designed for unhurried consultations and reliable timing.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#4E6170]">
                  Our reception desk and treatment suites follow strict time-slot discipline. When
                  you reserve a slot online, that exact window—plus its post-consultation
                  sanitization buffer—is immediately held for you across our clinic calendar.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-5">
                  <Link
                    href="/book"
                    className="inline-flex items-center gap-2 bg-[#1F6E73] px-6 py-3 text-sm font-medium text-white hover:bg-[#165458] transition-colors"
                  >
                    Reserve Your Visit
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/about"
                    className="text-sm font-medium text-[#182631] hover:text-[#1F6E73] transition-colors"
                  >
                    Read about the clinic
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
