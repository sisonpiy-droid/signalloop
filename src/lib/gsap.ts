import gsap from "gsap";

export { gsap };

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function animateStaggerReveal(
  targets: gsap.TweenTarget,
  options?: {
    y?: number;
    duration?: number;
    stagger?: number;
    delay?: number;
  }
): gsap.core.Tween | null {
  if (prefersReducedMotion()) return null;
  return gsap.fromTo(
    targets,
    {
      opacity: 0,
      y: options?.y ?? 14,
    },
    {
      opacity: 1,
      y: 0,
      duration: options?.duration ?? 0.5,
      stagger: options?.stagger ?? 0.06,
      delay: options?.delay ?? 0,
      ease: "power3.out",
      clearProps: "transform,opacity",
    }
  );
}

export function animateNumericCounter(
  el: HTMLElement | null,
  fromValue: number,
  toValue: number,
  options?: {
    duration?: number;
    decimals?: number;
    prefix?: string;
    suffix?: string;
  }
): gsap.core.Tween | null {
  if (!el) return null;
  const decimals = options?.decimals ?? 0;
  const prefix = options?.prefix ?? "";
  const suffix = options?.suffix ?? "";

  const format = (v: number) =>
    `${prefix}${decimals > 0 ? v.toFixed(decimals) : Math.round(v)}${suffix}`;

  if (prefersReducedMotion() || fromValue === toValue) {
    el.textContent = format(toValue);
    return null;
  }

  const counter = { val: fromValue };
  return gsap.to(counter, {
    val: toValue,
    duration: options?.duration ?? 0.65,
    ease: "power2.out",
    onUpdate: () => {
      el.textContent = format(counter.val);
    },
  });
}
