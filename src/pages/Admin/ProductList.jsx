import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../utils/apiClient';

const API = import.meta.env.VITE_API_URL;
const PAGE_SIZE = 20;
const DEFAULT_LOW_STOCK = 5;
// Flip to true to show row checkboxes + the bulk availability / price bar.
// Handlers below are unchanged.
const SHOW_BULK_CONTROLS = false;

const SORT_OPTIONS = [
    ['newest', 'Newest first'],
    ['oldest', 'Oldest first'],
    ['priceAsc', 'Price: Low to high'],
    ['priceDesc', 'Price: High to low'],
    ['nameAsc', 'Name: A to Z'],
    ['nameDesc', 'Name: Z to A'],
];

const STOCK_OPTIONS = [
    ['', 'All stock statuses'],
    ['inStock', 'In stock'],
    ['lowStock', 'Low stock'],
    ['outOfStock', 'Out of stock'],
];

const getStockStatus = (product) => {
    const stock = Number(product.stock) || 0;
    const threshold = Number(product.lowStockThreshold ?? DEFAULT_LOW_STOCK);
    if (stock <= 0) return 'outOfStock';
    if (stock <= threshold) return 'lowStock';
    return 'inStock';
};

const STOCK_BADGE = {
    inStock: { label: 'In stock', color: '#15803d', bg: '#f0fdf4', dot: '#16a34a' },
    lowStock: { label: 'Low stock', color: '#b45309', bg: '#fffbeb', dot: '#f59e0b' },
    outOfStock: { label: 'Out of stock', color: '#b91c1c', bg: '#fef2f2', dot: '#dc2626' },
};

const ProductList = () => {
    const [products, setProducts] = useState([]);
    const [archivedProducts, setArchivedProducts] = useState([]);
    const [showArchived, setShowArchived] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [selectedProductIds, setSelectedProductIds] = useState([]);
    const [bulkPricePercent, setBulkPricePercent] = useState('');
    const [bulkPriceMode, setBulkPriceMode] = useState('increasePercent');
    const [bulkUpdating, setBulkUpdating] = useState(false);
    const [availabilityUpdating, setAvailabilityUpdating] = useState(false);

    // Search: the input updates immediately, the query sent to the server is debounced
    const [searchInput, setSearchInput] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    // Filters, sorting, pagination (all server-side for the active catalogue)
    const [categoryFilter, setCategoryFilter] = useState('');
    const [brandFilter, setBrandFilter] = useState('');
    const [stockFilter, setStockFilter] = useState('');
    const [sortOption, setSortOption] = useState('newest');
    const [currentPage, setCurrentPage] = useState(1);
    const [totalProducts, setTotalProducts] = useState(0);
    const [totalPages, setTotalPages] = useState(1);

    // Catalogue-wide data (not derived from the current page)
    const [summary, setSummary] = useState(null);
    const [summaryError, setSummaryError] = useState(false);
    const [filterOptions, setFilterOptions] = useState({ categories: [], brands: [] });

    // Guards against out-of-order responses when filters change quickly
    const requestId = useRef(0);

    const trimmedQuery = searchQuery.trim();

    // ---------- Archived (local) filtering, kept from the original page ----------
    const filteredProducts = showArchived
        ? archivedProducts
              .filter((p) => {
                  const q = trimmedQuery.toLowerCase();
                  if (q) {
                      const searchable = [p.name, p.category, p.subCategory, p.brand, p.sku, p._id]
                          .filter(Boolean)
                          .join(' ')
                          .toLowerCase();
                      if (!searchable.includes(q)) return false;
                  }
                  if (categoryFilter && p.category !== categoryFilter) return false;
                  if (brandFilter && p.brand !== brandFilter) return false;
                  if (stockFilter) {
                      const status = getStockStatus(p);
                      if (stockFilter !== status) return false;
                  }
                  return true;
              })
              .sort((a, b) => {
                  switch (sortOption) {
                      case 'oldest':
                          return new Date(a.createdAt) - new Date(b.createdAt);
                      case 'priceAsc':
                          return a.price - b.price;
                      case 'priceDesc':
                          return b.price - a.price;
                      case 'nameAsc':
                          return String(a.name).localeCompare(String(b.name));
                      case 'nameDesc':
                          return String(b.name).localeCompare(String(a.name));
                      default:
                          return new Date(b.createdAt) - new Date(a.createdAt);
                  }
              })
        : products;

    const displayedTotal = showArchived ? filteredProducts.length : totalProducts;
    const rangeStart = displayedTotal === 0 ? 0 : showArchived ? 1 : (currentPage - 1) * PAGE_SIZE + 1;
    const rangeEnd = showArchived
        ? displayedTotal
        : Math.min(currentPage * PAGE_SIZE, displayedTotal);

    // ---------- Data loading ----------
    const fetchSummary = async () => {
        try {
            const data = await apiFetch(`${API}/api/products/admin/summary`);
            setSummary(data);
            setSummaryError(false);
        } catch {
            setSummaryError(true);
        }
    };

    const fetchFilterOptions = async () => {
        try {
            const data = await apiFetch(`${API}/api/products/admin/filter-options`);
            setFilterOptions({
                categories: Array.isArray(data?.categories) ? data.categories : [],
                brands: Array.isArray(data?.brands) ? data.brands : [],
            });
        } catch {
            // Filters simply stay empty; the table still works.
        }
    };

    const fetchProducts = async (archivedMode = showArchived) => {
        const thisRequest = ++requestId.current;
        try {
            setLoading(true);
            setError('');

            if (archivedMode) {
                const data = await apiFetch(`${API}/api/products/archived/list`);
                if (thisRequest !== requestId.current) return;
                setArchivedProducts(Array.isArray(data?.products) ? data.products : []);
            } else {
                const params = new URLSearchParams({
                    page: String(currentPage),
                    pageSize: String(PAGE_SIZE),
                    sort: sortOption,
                });
                if (trimmedQuery) params.set('keyword', trimmedQuery);
                if (categoryFilter) params.set('category', categoryFilter);
                if (brandFilter) params.set('brand', brandFilter);
                // Backend stock filter param. Adjust here if your route names it differently.
                if (stockFilter) params.set('stock', stockFilter);

                const data = await apiFetch(`${API}/api/products?${params.toString()}`);
                if (thisRequest !== requestId.current) return;

                const pages = Math.max(1, Number(data?.pages) || 1);
                // Filters shrank the result set below the current page: jump back.
                if (currentPage > pages) {
                    setCurrentPage(pages);
                    return;
                }
                setProducts(Array.isArray(data?.products) ? data.products : []);
                setTotalProducts(Number(data?.total) || 0);
                setTotalPages(pages);
            }
            setSelectedProductIds([]);
        } catch (err) {
            if (thisRequest !== requestId.current) return;
            setError(err.message || 'Failed to fetch products');
        } finally {
            if (thisRequest === requestId.current) setLoading(false);
        }
    };

    const refreshAll = (archivedMode = showArchived) => {
        fetchProducts(archivedMode);
        fetchSummary();
        fetchFilterOptions();
    };

    // Debounce search, and reset to page 1 when the term actually changes
    useEffect(() => {
        const t = setTimeout(() => {
            setSearchQuery((prev) => {
                if (prev !== searchInput) setCurrentPage(1);
                return searchInput;
            });
        }, 300);
        return () => clearTimeout(t);
    }, [searchInput]);

    useEffect(() => {
        fetchSummary();
        fetchFilterOptions();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        fetchProducts(showArchived);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [showArchived, currentPage, searchQuery, sortOption, categoryFilter, brandFilter, stockFilter]);

    // ---------- Filter helpers (every change goes back to page 1) ----------
    const changeFilter = (setter) => (e) => {
        setter(e.target.value);
        setCurrentPage(1);
    };

    const clearAllFilters = () => {
        setSearchInput('');
        setSearchQuery('');
        setCategoryFilter('');
        setBrandFilter('');
        setStockFilter('');
        setCurrentPage(1);
    };

    const switchTab = (archived) => {
        if (archived === showArchived) return;
        setShowArchived(archived);
        setCurrentPage(1);
    };

    const applyStockCard = (status) => {
        setShowArchived(false);
        setStockFilter((prev) => (prev === status ? '' : status));
        setCurrentPage(1);
    };

    const hasActiveFilters = Boolean(
        searchInput || categoryFilter || brandFilter || stockFilter
    );

    // ---------- Existing actions (unchanged behaviour) ----------
    const deleteHandler = async (id) => {
        if (window.confirm('Archive this product? You can restore it later from Archived view.')) {
            try {
                await apiFetch(`${API}/api/products/${id}`, { method: 'DELETE' });
                refreshAll(showArchived);
            } catch (err) {
                alert(err.message || 'Something went wrong');
            }
        }
    };

    const restoreHandler = async (id) => {
        if (!window.confirm('Restore this archived product?')) return;
        try {
            await apiFetch(`${API}/api/products/${id}/restore`, { method: 'PUT' });
            refreshAll(true);
        } catch (err) {
            alert(err.message || 'Failed to restore product');
        }
    };

    const purgeHandler = async (id) => {
        if (!window.confirm('Permanently delete this product? This cannot be undone.')) return;
        try {
            await apiFetch(`${API}/api/products/${id}/purge`, { method: 'DELETE' });
            refreshAll(true);
        } catch (err) {
            alert(err.message || 'Failed to permanently delete product');
        }
    };

    const toggleSelectProduct = (productId) => {
        setSelectedProductIds((prev) =>
            prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
        );
    };

    const toggleSelectAll = () => {
        const visibleIds = filteredProducts.map((p) => p._id);
        const allSelected =
            visibleIds.length > 0 && visibleIds.every((id) => selectedProductIds.includes(id));
        if (allSelected) {
            setSelectedProductIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
        } else {
            setSelectedProductIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
        }
    };

    const handleBulkAvailability = async (isActive) => {
        if (selectedProductIds.length === 0) return;
        const label = isActive ? 'activate' : 'deactivate';
        if (!window.confirm(`Are you sure you want to ${label} ${selectedProductIds.length} products?`)) {
            return;
        }
        setAvailabilityUpdating(true);
        try {
            await apiFetch(`${API}/api/products/bulk/availability`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ productIds: selectedProductIds, isActive }),
            });
            refreshAll();
        } catch (err) {
            alert(err.message || 'Failed to update availability');
        } finally {
            setAvailabilityUpdating(false);
        }
    };

    const handleBulkPriceUpdate = async () => {
        if (selectedProductIds.length === 0) return;
        const value = Number(bulkPricePercent);
        if (!Number.isFinite(value) || value === 0) {
            alert('Please enter a non-zero percentage value.');
            return;
        }
        const label = bulkPriceMode === 'increasePercent' ? 'increase' : 'decrease';
        if (
            !window.confirm(
                `Are you sure you want to ${label} prices by ${Math.abs(value)}% for ${selectedProductIds.length} products?`
            )
        ) {
            return;
        }
        setBulkUpdating(true);
        try {
            await apiFetch(`${API}/api/products/bulk/price`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ productIds: selectedProductIds, mode: bulkPriceMode, value }),
            });
            setBulkPricePercent('');
            refreshAll();
        } catch (err) {
            alert(err.message || 'Failed to update prices');
        } finally {
            setBulkUpdating(false);
        }
    };

    const handleExportCsv = () => {
        window.open(`${API}/api/products/export`, '_blank');
    };

    // ---------- Styles ----------
    const control = {
        padding: '8px 10px',
        borderRadius: '8px',
        border: '1px solid #e5e7eb',
        backgroundColor: '#fff',
        color: '#374151',
        fontSize: '12px',
        cursor: 'pointer',
        maxWidth: '100%',
    };

    const styles = {
        container: { padding: '8px 0' },
        header: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
            gap: '12px',
            flexWrap: 'wrap',
        },
        title: { fontSize: '22px', fontWeight: '700', color: '#1a1a1a', margin: 0 },
        createBtn: {
            backgroundColor: '#111827',
            color: 'white',
            padding: '9px 14px',
            borderRadius: '8px',
            textDecoration: 'none',
            fontWeight: '600',
            fontSize: '13px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
        },
        cards: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '12px',
            marginBottom: '16px',
        },
        tableContainer: {
            backgroundColor: 'white',
            borderRadius: '10px',
            border: '1px solid #e5e7eb',
            overflow: 'hidden',
        },
        tableScroll: { overflowX: 'auto' },
        table: { width: '100%', minWidth: '980px', borderCollapse: 'collapse', textAlign: 'left' },
        th: {
            padding: '10px 12px',
            backgroundColor: '#f8fafc',
            borderBottom: '1px solid #e5e7eb',
            color: '#6b7280',
            fontSize: '12px',
            fontWeight: '600',
            whiteSpace: 'nowrap',
        },
        td: {
            padding: '10px 12px',
            borderBottom: '1px solid #f1f5f9',
            fontSize: '13px',
            color: '#333',
            verticalAlign: 'middle',
        },
        productCell: { display: 'flex', alignItems: 'center', gap: '10px', minWidth: '220px' },
        productImg: {
            width: '40px',
            height: '40px',
            borderRadius: '6px',
            objectFit: 'cover',
            backgroundColor: '#f5f5f5',
            flexShrink: 0,
        },
        badge: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '3px 8px',
            borderRadius: '20px',
            fontSize: '11px',
            fontWeight: '600',
            whiteSpace: 'nowrap',
        },
        actionBtn: {
            padding: '6px 8px',
            borderRadius: '6px',
            border: '1px solid #e5e7eb',
            backgroundColor: 'white',
            cursor: 'pointer',
            marginRight: '6px',
            color: '#666',
            fontSize: '13px',
        },
        pageBtn: (disabled) => ({
            padding: '6px 12px',
            borderRadius: '8px',
            border: '1px solid #e5e7eb',
            backgroundColor: '#fff',
            color: disabled ? '#9ca3af' : '#111827',
            fontSize: '12px',
            fontWeight: 600,
            cursor: disabled ? 'not-allowed' : 'pointer',
        }),
    };

    const SummaryCard = ({ label, value, dot, onClick, active, hint }) => (
        <button
            type="button"
            onClick={onClick}
            disabled={!onClick}
            title={hint}
            style={{
                textAlign: 'left',
                padding: '14px 16px',
                borderRadius: '10px',
                border: active ? '1px solid #111827' : '1px solid #e5e7eb',
                backgroundColor: '#fff',
                cursor: onClick ? 'pointer' : 'default',
                font: 'inherit',
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#6b7280' }}>
                {dot && (
                    <span
                        style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: dot }}
                    />
                )}
                {label}
            </div>
            <div style={{ fontSize: '26px', fontWeight: 700, color: '#111827', marginTop: '6px' }}>
                {summary ? Number(value ?? 0).toLocaleString() : summaryError ? '–' : '…'}
            </div>
        </button>
    );

    const colSpan = SHOW_BULK_CONTROLS ? 10 : 9;

    return (
        <div style={styles.container}>
            {/* Header */}
            <div style={styles.header}>
                <div>
                    <h1 style={styles.title}>Inventory</h1>
                    <p style={{ color: '#6b7280', marginTop: '2px', fontSize: '13px' }}>
                        Track stock, prices, and visibility across your catalogue.
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        onClick={handleExportCsv}
                        style={{ ...control, padding: '9px 12px', fontWeight: 600, color: '#111827' }}
                    >
                        <i className="fas fa-file-export" style={{ marginRight: '6px' }}></i>
                        Export CSV
                    </button>
                    <Link to="/admin/product/create" style={styles.createBtn}>
                        <i className="fas fa-plus"></i> Add New Product
                    </Link>
                </div>
            </div>

            {/* Summary cards */}
            <div style={styles.cards}>
                <SummaryCard label="Total products" value={summary?.total} />
                <SummaryCard label="Active products" value={summary?.active} dot="#16a34a" />
                <SummaryCard
                    label="Low stock"
                    value={summary?.lowStock}
                    dot="#f59e0b"
                    active={!showArchived && stockFilter === 'lowStock'}
                    onClick={() => applyStockCard('lowStock')}
                    hint="Click to filter the table"
                />
                <SummaryCard
                    label="Out of stock"
                    value={summary?.outOfStock}
                    dot="#dc2626"
                    active={!showArchived && stockFilter === 'outOfStock'}
                    onClick={() => applyStockCard('outOfStock')}
                    hint="Click to filter the table"
                />
            </div>
            {summaryError && (
                <div style={{ color: '#b91c1c', fontSize: '12px', marginBottom: '12px' }}>
                    Couldn&apos;t load inventory totals.{' '}
                    <button
                        type="button"
                        onClick={fetchSummary}
                        style={{ border: 'none', background: 'none', color: '#111827', textDecoration: 'underline', cursor: 'pointer', fontSize: '12px' }}
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* Active / Archived tabs */}
            <div style={{ marginBottom: '12px', display: 'flex', gap: '8px' }}>
                {[
                    ['Active', false],
                    ['Archived', true],
                ].map(([label, archived]) => (
                    <button
                        key={label}
                        type="button"
                        onClick={() => switchTab(archived)}
                        style={{
                            padding: '7px 12px',
                            borderRadius: '8px',
                            border: '1px solid #e5e7eb',
                            backgroundColor: showArchived === archived ? '#111827' : '#fff',
                            color: showArchived === archived ? '#fff' : '#374151',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                        }}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* Bulk controls (behind SHOW_BULK_CONTROLS flag, handlers unchanged) */}
            {SHOW_BULK_CONTROLS && (
                <div
                    style={{
                        marginBottom: '10px',
                        padding: '10px 12px',
                        backgroundColor: 'white',
                        borderRadius: '8px',
                        border: '1px solid #e5e7eb',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '12px',
                        alignItems: 'center',
                        fontSize: '12px',
                        color: '#4b5563',
                        flexWrap: 'wrap',
                    }}
                >
                    <span>
                        {selectedProductIds.length > 0
                            ? `${selectedProductIds.length} selected`
                            : `${filteredProducts.length} on this page`}
                    </span>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            disabled={selectedProductIds.length === 0 || availabilityUpdating}
                            onClick={() => handleBulkAvailability(true)}
                            style={control}
                        >
                            Activate
                        </button>
                        <button
                            type="button"
                            disabled={selectedProductIds.length === 0 || availabilityUpdating}
                            onClick={() => handleBulkAvailability(false)}
                            style={control}
                        >
                            Deactivate
                        </button>
                        <select value={bulkPriceMode} onChange={(e) => setBulkPriceMode(e.target.value)} style={control}>
                            <option value="increasePercent">Increase %</option>
                            <option value="decreasePercent">Decrease %</option>
                        </select>
                        <input
                            type="number"
                            value={bulkPricePercent}
                            onChange={(e) => setBulkPricePercent(e.target.value)}
                            placeholder="%"
                            style={{ ...control, width: '80px', cursor: 'text' }}
                        />
                        <button
                            type="button"
                            disabled={selectedProductIds.length === 0 || bulkUpdating}
                            onClick={handleBulkPriceUpdate}
                            style={control}
                        >
                            {bulkUpdating ? 'Updating…' : 'Apply'}
                        </button>
                    </div>
                </div>
            )}

            {/* Toolbar: search, filters, sort */}
            <div style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '360px' }}>
                    <i
                        className="fas fa-search"
                        style={{
                            position: 'absolute',
                            top: '50%',
                            left: '12px',
                            transform: 'translateY(-50%)',
                            color: '#9ca3af',
                            fontSize: '12px',
                        }}
                    ></i>
                    <input
                        type="text"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search name, SKU, brand, category or ID"
                        aria-label="Search products"
                        style={{ ...control, width: '100%', padding: '8px 10px 8px 32px', cursor: 'text', color: '#111827' }}
                    />
                </div>

                <select value={categoryFilter} onChange={changeFilter(setCategoryFilter)} style={control} aria-label="Filter by category">
                    <option value="">All categories</option>
                    {filterOptions.categories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                    ))}
                </select>

                <select value={brandFilter} onChange={changeFilter(setBrandFilter)} style={control} aria-label="Filter by brand">
                    <option value="">All brands</option>
                    {filterOptions.brands.map((b) => (
                        <option key={b} value={b}>{b}</option>
                    ))}
                </select>

                <select value={stockFilter} onChange={changeFilter(setStockFilter)} style={control} aria-label="Filter by stock status">
                    {STOCK_OPTIONS.map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                    ))}
                </select>

                <select value={sortOption} onChange={changeFilter(setSortOption)} style={control} aria-label="Sort products">
                    {SORT_OPTIONS.map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                    ))}
                </select>

                {hasActiveFilters && (
                    <button type="button" onClick={clearAllFilters} style={{ ...control, fontWeight: 600, whiteSpace: 'nowrap' }}>
                        Clear filters
                    </button>
                )}
            </div>

            {error && (
                <div
                    role="alert"
                    style={{
                        color: '#b91c1c',
                        backgroundColor: '#fef2f2',
                        border: '1px solid #fecaca',
                        borderRadius: '8px',
                        padding: '10px 12px',
                        marginBottom: '12px',
                        fontSize: '13px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                    }}
                >
                    <span>{error}</span>
                    <button type="button" onClick={() => fetchProducts()} style={{ ...control, fontWeight: 600 }}>
                        Try again
                    </button>
                </div>
            )}

            {/* Table */}
            <div style={{ ...styles.tableContainer, opacity: loading && filteredProducts.length > 0 ? 0.6 : 1 }}>
                <div style={styles.tableScroll}>
                    <table style={styles.table}>
                        <thead>
                            <tr>
                                {SHOW_BULK_CONTROLS && (
                                    <th style={styles.th}>
                                        <input
                                            type="checkbox"
                                            checked={
                                                filteredProducts.length > 0 &&
                                                filteredProducts.every((p) => selectedProductIds.includes(p._id))
                                            }
                                            onChange={toggleSelectAll}
                                            aria-label="Select all products on this page"
                                        />
                                    </th>
                                )}
                                <th style={styles.th}>Product</th>
                                <th style={styles.th}>SKU</th>
                                <th style={styles.th}>Category</th>
                                <th style={styles.th}>Brand</th>
                                <th style={styles.th}>Price</th>
                                <th style={styles.th}>Stock</th>
                                <th style={styles.th}>Visibility</th>
                                <th style={styles.th}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredProducts.map((product) => {
                                const isSelected = selectedProductIds.includes(product._id);
                                const status = STOCK_BADGE[getStockStatus(product)];
                                return (
                                    <tr key={product._id} style={{ backgroundColor: isSelected ? '#f9fafb' : 'transparent' }}>
                                        {SHOW_BULK_CONTROLS && (
                                            <td style={styles.td}>
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() => toggleSelectProduct(product._id)}
                                                    aria-label={`Select ${product.name}`}
                                                />
                                            </td>
                                        )}
                                        <td style={styles.td}>
                                            <div style={styles.productCell}>
                                                {product.images?.[0] ? (
                                                    <img src={product.images[0]} alt="" style={styles.productImg} />
                                                ) : (
                                                    <div style={styles.productImg} />
                                                )}
                                                <div>
                                                    <div style={{ fontWeight: '700', color: '#1a1a1a' }}>{product.name}</div>
                                                    <div
                                                        style={{ fontSize: '11px', color: '#9ca3af', marginTop: '1px' }}
                                                        title={product._id}
                                                    >
                                                        ID: {String(product._id).slice(-8)}
                                                        {Array.isArray(product.variants) && product.variants.length > 0 &&
                                                            ` · ${product.variants.length} variants`}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ ...styles.td, whiteSpace: 'nowrap', color: '#4b5563' }}>
                                            {product.sku || '—'}
                                        </td>
                                        <td style={styles.td}>
                                            <span style={{ color: '#4b5563' }}>{product.category || '—'}</span>
                                            {product.subCategory && (
                                                <div style={{ fontSize: '11px', color: '#9ca3af' }}>{product.subCategory}</div>
                                            )}
                                        </td>
                                        <td style={{ ...styles.td, color: '#4b5563' }}>{product.brand || '—'}</td>
                                        <td style={{ ...styles.td, whiteSpace: 'nowrap' }}>
                                            <span style={{ fontWeight: '700' }}>KSh {Number(product.price || 0).toLocaleString()}</span>
                                            {product.onSale && (
                                                <div style={{ fontSize: '11px', color: '#ea580c', fontWeight: 600 }}>On sale</div>
                                            )}
                                        </td>
                                        <td style={styles.td}>
                                            <div style={{ fontWeight: 700, color: '#111827', marginBottom: '3px' }}>
                                                {Number(product.stock) || 0} pcs
                                            </div>
                                            <span style={{ ...styles.badge, backgroundColor: status.bg, color: status.color }}>
                                                <span
                                                    style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: status.dot }}
                                                />
                                                {status.label}
                                            </span>
                                        </td>
                                        <td style={styles.td}>
                                            {product.isActive !== false ? (
                                                <span style={{ ...styles.badge, backgroundColor: '#ecfdf5', color: '#15803d' }}>Active</span>
                                            ) : (
                                                <span style={{ ...styles.badge, backgroundColor: '#f3f4f6', color: '#4b5563' }}>Hidden</span>
                                            )}
                                        </td>
                                        <td style={{ ...styles.td, whiteSpace: 'nowrap' }}>
                                            {!showArchived ? (
                                                <>
                                                    <Link
                                                        to={`/admin/product/${product._id}/edit`}
                                                        style={{ ...styles.actionBtn, textDecoration: 'none' }}
                                                        title="Edit"
                                                        aria-label={`Edit ${product.name}`}
                                                    >
                                                        <i className="fas fa-edit" style={{ color: '#3b82f6' }}></i>
                                                    </Link>
                                                    <button
                                                        onClick={() => deleteHandler(product._id)}
                                                        style={{ ...styles.actionBtn, color: '#dc2626' }}
                                                        title="Archive"
                                                        aria-label={`Archive ${product.name}`}
                                                    >
                                                        <i className="fas fa-archive"></i>
                                                    </button>
                                                </>
                                            ) : (
                                                <>
                                                    <button
                                                        onClick={() => restoreHandler(product._id)}
                                                        style={{ ...styles.actionBtn, color: '#16a34a' }}
                                                        title="Restore"
                                                        aria-label={`Restore ${product.name}`}
                                                    >
                                                        <i className="fas fa-undo"></i>
                                                    </button>
                                                    <button
                                                        onClick={() => purgeHandler(product._id)}
                                                        style={{ ...styles.actionBtn, color: '#dc2626' }}
                                                        title="Delete permanently"
                                                        aria-label={`Permanently delete ${product.name}`}
                                                    >
                                                        <i className="fas fa-trash"></i>
                                                    </button>
                                                </>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}

                            {filteredProducts.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={colSpan}
                                        style={{ ...styles.td, textAlign: 'center', color: '#6b7280', padding: '40px 24px' }}
                                    >
                                        {loading ? (
                                            <>
                                                <div className="loading-spinner large"></div>
                                                <p style={{ marginTop: '12px' }}>Loading products…</p>
                                            </>
                                        ) : hasActiveFilters ? (
                                            <>
                                                <p style={{ margin: 0, fontWeight: 600, color: '#374151' }}>
                                                    No products match these filters.
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={clearAllFilters}
                                                    style={{ ...control, marginTop: '12px', fontWeight: 600 }}
                                                >
                                                    Clear filters
                                                </button>
                                            </>
                                        ) : showArchived ? (
                                            <p style={{ margin: 0 }}>No archived products.</p>
                                        ) : (
                                            <>
                                                <p style={{ margin: 0, fontWeight: 600, color: '#374151' }}>
                                                    No products yet.
                                                </p>
                                                <Link
                                                    to="/admin/product/create"
                                                    style={{ ...styles.createBtn, display: 'inline-flex', marginTop: '12px' }}
                                                >
                                                    Add your first product
                                                </Link>
                                            </>
                                        )}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Footer: range + pagination */}
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        flexWrap: 'wrap',
                        padding: '10px 12px',
                        borderTop: '1px solid #e5e7eb',
                        backgroundColor: '#f8fafc',
                        fontSize: '12px',
                        color: '#6b7280',
                    }}
                >
                    <span>
                        Showing {rangeStart.toLocaleString()}–{rangeEnd.toLocaleString()} of{' '}
                        {displayedTotal.toLocaleString()} products
                    </span>
                    {!showArchived && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <button
                                type="button"
                                disabled={currentPage <= 1 || loading}
                                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                style={styles.pageBtn(currentPage <= 1 || loading)}
                            >
                                Previous
                            </button>
                            <span>
                                Page {currentPage} of {totalPages}
                            </span>
                            <button
                                type="button"
                                disabled={currentPage >= totalPages || loading}
                                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                style={styles.pageBtn(currentPage >= totalPages || loading)}
                            >
                                Next
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ProductList;