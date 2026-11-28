'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { useClinic } from '@/components/providers/ClinicProvider';
import { submitContactInquiry } from '@/lib/clinic-service';

export default function ContactPage() {
  const { clinic } = useClinic();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await submitContactInquiry(clinic.id, { name, phone, email, message });
      setSubmitted(true);
      setName('');
      setPhone('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send your message right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FA]">
      <SiteHeader />

      <main className="flex-1 py-14 sm:py-20">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-14">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium tracking-wide text-[#9A6B43]">
              Contact &amp; Location · Demonstration Info
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#182631]">
              Reach our clinic front desk.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#4E6170]">
              Have a question about laser preparation, follow-up intervals, or directions? Send a
              message below or reserve your appointment directly online.
            </p>

            <div className="mt-10 divide-y divide-[#D8E1E7] border-t border-b border-[#D8E1E7] text-sm">
              <div className="py-4 flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#1F6E73] mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-[#182631]">Clinic Address</p>
                  <p className="mt-1 text-[#4E6170]">{clinic.address}</p>
                </div>
              </div>
              <div className="py-4 flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#1F6E73] mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-[#182631]">Front Desk Phone</p>
                  <p className="mt-1 font-mono text-xs tabular-nums text-[#4E6170]">
                    {clinic.phone}
                  </p>
                </div>
              </div>
              <div className="py-4 flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#1F6E73] mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-[#182631]">Email &amp; Hours</p>
                  <p className="mt-1 text-[#4E6170]">{clinic.email}</p>
                  <p className="mt-1 text-xs text-[#526472]">{clinic.hoursSummary}</p>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <Link
                href="/book"
                className="inline-flex items-center justify-center bg-[#1F6E73] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#165458] transition-colors"
              >
                Book an Appointment Online
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#D8E1E7] p-7 sm:p-10">
            <h2 className="font-display text-xl font-semibold text-[#182631]">Send an Inquiry</h2>
            <p className="mt-1 text-sm text-[#4E6170]">
              Please avoid sharing sensitive personal medical history in general inquiries.
            </p>

            {submitted ? (
              <div className="mt-8 border border-[#15803D]/30 bg-[#F0FDF4] p-6">
                <div className="flex items-center gap-2.5 text-[#15803D]">
                  <CheckCircle2 className="w-5 h-5" />
                  <p className="font-medium text-sm">Inquiry received by front desk</p>
                </div>
                <p className="mt-2 text-sm text-[#374151]">
                  Thank you for reaching out. Our clinic coordinator will respond during working
                  hours.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="mt-4 text-sm font-medium text-[#1F6E73] hover:underline"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block text-xs font-medium text-[#182631] mb-1.5"
                    >
                      Full Name *
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full border border-[#CBD5DC] bg-[#FBFDFF] px-3.5 py-2.5 text-sm text-[#182631] focus:border-[#1F6E73] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-phone"
                      className="block text-xs font-medium text-[#182631] mb-1.5"
                    >
                      Phone Number *
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      required
                      maxLength={24}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98250 00000"
                      className="w-full border border-[#CBD5DC] bg-[#FBFDFF] px-3.5 py-2.5 text-sm text-[#182631] focus:border-[#1F6E73] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-xs font-medium text-[#182631] mb-1.5"
                  >
                    Email Address (Optional)
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    maxLength={120}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full border border-[#CBD5DC] bg-[#FBFDFF] px-3.5 py-2.5 text-sm text-[#182631] focus:border-[#1F6E73] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-medium text-[#182631] mb-1.5"
                  >
                    Message *
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    required
                    maxLength={1000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can our clinic desk help you?"
                    className="w-full border border-[#CBD5DC] bg-[#FBFDFF] px-3.5 py-2.5 text-sm text-[#182631] focus:border-[#1F6E73] focus:outline-none"
                  />
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-4 py-3"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center bg-[#1F6E73] px-6 py-3 text-sm font-medium text-white hover:bg-[#165458] disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Sending inquiry...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
