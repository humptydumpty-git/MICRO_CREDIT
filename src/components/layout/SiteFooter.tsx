import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t bg-white py-6 px-4 text-center text-xs sm:text-sm text-gray-600 mt-auto">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="font-medium text-gray-800">
          Developed By <span className="text-teal-700 font-semibold">Hump Credit</span>
        </p>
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
