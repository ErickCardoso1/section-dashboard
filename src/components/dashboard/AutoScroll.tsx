"use client";
import { useEffect, useRef } from "react";

const PAUSE_MS = 5000;
const SPEED_PX_S = 28;

/**
 * Rola o conteúdo devagar quando ele não cabe no bloco: pausa no topo,
 * desce até o fim, pausa e volta ao topo. Com "reduzir movimento" ativo,
 * avança uma página por vez em vez de deslizar.
 */
export function AutoScroll({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = 0;
    let position = 0;

    const overflow = () => el.scrollHeight - el.clientHeight;

    const down = (t: number) => {
      if (!last) last = t;
      position += ((t - last) / 1000) * SPEED_PX_S;
      last = t;
      if (position >= overflow()) {
        el.scrollTop = overflow();
        timer = setTimeout(back, PAUSE_MS);
        return;
      }
      el.scrollTop = position;
      raf = requestAnimationFrame(down);
    };
    const back = () => {
      el.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      position = 0;
      timer = setTimeout(start, PAUSE_MS + 800);
    };
    const paginate = () => {
      if (el.scrollTop >= overflow() - 2) return back();
      el.scrollTop = Math.min(overflow(), el.scrollTop + el.clientHeight * 0.8);
      timer = setTimeout(paginate, PAUSE_MS * 1.6);
    };
    function start() {
      if (overflow() <= 4) {
        el!.scrollTop = 0;
        timer = setTimeout(start, PAUSE_MS);
        return;
      }
      if (reduce) {
        timer = setTimeout(paginate, PAUSE_MS);
        return;
      }
      last = 0;
      position = el!.scrollTop;
      raf = requestAnimationFrame(down);
    }

    timer = setTimeout(start, PAUSE_MS);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, []);

  return (
    <div ref={ref} className={`scroll ${className}`}>
      {children}
    </div>
  );
}
