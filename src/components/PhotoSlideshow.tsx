import React from 'react';

// Stock photographs are illustrative, not images of research participants.
export const slides = [
  { src: 'archive-heritage.jpg', alt: 'An archival photograph of two people standing indoors', category: 'Historical photographs', credit: null },
  { src: 'modern-portrait.jpg', alt: 'A modern portrait of a smiling woman', category: 'Modern portraits', credit: { name: 'RDNE Stock project / Pexels', url: 'https://www.pexels.com/photo/close-up-shot-of-a-woman-smiling-7951750/' } },
  { src: 'archive-hero.jpg', alt: 'An archival group photograph', category: 'Historical groups', credit: null },
  { src: 'modern-photographer.jpg', alt: 'A contemporary portrait of a photographer holding a camera outdoors', category: 'Contemporary life', credit: { name: 'Muhammad-Taha Ibrahim / Pexels', url: 'https://www.pexels.com/photo/portrait-of-a-photographer-in-abuja-park-30517378/' } },
] as const;

export default function PhotoSlideshow() {
  const [current, setCurrent] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);

  React.useEffect(() => {
    // Do not start automatically when the visitor requests reduced motion.
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!preference.matches) setPlaying(true);
    const onPreferenceChange = (event: MediaQueryListEvent) => { if (event.matches) setPlaying(false); };
    preference.addEventListener('change', onPreferenceChange);
    return () => preference.removeEventListener('change', onPreferenceChange);
  }, []);

  React.useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setCurrent(index => (index + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [playing]);

  const slide = slides[current];
  const base = import.meta.env?.BASE_URL || '/';
  const move = (step: number) => {
    setPlaying(false);
    setCurrent(index => (index + step + slides.length) % slides.length);
  };

  return <figure className="home-hero-figure" aria-roledescription="carousel" aria-label="Illustrative photographs from different eras" onMouseEnter={() => setPlaying(false)} onFocusCapture={() => setPlaying(false)}>
    <div className="home-image-frame" role="group" aria-roledescription="slide" aria-label={`${current + 1} of ${slides.length}: ${slide.category}`}>
      <img key={slide.src} src={`${base}images/${slide.src}`} alt={slide.alt} fetchPriority={current === 0 ? 'high' : 'auto'} />
      <div className="home-image-overlay" aria-hidden="true"><span>FIELDWORK AFRICA</span><span>{slide.category}</span></div>
    </div>
    <figcaption className="home-slideshow-caption">
      <div><strong>{slide.category}</strong><span>Illustrative photograph{slide.credit && <> · <a href={slide.credit.url} target="_blank" rel="noreferrer">{slide.credit.name}</a></>}</span></div>
      <div className="home-slideshow-controls" aria-label="Slideshow controls">
        <button type="button" onClick={() => move(-1)} aria-label="Previous photograph">←</button>
        <span className="home-slide-count" aria-live={playing ? 'off' : 'polite'}>{current + 1} / {slides.length}</span>
        <button type="button" onClick={() => move(1)} aria-label="Next photograph">→</button>
        <button type="button" className="home-slideshow-play" onClick={() => setPlaying(value => !value)} aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}>{playing ? 'Pause' : 'Play'}</button>
      </div>
    </figcaption>
  </figure>;
}
