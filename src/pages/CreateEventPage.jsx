import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Check, ImagePlus, MapPin, Ticket } from 'lucide-react';
import { apiRequest, clearAccess, getAuthToken } from '../services/api';
import { formatPrice } from '../services/eventService';
import { MAX_ORDER_ITEMS, useCart } from '../context/CartContext';
import './CreateEventPage.css';

const maxImageMB = import.meta.env.MODE === 'vercel' ? 4 : 8;
const emptyDraft = { title: '', categoryId: '', customCategory: '', date: '', time: '', location: '', price: '0', contactPhone: '', image: '', seatMap: '' };
const uploadDatabase = 'merz-event-upload-drafts';
const openUploadDatabase = () => new Promise((resolve, reject) => {
  const request = indexedDB.open(uploadDatabase, 1);
  request.onupgradeneeded = () => request.result.createObjectStore('images');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const savePendingUpload = async (key, file) => {
  const database = await openUploadDatabase();
  await new Promise((resolve, reject) => {
    const request = database.transaction('images', 'readwrite').objectStore('images').put(file, key);
    request.onsuccess = resolve; request.onerror = () => reject(request.error);
  });
  database.close();
};
const getPendingUploads = async () => {
  const database = await openUploadDatabase();
  const files = await new Promise((resolve, reject) => {
    const store = database.transaction('images', 'readonly').objectStore('images');
    const request = store.getAll(); const keys = store.getAllKeys();
    request.onerror = () => reject(request.error); keys.onerror = () => reject(keys.error);
    request.onsuccess = () => { if (keys.readyState === 'done') resolve(Object.fromEntries(keys.result.map((key, index) => [key, request.result[index]]))); };
    keys.onsuccess = () => { if (request.readyState === 'done') resolve(Object.fromEntries(keys.result.map((key, index) => [key, request.result[index]]))); };
  });
  database.close();
  return files;
};
const removePendingUpload = async (key) => {
  const database = await openUploadDatabase();
  await new Promise((resolve, reject) => {
    const request = database.transaction('images', 'readwrite').objectStore('images').delete(key);
    request.onsuccess = resolve; request.onerror = () => reject(request.error);
  });
  database.close();
};
const uploadEventImage = async (file) => {
  const body = new FormData(); body.append('image', file);
  return apiRequest('/api/event-submissions/images', { method: 'POST', body });
};
const readDraft = () => {
  try { return { ...emptyDraft, ...JSON.parse(sessionStorage.getItem('merz-event-draft') || '{}') }; }
  catch { return emptyDraft; }
};

export default function CreateEventPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const inquiry = state?.inquiry;
  const { addItem, items } = useCart();
  const [draft, setDraft] = useState(() => {
    const saved = readDraft();
    if (!inquiry) return saved;
    const { date, location, contactPhone } = inquiry;
    return { ...saved, date, location, contactPhone };
  });
  const [categories, setCategories] = useState([]);
  const [commissionPercent, setCommissionPercent] = useState(5);
  const [loadingData, setLoadingData] = useState(true);
  const [uploading, setUploading] = useState('');
  const [pendingFiles, setPendingFiles] = useState({ image: null, seatMap: null });
  const [previewUrls, setPreviewUrls] = useState({ image: '', seatMap: '' });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(null);
  const [hasAccount, setHasAccount] = useState(() => Boolean(getAuthToken()));

  useEffect(() => {
    let cancelled = false;
    Promise.all([apiRequest('/api/categories'), apiRequest('/api/event-submissions/config')])
      .then(([categoryData, config]) => {
        if (cancelled) return;
        setCategories(categoryData.categories);
        if (inquiry?.category) {
          const selected = categoryData.categories.find(({ name }) => name === inquiry.category);
          setDraft((current) => ({ ...current, categoryId: selected ? String(selected.id) : 'other' }));
        }
        setCommissionPercent(Number(config.commissionPercent) || 0);
      })
      .catch((error) => { if (!cancelled) setMessage(error.message); })
      .finally(() => { if (!cancelled) setLoadingData(false); });
    return () => { cancelled = true; };
  }, [inquiry]);

  useEffect(() => {
    if (!hasAccount) return undefined;
    let cancelled = false;
    const uploadSavedFiles = async () => {
      try {
        const files = await getPendingUploads();
        for (const field of ['image', 'seatMap']) {
          const file = files[field];
          if (!file) continue;
          if (cancelled) return;
          const localPreview = URL.createObjectURL(file);
          setPreviewUrls((current) => ({ ...current, [field]: localPreview }));
          setUploading(field); setMessage('');
          const result = await uploadEventImage(file);
          if (cancelled) return;
          setDraft((current) => ({ ...current, [field]: result.url }));
          await removePendingUpload(field);
          setPendingFiles((current) => ({ ...current, [field]: null }));
        }
      } catch (error) { if (!cancelled) setMessage(`No se pudo subir una imagen guardada: ${error.message}`); }
      finally { if (!cancelled) setUploading(''); }
    };
    uploadSavedFiles();
    return () => { cancelled = true; };
  }, [hasAccount]);

  const price = Number(draft.price) || 0;
  const commission = useMemo(() => Number((price * commissionPercent / 100).toFixed(2)), [price, commissionPercent]);
  const change = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const openAuth = async (path) => {
    sessionStorage.setItem('merz-event-draft', JSON.stringify(draft));
    sessionStorage.setItem('merz-return-to', '/crear-evento/detalles');
    try { await Promise.all(Object.entries(pendingFiles).filter(([, file]) => file).map(([field, file]) => savePendingUpload(field, file))); }
    catch { setMessage('No se pudieron guardar temporalmente tus imágenes. Vuelve a seleccionarlas después de crear tu cuenta.'); return; }
    navigate(path);
  };

  const uploadImage = async (file, field) => {
    if (!file) return;
    if (file.size > maxImageMB * 1024 * 1024) { setMessage(`Cada imagen debe pesar máximo ${maxImageMB} MB.`); return; }
    if (!getAuthToken()) {
      setPendingFiles((current) => ({ ...current, [field]: file }));
      setPreviewUrls((current) => ({ ...current, [field]: URL.createObjectURL(file) }));
      try { await savePendingUpload(field, file); setMessage('La imagen quedó guardada y se subirá al crear o iniciar sesión en tu cuenta.'); }
      catch { setMessage('No se pudo guardar temporalmente la imagen. Vuelve a seleccionarla después de crear tu cuenta.'); }
      return;
    }
    setUploading(field); setMessage('');
    try {
      const result = await uploadEventImage(file);
      change(field, result.url);
      setPreviewUrls((current) => ({ ...current, [field]: URL.createObjectURL(file) }));
      setHasAccount(true);
    } catch (error) { setMessage(error.message); }
    finally { setUploading(''); }
  };

  const submit = async (event) => {
    event.preventDefault(); setMessage('');
    const token = getAuthToken();
    if (!token) return openAuth('/registro');
    if (commission > 0 && items.length >= MAX_ORDER_ITEMS) {
      setMessage('Quita un artículo del carrito para poder agregar la comisión de publicación.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await apiRequest('/api/event-submissions', {
        method: 'POST',
        body: JSON.stringify({ ...draft, categoryId: draft.categoryId && draft.categoryId !== 'other' ? Number(draft.categoryId) : null, customCategory: draft.categoryId === 'other' ? draft.customCategory : '', price }),
      });
      sessionStorage.removeItem('merz-event-draft');
      if (result.commissionAmount > 0) {
        addItem({ id: result.id, type: 'publication_fee', title: `Comisión de publicación: ${draft.title}`, category: 'Publicación de evento', date: draft.date, location: 'Comisión por publicar tu evento', image: draft.image, price: result.commissionAmount, currency: result.currency, commissionPercent: result.commissionPercent });
        navigate('/carrito');
        return;
      }
      setSubmitted(result);
    } catch (error) {
      if (error.status === 401 && token === getAuthToken()) {
        clearAccess(token);
        await openAuth('/iniciar-sesion');
      } else setMessage(error.message);
    }
    finally { setSubmitting(false); }
  };

  if (submitted) return <main className="create-event-page"><section className="create-event-success"><span><Check size={28} /></span><p className="create-event-eyebrow">PROPUESTA ENVIADA</p><h1>Recibimos tu evento</h1><p>Tu propuesta #{submitted.id} quedó registrada para revisión.</p><Link to="/" className="create-event-primary">Volver al inicio</Link></section></main>;

  return <main className="create-event-page">
    <div className="create-event-container">
      <Link to="/" className="create-event-back"><ArrowLeft size={17} /> Volver al inicio</Link>
      <div className="create-event-layout">
        <section className="create-event-intro">
          <span className="create-event-eyebrow">PARA ORGANIZADORES</span>
          <h1>Publica tu próximo evento</h1>
          <p>Comparte conciertos, deportes, teatro, talleres, fiestas y cualquier experiencia con la comunidad.</p>
          <div className="create-event-perks"><div><Ticket /><span><b>Tu evento, tus reglas</b><small>Elige la categoría y define el precio de entrada.</small></span></div><div><Check /><span><b>Revisión antes de publicar</b><small>El equipo valida los datos y la comisión antes de activar la página.</small></span></div></div>
          <aside className="create-event-fee-card"><span>COMISIÓN DE PUBLICACIÓN</span><strong>{commissionPercent}% <small>del precio base</small></strong><p>{price > 0 ? `${formatPrice(commission)} se añade al carrito una sola vez.` : 'Los eventos gratuitos no generan comisión de publicación.'}</p><small>Tarifa configurable por la plataforma.</small></aside>
        </section>

        <form className="create-event-form" onSubmit={submit}>
          <div className="create-event-form-heading"><span>FORMULARIO</span><h2>Datos del evento</h2><p>Completa la información que verá el público.</p></div>
          {!hasAccount && <div className="create-event-auth-note">Puedes completar el formulario ahora. Al enviarlo, te pediremos crear una cuenta para guardar tu solicitud.<div><button type="button" onClick={() => openAuth('/iniciar-sesion')}>Iniciar sesión</button><button type="button" onClick={() => openAuth('/registro')}>Crear cuenta</button></div></div>}
          <label>Nombre del evento<input required minLength={3} maxLength={220} value={draft.title} onChange={(e) => change('title', e.target.value)} placeholder="Ej. Festival de música en vivo" /></label>
          <div className="create-event-fields-row"><label>Categoría<select required value={draft.categoryId} onChange={(e) => change('categoryId', e.target.value)}><option value="" disabled>Selecciona una categoría</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}<option value="other">Otra categoría</option></select></label><label>Fecha<input type="date" required value={draft.date} onChange={(e) => change('date', e.target.value)} /></label></div>
          {draft.categoryId === 'other' && <label>Tipo de evento<input required maxLength={120} value={draft.customCategory} onChange={(e) => change('customCategory', e.target.value)} placeholder="Ej. Feria gastronómica" /></label>}
          <div className="create-event-fields-row"><label>Hora<input type="time" value={draft.time} onChange={(e) => change('time', e.target.value)} /></label><label>Precio base de entrada<input type="number" min="0" max="99999999" step="0.01" required value={draft.price} onChange={(e) => change('price', e.target.value)} /><small>Escribe 0 si el ingreso es gratuito.</small></label></div>
          <label>Lugar y ciudad<input required maxLength={240} value={draft.location} onChange={(e) => change('location', e.target.value)} placeholder="Local, distrito, ciudad" /></label>
          <label>Teléfono de contacto (opcional)<input type="tel" maxLength={40} value={draft.contactPhone} onChange={(e) => change('contactPhone', e.target.value)} placeholder="Para coordinar la revisión" /></label>
          <div className="create-event-upload-grid">
            <label className="create-event-upload"><ImagePlus size={19} /><span>{uploading === 'image' ? 'Subiendo afiche…' : 'Subir afiche (opcional)'}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={Boolean(uploading)} onChange={(e) => uploadImage(e.target.files?.[0], 'image')} />{(previewUrls.image || draft.image) && <img className="create-event-upload-preview" src={previewUrls.image || draft.image} alt="Vista previa del afiche" />}{draft.image && <small>Imagen lista</small>}</label>
            <label className="create-event-upload"><MapPin size={19} /><span>{uploading === 'seatMap' ? 'Subiendo mapa…' : 'Subir mapa de zonas'}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={Boolean(uploading)} onChange={(e) => uploadImage(e.target.files?.[0], 'seatMap')} />{(previewUrls.seatMap || draft.seatMap) && <img className="create-event-upload-preview" src={previewUrls.seatMap || draft.seatMap} alt="Vista previa del mapa de zonas" />}{draft.seatMap && <small>Mapa listo</small>}</label>
          </div>
          {!hasAccount && <p className="create-event-upload-hint">Puedes seleccionar tus imágenes ahora. Se guardarán en este dispositivo y se subirán al iniciar sesión. Máximo {maxImageMB} MB por imagen.</p>}
          {loadingData && <p className="create-event-help">Cargando categorías…</p>}
          {message && <p className="create-event-error" role="alert">{message}</p>}
          <div className="create-event-estimate"><span><CalendarDays size={17} /> Revisión manual antes de publicar</span><strong>Comisión: {formatPrice(commission)}</strong></div>
          <label className="create-event-terms"><input type="checkbox" required />Confirmo que tengo autorización para publicar este evento y sus imágenes.</label>
          <button className="create-event-primary" disabled={submitting || loadingData || Boolean(uploading)}>{submitting ? 'Enviando propuesta…' : commission > 0 ? 'Enviar y agregar comisión al carrito' : 'Enviar evento para revisión'}</button>
          <p className="create-event-payment-note">El pedido de comisión se registrará en el carrito. El pago en línea aún no está conectado; el equipo verificará el pago y aprobará la publicación.</p>
        </form>
      </div>
    </div>
  </main>;
}
