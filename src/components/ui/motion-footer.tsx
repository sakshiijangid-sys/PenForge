import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { cn } from '@/src/lib/utils';
import ScrollFloat from '@/src/components/ui/ScrollFloat';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export type MagneticButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    as?: React.ElementType;
  };

export const MagneticButton = React.forwardRef<HTMLElement, MagneticButtonProps>(
  ({ className, children, as: Component = 'button', ...props }, forwardedRef) => {
    const localRef = useRef<HTMLElement>(null);

    useEffect(() => {
      if (typeof window === 'undefined') return;
      const element = localRef.current;
      if (!element) return;

      const ctx = gsap.context(() => {
        const handleMouseMove = (e: MouseEvent) => {
          const rect = element.getBoundingClientRect();
          const h = rect.width / 2;
          const w = rect.height / 2;
          const x = e.clientX - rect.left - h;
          const y = e.clientY - rect.top - w;

          gsap.to(element, {
            x: x * 0.32,
            y: y * 0.32,
            rotationX: -y * 0.12,
            rotationY: x * 0.12,
            scale: 1.03,
            ease: 'power2.out',
            duration: 0.4,
          });
        };

        const handleMouseLeave = () => {
          gsap.to(element, {
            x: 0,
            y: 0,
            rotationX: 0,
            rotationY: 0,
            scale: 1,
            ease: 'elastic.out(1, 0.3)',
            duration: 1.1,
          });
        };

        element.addEventListener('mousemove', handleMouseMove as EventListener);
        element.addEventListener('mouseleave', handleMouseLeave);

        return () => {
          element.removeEventListener('mousemove', handleMouseMove as EventListener);
          element.removeEventListener('mouseleave', handleMouseLeave);
        };
      }, element);

      return () => ctx.revert();
    }, []);

    return (
      <Component
        ref={(node: HTMLElement | null) => {
          localRef.current = node;
          if (typeof forwardedRef === 'function') forwardedRef(node);
          else if (forwardedRef) {
            (forwardedRef as React.MutableRefObject<HTMLElement | null>).current = node;
          }
        }}
        className={cn('cursor-pointer', className)}
        {...props}
      >
        {children}
      </Component>
    );
  },
);
MagneticButton.displayName = 'MagneticButton';

const MarqueeItem = () => (
  <div className="flex items-center space-x-10 px-6">
    <span>103 Smooth Brushes</span>
    <span className="text-[#CBB28A]/70">✦</span>
    <span>63 Chat Text Styles</span>
    <span className="text-[#CBB28A]/70">✦</span>
    <span>12 Icon &amp; Kaomoji Packs</span>
    <span className="text-[#CBB28A]/70">✦</span>
    <span>Exact-Font Stickers</span>
    <span className="text-[#CBB28A]/70">✦</span>
    <span>Real .ttf Export</span>
    <span className="text-[#CBB28A]/70">✦</span>
    <span>100% Private &amp; Offline</span>
    <span className="text-[#CBB28A]/70">✦</span>
  </div>
);

interface CinematicFooterProps {
  apkUrl?: string;
}

export function CinematicFooter({ apkUrl = '/PenForge.apk' }: CinematicFooterProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'missing'>('idle');
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !wrapperRef.current) return;
    const node = wrapperRef.current;

    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
      },
      { threshold: 0.18 },
    );
    io.observe(node);

    const ctx = gsap.context(() => {
      gsap.fromTo(
        linksRef.current,
        { y: 26, opacity: 0.25 },
        {
          y: 0,
          opacity: 1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: node,
            start: 'top 55%',
            end: 'bottom bottom',
            scrub: 1.5,
          },
        },
      );
    }, wrapperRef);

    return () => {
      io.disconnect();
      ctx.revert();
    };
  }, []);

  const handleDownloadApk = async () => {
    try {
      const res = await fetch(apkUrl, { method: 'HEAD' });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || contentType.includes('text/html')) {
        setDownloadStatus('missing');
        return;
      }
      setDownloadStatus('idle');
      const link = document.createElement('a');
      link.href = apkUrl;
      link.download = 'PenForge.apk';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      setDownloadStatus('missing');
    }
  };

  return (
    <div
      ref={wrapperRef}
      id="site-footer"
      className="relative h-screen w-full"
      style={{ clipPath: 'polygon(0% 0, 100% 0%, 100% 100%, 0 100%)' }}
    >
      {/* Curtain-reveal footer rising cleanly BEHIND the miniature floating 3D devices */}
      <footer className="fixed bottom-0 left-0 flex h-screen w-full flex-col justify-end overflow-hidden bg-[#0D0C0A] text-[#EFE2CC] cinematic-footer-wrapper border-t border-[#CBB28A]/20">
        {/* Warm studio aurora glow positioned behind the floating 3D devices zone */}
        <div className="footer-aurora absolute left-1/2 top-[28%] h-[48vh] w-[78vw] -translate-x-1/2 -translate-y-1/2 animate-footer-breathe rounded-[50%] blur-[72px] pointer-events-none z-0" />
        <div className="footer-bg-grid absolute inset-0 z-0 pointer-events-none opacity-65" />

        {/* Diagonal bronze-trimmed marquee placed below the upper floating 3D devices */}
        <div className="absolute top-[52%] sm:top-[43%] left-0 w-full overflow-hidden border-y border-[#CBB28A]/25 bg-[#12100C]/85 py-3 sm:py-3.5 z-10 -rotate-1 scale-105">
          <div className="flex w-max animate-footer-scroll-marquee font-ui text-[10px] sm:text-xs font-semibold tracking-[0.26em] text-[#E8D8BE]/82 uppercase">
            <MarqueeItem />
            <MarqueeItem />
          </div>
        </div>

        {/* Lower Motion Footer Content — ScrollFloat heading, subtle download icon, and visible PenForge watermark */}
        <div className="relative z-10 flex flex-col items-center justify-end px-6 pb-6 sm:pb-8 pt-2 w-full max-w-4xl mx-auto">
          {inView ? (
            <ScrollFloat
              key="footer-h2-in"
              as="h2"
              mode="reveal"
              effect="wave"
              splitBy="words"
              fromColor="#CBB28A"
              animationDuration={0.95}
              ease="power3.out"
              stagger={0.07}
              distance={65}
              stretch={1.25}
              containerClassName="mb-2 sm:mb-3 overflow-visible"
              textClassName="font-sacramento text-4xl sm:text-5xl md:text-6xl leading-[1.35] pt-2 pb-3 px-4 footer-text-glow text-center"
            >
              Ready to forge your hand?
            </ScrollFloat>
          ) : (
            <h2 className="mb-2 sm:mb-3 opacity-0 font-sacramento text-4xl sm:text-5xl md:text-6xl leading-[1.35] pt-2 pb-3 px-4 text-center">
              Ready to forge your hand?
            </h2>
          )}

          <div ref={linksRef} className="flex flex-col items-center gap-3 w-full">
            <div className="flex flex-wrap justify-center gap-3 sm:gap-4 w-full">
              <MagneticButton
                as="button"
                type="button"
                onClick={handleDownloadApk}
                className="group footer-glass-pill px-8 sm:px-10 py-3 sm:py-3.5 rounded-full text-[#EFE2CC] font-ui font-medium text-xs sm:text-sm tracking-[0.06em] flex items-center gap-2.5"
              >
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-[#CBB28A]/35 bg-[#CBB28A]/10 transition-colors duration-300 group-hover:border-[#CBB28A]/70 group-hover:bg-[#CBB28A]/20">
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    className="w-3 h-3 text-[#CBB28A] transition-transform duration-300 group-hover:translate-y-[1px]"
                    aria-hidden="true"
                  >
                    <path
                      d="M8 2.5v7.2m0 0-2.6-2.6M8 9.7l2.6-2.6M3.2 12.6h9.6"
                      stroke="currentColor"
                      strokeWidth="1.25"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span>Download and design now</span>
              </MagneticButton>
            </div>
            {downloadStatus === 'missing' && (
              <p className="font-ui text-xs text-[#E8D8BE]/78 text-center max-w-sm mt-1">
                Place your PenForge APK at <code className="text-[#CBB28A]">public/PenForge.apk</code> to enable direct Android downloads.
              </p>
            )}
          </div>

          {/* Clearly visible, unclipped PenForge app name signature inside the footer */}
          {inView ? (
            <ScrollFloat
              key="footer-brand-in"
              as="div"
              mode="reveal"
              effect="float"
              splitBy="words"
              animationDuration={1.05}
              ease="power3.out"
              stagger={0.04}
              distance={55}
              stretch={1.18}
              delay={0.18}
              containerClassName="mt-2 sm:mt-3 overflow-visible"
              textClassName="footer-giant-bg-text font-brand whitespace-nowrap pointer-events-none select-none text-center"
            >
              PenForge
            </ScrollFloat>
          ) : (
            <div className="mt-2 sm:mt-3 opacity-0 footer-giant-bg-text font-brand whitespace-nowrap pointer-events-none select-none text-center">
              PenForge
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
