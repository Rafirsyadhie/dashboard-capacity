import { useEffect, useRef, useState } from 'react';

/**
 * The top of a detail page (back link, title, buttons and the summary tiles) stays on screen
 * while scrolling, on wide screens (2026-12-09, EOS record, Patching finding, Inventory server).
 * Once it sticks it sets data-stuck, and the tiles' second lines (`lg:stuck:hidden`) hide so it
 * stays short; back at the top they show again.
 */
export function StickyDetailHeader({ children }) {
  const ref = useRef(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let frame = 0;
    const check = () => {
      frame = 0;
      setStuck(window.scrollY > 0 && el.getBoundingClientRect().top < 1);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={ref}
      data-stuck={stuck || undefined}
      className="mb-2 bg-background pb-3 lg:sticky lg:top-0 lg:z-20 lg:-mx-6 lg:-mt-3 lg:px-6 lg:pt-3 lg:data-[stuck]:shadow-[0_8px_12px_-10px_rgb(15_23_42/0.22)]"
    >
      {children}
    </div>
  );
}
