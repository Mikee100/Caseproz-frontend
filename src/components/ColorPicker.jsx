import React from 'react';

// Uses the variant's `color` text as a CSS colour when the browser understands it
// ("Black", "#1e3a8a", ...). Otherwise it falls back to a text pill showing the label.
const isCssColor = (value) =>
    Boolean(value) &&
    typeof window !== 'undefined' &&
    typeof window.CSS !== 'undefined' &&
    typeof window.CSS.supports === 'function' &&
    window.CSS.supports('color', value);

const ColorPicker = ({ variants = [], selectedSku, onSelect }) => {
    const options = (Array.isArray(variants) ? variants : []).filter(
        (v) => v && v.sku && (v.color || v.label)
    );

    // Nothing to choose between.
    if (options.length < 2) return null;

    const selected = options.find((v) => v.sku === selectedSku);

    return (
        <div className="pd-color-picker" style={{ margin: '16px 0' }}>
            <p style={{ margin: '0 0 8px 0', fontSize: '14px', color: '#374151' }}>
                Colour: <strong>{selected ? (selected.label || selected.color) : 'Select a colour'}</strong>
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }} role="group" aria-label="Choose colour">
                {options.map((variant) => {
                    const isSelected = variant.sku === selectedSku;
                    const outOfStock = typeof variant.stock === 'number' && variant.stock <= 0;
                    const swatchColor = isCssColor(variant.color) ? variant.color : null;
                    const title = `${variant.label || variant.color}${outOfStock ? ' (out of stock)' : ''}`;

                    return (
                        <button
                            key={variant.sku}
                            type="button"
                            title={title}
                            aria-label={title}
                            aria-pressed={isSelected}
                            disabled={outOfStock}
                            onClick={() => onSelect && onSelect(variant.sku)}
                            style={{
                                position: 'relative',
                                minWidth: '36px',
                                height: '36px',
                                padding: swatchColor ? 0 : '0 12px',
                                borderRadius: swatchColor ? '50%' : '18px',
                                border: isSelected ? '2px solid #E41E26' : '1px solid #d1d5db',
                                boxShadow: isSelected ? '0 0 0 2px #fff inset' : 'none',
                                background: swatchColor || '#f3f4f6',
                                color: '#111827',
                                fontSize: '12px',
                                fontWeight: 600,
                                cursor: outOfStock ? 'not-allowed' : 'pointer',
                                opacity: outOfStock ? 0.45 : 1,
                                overflow: 'hidden',
                            }}
                        >
                            {!swatchColor && (variant.label || variant.color)}
                            {outOfStock && (
                                <span
                                    aria-hidden="true"
                                    style={{
                                        position: 'absolute',
                                        inset: 0,
                                        background:
                                            'linear-gradient(to top right, transparent calc(50% - 1px), #6b7280, transparent calc(50% + 1px))',
                                    }}
                                />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default ColorPicker;