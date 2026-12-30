import { useState } from 'react';
import { ArrowLeft, CalendarDays, Check, Pencil, Plus, Upload, X } from 'lucide-react';
import { Empty, Heading, LocalUploadPicker, Poster, StageMapPreset, TicketZonesEditor } from './AdminUI';
import { price, startingPrice } from './format';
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
      title: item.title || '', category: item.category || '', description: item.location || '',
      date: item.date || '', time: item.time || '', price: String(item.price ?? ''), image: item.image || '',
      seatMap: item.seatMap || '', ticketZones: item.ticketZones || [],
    };
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const linked = event.id && !event.homeOnly;
  const displayPrice = startingPrice(card);
  const change = (key, value) => setCard((previous) => ({ ...previous, [key]: value }));
  const field = (key) => ({ name: key, value: card[key], onChange: (e) => change(key, e.target.value) });
  const upload = async (file, key = 'image') => {
    if (!file) return;
    setUploading(true);
    setError('');
    try { change(key, (await onUpload(file)).url); }
    catch (failure) { setError(failure.message); }
    finally { setUploading(false); }
  };
  const submit = async (e) => {
    e.preventDefault();
    if (saving || uploading) return;
    setSaving(true);
    setError('');
    const { seatMap, ticketZones, ...copy } = card;
    const payload = { ...copy, image: card.image.trim(), price: Number(displayPrice) };
    if (seatMap.trim() !== (event.seatMap || '')) payload.seatMap = seatMap.trim();
    if (JSON.stringify(ticketZones) !== JSON.stringify(event.ticketZones || [])) payload.ticketZones = ticketZones;
    try { await onSave(event.id, payload); }
    catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  };

  return <form className="admin-editor home-card-editor" onSubmit={submit}>
    <Heading title={event.id ? 'Editar tarjeta' : 'Añadir tarjeta'}
      description={linked ? 'El texto y la imagen solo cambian en el inicio. El mapa y las zonas se comparten con la ficha del evento.' : 'Esta tarjeta se publica solo en Eventos del inicio.'}>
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
        <label>Desde (S/)<input type="number" required min="0" step="0.01" max="99999999.99" {...field('price')} readOnly={card.ticketZones.length > 0} value={displayPrice} /></label>
      </section>
      <section className="admin-panel admin-fields">
        <h2>Vista previa</h2>
        <div className="home-card-editor__preview"><CardPreview item={{ ...homeEventCard(event, card), price: displayPrice }} /></div>
        <small className="admin-media-help">{!event.id || event.homeOnly
          ? 'Si no hay croquis, esta imagen también se muestra en la ficha de compra.'
          : 'La ficha de compra usa el croquis o el afiche que elijas en Editar evento.'}</small>
        <label className="admin-upload"><Upload size={16} />{uploading ? 'Subiendo…' : 'Subir imagen'}
          <input type="file" aria-label="Imagen de la tarjeta" accept="image/png,image/jpeg,image/webp,image/gif"
            disabled={saving || uploading} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <LocalUploadPicker images={images} selected={card.image} onSelect={(url) => change('image', url)} label="Elegir de la biblioteca" />
        <label>Enlace de la imagen<input type="text" maxLength={2048} disabled={uploading} {...field('image')} /></label>
        <div className="admin-media-input">
          <div className="admin-media-row">
            <Poster src={card.seatMap} alt="Mapa del escenario y las zonas" />
            <div><h3>Mapa del escenario y las zonas</h3><small className="admin-media-help">Se muestra en la ficha antes de elegir la entrada.</small>
              <label className="admin-upload"><Upload size={15} />{uploading ? 'Subiendo…' : 'Subir mapa'}
                <input type="file" aria-label="Mapa del escenario y las zonas" accept="image/jpeg,image/png,image/webp,image/gif"
                  disabled={saving || uploading} onChange={(e) => { upload(e.target.files?.[0], 'seatMap'); e.target.value = ''; }} />
              </label>
            </div>
            {card.seatMap && <button type="button" className="admin-icon" aria-label="Quitar mapa del evento" onClick={() => change('seatMap', '')}><X size={17} /></button>}
          </div>
          <input type="text" maxLength={500} aria-label="Enlace del mapa del escenario" disabled={uploading} {...field('seatMap')} placeholder="Pega un enlace o una ruta de imagen" />
          <LocalUploadPicker images={images} selected={card.seatMap} onSelect={(url) => change('seatMap', url)} label="Elegir mapa de la biblioteca" />
          <StageMapPreset onSelect={(url) => change('seatMap', url)} />
        </div>
        {linked && <p className="admin-media-help">Editar las zonas cambia los precios de venta en toda la web. Si quitas la última zona, se usará el importe de «Desde» como entrada general.</p>}
        <TicketZonesEditor value={card.ticketZones} seatMap={card.seatMap} onChange={(zones) => change('ticketZones', zones)} disabled={saving || uploading} />
      </section>
    </div>
    <footer className="admin-editor-actions">
      {error && <p className="admin-login-error" role="alert">{error}</p>}
      <button type="button" className="admin-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
      <button className="admin-primary" disabled={saving || uploading}><Check size={16} />{saving ? 'Guardando…' : event.id ? 'Guardar tarjeta' : 'Publicar tarjeta'}</button>
    </footer>
  </form>;
}
