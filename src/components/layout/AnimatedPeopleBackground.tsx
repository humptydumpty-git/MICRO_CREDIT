"use client";

import { useEffect, useState } from "react";

const SLIDES = [
  {
    src: "/images/bg-farmer.jpg",
    alt: "Ghanaian farmer in cocoa and maize field",
    label: "Farmers & Agribusiness",
  },
  {
    src: "/images/bg-market-woman.jpg",
    alt: "Ghanaian market woman trader with fresh produce",
    label: "Market Women & Traders",
  },
  {
    src: "/images/bg-office-worker.jpg",
    alt: "Ghanaian office worker and small business professional",
    label: "Office Workers & Entrepreneurs",
  },
];

export function AnimatedPeopleBackground() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none bg-teal-950"
    >
      {SLIDES.map((slide, idx) => {
        const isActive = idx === activeIndex;
        return (
          <div
            key={slide.src}
            className={`absolute inset-0 transition-opacity duration-[1800ms] ease-in-out ${
              isActive ? "opacity-80" : "opacity-0"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={slide.src}
              alt={slide.alt}
              className="w-full h-full object-cover object-center animate-ken-burns"
            />
          </div>
        );
      })}

      {/* Light translucent scrim so photos remain vivid & clear while cards pop */}
      <div className="absolute inset-0 bg-gradient-to-br from-teal-950/20 via-white/20 to-amber-100/20" />
    </div>
  );
}
