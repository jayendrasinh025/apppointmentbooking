'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { useClinic } from '@/components/providers/ClinicProvider';
import { formatTime12h } from '@/lib/availability';
import type { DayKey } from '@/lib/types';

const DAYS: Array<{ key: DayKey; name: string }> = [
  { key: '1', name: 'Mon' },
  { key: '2', name: 'Tue' },
  { key: '3', name: 'Wed' },
  { key: '4', name: 'Thu' },
  { key: '5', name: 'Fri' },
  { key: '6', name: 'Sat' },
  { key: '0', name: 'Sun' },
];

export default function DoctorsPage() {
  const { doctors, services, clinic } = useClinic();
  const serviceById = new Map(services.map((s) => [s.id, s]));

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FA]">
      <SiteHeader />

      <main className="flex-1">
        <section className="border-b border-[#D8E1E7] py-14 sm:py-20">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <p className="text-xs font-medium tracking-wide text-[#9A6B43]">
              Medical Specialists · Demonstration Clinicians
            </p>
            <h1 className="mt-3 font-display text-[clamp(2rem,3.6vw,3.1rem)] font-semibold leading-[1.1] tracking-tight text-[#182631] max-w-2xl">
              Our dermatologists and weekly consulting schedules.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#4E6170] max-w-2xl">
              Only active doctors are shown as bookable. All appointment times reflect each
              specialist&apos;s consulting hours, breaks, and clinic holidays in {clinic.timezone}.
            </p>
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 divide-y divide-[#D8E1E7]">
            {doctors.map((doctor, index) => {
              const offeredServices = doctor.serviceIds
                .map((id) => serviceById.get(id))
                .filter((s): s is NonNullable<typeof s> => Boolean(s));

              return (
                <article
                  key={doctor.id}
                  className="py-12 first:pt-0 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
                >
                  <div className="lg:col-span-4">
                    <div className="relative aspect-[3/4] w-full max-w-sm bg-[#DCE3E8] overflow-hidden">
                      <Image
                        src={doctor.imageUrl}
                        alt={`${doctor.name}, ${doctor.specialty}`}
                        fill
                        priority={index === 0}
                        sizes="(max-width: 1024px) 100vw, 33vw"
                        className="object-cover object-top"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-8 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-medium text-[#1F6E73]">{doctor.specialty}</p>
                      <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#182631]">
                        {doctor.name}
                      </h2>
                      <p className="mt-1 text-sm text-[#526472]">{doctor.qualifications}</p>
                      <p className="mt-5 text-[15px] leading-relaxed text-[#4E6170] max-w-[62ch]">
                        {doctor.description}
                      </p>

                      {/* Services offered — clean inline list (zero pills) */}
                      <div className="mt-7 pt-6 border-t border-[#D8E1E7]">
                        <h3 className="text-xs font-medium tracking-wide text-[#9A6B43]">
                          Consultations Offered
                        </h3>
                        <p className="mt-2 text-sm text-[#182631] leading-relaxed">
                          {offeredServices.length > 0
                            ? offeredServices.map((s) => s.name).join(' · ')
                            : 'Contact clinic desk for consultation availability'}
                        </p>
                      </div>

                      {/* Weekly schedule table */}
                      <div className="mt-7 pt-6 border-t border-[#D8E1E7]">
                        <h3 className="text-xs font-medium tracking-wide text-[#9A6B43] mb-3">
                          Weekly Consulting Hours ({clinic.timezone})
                        </h3>
                        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
                          {DAYS.map((d) => {
                            const sched = doctor.weeklySchedule[d.key];
                            return (
                              <div
                                key={d.key}
                                className={`border px-3 py-2.5 text-xs ${
                                  sched?.enabled
                                    ? 'border-[#D8E1E7] bg-white text-[#182631]'
                                    : 'border-[#E6ECEF] bg-[#F2F5F7] text-[#8293A1]'
                                }`}
                              >
                                <p className="font-medium">{d.name}</p>
                                <p className="mt-1 font-mono tabular-nums text-[11px]">
                                  {sched?.enabled
                                    ? `${formatTime12h(sched.startTime)} – ${formatTime12h(sched.endTime)}`
                                    : 'Off'}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="mt-8">
                      <Link
                        href={`/book?doctor=${encodeURIComponent(doctor.id)}`}
                        className="inline-flex items-center gap-2 bg-[#1F6E73] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#165458] transition-colors"
                      >
                        Book with {doctor.name}
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
