
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSiteConfig } from '../context/SiteConfigContext';

const defaultSlides = [
    {
        id: 1,
        eyebrow: 'ANKER POWER',
        title: 'Charge Faster, Go Further',
        subtitle: 'Discover trusted Anker chargers, cables and power banks for work, travel and daily use.',
        cta: 'Shop Anker',
        link: '/search?q=anker',
        image: '/home-banner-2026-08-11.png',
        mediaType: 'image',
        active: true,
    },
    {
        id: 2,
        eyebrow: 'SOUNDCORE AUDIO',
        title: 'Sound That Moves With You',
        subtitle: 'Explore Soundcore earbuds and headphones with premium comfort and long battery life.',
        cta: 'Shop Soundcore',
        link: '/search?q=soundcore',
        image: '/home-banner-2026-08-11-slide-2.png',
        mediaType: 'image',
        active: true,
    },
    {
        id: 3,
        eyebrow: 'TECH ESSENTIALS',
        title: 'Premium Electronics, Delivered Fast',
        subtitle: 'From audio to charging gear, shop curated electronics with dependable support across Kenya.',
        cta: 'Shop Tech',
        link: '/search',
        image: '/home-banner-2026-08-11-slide-3.png',
        mediaType: 'image',
        active: true,
    },
];

const HomeSlider = () => {
    const { config } = useSiteConfig();

    const [current, setCurrent] = useState(0);
    const touchStartX = useRef(null);
    const touchEndX = useRef(null);

    const slides = useMemo(() => {
        const configuredSlides = Array.isArray(config?.heroSlides)
            ? [...config.heroSlides].sort(
                (a, b) => (a.order ?? 0) - (b.order ?? 0)
            )
            : [];

        // Use the original homepage banners only when no banners have
        // been configured in the admin panel.
        if (configuredSlides.length === 0) {
            return defaultSlides;
        }

        return configuredSlides.filter((slide) => slide.active !== false);
    }, [config?.heroSlides]);

    useEffect(() => {
        setCurrent(0);
    }, [slides.length]);

    useEffect(() => {
        if (slides.length <= 1) return undefined;

        const timer = setInterval(() => {
            setCurrent((prev) => (prev >= slides.length - 1 ? 0 : prev + 1));
        }, 6000);

        return () => clearInterval(timer);
    }, [slides.length]);

    const nextSlide = () => {
        if (slides.length <= 1) return;
        setCurrent((prev) => (prev >= slides.length - 1 ? 0 : prev + 1));
    };

    const prevSlide = () => {
        if (slides.length <= 1) return;
        setCurrent((prev) => (prev === 0 ? slides.length - 1 : prev - 1));
    };

    const handleTouchStart = (e) => {
        touchStartX.current = e.targetTouches[0].clientX;
    };

    const handleTouchMove = (e) => {
        touchEndX.current = e.targetTouches[0].clientX;
    };

    const handleTouchEnd = () => {
        if (touchStartX.current === null || touchEndX.current === null) return;

        const diff = touchStartX.current - touchEndX.current;

        if (Math.abs(diff) > 50) {
            if (diff > 0) nextSlide();
            else prevSlide();
        }

        touchStartX.current = null;
        touchEndX.current = null;
    };

    if (slides.length === 0) {
        return null;
    }

    const activeSlide = slides[current] || slides[0];
    const slideLink = activeSlide.link || '/search';
    const isExternalLink = /^https?:\/\//i.test(slideLink);

    return (
        <div
            className="home-slider"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
        >
            <AnimatePresence mode="wait">
                <motion.div
                    key={current}
                    className="slide"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.8 }}
                    style={{
                        backgroundImage:
                            activeSlide.mediaType === 'video'
                                ? 'none'
                                : `url(${activeSlide.image})`,
                    }}
                >
                    {activeSlide.mediaType === 'video' && activeSlide.videoUrl && (
                        <video
                            key={activeSlide.videoUrl}
                            src={activeSlide.videoUrl}
                            poster={activeSlide.posterImage || undefined}
                            autoPlay
                            muted
                            loop
                            playsInline
                            preload="metadata"
                            aria-label={activeSlide.title || 'Homepage banner video'}
                            style={{
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                zIndex: 0,
                                pointerEvents: 'none',
                            }}
                        />
                    )}

                    {isExternalLink ? (
                        <a
                            href={slideLink}
                            aria-label={activeSlide.title || 'Homepage banner'}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                                position: 'absolute',
                                inset: 0,
                                zIndex: 1,
                            }}
                        />
                    ) : (
                        <Link
                            to={slideLink}
                            aria-label={activeSlide.title || 'Homepage banner'}
                            style={{
                                position: 'absolute',
                                inset: 0,
                                zIndex: 1,
                            }}
                        />
                    )}
                </motion.div>
            </AnimatePresence>

            {slides.length > 1 && (
                <>
                    <div className="slider-controls">
                        <button
                            onClick={prevSlide}
                            className="control-btn"
                            aria-label="Previous banner"
                        >
                            <ChevronLeft size={24} />
                        </button>

                        <button
                            onClick={nextSlide}
                            className="control-btn"
                            aria-label="Next banner"
                        >
                            <ChevronRight size={24} />
                        </button>
                    </div>

                    <div className="slider-dots">
                        {slides.map((slide, index) => (
                            <div
                                key={slide._id || slide.id || index}
                                className={`dot ${index === current ? 'active' : ''}`}
                                onClick={() => setCurrent(index)}
                                role="button"
                                tabIndex={0}
                                aria-label={`Go to banner ${index + 1}`}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        setCurrent(index);
                                    }
                                }}
                            />
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

export default HomeSlider;
