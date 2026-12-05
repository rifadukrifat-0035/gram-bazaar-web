"use client";
import { useEffect } from "react";
/** Progressive enhancement: content is visible before JS and if the observer fails. */
export default function EditorialMotion({ route }: { route: string }) {
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const animations: Animation[] = [];
    let observer: IntersectionObserver | undefined;
    const stop = () => {
      observer?.disconnect();
      animations.forEach((animation) => animation.cancel());
    };
    if (!preference.matches && "IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries)
            if (entry.isIntersecting) {
              const element = entry.target as HTMLElement;
              if (element.animate)
                animations.push(
                  element.animate(
                    [
                      { opacity: 0.82, transform: "translateY(14px)" },
                      { opacity: 1, transform: "translateY(0)" },
                    ],
                    {
                      duration: 480,
                      easing: "cubic-bezier(.2,.7,.2,1)",
                      fill: "none",
                    },
                  ),
                );
              observer?.unobserve(element);
            }
        },
        { threshold: 0.08 },
      );
      document
        .querySelectorAll(
          "main > section, main > div > section, [data-editorial-reveal]",
        )
        .forEach((element) => observer?.observe(element));
    }
    preference.addEventListener("change", stop);
    return () => {
      stop();
      preference.removeEventListener("change", stop);
    };
  }, [route]);
  return null;
}
