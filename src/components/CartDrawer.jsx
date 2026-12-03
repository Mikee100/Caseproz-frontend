import React from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';

const MAX_PER_ITEM = 10; // keep in sync with CartContext

const stepperBtn = (disabled) => ({
    width: '26px',
    height: '26px',
    borderRadius: '50%',
    border: '1px solid #ddd',
    background: 'white',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.4 : 1,
    lineHeight: 1,
});

const CartDrawer = ({ isOpen, onClose }) => {
    const { cart, removeFromCart, updateQuantity, cartTotal, clearCart } = useCart();

    if (!isOpen) return null;

    return (
        <div
            className="cart-overlay"
            onClick={onClose}
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                backgroundColor: 'rgba(0,0,0,0.5)',
                zIndex: 2000,
                display: 'flex',
                justifyContent: 'flex-end'
            }}
            aria-label="Shopping cart overlay"
        >
            <div
                className="cart-drawer"
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: '100%',
                    maxWidth: '400px',
                    height: '100%',
                    backgroundColor: 'white',
                    padding: '30px',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '-5px 0 15px rgba(0,0,0,0.1)'
                }}
                role="dialog"
                aria-modal="true"
                aria-label="Shopping cart"
            >
                <div className="cart-header" style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '30px',
                    borderBottom: '1px solid #eee',
                    paddingBottom: '15px'
                }}>
                    <h2 style={{ fontSize: '24px', margin: 0 }}>Your Cart</h2>
                    <button
                        onClick={onClose}
                        style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer' }}
                        aria-label="Close cart"
                    >
                        <i className="fas fa-times"></i>
                    </button>
                </div>

                <div className="cart-items" style={{ flex: 1, overflowY: 'auto' }}>
                    {cart.length === 0 ? (
                        <div style={{ textAlign: 'center', marginTop: '50px' }}>
                            <i className="fas fa-shopping-bag" style={{ fontSize: '48px', color: '#eee', marginBottom: '20px' }}></i>
                            <p style={{ color: '#999' }}>Your cart is empty</p>
                        </div>
                    ) : (
                        cart.map((item) => {
                            // Variant-aware identity: the context keys items by productId + variantSku.
                            const variantSku = item.variantSku || '';
                            const itemKey = `${item._id}::${variantSku}`;
                            const unitPrice = Number(item.price || 0);
                            const quantity = Number(item.quantity || 1);
                            const stockCap = typeof item.stock === 'number' && item.stock > 0 ? item.stock : MAX_PER_ITEM;
                            const maxQty = Math.min(stockCap, MAX_PER_ITEM);
                            const image = (Array.isArray(item.images) && item.images[0]) || '/placeholder-product.svg';
                            const variantText = item.variantLabel || item.variantColor || '';

                            return (
                                <div key={itemKey} className="cart-item" style={{
                                    display: 'grid',
                                    gridTemplateColumns: '80px 1fr auto',
                                    gap: '15px',
                                    marginBottom: '20px',
                                    paddingBottom: '15px',
                                    borderBottom: '1px solid #f9f9f9'
                                }}>
                                    <img
                                        src={image}
                                        alt={item.name}
                                        loading="lazy"
                                        decoding="async"
                                        onError={(e) => {
                                            e.currentTarget.onerror = null;
                                            e.currentTarget.src = '/placeholder-product.svg';
                                        }}
                                        style={{ width: '80px', height: '80px', objectFit: 'contain', backgroundColor: '#f9f9f9', borderRadius: '8px' }}
                                    />
                                    <div>
                                        <h4 style={{ fontSize: '14px', margin: '0 0 4px 0', fontWeight: 'bold' }}>{item.name}</h4>
                                        {variantText && (
                                            <p style={{ fontSize: '12px', color: '#6b7280', margin: '0 0 4px 0' }}>{variantText}</p>
                                        )}
                                        <p style={{ fontSize: '13px', color: '#374151', margin: '0 0 10px 0' }}>
                                            KSh {unitPrice.toLocaleString()} each
                                        </p>
                                        <div className="quantity-controls" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                            <button
                                                type="button"
                                                aria-label={`Decrease quantity of ${item.name}`}
                                                disabled={quantity <= 1}
                                                onClick={() => updateQuantity(item._id, quantity - 1, variantSku)}
                                                style={stepperBtn(quantity <= 1)}
                                            >
                                                -
                                            </button>
                                            <span style={{ fontSize: '14px', fontWeight: 'bold', minWidth: '18px', textAlign: 'center' }}>
                                                {quantity}
                                            </span>
                                            <button
                                                type="button"
                                                aria-label={`Increase quantity of ${item.name}`}
                                                disabled={quantity >= maxQty}
                                                onClick={() => updateQuantity(item._id, quantity + 1, variantSku)}
                                                style={stepperBtn(quantity >= maxQty)}
                                            >
                                                +
                                            </button>
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                                        <button
                                            type="button"
                                            aria-label={`Remove ${item.name} from cart`}
                                            title="Remove"
                                            onClick={() => removeFromCart(item._id, variantSku)}
                                            style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '4px' }}
                                            onMouseEnter={(e) => { e.currentTarget.style.color = '#E41E26'; }}
                                            onMouseLeave={(e) => { e.currentTarget.style.color = '#9ca3af'; }}
                                        >
                                            <i className="fas fa-trash"></i>
                                        </button>
                                        <span style={{ fontSize: '14px', color: '#E41E26', fontWeight: 'bold' }}>
                                            KSh {(unitPrice * quantity).toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {cart.length > 0 && (
                    <div className="cart-footer" style={{ borderTop: '1px solid #eee', paddingTop: '20px', marginTop: '20px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', fontWeight: 'bold', fontSize: '18px' }}>
                            <span style={{ flex: 1 }}>Total:</span>
                            <span style={{ color: '#E41E26' }}>KSh {cartTotal.toLocaleString()}</span>
                        </div>
                        <Link to="/checkout" onClick={onClose} style={{ textDecoration: 'none' }}>
                            <button style={{
                                width: '100%',
                                padding: '15px',
                                backgroundColor: '#E41E26',
                                color: 'white',
                                border: 'none',
                                borderRadius: '8px',
                                fontWeight: 'bold',
                                fontSize: '16px',
                                cursor: 'pointer',
                                marginBottom: '10px'
                            }}>
                                CHECKOUT NOW
                            </button>
                        </Link>
                        <button
                            onClick={clearCart}
                            style={{
                                width: '100%',
                                padding: '10px',
                                backgroundColor: 'white',
                                color: '#999',
                                border: '1px solid #ddd',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                fontSize: '14px'
                            }}
                        >
                            Clear Cart
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CartDrawer;