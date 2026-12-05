import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../utils/apiClient';
import './Health.css';

const statusLabel = {
    healthy: 'Healthy',
    warning: 'Warning',
    critical: 'Critical',
};

// Attention first: critical, then warning, then healthy
const statusRank = { critical: 0, warning: 1, healthy: 2 };

const formatUptime = (totalSeconds) => {
    const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (d > 0) return `${d}d ${h}h ${m}m`;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s % 60}s`;
    return `${s}s`;
};

const Health = () => {
    const [health, setHealth] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const fetchHealth = async ({ background = false } = {}) => {
        if (background) setRefreshing(true);
        else setLoading(true);
        setError('');
        try {
            const data = await apiFetch(`${import.meta.env.VITE_API_URL}/api/analytics/health`);
            setHealth(data);
        } catch (err) {
            setError(err.message || 'Unable to load health summary');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchHealth();
    }, []);

    const sectors = useMemo(() => {
        const list = Array.isArray(health?.sectors) ? [...health.sectors] : [];
        return list.sort((a, b) => (statusRank[a.status] ?? 3) - (statusRank[b.status] ?? 3));
    }, [health]);

    const counts = useMemo(
        () => ({
            healthy: sectors.filter((s) => s.status === 'healthy').length,
            warning: sectors.filter((s) => s.status === 'warning').length,
            critical: sectors.filter((s) => s.status === 'critical').length,
        }),
        [sectors]
    );

    if (loading) {
        return (
            <div className="cph cph-state">
                <div className="loading-spinner large"></div>
                <p>Checking system health…</p>
            </div>
        );
    }

    // Failed first load: nothing to show yet
    if (error && !health) {
        return (
            <div className="cph">
                <div className="cph-error" role="alert">
                    <p>{error}</p>
                    <button type="button" onClick={() => fetchHealth()} className="cph-btn">
                        Try again
                    </button>
                </div>
            </div>
        );
    }

    const overall = health?.overallStatus;
    const total = sectors.length;
    const needAttention = counts.warning + counts.critical;

    const headline =
        total === 0
            ? 'No sector data was returned.'
            : needAttention === 0
              ? `All ${total} sectors are running normally.`
              : counts.critical > 0
                ? `${counts.critical} ${counts.critical === 1 ? 'sector is' : 'sectors are'} critical${
                      counts.warning > 0 ? ` and ${counts.warning} on warning` : ''
                  }.`
                : `${counts.warning} ${counts.warning === 1 ? 'sector needs' : 'sectors need'} a look.`;

    const lowStock = Array.isArray(health?.lowStockPreview) ? health.lowStockPreview : [];

    return (
        <div className="cph">
            <header className="cph-head">
                <div>
                    <h1 className="cph-title">System health</h1>
                    <p className="cph-sub">Live status of each part of the store, most urgent first.</p>
                </div>
                <div className="cph-actions">
                    <button
                        type="button"
                        onClick={() => fetchHealth({ background: true })}
                        disabled={refreshing}
                        className="cph-btn"
                    >
                        {refreshing ? 'Refreshing…' : 'Refresh'}
                    </button>
                    <Link to="/admin/dashboard" className="cph-btn cph-btn-primary">
                        Back to dashboard
                    </Link>
                </div>
            </header>

            {error && (
                <div className="cph-banner" role="alert">
                    Couldn&apos;t refresh: {error}. Showing the last result.
                </div>
            )}

            <section className={`cph-overview is-${overall || 'unknown'}`} aria-label="Overall status">
                <div className="cph-overview-main">
                    <p className="cph-label">Overall status</p>
                    <p className="cph-status-word">
                        <span className="cph-dot" aria-hidden="true"></span>
                        {statusLabel[overall] || 'Unknown'}
                    </p>
                    <p className="cph-headline">{headline}</p>

                    {total > 0 && (
                        <>
                            <div
                                className="cph-meter"
                                role="img"
                                aria-label={`${counts.healthy} healthy, ${counts.warning} warning, ${counts.critical} critical`}
                            >
                                {counts.healthy > 0 && (
                                    <span className="is-healthy" style={{ flexGrow: counts.healthy }} />
                                )}
                                {counts.warning > 0 && (
                                    <span className="is-warning" style={{ flexGrow: counts.warning }} />
                                )}
                                {counts.critical > 0 && (
                                    <span className="is-critical" style={{ flexGrow: counts.critical }} />
                                )}
                            </div>
                            <ul className="cph-legend">
                                <li className="is-healthy">{counts.healthy} healthy</li>
                                <li className="is-warning">{counts.warning} warning</li>
                                <li className="is-critical">{counts.critical} critical</li>
                            </ul>
                        </>
                    )}
                </div>

                <dl className="cph-facts">
                    <div>
                        <dt>Server uptime</dt>
                        <dd>{formatUptime(health?.uptimeSeconds)}</dd>
                    </div>
                    <div>
                        <dt>Last checked</dt>
                        <dd className="cph-fact-small">
                            {health?.generatedAt ? new Date(health.generatedAt).toLocaleString() : '—'}
                        </dd>
                    </div>
                </dl>
            </section>

            {sectors.length > 0 && (
                <section className="cph-grid" aria-label="Sectors">
                    {sectors.map((sector) => (
                        <article key={sector.key} className={`cph-sector is-${sector.status}`}>
                            <div className="cph-sector-head">
                                <h2>{sector.title}</h2>
                                <span className={`cph-tag is-${sector.status}`}>
                                    {statusLabel[sector.status] || sector.status}
                                </span>
                            </div>
                            {sector.summary && <p className="cph-sector-summary">{sector.summary}</p>}
                            {Array.isArray(sector.metrics) && sector.metrics.length > 0 && (
                                <dl className="cph-metrics">
                                    {sector.metrics.map((metric) => (
                                        <div key={`${sector.key}-${metric.label}`} className="cph-metric">
                                            <dt>{metric.label}</dt>
                                            <dd>{String(metric.value)}</dd>
                                        </div>
                                    ))}
                                </dl>
                            )}
                        </article>
                    ))}
                </section>
            )}

            {lowStock.length > 0 && (
                <section className="cph-panel" aria-labelledby="cph-lowstock">
                    <div className="cph-panel-head">
                        <h2 id="cph-lowstock">Low stock preview</h2>
                        <Link to="/admin/productlist" className="cph-link">
                            Open inventory
                        </Link>
                    </div>
                    <ul className="cph-list">
                        {lowStock.map((item) => {
                            const out = Number(item.stock) <= 0;
                            return (
                                <li key={`${item._id}-${item.variantSku || 'base'}`} className="cph-list-item">
                                    <span className="cph-item-name">
                                        {item.name}
                                        {item.variantSku && <em>{item.variantSku}</em>}
                                    </span>
                                    <span className={`cph-stock ${out ? 'is-out' : 'is-low'}`}>
                                        {out ? 'Out' : `${item.stock} left`}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}
        </div>
    );
};

export default Health;