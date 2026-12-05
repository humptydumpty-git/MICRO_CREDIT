import Link from "next/link";

export function HumpLogoMark({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#0F766E" />
      <path
        d="M8 22V10H11.5V14.5C12.7 13.4 14.3 12.8 16.2 12.8C19.9 12.8 22.5 15.1 22.5 19.1V22H19V19.3C19 17.1 17.7 15.8 15.5 15.8C13.2 15.8 11.5 17.3 11.5 19.6V22H8Z"
        fill="white"
      />
      <circle cx="23.5" cy="9.5" r="2.2" fill="#F59E0B" />
    </svg>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t bg-white py-5 px-4 text-xs sm:text-sm text-gray-600 mt-auto print:hidden">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-medium text-gray-800">
          <HumpLogoMark className="w-5 h-5 shrink-0" />
          <span>
            Developed by{" "}
            <span className="text-teal-700 font-bold tracking-tight">Hump</span>
          </span>
        </div>
        <nav className="flex flex-wrap items-center justify-center gap-4 text-gray-500">
          <Link href="/legal/privacy" className="hover:text-teal-700 hover:underline">
            Privacy Policy
          </Link>
          <Link href="/legal/terms" className="hover:text-teal-700 hover:underline">
            Terms &amp; Conditions
          </Link>
          <Link href="/legal/compliance" className="hover:text-teal-700 hover:underline">
            Legal Terms
          </Link>
        </nav>
      </div>
    </footer>
  );
}
