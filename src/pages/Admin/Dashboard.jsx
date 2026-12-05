import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../utils/apiClient';
import './Dashboard.css';

const money = (n) => Number(n || 0).toLocaleString();

const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
};

const todayLabel = () =>
    new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    });

const Dashboard = () => {
    const { user } = useAuth();
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchAnalytics = async () => {
            try {
                const data = await apiFetch(`${import.meta.env.VITE_API_URL}/api/analytics/summary`);
                setAnalytics(data);
            } catch (err) {
                setError(err.message || 'Something went wrong. Could not load dashboard analytics.');
            } finally {
                setLoading(false);
            }
        };

        if (user && user.isAdmin) {
            fetchAnalytics();
        }
    }, [user]);

    if (loading)
        return (
            <div className="cpd cpd-state">
                <div className="loading-spinner large"></div>
                <p>Loading dashboard…</p>
            </div>
        );

    if (error)
        return (
            <div className="cpd">
                <div className="cpd-error" role="alert">{error}</div>
            </div>
        );

    if (!analytics) return null;

    const lowStockProducts = Array.isArray(analytics.lowStockProducts) ? analytics.lowStockProducts : [];
    const recentOrders = Array.isArray(analytics.recentOrders) ? analytics.recentOrders : [];

    // Derived only from the orders the endpoint already returns
    const orderBars = [...recentOrders]
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
        .slice(-10);
    const maxOrder = Math.max(1, ...orderBars.map((o) => Number(o.totalPrice) || 0));
    const toDeliver = recentOrders.filter((o) => !o.isDelivered).length;
    const unpaid = recentOrders.filter((o) => !o.isPaid).length;

    const firstName = user?.name ? String(user.name).split(' ')[0] : 'there';

    const attention = [];
    if (lowStockProducts.length > 0) {
        attention.push(
            `${lowStockProducts.length} ${lowStockProducts.length === 1 ? 'product needs' : 'products need'} restocking.`
        );
    }
    if (recentOrders.length > 0 && toDeliver > 0) {
        attention.push(`${toDeliver} of your latest ${recentOrders.length} orders still to deliver.`);
    }
    if (attention.length === 0) attention.push('Nothing needs your attention right now.');

    return (
        <div className="cpd">
            <header className="cpd-head">
                <div>
                    <h1 className="cpd-title">
                        {greeting()}, {firstName}.
                    </h1>
                    <p className="cpd-sub">
                        {todayLabel()}. {attention.join(' ')}
                    </p>
                </div>
                <nav className="cpd-actions" aria-label="Shortcuts">
                    <Link to="/admin/orderlist" className="cpd-btn">View orders</Link>
                    <Link to="/admin/productlist" className="cpd-btn cpd-btn-primary">Manage inventory</Link>
                </nav>
            </header>

            <section className="cpd-hero" aria-label="Key figures">
                <div className="cpd-sales">
                    <p className="cpd-label">Total sales</p>
                    <p className="cpd-sales-value">
                        <span className="cpd-cur">KSh</span>
                        {money(analytics.totalSales)}
                    </p>

                    {orderBars.length > 0 && (
                        <figure className="cpd-bars-wrap">
                            <div
                                className="cpd-bars"
                                role="img"
                                aria-label={`Order values for the latest ${orderBars.length} orders`}
                            >
                                {orderBars.map((o, i) => {
                                    const value = Number(o.totalPrice) || 0;
                                    return (
                                        <div
                                            key={o._id}
                                            className={`cpd-bar${i === orderBars.length - 1 ? ' is-latest' : ''}`}
                                            style={{
                                                height: `${Math.max(6, (value / maxOrder) * 100)}%`,
                                                animationDelay: `${i * 40}ms`,
                                            }}
                                            title={`KSh ${money(value)} on ${String(o.createdAt).substring(0, 10)}`}
                                        />
                                    );
                                })}
                            </div>
                            <figcaption className="cpd-caption">
                                Value of your latest {orderBars.length} orders, oldest to newest
                            </figcaption>
                        </figure>
                    )}
                </div>

                <dl className="cpd-figures">
                    <div className="cpd-figure">
                        <dt>Orders</dt>
                        <dd>{money(analytics.totalOrders)}</dd>
                        {recentOrders.length > 0 && (
                            <span className="cpd-note">
                                {unpaid > 0 ? `${unpaid} unpaid in the latest ${recentOrders.length}` : 'All recent orders paid'}
                            </span>
                        )}
                    </div>
                    <div className="cpd-figure">
                        <dt>Products</dt>
                        <dd>{money(analytics.products)}</dd>
                        <span className="cpd-note">
                            {lowStockProducts.length > 0
                                ? `${lowStockProducts.length} low on stock`
                                : 'Stock levels healthy'}
                        </span>
                    </div>
                    <div className="cpd-figure">
                        <dt>Customers</dt>
                        <dd>{money(analytics.totalUsers)}</dd>
                    </div>
                </dl>
            </section>

            <div className="cpd-grid">
                <section className="cpd-panel" aria-labelledby="cpd-restock">
                    <div className="cpd-panel-head">
                        <h2 id="cpd-restock">Restock list</h2>
                        <Link to="/admin/productlist" className="cpd-link">Open inventory</Link>
                    </div>

                    {lowStockProducts.length > 0 ? (
                        <ul className="cpd-restock">
                            {lowStockProducts.map((p) => {
                                const out = Number(p.stock) <= 0;
                                const variantBits = [p.variantLabel, p.variantColor, p.variantStyle]
                                    .filter(Boolean)
                                    .join(', ');
                                return (
                                    <li key={p._id + (p.variantSku || '')} className="cpd-restock-item">
                                        <div className="cpd-restock-main">
                                            <Link
                                                to={`/admin/product/${p._id}/edit${
                                                    p.isVariant ? `?variant=${encodeURIComponent(p.variantSku || '')}` : ''
                                                }`}
                                                className="cpd-product"
                                            >
                                                {p.name}
                                            </Link>
                                            {p.isVariant && (variantBits || p.variantSku) && (
                                                <span className="cpd-variant">
                                                    {variantBits}
                                                    {variantBits && p.variantSku ? ' · ' : ''}
                                                    {p.variantSku}
                                                </span>
                                            )}
                                        </div>
                                        <span className={`cpd-stock ${out ? 'is-out' : 'is-low'}`}>
                                            {out ? 'Out' : `${p.stock} left`}
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="cpd-empty">Everything is stocked above its threshold.</p>
                    )}
                </section>

                <section className="cpd-panel" aria-labelledby="cpd-orders">
                    <div className="cpd-panel-head">
                        <h2 id="cpd-orders">Recent orders</h2>
                        <Link to="/admin/orderlist" className="cpd-link">See all orders</Link>
                    </div>

                    {recentOrders.length > 0 ? (
                        <div className="cpd-table-wrap">
                            <table className="cpd-table">
                                <thead>
                                    <tr>
                                        <th>Order</th>
                                        <th>Customer</th>
                                        <th>Date</th>
                                        <th className="is-num">Total</th>
                                        <th>Payment</th>
                                        <th>Delivery</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recentOrders.map((order) => (
                                        <tr key={order._id}>
                                            <td>
                                                <Link className="cpd-id" to={`/admin/order/${order._id}`}>
                                                    #{String(order._id).slice(-6).toUpperCase()}
                                                </Link>
                                            </td>
                                            <td>{order.user?.name || 'Guest'}</td>
                                            <td className="cpd-muted">{String(order.createdAt).substring(0, 10)}</td>
                                            <td className="is-num">KSh {money(order.totalPrice)}</td>
                                            <td>
                                                <span className={`cpd-status ${order.isPaid ? 'is-good' : 'is-warn'}`}>
                                                    {order.isPaid ? 'Paid' : 'Unpaid'}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`cpd-status ${order.isDelivered ? 'is-good' : 'is-pending'}`}>
                                                    {order.isDelivered ? 'Delivered' : 'To deliver'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="cpd-empty">No orders yet. New orders will show up here.</p>
                    )}
                </section>
            </div>
        </div>
    );
};

export default Dashboard;