"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export function MediaShelf({ title, children }: { title: string; children: ReactNode }) {
  const rail = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const el = rail.current!;
    function measure() {
      const start = el.scrollLeft <= 1;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
      setEdges((old) => (old.start === start && old.end === end ? old : { start, end }));
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    el.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [children]);

  return (
    <section aria-label={title} className="min-w-0">
      <div className="mb-4 flex min-h-10 items-center justify-between gap-2">
        <h2 className="media-heading">{title}</h2>
        {!(edges.start && edges.end) && (
          <div className="flex gap-1">
            {[-1, 1].map((direction) => {
              const back = direction < 0;
              const Icon = back ? ChevronLeft : ChevronRight;
              return (
                <button
                  key={direction}
                  type="button"
                  className="media-control border border-border"
                  aria-label={(back ? "Previous " : "Next ") + title}
                  disabled={back ? edges.start : edges.end}
                  onClick={() => {
                    const el = rail.current!;
                    el.scrollBy({ left: direction * el.clientWidth * 0.9 });
                  }}
                >
                  <Icon size={18} aria-hidden />
                </button>
              );
            })}
          </div>
        )}
      </div>
      <ul ref={rail} className="media-rail">
        {children}
      </ul>
    </section>
  );
}
