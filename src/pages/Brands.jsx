import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SeoMeta from '../components/SeoMeta';
import ErrorBanner from '../components/ErrorBanner';
import LoadingState from '../components/LoadingState';
import { apiFetch, ApiError } from '../utils/apiClient';

const Brands = () => {
    const [brands, setBrands] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchBrands = async () => {
            try {
                const response = await apiFetch(
                    `${import.meta.env.VITE_API_URL}/api/brands?inStock=true`
                );

                const data = Array.isArray(response?.data)
                    ? response.data
                    : Array.isArray(response)
                        ? response
                        : [];

                const normalizedBrands = data
                    .map((brand) => typeof brand === 'string' ? brand : brand?.name)
                    .filter((brand) => typeof brand === 'string' && brand.trim())
                    .sort((a, b) => a.localeCompare(b));

                setBrands(normalizedBrands);
            } catch (err) {
                setError(
                    err instanceof ApiError
                        ? err.message || 'Unable to load brands. Please try again.'
                        : 'Unable to load brands. Please try again.'
                );
            } finally {
                setLoading(false);
            }
        };

        fetchBrands();
    }, []);

    const getBrandSlug = (brand) =>
        brand.toLowerCase().trim().replace(/\s+/g, '-');

    return (
        <main className="brands-directory container">
            <SeoMeta
                title="Shop All Brands | CaseProz Kenya"
                description="Explore technology and accessories from trusted brands at CaseProz Kenya."
                canonicalPath="/brands"
            />

            <nav className="brands-breadcrumb" aria-label="Breadcrumb">
                <Link to="/">Home</Link>
                <span aria-hidden="true">/</span>
                <span>All Brands</span>
            </nav>

            <header className="brands-directory-header">
                <p className="brands-directory-kicker">Explore our collection</p>
                <h1>Shop by Brand</h1>
                <p>
                    Discover trusted brands and explore their available products.
                </p>

                {!loading && !error && (
                    <span className="brands-directory-count">
                        {brands.length} {brands.length === 1 ? 'brand' : 'brands'} available
                    </span>
                )}
            </header>

            <ErrorBanner
                message={error}
                onClose={() => setError('')}
            />

            {loading ? (
                <LoadingState message="Loading available brands..." />
            ) : error ? (
                <div className="brands-directory-empty">
                    <p>We couldn't retrieve the brands right now.</p>
                    <button type="button" onClick={() => window.location.reload()}>
                        Try again
                    </button>
                </div>
            ) : brands.length === 0 ? (
                <div className="brands-directory-empty">
                    <h2>No brands available right now</h2>
                    <p>Please check back soon.</p>
                    <Link to="/search">Browse all products</Link>
                </div>
            ) : (
                <div className="brands-directory-grid">
                    {brands.map((brand) => (
                        <Link
                            key={brand}
                            to={`/brand/${encodeURIComponent(getBrandSlug(brand))}`}
                            className="brands-directory-card"
                        >
                            <span className="brands-directory-initial">
                                {brand.charAt(0).toUpperCase()}
                            </span>

                            <span className="brands-directory-name">
                                {brand}
                            </span>

                            <span className="brands-directory-cta">
                                Explore products <span aria-hidden="true">→</span>
                            </span>
                        </Link>
                    ))}
                </div>
            )}
        </main>
    );
};

export default Brands;
