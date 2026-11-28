'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { useClinic } from '@/components/providers/ClinicProvider';
import { formatInr } from '@/lib/availability';

export default function ServicesPage() {
  const { services, doctors } = useClinic();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FA]">
      <SiteHeader />

      <main className="flex-1">
        <section className="border-b border-[#D8E1E7] py-14 sm:py-20">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7">
              <p className="text-xs font-medium tracking-wide text-[#9A6B43]">
                Clinical Services &amp; Consultation Fees
              </p>
              <h1 className="mt-3 font-display text-[clamp(2rem,3.6vw,3.1rem)] font-semibold leading-[1.1] tracking-tight text-[#182631]">
                Transparent durations, clinical buffers, and specialist assignments.
              </h1>
            </div>
            <div className="lg:col-span-5">
              <p className="text-sm leading-relaxed text-[#4E6170]">
                Every service configures its own consultation length and room turnaround buffer.
                When booked, both the consultation and buffer block the doctor&apos;s schedule so
                overlapping bookings never occur.
              </p>
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="divide-y divide-[#D8E1E7] border-t border-b border-[#D8E1E7]">
              {services.map((service, index) => {
                const eligibleDoctors = doctors.filter((d) => d.serviceIds.includes(service.id));
                return (
                  <div
                    key={service.id}
                    className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                  >
                    <div className="lg:col-span-1 font-mono text-sm text-[#9A6B43] tabular-nums pt-1">
                      {String(index + 1).padStart(2, '0')}.
                    </div>

                    <div className="lg:col-span-6">
                      <h2 className="font-display text-xl font-semibold text-[#182631]">
                        {service.name}
                      </h2>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#4E6170] max-w-[56ch]">
                        {service.description}
                      </p>
                      <p className="mt-3 text-xs text-[#526472]">
                        Available with:{' '}
                        <span className="text-[#182631] font-medium">
                          {eligibleDoctors.length > 0
                            ? eligibleDoctors.map((d) => d.name).join(', ')
                            : 'Currently unavailable'}
                        </span>
                      </p>
                    </div>

                    <div className="lg:col-span-3 space-y-1 font-mono text-xs tabular-nums text-[#4E6170]">
                      <p className="text-base font-medium text-[#182631]">
                        {formatInr(service.priceInr)}
                      </p>
                      <p>{service.durationMinutes} min consultation</p>
                      <p>{service.bufferMinutes} min buffer included</p>
                    </div>

                    <div className="lg:col-span-2 lg:text-right">
                      <Link
                        href={`/book?service=${encodeURIComponent(service.id)}`}
                        className="inline-flex items-center gap-2 bg-[#1F6E73] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#165458] transition-colors whitespace-nowrap"
                      >
                        Book Now
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
