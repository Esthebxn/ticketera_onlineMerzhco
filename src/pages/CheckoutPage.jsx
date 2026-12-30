import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CreditCard, Minus, Plus, ShieldCheck, Smartphone, Ticket, Wallet, Landmark, Clock3 } from 'lucide-react';
import { MAX_ORDER_ITEMS, MAX_TICKET_QUANTITY, useCart } from '../context/CartContext';
import { apiRequest, getAuthToken } from '../services/api';
import { formatDate, formatPrice } from '../services/eventService';
import './CheckoutPage.css';

const steps = ['Identificación', 'Entradas', 'Adicionales', 'Pago', 'Confirmación'];
const methods = [
  { id: 'tarjeta', label: 'Tarjeta de débito o crédito', detail: 'Visa, Mastercard y otras tarjetas aceptadas por Culqi', icon: CreditCard, culqi: ['tarjeta'] },
  { id: 'yape', label: 'Yape', detail: 'Paga desde tu aplicación Yape', icon: Smartphone, culqi: ['yape'] },
  { id: 'billetera', label: 'Billetera móvil / QR', detail: 'Escanea el código desde una billetera compatible', icon: Wallet, culqi: ['billetera'] },
  { id: 'efectivo', label: 'PagoEfectivo', detail: 'Banca móvil, agentes y bodegas', icon: Landmark, culqi: ['bancaMovil', 'agente'] },
  { id: 'cuotealo', label: 'Cuotéalo', detail: 'Paga en cuotas si Culqi habilita esta opción', icon: Clock3, culqi: ['cuotealo'] },
];
let culqiScriptPromise;
let culqi3DSPromise;
function loadCulqi() {
  if (window.CulqiCheckout) return Promise.resolve();
  if (!culqiScriptPromise) culqiScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://js.culqi.com/checkout-js';
    script.async = true;
    script.onload = resolve;
    script.onerror = () => { culqiScriptPromise = null; reject(new Error('No se pudo cargar el formulario de Culqi.')); };
    document.body.appendChild(script);
  });
  return culqiScriptPromise;
}
function loadCulqi3DS() {
  if (window.Culqi3DS) return Promise.resolve();
  if (!culqi3DSPromise) culqi3DSPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://3ds.culqi.com';
    script.async = true;
    script.onload = resolve;
    script.onerror = () => { culqi3DSPromise = null; reject(new Error('No se pudo cargar la verificación de Culqi.')); };
    document.body.appendChild(script);
  });
  return culqi3DSPromise;
}

export default function CheckoutPage() {
  const { items, total, setQuantity, removeItem, clearCart } = useCart();
  const navigate = useNavigate();
  const [savedOrder] = useState(() => {
    if (items.length || !getAuthToken()) return null;
    try { return JSON.parse(sessionStorage.getItem('merz-last-checkout-order') || 'null'); }
    catch { return null; }
  });
  const [step, setStep] = useState(savedOrder?.order ? 4 : 0);
  const [user, setUser] = useState(null);
  const [buyer, setBuyer] = useState({ firstName: '', lastName: '', phone: '' });
  const [method, setMethod] = useState('tarjeta');
  const [config, setConfig] = useState(null);
  const [order, setOrder] = useState(savedOrder?.order || null);
  const [paymentState, setPaymentState] = useState(savedOrder?.status || '');
  const [paymentCode, setPaymentCode] = useState(savedOrder?.paymentCode || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const paymentLock = useRef(false);
  const currencies = new Set(items.map((item) => !item.currency || item.currency === 'S/' ? 'PEN' : item.currency));
  const currency = currencies.values().next().value || 'PEN';
  const validCart = items.length > 0 && items.length <= MAX_ORDER_ITEMS && currencies.size === 1 && currency === 'PEN';
  const ticketCount = items.filter((item) => item.type !== 'publication_fee').reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    apiRequest('/api/payments/culqi/config').then(setConfig).catch(() => setConfig({ enabled: false }));
    if (getAuthToken()) apiRequest('/api/auth/me').then(({ user: account }) => {
      setUser(account);
      const parts = account.name.trim().split(/\s+/);
      setBuyer((current) => ({ ...current, firstName: parts[0] || '', lastName: parts.slice(1).join(' ') || '' }));
    }).catch(() => setUser(null));
  }, []);

  const signIn = () => {
    sessionStorage.setItem('merz-return-to', '/checkout');
    navigate('/iniciar-sesion');
  };

  const finish = (nextOrder, state, code = '') => {
    setOrder(nextOrder);
    setPaymentState(state);
    setPaymentCode(code);
    sessionStorage.setItem('merz-last-checkout-order', JSON.stringify({ order: nextOrder, status: state, paymentCode: code }));
    clearCart();
    setStep(4);
  };

  const prepareOrder = async () => {
    if (order) return order;
    const created = await apiRequest('/api/orders', {
      method: 'POST',
      body: JSON.stringify({ items: items.map(({ id, type, quantity, ticketZone, price }) =>
        ({ id, type, quantity, ticketZone, expectedPrice: price })) }),
    });
    if (Math.round(Number(created.total) * 100) !== Math.round(total * 100) || created.currency !== 'PEN') {
      throw new Error('El precio cambió. Revisa el carrito antes de pagar.');
    }
    setOrder(created);
    return created;
  };

  const syncOrder = async (created) => {
    const result = await apiRequest('/api/orders/' + created.id + '/payment-status');
    finish(created, result.status === 'paid' ? 'paid' : 'pending', result.paymentCode || '');
  };

  const refreshStatus = async () => {
    if (!order) return;
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest('/api/orders/' + order.id + '/payment-status');
      setPaymentState(result.status);
      setPaymentCode(result.paymentCode || '');
      sessionStorage.setItem('merz-last-checkout-order', JSON.stringify({ order, status: result.status, paymentCode: result.paymentCode || '' }));
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  };

  const handleToken = async (created, token) => {
    let threeDS;
    try {
      setBusy(true);
      let deviceId;
      await loadCulqi3DS();
      threeDS = window.Culqi3DS;
      threeDS.publicKey = config.publicKey;
      if (method === 'tarjeta') {
        threeDS.settings = { charge: { totalAmount: Math.round(Number(created.total) * 100), returnUrl: window.location.href, currency: 'PEN' }, card: { email: user.email } };
      }
      deviceId = await threeDS.generateDevice();
      if (!deviceId) throw new Error('No se pudo iniciar la verificación de seguridad.');
      const charge = (authentication3DS) => apiRequest('/api/orders/' + created.id + '/culqi-charge', {
        method: 'POST',
        body: JSON.stringify({ token, buyer, deviceId, authentication3DS }),
      });
      const reset3DSAttempt = () => apiRequest('/api/orders/' + created.id + '/culqi-charge/cancel-3ds', {
        method: 'POST',
        body: JSON.stringify({ token, deviceId }),
      }).catch(() => {});
      let result = await charge();
      if (result.status === '3ds_required') {
        if (!threeDS) {
          await reset3DSAttempt();
          throw new Error('Culqi solicitó una verificación adicional para este pago.');
        }
        setBusy(false);
        const parameters = await new Promise((resolve, reject) => {
          const timeout = window.setTimeout(() => { window.removeEventListener('message', onMessage); reject(new Error('La verificación 3DS tardó demasiado.')); }, 120000);
          const onMessage = (event) => {
            if (event.origin !== window.location.origin || !event.data || (!event.data.parameters3DS && !event.data.error)) return;
            window.clearTimeout(timeout);
            window.removeEventListener('message', onMessage);
            if (event.data.error) reject(new Error('No se pudo autenticar el pago.'));
            else resolve(event.data.parameters3DS);
          };
          window.addEventListener('message', onMessage);
          threeDS.initAuthentication(token);
        }).catch(async (failure) => { await reset3DSAttempt(); throw failure; });
        setBusy(true);
        try { result = await charge(parameters); }
        catch (failure) { await reset3DSAttempt(); throw failure; }
      }
      if (result.status === 'paid') finish(created, 'paid');
      else setError('El pago sigue pendiente. Consulta el estado del pedido antes de reintentar.');
    } catch (failure) {
      setError(failure.message);
    } finally {
      threeDS?.reset?.();
      setBusy(false);
    }
  };

  const startPayment = async () => {
    if (paymentLock.current || !validCart || !user) return;
    paymentLock.current = true;
    setBusy(true);
    setError('');
    try {
      const created = await prepareOrder();
      if (!config?.enabled) {
        finish(created, 'pending');
        return;
      }
      const needsGatewayOrder = ['billetera', 'efectivo', 'cuotealo'].includes(method);
      const gatewayOrder = needsGatewayOrder ? await apiRequest('/api/orders/' + created.id + '/culqi-order', {
        method: 'POST',
        body: JSON.stringify({ buyer, method }),
      }) : null;
      await loadCulqi();
      const paymentMethods = Object.fromEntries(['tarjeta', 'yape', 'billetera', 'bancaMovil', 'agente', 'cuotealo'].map((key) => [key, methods.find((item) => item.id === method)?.culqi.includes(key) || false]));
      const instance = new window.CulqiCheckout(config.publicKey, {
        settings: { title: 'Merz Publicidad', currency: 'PEN', amount: Math.round(Number(created.total) * 100), ...(gatewayOrder ? { order: gatewayOrder.culqiOrderId } : {}) },
        client: { email: user.email, firstName: buyer.firstName, lastName: buyer.lastName },
        options: { lang: 'es', modal: true, installments: false, paymentMethods, paymentMethodsSort: Object.keys(paymentMethods).filter((key) => paymentMethods[key]) },
        appearance: { theme: 'default', menuType: 'select', defaultStyle: { bannerColor: '#bd123e', buttonBackground: '#bd123e', menuColor: '#bd123e', linksColor: '#bd123e', buttonTextColor: '#ffffff', priceColor: '#bd123e' } },
      });
      instance.culqi = () => {
        if (instance.token?.id) {
          const token = instance.token.id;
          instance.close();
          handleToken(created, token);
        } else if (instance.order) {
          instance.close();
          syncOrder(created).catch((failure) => setError(failure.message));
        } else if (instance.error) setError(instance.error.user_message || instance.error.message || 'No se pudo procesar el pago.');
      };
      instance.open();
    } catch (failure) {
      if (failure.status === 401) signIn();
      else setError(failure.message);
    } finally {
      paymentLock.current = false;
      setBusy(false);
    }
  };

  const advanceBuyer = (event) => {
    event.preventDefault();
    if (!getAuthToken() || !user) return signIn();
    if (!buyer.firstName.trim() || !buyer.lastName.trim() || !/^\+?\d{9,15}$/.test(buyer.phone.replace(/[\s()-]/g, ''))) {
      setError('Completa tus nombres, apellidos y un celular válido.');
      return;
    }
    setError('');
    setStep(1);
  };

  return <div className="checkout-page">
    <div className="checkout-shell">
      <nav className="checkout-crumb"><Link to="/">Inicio</Link><ArrowRight size={13} /> <Link to="/carrito">Carrito</Link><ArrowRight size={13} /> Compra</nav>
      <div className="checkout-intro"><span className="checkout-eyebrow">COMPRA SEGURA</span><h1>Elige tu entrada y completa tu compra</h1><p>Revisa tus entradas, tus datos y el medio de pago antes de confirmar.</p></div>
      <ol className="checkout-steps" aria-label="Etapas de la compra">{steps.map((label, index) => <li key={label} className={index === step ? 'is-current' : index < step ? 'is-done' : ''}><span>{index < step ? <Check size={15} /> : index + 1}</span><strong>{label}</strong></li>)}</ol>
      {step === 4 ? <section className="checkout-result"><div className="checkout-result__icon"><Check size={30} /></div><span className="checkout-eyebrow">{paymentState === 'paid' ? 'PAGO CONFIRMADO' : 'PEDIDO REGISTRADO'}</span><h2>{paymentState === 'paid' ? '¡Tu compra está confirmada!' : 'Tu pedido está pendiente de pago'}</h2><p>Pedido <strong>ME-{order?.id}</strong>. {paymentState === 'paid' ? 'El pago fue confirmado por Culqi.' : 'El pago se confirmará cuando Culqi lo reporte o el equipo lo verifique.'}</p>{paymentCode && paymentState !== 'paid' && <p className="checkout-result__code">Código de pago: <strong>{paymentCode}</strong></p>}{paymentState !== 'paid' && <button className="checkout-refresh" disabled={busy} onClick={refreshStatus}>{busy ? 'Consultando…' : 'Consultar estado del pago'}</button>}{error && <p className="checkout-error" role="alert">{error}</p>}<Link className="checkout-button" to="/">Explorar más eventos <ArrowRight size={17} /></Link></section> : !validCart ? <section className="checkout-panel checkout-empty"><Ticket size={30} /><h2>No hay entradas listas para comprar</h2><p>{items.length === 0 ? 'Selecciona una entrada desde un evento para comenzar.' : 'El carrito debe tener una sola moneda, en soles, y hasta 30 productos.'}</p><Link className="checkout-button" to={items.length ? '/carrito' : '/eventos'}>{items.length ? 'Revisar carrito' : 'Explorar eventos'}</Link></section> : <div className="checkout-layout">
        <section className="checkout-panel">
          {step === 0 && <><span className="checkout-eyebrow">PASO 1 · IDENTIFICACIÓN</span><h2>Datos del comprador</h2><p className="checkout-lead">Las entradas y la confirmación se asociarán a tu cuenta.</p>{!user ? <div className="checkout-login"><ShieldCheck size={23} /><div><strong>Inicia sesión para comprar</strong><p>Solo las personas registradas pueden realizar pedidos.</p></div><button className="checkout-button" onClick={signIn}>Iniciar sesión</button></div> : <form className="checkout-buyer" onSubmit={advanceBuyer}><div className="checkout-fields"><label>Nombres<input value={buyer.firstName} onChange={(event) => setBuyer({ ...buyer, firstName: event.target.value })} required maxLength={80} autoComplete="given-name" /></label><label>Apellidos<input value={buyer.lastName} onChange={(event) => setBuyer({ ...buyer, lastName: event.target.value })} required maxLength={80} autoComplete="family-name" /></label><label>Correo electrónico<input value={user.email} readOnly autoComplete="email" /></label><label>Celular<input value={buyer.phone} onChange={(event) => setBuyer({ ...buyer, phone: event.target.value })} required inputMode="tel" autoComplete="tel" placeholder="987654321" /></label></div><p className="checkout-hint">Usa un celular donde puedas recibir indicaciones del medio de pago.</p><button className="checkout-button">Continuar a entradas <ArrowRight size={17} /></button></form>}</>}
          {step === 1 && <><span className="checkout-eyebrow">PASO 2 · ENTRADAS</span><h2>Selecciona tus entradas</h2><p className="checkout-lead">Ajusta la cantidad para cada evento.</p><div className="checkout-ticket-list">{items.map((item) => <article className="checkout-ticket" key={item.type + ':' + item.id + ':' + (item.ticketZone || '')}><div className="checkout-ticket__art">{item.image ? <img src={item.image} alt="" /> : <Ticket size={26} />}</div><div className="checkout-ticket__details"><span>{item.type === 'publication_fee' ? 'Publicación' : item.ticketZone || item.category || 'Entrada general'}</span><h3>{item.title}</h3><p>{item.type === 'publication_fee' ? 'Comisión de publicación' : [formatDate(item.date), item.location].filter(Boolean).join(' · ')}</p><strong>{formatPrice(item.price, item.currency)} por unidad</strong></div><div className="checkout-ticket__actions">{item.type !== 'publication_fee' && <div className="checkout-quantity"><button type="button" onClick={() => setQuantity(item, item.quantity - 1)} aria-label={'Quitar una entrada de ' + item.title}><Minus size={14} /></button><output>{item.quantity}</output><button type="button" onClick={() => setQuantity(item, item.quantity + 1)} disabled={item.quantity >= MAX_TICKET_QUANTITY} aria-label={'Añadir una entrada de ' + item.title}><Plus size={14} /></button></div>}<button type="button" className="checkout-remove" onClick={() => removeItem(item)}>Quitar</button></div></article>)}</div><div className="checkout-actions"><button className="checkout-text-button" onClick={() => setStep(0)}><ArrowLeft size={16} /> Volver</button><button className="checkout-button" onClick={() => setStep(2)}>Continuar <ArrowRight size={17} /></button></div></>}
          {step === 2 && <><span className="checkout-eyebrow">PASO 3 · ADICIONALES</span><h2>Complementa tu pedido</h2><p className="checkout-lead">Puedes continuar con las entradas que elegiste.</p><div className="checkout-no-extras"><div><Check size={23} /></div><div><strong>Sin adicionales</strong><p>Este pedido no incluye extras. El total mostrado es el importe de tus entradas.</p></div><span>Incluido</span></div><div className="checkout-actions"><button className="checkout-text-button" onClick={() => setStep(1)}><ArrowLeft size={16} /> Volver</button><button className="checkout-button" onClick={() => setStep(3)}>Continuar a pago <ArrowRight size={17} /></button></div></>}
          {step === 3 && <><span className="checkout-eyebrow">PASO 4 · PAGO</span><h2>Elige cómo quieres pagar</h2><p className="checkout-lead">Selecciona un medio y completa el pago en el formulario seguro de Culqi.</p><div className="checkout-methods">{methods.map((item) => { const Icon = item.icon; return <label className={'checkout-method' + (method === item.id ? ' is-selected' : '')} key={item.id}><input type="radio" name="payment-method" value={item.id} checked={method === item.id} disabled={Boolean(order)} onChange={() => setMethod(item.id)} /><Icon size={23} /><span><strong>{item.label}</strong><small>{item.detail}</small></span><i aria-hidden="true" /></label>; })}</div>{!config?.enabled && <p className="checkout-notice">Culqi aún no está configurado. Puedes registrar el pedido y dejarlo pendiente de pago.</p>}{order && <p className="checkout-notice">El pedido ME-{order.id} ya está registrado. Para cambiar las entradas, inicia una nueva compra desde el carrito.</p>}<div className="checkout-actions"><button className="checkout-text-button" disabled={Boolean(order)} onClick={() => setStep(2)}><ArrowLeft size={16} /> Volver</button><button className="checkout-button" disabled={busy} onClick={startPayment}>{busy ? 'Preparando pago…' : config?.enabled ? 'Continuar con Culqi' : 'Registrar pedido pendiente'} <ArrowRight size={17} /></button></div><p className="checkout-secure"><ShieldCheck size={16} /> Tus datos de pago se ingresan directamente en Culqi.</p></>}
          {error && <p className="checkout-error" role="alert">{error}</p>}
        </section>
        <aside className="checkout-summary"><h2>Resumen de compra</h2><div className="checkout-summary__items">{items.map((item) => <div key={item.type + ':' + item.id + ':' + (item.ticketZone || '')}><span>{item.quantity} × {item.title}{item.ticketZone && <small> · {item.ticketZone}</small>}</span><strong>{formatPrice(Number(item.price || 0) * item.quantity, item.currency)}</strong></div>)}</div><div className="checkout-summary__line"><span>{ticketCount === 1 ? 'Entrada' : 'Entradas'}</span><span>{ticketCount}</span></div><div className="checkout-summary__line"><span>Adicionales</span><span>{formatPrice(0, currency)}</span></div><div className="checkout-summary__total"><span>Total</span><strong>{formatPrice(total, currency)}</strong></div><p><ShieldCheck size={17} /> Compra asociada a tu cuenta Merz</p><Link to="/carrito">Ver carrito completo</Link></aside>
      </div>}
    </div>
  </div>;
}
