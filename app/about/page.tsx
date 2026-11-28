'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { useClinic } from '@/components/providers/ClinicProvider';

const PILLARS = [
  {
    number: '01.',
    title: 'Diagnosis Before Procedure',
    body: 'Every treatment plan begins with a clinical skin or trichoscopy examination rather than bundled packages, ensuring prescriptions and laser parameters match your exact skin phototype.',
  },
  {
    number: '02.',
    title: 'Calibrated Buffer Discipline',
    body: 'Appointments include built-in post-consultation clinical buffers so consultation suites are sanitized and clinicians never rush between patients.',
  },
  {
    number: '03.',
    title: 'Multi-Clinic Architecture by Nexbot Solutions',
    body: 'Aarogyam Skin & Laser Clinic is a fictional demonstration clinic showcasing the Nexbot booking engine—architected from the ground up with clinic-scoped timezones, service durations, and role-based operations ready for dermatology, dental, and aesthetic practices.',
  },
];

export default function AboutPage() {
  const { clinic } = useClinic();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FA]">
      <SiteHeader />

      <main className="flex-1">
        <section className="border-b border-[#D8E1E7] py-14 sm:py-20">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-7">
              <p className="text-xs font-medium tracking-wide text-[#9A6B43]">
                About the Clinic · Demonstration Profile
              </p>
              <h1 className="mt-3 font-display text-[clamp(2rem,3.6vw,3.1rem)] font-semibold leading-[1.1] tracking-tight text-[#182631]">
                Thoughtful dermatology built around clinical clarity and punctual care.
              </h1>
            </div>
            <div className="lg:col-span-5">
              <p className="text-sm leading-relaxed text-[#4E6170]">
                {clinic.name} is a fictional demonstration dermatology practice created for Nexbot
                Solutions to showcase live patient booking, real-time schedule synchronization, and
                protected clinical operations.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-white border-b border-[#D8E1E7] py-14 sm:py-20">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch">
            <div className="md:col-span-7 relative min-h-[280px] sm:min-h-[380px] bg-[#DCE3E8] overflow-hidden">
              <Image
                src="/images/clinic-laser-suite.jpg"
                alt="Reception and laser treatment suite at Aarogyam Skin and Laser Clinic"
                fill
                priority
                sizes="(max-width: 768px) 100vw, 58vw"
                className="object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="md:col-span-5 relative min-h-[280px] sm:min-h-[380px] bg-[#DCE3E8] overflow-hidden">
              <Image
                src="/assets/aistudio/unnamed__7__3da01fb6.jpg"
                alt="Primary dermatology consultation office"
                fill
                sizes="(max-width: 768px) 100vw, 42vw"
                className="object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-24">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-4">
              <h2 className="font-display text-2xl font-semibold text-[#182631]">
                Our Clinical Principles
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#4E6170]">
                Every detail of the clinic—from quiet consultation rooms to strict slot locking—is
                structured around patient respect and medical rigor.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-[#D8E1E7] border-t border-b border-[#D8E1E7]">
              {PILLARS.map((item) => (
                <div key={item.number} className="py-7 flex gap-5">
                  <span className="font-mono text-sm text-[#9A6B43] shrink-0 pt-0.5">
                    {item.number}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#182631]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#4E6170] max-w-[58ch]">
                      {item.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 mt-14 pt-10 border-t border-[#D8E1E7] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div>
              <p className="font-display text-xl font-semibold text-[#182631]">
                Ready to schedule a consultation?
              </p>
              <p className="mt-1 text-sm text-[#4E6170]">
                View real-time availability across our dermatology team.
              </p>
            </div>
            <Link
              href="/book"
              className="inline-flex items-center gap-2 bg-[#1F6E73] px-6 py-3 text-sm font-medium text-white hover:bg-[#165458] transition-colors"
            >
              Book Appointment
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
