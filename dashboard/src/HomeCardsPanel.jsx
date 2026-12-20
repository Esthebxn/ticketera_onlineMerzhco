import { useState } from 'react';
import { ArrowLeft, CalendarDays, Check, Pencil, Plus, Upload } from 'lucide-react';
import { Empty, Heading, LocalUploadPicker, Poster } from './AdminUI';
import { price } from './format';
import { formatEventSchedule } from '../../shared/eventSchedule';
import { homeEventCard } from '../../shared/homeCollections';
import CollectionArtwork from '../../shared/CollectionArtwork';
import './HomeCardsPanel.css';

function CardPreview({ item, editable }) {
  return <span className="home-card-preview">
    <span className="home-card-preview__image">
      <CollectionArtwork event={item} fallback={() => <Poster src={item.image} />} />
    </span>
    <span className="home-card-preview__body">
      <span className="home-card-preview__date"><CalendarDays size={13} />{formatEventSchedule(item.date, item.time)}</span>
      {item.category && <span className="home-card-preview__category">{item.category}</span>}
      <strong>{item.title}</strong>
      {item.location && <span className="home-card-preview__description">{item.location}</span>}
      <span className="home-card-preview__price">
        Desde {price(item.price, item.currency)}
        {editable && <span><Pencil size={13} /> Editar</span>}
      </span>
    </span>
  </span>;
}

export function HomeCardsPanel({ events, onEdit }) {
  return <section className="home-card-panel">
    <Heading title="Eventos">
      <button className="admin-primary" type="button" onClick={() => onEdit({})}><Plus size={17} />Añadir tarjeta</button>
    </Heading>
    <div className="home-card-panel__grid">
      {events.map((event) => {
        const item = homeEventCard(event);
        return <button className="home-card-panel__edit" key={event.id} type="button"
          aria-label={`Editar tarjeta ${item.title}`} onClick={() => onEdit(event)}>
          <CardPreview item={item} editable />
        </button>;
      })}
    </div>
    {!events.length && <Empty>No hay tarjetas publicadas en Eventos.</Empty>}
  </section>;
}

export function HomeCardEditor({ event, images, onSave, onUpload, onClose }) {
  const [card, setCard] = useState(() => {
    const item = homeEventCard(event);
    return {
      title: item.title, category: item.category || '', description: item.location || '',
      date: item.date || '', time: item.time || '', price: String(item.price ?? ''), image: item.image || '',
    };
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const change = (key, value) => setCard((previous) => ({ ...previous, [key]: value }));
  const field = (key) => ({ name: key, value: card[key], onChange: (e) => change(key, e.target.value) });
  const upload = async (file) => {
    if (!file) return;
    setUploading(true);
    setError('');
    try { change('image', (await onUpload(file)).url); }
    catch (failure) { setError(failure.message); }
    finally { setUploading(false); }
  };
  const submit = async (e) => {
    e.preventDefault();
    if (saving || uploading) return;
    setSaving(true);
    setError('');
    try { await onSave(event.id, { ...card, image: card.image.trim(), price: Number(card.price) }); }
    catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  };

  return <form className="admin-editor home-card-editor" onSubmit={submit}>
    <Heading title={event.id ? 'Editar tarjeta' : 'Añadir tarjeta'}
      description={!event.id || event.homeOnly ? 'Esta tarjeta se publica solo en Eventos del inicio.' : 'Solo cambia la tarjeta de Eventos en el inicio. El precio de compra se mantiene.'}>
      <button type="button" className="admin-secondary" disabled={saving} onClick={onClose}><ArrowLeft size={16} /> Volver</button>
    </Heading>
    <div className="admin-editor-grid">
      <section className="admin-panel admin-fields">
        <div className="admin-form-row">
          <label>Fecha<input type="date" required {...field('date')} /></label>
          <label>Hora<input type="time" {...field('time')} /></label>
        </div>
        <label>Sección<input placeholder="Ej. Cumbia" maxLength={120} {...field('category')} /></label>
        <label>Título<input required maxLength={220} {...field('title')} /></label>
        <label>Descripción<textarea rows={3} maxLength={500} placeholder="Ej. Arena Perú, Lima" {...field('description')} /></label>
        <label>Desde (S/)<input type="number" required min="0" step="0.01" max="99999999.99" {...field('price')} /></label>
      </section>
      <section className="admin-panel admin-fields">
        <h2>Vista previa</h2>
        <div className="home-card-editor__preview"><CardPreview item={homeEventCard(event, card)} /></div>
        <small className="admin-media-help">{!event.id || event.homeOnly
          ? 'Esta imagen también aparece grande en la ficha que se abre al pulsar «Comprar».'
          : 'La ficha de compra usa el afiche del evento; actualízalo en Editar evento.'}</small>
        <label className="admin-upload"><Upload size={16} />{uploading ? 'Subiendo…' : 'Subir imagen'}
          <input type="file" aria-label="Imagen de la tarjeta" accept="image/png,image/jpeg,image/webp,image/gif"
            disabled={saving || uploading} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <LocalUploadPicker images={images} selected={card.image} onSelect={(url) => change('image', url)} label="Elegir de la biblioteca" />
        <label>Enlace de la imagen<input type="text" maxLength={2048} disabled={uploading} {...field('image')} /></label>
      </section>
    </div>
    <footer className="admin-editor-actions">
      {error && <p className="admin-login-error" role="alert">{error}</p>}
      <button type="button" className="admin-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
      <button className="admin-primary" disabled={saving || uploading}><Check size={16} />{saving ? 'Guardando…' : event.id ? 'Guardar tarjeta' : 'Publicar tarjeta'}</button>
    </footer>
  </form>;
}
