import { Suspense } from 'react';
import { BookingFlow } from '@/components/booking/BookingFlow';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';

export default function BookAppointmentPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FA]">
      <SiteHeader />

      <main className="flex-1 py-12 sm:py-16">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
          <div className="mb-10">
            <p className="text-xs font-medium tracking-wide text-[#9A6B43]">
              Online Scheduling · Real-Time Availability
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#182631]">
              Book an Appointment
            </h1>
            <p className="mt-2 text-sm text-[#4E6170] max-w-2xl">
              Select a consultation, preferred dermatologist, and open slot. Availability updates
              live and prevents overlapping bookings atomically.
            </p>
          </div>

          <Suspense
            fallback={
              <div className="border border-[#D8E1E7] bg-white p-10 text-sm text-[#4E6170]">
                Loading live booking schedule...
              </div>
            }
          >
            <BookingFlow />
          </Suspense>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
