'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';

const NAV_LINKS = [
  { href: '/about', label: 'About' },
  { href: '/doctors', label: 'Doctors' },
  { href: '/services', label: 'Services' },
  { href: '/contact', label: 'Contact' },
  { href: '/admin', label: 'Staff' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-[#F7F9FA]/95 backdrop-blur-sm border-b border-[#D8E1E7]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line clean brand wordmark */}
        <Link
          href="/"
          className="font-display text-[17px] font-semibold tracking-tight text-[#182631] whitespace-nowrap shrink-0"
        >
          Aarogyam Skin &amp; Laser
        </Link>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4E6170]"
        >
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href || (link.href !== '/' && pathname?.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  active
                    ? 'text-[#182631] border-[#1F6E73]'
                    : 'border-transparent hover:text-[#182631] hover:border-[#D8E1E7]'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action + mobile menu button */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/book"
            className="hidden sm:inline-flex items-center justify-center bg-[#1F6E73] px-4 py-2 text-sm font-medium text-white hover:bg-[#165458] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F6E73]"
          >
            Book Appointment
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-[#182631] hover:bg-[#EEF2F5] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#D8E1E7] bg-white px-6 py-5">
          <nav aria-label="Mobile navigation" className="flex flex-col divide-y divide-[#EEF2F5]">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="py-3 text-base font-medium text-[#182631]"
            >
              Home
            </Link>
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="py-3 text-base font-medium text-[#182631]"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="pt-4">
            <Link
              href="/book"
              onClick={() => setMobileOpen(false)}
              className="flex w-full items-center justify-center bg-[#1F6E73] px-4 py-3 text-sm font-medium text-white hover:bg-[#165458] transition-colors"
            >
              Book Appointment
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
