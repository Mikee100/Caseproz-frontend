
import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../utils/apiClient';
import { useSiteConfig } from '../../context/SiteConfigContext';

const API_URL = import.meta.env.VITE_API_URL;

const createEmptySlide = (order) => ({
    title: '',
    subtitle: '',
    image: '',
    mediaType: 'image',
    videoUrl: '',
    posterImage: '',
    order,
    cta: '',
    link: '/search',
    color: '#ffffff',
    active: true,
});

const HeroBanners = () => {
    const { config, setConfig, loading: configLoading, error: configError } = useSiteConfig();

    const [slides, setSlides] = useState([]);
    const [editingIndex, setEditingIndex] = useState(null);
    const [draggedIndex, setDraggedIndex] = useState(null);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState({});
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        if (!config) return;

        const configuredSlides = Array.isArray(config.heroSlides)
            ? [...config.heroSlides].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            : [];

        setSlides(configuredSlides);
        setEditingIndex(null);
    }, [config]);

    const updateSlide = (index, field, value) => {
        setSlides((current) =>
            current.map((slide, i) =>
                i === index ? { ...slide, [field]: value } : slide
            )
        );
        setMessage('');
    };

    const addSlide = () => {
        const newIndex = slides.length;
        setSlides((current) => [...current, createEmptySlide(current.length)]);
        setEditingIndex(newIndex);
        setMessage('');
        setError('');
    };

    const removeSlide = (index) => {
        if (!window.confirm('Delete this banner? Remember to save your changes.')) return;

        setSlides((current) => current.filter((_, i) => i !== index));
        setEditingIndex(null);
        setMessage('');
        setError('');
    };

    const moveSlide = (from, to) => {
        if (to < 0 || to >= slides.length || from === to) return;

        setSlides((current) => {
            const reordered = [...current];
            const [moved] = reordered.splice(from, 1);
            reordered.splice(to, 0, moved);
            return reordered;
        });

        setEditingIndex(null);
        setMessage('');
    };

    const handleDrop = (targetIndex) => {
        if (draggedIndex === null || draggedIndex === targetIndex) {
            setDraggedIndex(null);
            return;
        }

        moveSlide(draggedIndex, targetIndex);
        setDraggedIndex(null);
    };

    const uploadMedia = async (index, file, isPoster = false) => {
        if (!file) return;

        setError('');
        setMessage('');

        const isVideo = file.type.startsWith('video/');
        const isImage = file.type.startsWith('image/');

        if (isPoster && !isImage) {
            setError('A video poster must be an image.');
            return;
        }

        if (!isPoster && !isImage && !isVideo) {
            setError('Please select an image or video file.');
            return;
        }

        const uploadKey = `${index}-${isPoster ? 'poster' : 'media'}`;

        try {
            setUploading((current) => ({ ...current, [uploadKey]: true }));

            const formData = new FormData();
            formData.append('media', file);

            const uploaded = await apiFetch(`${API_URL}/api/upload/hero`, {
                method: 'POST',
                body: formData,
            });

            if (!uploaded?.url) {
                throw new Error('The upload did not return a media URL.');
            }

            if (isPoster) {
                updateSlide(index, 'posterImage', uploaded.url);
            } else if (uploaded.resourceType === 'video') {
                setSlides((current) =>
                    current.map((slide, i) =>
                        i === index
                            ? {
                                ...slide,
                                mediaType: 'video',
                                videoUrl: uploaded.url,
                                image: '',
                            }
                            : slide
                    )
                );
            } else {
                setSlides((current) =>
                    current.map((slide, i) =>
                        i === index
                            ? {
                                ...slide,
                                mediaType: 'image',
                                image: uploaded.url,
                                videoUrl: '',
                                posterImage: '',
                            }
                            : slide
                    )
                );
            }

            setMessage(isPoster ? 'Poster uploaded successfully.' : 'Media uploaded successfully.');
        } catch (err) {
            setError(err.message || 'Media upload failed.');
        } finally {
            setUploading((current) => ({ ...current, [uploadKey]: false }));
        }
    };

    const saveBanners = async () => {
        setError('');
        setMessage('');

        if (Object.values(uploading).some(Boolean)) {
            setError('Please wait for uploads to finish before saving.');
            return;
        }

        for (let i = 0; i < slides.length; i += 1) {
            const slide = slides[i];

            if (slide.active !== false) {
                if (slide.mediaType === 'video' && !slide.videoUrl) {
                    setError(`Active banner ${i + 1} needs a video.`);
                    return;
                }

                if (slide.mediaType !== 'video' && !slide.image) {
                    setError(`Active banner ${i + 1} needs an image.`);
                    return;
                }
            }
        }

        try {
            setSaving(true);

            const heroSlides = slides.map((slide, index) => ({
                title: slide.title || '',
                subtitle: slide.subtitle || '',
                image: slide.image || '',
                mediaType: slide.mediaType === 'video' ? 'video' : 'image',
                videoUrl: slide.videoUrl || '',
                posterImage: slide.posterImage || '',
                order: index,
                cta: slide.cta || '',
                link: slide.link || '/search',
                color: slide.color || '#ffffff',
                active: slide.active !== false,
            }));

            const updated = await apiFetch(`${API_URL}/api/site-config`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ heroSlides }),
            });

            setConfig(updated);
            setMessage('Your homepage banners have been saved successfully.');
            setEditingIndex(null);
        } catch (err) {
            setError(err.message || 'Could not save hero banners.');
        } finally {
            setSaving(false);
        }
    };

    if (configLoading) {
        return <div className="admin-section-page" style={{ padding: 32 }}>Loading banners...</div>;
    }

    if (configError && !config) {
        return (
            <div className="admin-section-page" style={{ padding: 32 }}>
                <h2>Hero Banners</h2>
                <p style={{ color: '#dc2626' }}>{configError}</p>
            </div>
        );
    }

    const activeCount = slides.filter((slide) => slide.active !== false).length;
    const uploadInProgress = Object.values(uploading).some(Boolean);

    return (
        <div className="admin-section-page hero-manager" style={{ padding: '28px 0 48px' }}>
            <style>{`
                .hero-manager * { box-sizing: border-box; }
                .hero-manager button { font: inherit; }
                .hero-manager .banner-card {
                    display: grid;
                    grid-template-columns: 220px minmax(0, 1fr) auto;
                    gap: 20px;
                    align-items: center;
                    padding: 16px;
                    border: 1px solid #e5e7eb;
                    border-radius: 12px;
                    background: #fff;
                    transition: border-color .2s, box-shadow .2s, opacity .2s;
                }
                .hero-manager .banner-card:hover {
                    border-color: #cbd5e1;
                    box-shadow: 0 5px 18px rgba(15, 23, 42, .06);
                }
                .hero-manager .banner-card.dragging { opacity: .45; }
                .hero-manager .banner-preview {
                    width: 100%;
                    aspect-ratio: 16 / 9;
                    border-radius: 8px;
                    overflow: hidden;
                    background: #f1f5f9;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .hero-manager .banner-preview img,
                .hero-manager .banner-preview video {
                    width: 100%;
                    height: 100%;
                    object-fit: cover;
                }
                .hero-manager .banner-actions {
                    display: flex;
                    align-items: center;
                    gap: 7px;
                    flex-wrap: wrap;
                    justify-content: flex-end;
                }
                .hero-manager .editor-grid {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
                    gap: 22px;
                }
                .hero-manager .editor-field { margin-bottom: 16px; }
                .hero-manager .editor-field label {
                    display: block;
                    font-size: 13px;
                    font-weight: 650;
                    color: #334155;
                    margin-bottom: 7px;
                }
                .hero-manager .editor-field input:not([type="checkbox"]):not([type="color"]),
                .hero-manager .editor-field textarea {
                    width: 100%;
                    padding: 11px 12px;
                    border: 1px solid #cbd5e1;
                    border-radius: 7px;
                    background: #fff;
                    color: #1e293b;
                    font: inherit;
                    font-size: 14px;
                }
                .hero-manager .editor-field input:focus,
                .hero-manager .editor-field textarea:focus {
                    outline: 2px solid rgba(37, 99, 235, .15);
                    border-color: #64748b;
                }
                .hero-manager .manager-button {
                    border: 1px solid #d1d5db;
                    background: #fff;
                    color: #334155;
                    padding: 8px 12px;
                    border-radius: 7px;
                    font-size: 13px;
                    font-weight: 600;
                    cursor: pointer;
                }
                .hero-manager .manager-button:disabled {
                    opacity: .4;
                    cursor: not-allowed;
                }
                .hero-manager .primary-button {
                    background: #E41E26;
                    color: white;
                    border: 1px solid #E41E26;
                    padding: 10px 17px;
                    border-radius: 7px;
                    font-size: 14px;
                    font-weight: 650;
                    cursor: pointer;
                }
                .hero-manager .primary-button:disabled { opacity: .55; cursor: not-allowed; }
                .hero-manager .status-pill {
                    display: inline-flex;
                    align-items: center;
                    padding: 4px 9px;
                    border-radius: 30px;
                    font-size: 11px;
                    font-weight: 700;
                }
                .hero-manager .status-active { background: #dcfce7; color: #166534; }
                .hero-manager .status-inactive { background: #f1f5f9; color: #64748b; }
                .hero-manager .editor-panel {
                    margin-top: 16px;
                    padding: 22px;
                    border: 1px solid #e2e8f0;
                    border-radius: 12px;
                    background: #f8fafc;
                }
                @media (max-width: 850px) {
                    .hero-manager .banner-card {
                        grid-template-columns: 160px minmax(0, 1fr);
                    }
                    .hero-manager .banner-actions {
                        grid-column: 1 / -1;
                        justify-content: flex-start;
                    }
                }
                @media (max-width: 600px) {
                    .hero-manager .banner-card {
                        grid-template-columns: 1fr;
                        gap: 13px;
                    }
                    .hero-manager .banner-preview { max-width: 100%; }
                    .hero-manager .editor-grid { grid-template-columns: 1fr; }
                    .hero-manager .banner-actions { grid-column: auto; }
                }
            `}</style>

            {/* Page heading */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 16,
                marginBottom: 24,
            }}>
                <div>
                    <h1 style={{ margin: '0 0 7px', fontSize: 27, color: '#0f172a' }}>
                        Homepage Hero Banners
                    </h1>
                    <p style={{ margin: 0, color: '#64748b', fontSize: 14 }}>
                        Manage the promotions visitors see when they open your store.
                    </p>
                </div>

                <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
                    <button className="manager-button" type="button" onClick={addSlide}>
                        + Add Banner
                    </button>
                    <button
                        className="primary-button"
                        type="button"
                        onClick={saveBanners}
                        disabled={saving || uploadInProgress}
                    >
                        {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                </div>
            </div>

            {/* Summary */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                gap: 13,
                marginBottom: 24,
            }}>
                <SummaryCard label="Total banners" value={slides.length} />
                <SummaryCard label="Active banners" value={activeCount} />
                <SummaryCard label="Inactive banners" value={slides.length - activeCount} />
            </div>

            {message && <div style={noticeStyle('success')}>{message}</div>}
            {error && <div style={noticeStyle('error')}>{error}</div>}

            {/* Banner list */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 14,
            }}>
                <div>
                    <h2 style={{ margin: 0, fontSize: 18, color: '#1e293b' }}>Your banners</h2>
                    <p style={{ margin: '5px 0 0', fontSize: 12, color: '#64748b' }}>
                        Drag a card to reorder it, or use the arrow buttons.
                    </p>
                </div>
                <span style={{ fontSize: 12, color: '#64748b' }}>
                    {slides.length} {slides.length === 1 ? 'banner' : 'banners'} configured
                </span>
            </div>

            {slides.length === 0 ? (
                <div style={{
                    padding: '55px 20px',
                    textAlign: 'center',
                    background: '#fff',
                    border: '1px dashed #cbd5e1',
                    borderRadius: 12,
                }}>
                    <div style={{ fontSize: 32, marginBottom: 10 }}>ðŸ–¼ï¸</div>
                    <h3 style={{ margin: '0 0 8px' }}>No banners configured</h3>
                    <p style={{ color: '#64748b', fontSize: 14 }}>
                        Add your first banner to start managing your homepage slider.
                    </p>
                    <button className="primary-button" onClick={addSlide} type="button">
                        + Create First Banner
                    </button>
                </div>
            ) : (
                <div>
                    {slides.map((slide, index) => {
                        const isEditing = editingIndex === index;
                        const isVideo = slide.mediaType === 'video';
                        const mediaKey = `${index}-media`;
                        const posterKey = `${index}-poster`;

                        return (
                            <div
                                key={slide.image || slide.videoUrl || `new-banner-${index}`}
                                style={{ marginBottom: 13 }}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => handleDrop(index)}
                            >
                                <section className={`banner-card ${draggedIndex === index ? 'dragging' : ''}`}>
                                    <div
                                        className="banner-preview"
                                        draggable
                                        onDragStart={() => setDraggedIndex(index)}
                                        onDragEnd={() => setDraggedIndex(null)}
                                        title="Drag to reorder"
                                        style={{ cursor: 'grab' }}
                                    >
                                        {isVideo && slide.videoUrl ? (
                                            <video
                                                src={slide.videoUrl}
                                                poster={slide.posterImage || undefined}
                                                muted
                                                loop
                                                autoPlay
                                                playsInline
                                            />
                                        ) : slide.image ? (
                                            <img
                                                src={slide.image}
                                                alt={slide.title || `Banner ${index + 1}`}
                                            />
                                        ) : (
                                            <span style={{ color: '#94a3b8', fontSize: 13 }}>
                                                No preview yet
                                            </span>
                                        )}
                                    </div>

                                    <div style={{ minWidth: 0 }}>
                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 9,
                                            flexWrap: 'wrap',
                                            marginBottom: 8,
                                        }}>
                                            <span style={{
                                                fontSize: 12,
                                                fontWeight: 700,
                                                color: '#64748b',
                                            }}>
                                                POSITION {index + 1}
                                            </span>
                                            <span className={`status-pill ${slide.active !== false ? 'status-active' : 'status-inactive'}`}>
                                                {slide.active !== false ? 'Active' : 'Inactive'}
                                            </span>
                                        </div>

                                        <h3 style={{
                                            margin: '0 0 6px',
                                            fontSize: 16,
                                            color: '#0f172a',
                                            overflowWrap: 'anywhere',
                                        }}>
                                            {slide.title?.trim() || `Untitled banner ${index + 1}`}
                                        </h3>

                                        <p style={{
                                            margin: '0 0 8px',
                                            fontSize: 13,
                                            color: '#64748b',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                        }}>
                                            {slide.subtitle || 'No description added'}
                                        </p>

                                        <span style={{ fontSize: 12, color: '#64748b' }}>
                                            {isVideo ? 'Video banner' : 'Image banner'}
                                            {slide.cta ? ` Â· ${slide.cta}` : ''}
                                        </span>
                                    </div>

                                    <div className="banner-actions">
                                        <button
                                            type="button"
                                            className="manager-button"
                                            onClick={() => moveSlide(index, index - 1)}
                                            disabled={index === 0}
                                            title="Move earlier"
                                        >
                                            â†‘
                                        </button>
                                        <button
                                            type="button"
                                            className="manager-button"
                                            onClick={() => moveSlide(index, index + 1)}
                                            disabled={index === slides.length - 1}
                                            title="Move later"
                                        >
                                            â†“
                                        </button>
                                        <button
                                            type="button"
                                            className="manager-button"
                                            onClick={() => updateSlide(index, 'active', slide.active === false)}
                                        >
                                            {slide.active !== false ? 'Deactivate' : 'Activate'}
                                        </button>
                                        <button
                                            type="button"
                                            className="manager-button"
                                            onClick={() => setEditingIndex(isEditing ? null : index)}
                                        >
                                            {isEditing ? 'Close editor' : 'Edit'}
                                        </button>
                                        <button
                                            type="button"
                                            className="manager-button"
                                            onClick={() => removeSlide(index)}
                                            style={{ color: '#dc2626', borderColor: '#fecaca' }}
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </section>

                                {/* Expand only the selected banner */}
                                {isEditing && (
                                    <div className="editor-panel">
                                        <div style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            gap: 12,
                                            marginBottom: 20,
                                        }}>
                                            <div>
                                                <h3 style={{ margin: '0 0 5px', fontSize: 17 }}>
                                                    Edit Banner {index + 1}
                                                </h3>
                                                <p style={{ margin: 0, color: '#64748b', fontSize: 12 }}>
                                                    Update its content and media.
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                className="manager-button"
                                                onClick={() => setEditingIndex(null)}
                                            >
                                                Done
                                            </button>
                                        </div>

                                        <div className="editor-grid">
                                            <div>
                                                <EditorField label="Banner title">
                                                    <input
                                                        value={slide.title || ''}
                                                        onChange={(e) => updateSlide(index, 'title', e.target.value)}
                                                        placeholder="Enter banner title"
                                                    />
                                                </EditorField>

                                                <EditorField label="Subtitle">
                                                    <textarea
                                                        rows={3}
                                                        value={slide.subtitle || ''}
                                                        onChange={(e) => updateSlide(index, 'subtitle', e.target.value)}
                                                        placeholder="Enter a short description"
                                                    />
                                                </EditorField>

                                                <EditorField label="Button text (optional)">
                                                    <input
                                                        value={slide.cta || ''}
                                                        onChange={(e) => updateSlide(index, 'cta', e.target.value)}
                                                        placeholder="e.g. Shop Now"
                                                    />
                                                </EditorField>

                                                <EditorField label="Banner link">
                                                    <input
                                                        value={slide.link || ''}
                                                        onChange={(e) => updateSlide(index, 'link', e.target.value)}
                                                        placeholder="/search"
                                                    />
                                                </EditorField>

                                                <EditorField label="Text colour">
                                                    <input
                                                        type="color"
                                                        value={slide.color || '#ffffff'}
                                                        onChange={(e) => updateSlide(index, 'color', e.target.value)}
                                                        style={{ width: 55, height: 38, padding: 3 }}
                                                    />
                                                </EditorField>

                                                <label style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 9,
                                                    fontSize: 13,
                                                    fontWeight: 600,
                                                    color: '#334155',
                                                    cursor: 'pointer',
                                                }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={slide.active !== false}
                                                        onChange={(e) => updateSlide(index, 'active', e.target.checked)}
                                                    />
                                                    Display this banner on the homepage
                                                </label>
                                            </div>

                                            <div>
                                                <EditorField label="Upload banner image or video">
                                                    <input
                                                        type="file"
                                                        accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                                                        onChange={(e) => {
                                                            uploadMedia(index, e.target.files?.[0]);
                                                            e.target.value = '';
                                                        }}
                                                    />
                                                    <small style={{ display: 'block', marginTop: 7, color: '#64748b', lineHeight: 1.5 }}>
                                                        Supported: JPG, PNG, WebP, MP4, WebM and MOV.
                                                    </small>
                                                </EditorField>

                                                {uploading[mediaKey] && (
                                                    <p style={{ color: '#2563eb', fontSize: 13 }}>
                                                        Uploading media...
                                                    </p>
                                                )}

                                                <div style={{
                                                    width: '100%',
                                                    aspectRatio: '16 / 9',
                                                    borderRadius: 9,
                                                    overflow: 'hidden',
                                                    background: '#e2e8f0',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    marginTop: 12,
                                                }}>
                                                    {isVideo && slide.videoUrl ? (
                                                        <video
                                                            src={slide.videoUrl}
                                                            poster={slide.posterImage || undefined}
                                                            muted
                                                            loop
                                                            autoPlay
                                                            playsInline
                                                            controls
                                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                        />
                                                    ) : slide.image ? (
                                                        <img
                                                            src={slide.image}
                                                            alt="Banner preview"
                                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                        />
                                                    ) : (
                                                        <span style={{ color: '#64748b', fontSize: 13 }}>
                                                            Upload media to preview
                                                        </span>
                                                    )}
                                                </div>

                                                {isVideo && (
                                                    <div style={{ marginTop: 18 }}>
                                                        <EditorField label="Video poster image (optional)">
                                                            <input
                                                                type="file"
                                                                accept="image/jpeg,image/png,image/webp"
                                                                onChange={(e) => {
                                                                    uploadMedia(index, e.target.files?.[0], true);
                                                                    e.target.value = '';
                                                                }}
                                                            />
                                                        </EditorField>
                                                        {uploading[posterKey] && (
                                                            <p style={{ color: '#2563eb', fontSize: 13 }}>
                                                                Uploading poster...
                                                            </p>
                                                        )}
                                                        {slide.posterImage && (
                                                            <span style={{ color: '#15803d', fontSize: 12 }}>
                                                                Poster image uploaded
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Bottom save bar */}
            {slides.length > 0 && (
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 14,
                    flexWrap: 'wrap',
                    padding: '17px 0',
                    marginTop: 16,
                    borderTop: '1px solid #e2e8f0',
                }}>
                    <span style={{ color: '#64748b', fontSize: 13 }}>
                        Remember to save after editing or rearranging banners.
                    </span>
                    <button
                        className="primary-button"
                        type="button"
                        onClick={saveBanners}
                        disabled={saving || uploadInProgress}
                    >
                        {saving ? 'Saving...' : 'Save All Changes'}
                    </button>
                </div>
            )}
        </div>
    );
};

const SummaryCard = ({ label, value }) => (
    <div style={{
        background: '#fff',
        border: '1px solid #e5e7eb',
        borderRadius: 10,
        padding: '16px 18px',
    }}>
        <div style={{ fontSize: 25, fontWeight: 750, color: '#0f172a' }}>{value}</div>
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{label}</div>
    </div>
);

const EditorField = ({ label, children }) => (
    <div className="editor-field">
        <label>{label}</label>
        {children}
    </div>
);

const noticeStyle = (type) => ({
    padding: '12px 15px',
    borderRadius: 8,
    marginBottom: 18,
    fontSize: 13,
    background: type === 'success' ? '#f0fdf4' : '#fef2f2',
    border: `1px solid ${type === 'success' ? '#bbf7d0' : '#fecaca'}`,
    color: type === 'success' ? '#166534' : '#b91c1c',
});

export default HeroBanners;
