import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PenForgeTrailer } from './trailer/PenForgeTrailer';
import { CinematicFooter } from './components/ui/motion-footer';
import ScrollFloat from './components/ui/ScrollFloat';
import {
  getSceneAtTime,
  TRAILER_DURATION,
  TRAILER_SCENES,
} from './trailer/scenes';

export default function App() {
  const scrollProgressRef = useRef(0);
  const footerProgressRef = useRef(0);
  const [time, setTime] = useState(0);
  const [footerFade, setFooterFade] = useState(0);
  const [webglError, setWebglError] = useState(false);

  const activeScene = useMemo(() => getSceneAtTime(time), [time]);

  const lastFooterFadeRef = useRef(0);

  useEffect(() => {
    let rafId = 0;

    const updateScroll = () => {
      rafId = 0;
      const footerEl = document.getElementById('site-footer');
      const footerH = footerEl ? footerEl.offsetHeight : 0;
      const trackHeight = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight - footerH,
      );
      scrollProgressRef.current = Math.max(0, Math.min(1, window.scrollY / trackHeight));

      if (footerEl) {
        const rect = footerEl.getBoundingClientRect();
        const enterRatio = (window.innerHeight - rect.top) / Math.max(1, window.innerHeight);
        const clamped = Math.max(0, Math.min(1, enterRatio));
        footerProgressRef.current = clamped;
        if (
          Math.abs(clamped - lastFooterFadeRef.current) > 0.005 ||
          (clamped === 0 && lastFooterFadeRef.current !== 0) ||
          (clamped === 1 && lastFooterFadeRef.current !== 1)
        ) {
          lastFooterFadeRef.current = clamped;
          setFooterFade(clamped);
        }
      } else {
        footerProgressRef.current = 0;
        if (lastFooterFadeRef.current !== 0) {
          lastFooterFadeRef.current = 0;
          setFooterFade(0);
        }
      }
    };

    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(updateScroll);
    };

    updateScroll();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  const scrollToScene = useCallback((startTime: number) => {
    const footerEl = document.getElementById('site-footer');
    const footerH = footerEl ? footerEl.offsetHeight : 0;
    const trackHeight = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight - footerH,
    );
    const targetY = (startTime / TRAILER_DURATION) * trackHeight;
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  }, []);

  const handleTimeUpdate = useCallback((nextTime: number) => {
    setTime(nextTime);
  }, []);

  const titleClassByAlignment = () => {
    switch (activeScene.alignment) {
      case 'bottom-left':
        return 'bottom-10 left-6 right-6 sm:right-auto sm:bottom-12 sm:left-12 lg:left-14 max-w-md lg:max-w-lg text-left items-start';
      case 'top-left':
        return 'bottom-10 left-6 right-6 sm:bottom-auto sm:right-auto sm:top-24 sm:left-12 lg:left-14 max-w-md text-left items-start';
      case 'top-right':
        return 'bottom-10 left-6 right-6 sm:bottom-auto sm:left-auto sm:top-24 sm:right-12 lg:right-14 max-w-md text-left sm:text-right items-start sm:items-end';
      case 'bottom-right':
        return 'bottom-10 left-6 right-6 sm:left-auto sm:bottom-12 sm:right-12 lg:right-14 max-w-md lg:max-w-lg text-left sm:text-right items-start sm:items-end';
      case 'top-center':
        return 'top-16 sm:top-20 left-1/2 -translate-x-1/2 max-w-2xl w-full px-6 text-center items-center';
    }
  };

  const scrimClassByAlignment = () => {
    switch (activeScene.alignment) {
      case 'bottom-left':
        return 'cinema-scrim-bl';
      case 'top-left':
        return 'cinema-scrim-tl';
      case 'top-right':
        return 'cinema-scrim-tr';
      case 'bottom-right':
        return 'cinema-scrim-br';
      case 'top-center':
        return 'cinema-scrim-top';
    }
  };

  const isClosing = activeScene.id === 8;
  const overlayOpacity = Math.max(0, Math.min(1, 1 - footerFade * 3.4));

  const renderSceneTitle = () => {
    if (activeScene.id === 2) {
      return (
        <>
          <ScrollFloat
            as="span"
            mode="reveal"
            effect="blur"
            splitBy="words"
            fromColor="#CBB28A"
            animationDuration={0.85}
            ease="power3.out"
            stagger={0.08}
            distance={60}
            stretch={1}
            containerClassName="block overflow-visible"
            textClassName="font-sacramento text-4xl sm:text-5xl leading-[1.28] text-[#EFE2CC]"
          >
            Introducing
          </ScrollFloat>
          <ScrollFloat
            as="span"
            mode="reveal"
            effect="float"
            splitBy="words"
            fromColor="#CBB28A"
            animationDuration={0.95}
            ease="power3.out"
            stagger={0.08}
            distance={80}
            stretch={1.25}
            delay={0.14}
            containerClassName="block overflow-visible -mt-1"
            textClassName="font-brand text-6xl sm:text-7xl leading-[1.22] text-[#EFE2CC] pb-1"
          >
            PenForge
          </ScrollFloat>
        </>
      );
    }
    if (isClosing) {
      return (
        <>
          <ScrollFloat
            as="span"
            mode="reveal"
            effect="float"
            splitBy="words"
            fromColor="#CBB28A"
            animationDuration={0.95}
            ease="power3.out"
            stagger={0.08}
            distance={85}
            stretch={1.22}
            containerClassName="block overflow-visible"
            textClassName="font-brand text-5xl sm:text-7xl leading-[1.22] text-[#EFE2CC] pb-1"
          >
            PenForge
          </ScrollFloat>
          <ScrollFloat
            as="span"
            mode="reveal"
            effect="blur"
            splitBy="words"
            fromColor="#CBB28A"
            animationDuration={0.85}
            ease="power3.out"
            stagger={0.05}
            distance={50}
            stretch={1}
            delay={0.14}
            containerClassName="block overflow-visible"
            textClassName="font-sacramento text-3xl sm:text-5xl leading-[1.26] text-[#EFE2CC]/95"
          >
            Turn your handwriting into real fonts.
          </ScrollFloat>
        </>
      );
    }
    const titleEffect =
      activeScene.id === 3
        ? 'flip'
        : activeScene.id === 4
          ? 'wave'
          : activeScene.id === 5
            ? 'blur'
            : activeScene.id === 6
              ? 'float'
              : activeScene.id === 7
                ? 'scatter'
                : 'float';
    return (
      <ScrollFloat
        as="span"
        mode="reveal"
        effect={titleEffect}
        splitBy="words"
        fromColor="#CBB28A"
        animationDuration={0.88}
        ease="power3.out"
        stagger={0.055}
        distance={72}
        stretch={1.25}
        containerClassName="block overflow-visible"
        textClassName="font-sacramento font-normal leading-[1.28] text-4xl sm:text-5xl lg:text-[56px] py-1"
      >
        {activeScene.title}
      </ScrollFloat>
    );
  };

  return (
    <div className="relative w-full bg-[#0D0C0A] text-[#EFE2CC]">
      {/* Base Warm Ambient Glow & Corner Scrims (behind footer when footer slides in) */}
      <div
        className="pointer-events-none fixed inset-0 z-[2] transition-all duration-700"
        style={{ background: activeScene.glow, opacity: overlayOpacity }}
      />
      <div
        className="pointer-events-none fixed inset-0 z-[3] cinema-vignette"
        style={{ opacity: overlayOpacity }}
      />
      <div
        className={`pointer-events-none fixed inset-0 z-[4] transition-opacity duration-500 ${
          activeScene.alignment === 'top-center' ? 'block' : 'hidden sm:block'
        } ${scrimClassByAlignment()}`}
        style={{ opacity: overlayOpacity }}
      />
      {activeScene.alignment !== 'top-center' && (
        <div
          className="pointer-events-none fixed inset-x-0 bottom-0 z-[4] h-60 sm:hidden cinema-scrim-bottom"
          style={{ opacity: overlayOpacity }}
        />
      )}

      {/* Minimal Top Bar — Lavishly Yours App Name Only */}
      <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-6 px-6 sm:px-10 py-4 bg-gradient-to-b from-[#0D0C0A]/75 to-transparent">
        <button
          type="button"
          onClick={() => scrollToScene(0)}
          className="font-brand text-4xl sm:text-[42px] leading-none text-[#EFE2CC] text-legible whitespace-nowrap shrink-0 cursor-pointer hover:text-[#CBB28A] transition-colors"
        >
          PenForge
        </button>

        <nav className="hidden lg:flex items-center gap-6 font-ui text-xs font-medium tracking-wide text-[#EFE2CC]/80">
          {TRAILER_SCENES.filter((s) => [1, 3, 4, 5, 6, 7].includes(s.id)).map((item) => {
            const isActive = activeScene.id === item.id && footerFade < 0.2;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToScene(item.start + 0.8)}
                className={`whitespace-nowrap shrink-0 pb-0.5 cursor-pointer transition-colors hover:text-[#EFE2CC] ${
                  isActive
                    ? 'text-[#EFE2CC] border-b border-[#CBB28A]'
                    : 'border-b border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Scrolling Track (z-10) — Footer slides UP right behind the floating z-20 3D devices! */}
      <div className="relative z-10">
        <main aria-label="Scrollable PenForge cinematic story" className="relative">
          {TRAILER_SCENES.map((scene) => (
            <section
              key={scene.id}
              id={`scene-${scene.id}`}
              className="h-[115vh] w-full"
              aria-label={scene.label}
            />
          ))}
        </main>

        {/* PenForge Motion Footer — curtain reveal rising cleanly behind the miniature floating 3D devices */}
        <CinematicFooter />
      </div>

      {/* Fixed Transparent 3D Stage (z-20, pointer-events-none) — Devices float directly UPON the rising footer! */}
      {!webglError ? (
        <PenForgeTrailer
          scrollProgressRef={scrollProgressRef}
          footerProgressRef={footerProgressRef}
          onTimeUpdate={handleTimeUpdate}
          onWebglError={() => setWebglError(true)}
        />
      ) : (
        <div className="fixed inset-0 z-20 pointer-events-none flex flex-col items-center justify-center bg-[#0D0C0A] p-8 text-center">
          <h1 className="font-brand text-6xl text-[#EFE2CC]">PenForge</h1>
          <p className="font-ui mt-4 max-w-md text-sm text-[#E8D8BE]">
            WebGL is unavailable in this browser context. Please enable hardware acceleration.
          </p>
        </div>
      )}

      {/* Responsive Scene Typography: ScrollFloat animations on Sacramento headings & DM Sans subtitles */}
      <div
        key={activeScene.id}
        className={`pointer-events-none fixed z-30 flex flex-col gap-1.5 transition-opacity duration-300 ${titleClassByAlignment()}`}
        style={{ opacity: overlayOpacity }}
      >
        <h1 className="text-legible text-[#EFE2CC]" style={{ textWrap: 'balance' }}>
          {renderSceneTitle()}
        </h1>

        <ScrollFloat
          as="p"
          mode="reveal"
          effect="blur"
          splitBy="words"
          fromColor="#CBB28A"
          animationDuration={0.78}
          ease="power2.out"
          stagger={0.025}
          distance={45}
          stretch={1}
          delay={0.22}
          containerClassName="overflow-visible"
          textClassName={`font-ui font-normal text-legible leading-relaxed text-[#EFE2CC]/92 ${
            isClosing
              ? 'text-xs sm:text-sm tracking-wide text-[#E8D8BE]'
              : 'text-xs sm:text-sm md:text-[15px] max-w-md'
          }`}
        >
          {activeScene.subtitle}
        </ScrollFloat>
      </div>
    </div>
  );
}
