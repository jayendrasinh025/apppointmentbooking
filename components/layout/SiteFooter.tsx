'use client';

import Link from 'next/link';
import { useClinic } from '@/components/providers/ClinicProvider';

export function SiteFooter() {
  const { clinic } = useClinic();

  return (
    <footer className="bg-[#182631] text-[#D8E1E7] border-t border-[#273847]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#2C3E4D]">
          <div className="md:col-span-5">
            <p className="font-display text-lg font-semibold text-white tracking-tight">
              {clinic.name}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#A7B7C4] max-w-md">
              Evidence-based medical dermatology, acne management, trichology, and calibrated laser
              care. Built on the Nexbot Solutions multi-clinic scheduling platform.
            </p>
            <p className="mt-4 text-xs text-[#899DAC] leading-relaxed max-w-md">
              Demonstration Notice: Aarogyam Skin &amp; Laser Clinic, its physicians, contact
              details, and sample appointment entries are fictional demonstration records created
              for client evaluation.
            </p>
          </div>

          <div className="md:col-span-3">
            <h2 className="text-xs font-medium tracking-wide text-[#9A6B43] mb-4">Clinic</h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/about" className="text-[#CBD6DF] hover:text-white transition-colors">
                  About the Clinic
                </Link>
              </li>
              <li>
                <Link href="/doctors" className="text-[#CBD6DF] hover:text-white transition-colors">
                  Our Dermatologists
                </Link>
              </li>
              <li>
                <Link href="/services" className="text-[#CBD6DF] hover:text-white transition-colors">
                  Clinical Services
                </Link>
              </li>
              <li>
                <Link href="/book" className="text-[#CBD6DF] hover:text-white transition-colors">
                  Book Appointment
                </Link>
              </li>
              <li>
                <Link href="/admin" className="text-[#CBD6DF] hover:text-white transition-colors">
                  Staff Portal
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h2 className="text-xs font-medium tracking-wide text-[#9A6B43] mb-4">
              Visit &amp; Hours
            </h2>
            <div className="space-y-2.5 text-sm text-[#CBD6DF]">
              <p>{clinic.address}</p>
              <p className="font-mono text-xs text-[#A7B7C4] tabular-nums">{clinic.phone}</p>
              <p className="text-xs text-[#A7B7C4]">{clinic.email}</p>
              <p className="pt-2 text-xs text-[#A7B7C4]">{clinic.hoursSummary}</p>
              <p className="text-xs text-[#899DAC]">Clinic timezone: {clinic.timezone}</p>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#899DAC]">
          <p>© {new Date().getFullYear()} Nexbot Solutions — Clinic Platform Demonstration</p>
          <p>Fictional healthcare data · No real patient records stored</p>
        </div>
      </div>
    </footer>
  );
}
