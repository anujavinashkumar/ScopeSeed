import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/** Animate only after an observation succeeds; content is visible by default. */
export function HomeReveal({
  children,
  direction = "up",
  delay = 0,
}: {
  children: ReactNode;
  direction?: "up" | "left" | "right" | "top";
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (
      !element ||
      !window.IntersectionObserver ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          if (element.dataset.revealed !== "complete")
            element.dataset.revealed = "true";
          observer.disconnect();
        }
      },
      { threshold: 0, rootMargin: "0px 0px 24px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className="home-reveal"
      data-direction={direction}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget)
          event.currentTarget.dataset.revealed = "complete";
      }}
      onFocusCapture={(event) => {
        event.currentTarget.dataset.revealed = "complete";
      }}
      style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}
