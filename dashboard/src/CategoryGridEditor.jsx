import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, ImagePlus, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { categoryListings, emptyPoster, posterRatios } from '../../shared/categoryLayout';
import CategoryArtwork from '../../shared/CategoryArtwork';
import { LocalUploadPicker, Poster } from './AdminUI';
import './CategoryGridEditor.css';

const formats = { vertical: 'Vertical', square: 'Cuadrado', horizontal: 'Horizontal' };

function PosterEditor({ initial, images, listings, used, onUpload, onApply, onClose }) {
  const dialog = useRef(null);
  const [poster, setPoster] = useState(initial ?? emptyPoster);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const change = (patch) => setPoster((current) => ({ ...current, ...patch }));
  const linked = listings.get(poster.link);
  const image = poster.image || linked?.image;
  const canApply = !uploading && (poster.link ? Boolean(linked) : Boolean(poster.image));
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const upload = async (file) => {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const { url } = await onUpload(file);
      change({ image: url });
    } catch (failure) { setError(failure.message); }
    finally { setUploading(false); }
  };

  return <dialog ref={dialog} className="poster-editor" onCancel={onClose} aria-labelledby="poster-editor-heading">
    <form onSubmit={(event) => {
      event.preventDefault();
      if (canApply) onApply({ ...poster, alt: poster.alt.trim() || (poster.image ? linked?.title || 'Afiche' : '') });
    }}>
      <header>
        <h2 id="poster-editor-heading">{initial ? 'Editar tarjeta' : 'Agregar tarjeta'}</h2>
        <button type="button" className="admin-icon" aria-label="Cerrar" onClick={onClose}><X size={19} /></button>
      </header>
      <div className="poster-editor__body">
        <div className="poster-editor__preview">
          {image ? <CategoryArtwork poster={{ ...poster, image }} /> :
            <span style={{ aspectRatio: posterRatios[poster.format] }}><ImagePlus size={36} />{linked?.title || 'Vista previa'}</span>}
        </div>
        <div className="poster-editor__fields">
          <label className="admin-upload"><Upload size={16} />
            {uploading ? 'Subiendo…' : poster.image ? 'Reemplazar imagen' : 'Subir imagen'}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploading}
              onChange={(event) => { upload(event.target.files?.[0]); event.target.value = ''; }} />
          </label>
          {error && <p className="admin-login-error" role="alert">{error}</p>}
          <LocalUploadPicker images={images} label="Elegir de la biblioteca" selected={poster.image}
            onSelect={(image) => { change({ image }); setError(''); }} />
          <label>Evento vinculado (opcional)
            <select value={poster.link} onChange={(event) => change({ link: event.target.value })}>
              <option value="">Solo imagen, sin enlace</option>
              {[...listings].map(([key, item]) => <option key={key} value={key} disabled={used.has(key)}>{item.title}</option>)}
            </select>
          </label>
          <label>Descripción de la imagen
            <input value={poster.alt} maxLength={220} placeholder={listings.get(poster.link)?.title || 'Nombre del evento, artista o lugar'}
              onChange={(event) => change({ alt: event.target.value })} />
            <small>El buscador también usa esta descripción.</small>
          </label>
          <div className="poster-editor__formats" role="group" aria-label="Formato del afiche">
            {Object.entries(formats).map(([id, name]) =>
              <button type="button" key={id} aria-pressed={id === poster.format} onClick={() => change({ format: id })}>
                <i style={{ aspectRatio: posterRatios[id] }} />{name}
              </button>)}
          </div>
          <label>Ajuste de imagen
            <select value={poster.fit} onChange={(event) => change({ fit: event.target.value })}>
              <option value="contain">Mostrar completa</option>
              <option value="cover">Rellenar y recortar</option>
            </select>
          </label>
          {['x', 'y'].map((axis) => <label className="poster-editor__axis" key={axis}>
            {axis === 'x' ? 'Posición horizontal' : 'Posición vertical'}
            <input type="range" min="0" max="100" value={poster[axis]}
              onChange={(event) => change({ [axis]: Number(event.target.value) })} />
            <output>{poster[axis]}%</output>
          </label>)}
        </div>
      </div>
      <footer>
        <button type="button" className="admin-secondary" onClick={onClose}>Cancelar</button>
        <button className="admin-primary" disabled={!canApply}>
          <Check size={16} />{initial ? 'Aplicar cambios' : 'Agregar tarjeta'}
        </button>
      </footer>
    </form>
  </dialog>;
}

export default function CategoryGridEditor({ category, layout, draft, setDraft, events, matches, images, onSave, onUpload,
  onAddEvent, onEditEvent, onManageMatches }) {
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const ready = Boolean(layout);

  if (!ready) return <p className="admin-load-warning">Actualiza el panel para cargar las tarjetas de esta categoría.</p>;
  const listings = categoryListings(events, matches ?? []);
  const { items, columns } = draft ?? layout;
  const change = (patch) => {
    setDraft(patch ? { columns, items, ...patch } : null);
    setMessage('');
    setError('');
  };
  const move = (index, next) => {
    const copy = items.slice();
    [copy[index], copy[next]] = [copy[next], copy[index]];
    change({ items: copy });
  };
  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await onSave(category.slug, draft);
      setDraft(null);
      setMessage('Cambios publicados en ' + category.name + '.');
    } catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  };

  return <section className="admin-category-boxes">
    <div className="admin-page-title">
      <div><h1>{category.name}</h1><p>{items.length} {items.length === 1 ? 'tarjeta' : 'tarjetas'} · Los cambios solo se publican en esta sección.</p></div>
      <button className="admin-primary" onClick={() => setEditing(items.length)} disabled={saving}>
        <ImagePlus size={17} /> Agregar tarjeta
      </button>
    </div>
    <fieldset className="category-design" disabled={saving}>
      <div className="category-design__tools">
        <label>Tarjetas por fila
          <select value={columns} onChange={(event) => change({ columns: Number(event.target.value) })}>
            {[1, 2, 3, 4, 5, 6].map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <button className="admin-text-button" onClick={() => onAddEvent(category)}><Plus size={15} />Crear evento</button>
        {matches && <button className="admin-text-button" onClick={onManageMatches}><Plus size={15} />Crear partido</button>}
      </div>
      {items.length > 0 && <ol className="category-cards">
        {items.map((item, index) => {
          const event = listings.get(item.link);
          return <li key={index}>
            <button className="category-cards__image" onClick={() => setEditing(index)} aria-label={'Editar tarjeta ' + (index + 1)}>
              <Poster src={item.image || event?.image} name={event?.title} />
            </button>
            <div>
              <h3>{event?.title || item.alt}</h3>
              <small>{formats[item.format]} · {item.link ? 'Con evento' : 'Solo imagen'}</small>
              {item.link && !event && <p className="admin-login-error">Cambia el evento vinculado. Ya no está disponible aquí.</p>}
              {event && <button className="admin-text-button" onClick={() => onEditEvent(event)}>{event.type === 'football' ? 'Editar partido' : 'Editar evento'}</button>}
            </div>
            <div className="category-cards__actions">
              <button className="admin-icon" aria-label={`Subir tarjeta ${index + 1}`} disabled={index === 0}
                onClick={() => move(index, index - 1)}><ArrowUp size={16} /></button>
              <button className="admin-icon" aria-label={`Bajar tarjeta ${index + 1}`} disabled={index === items.length - 1}
                onClick={() => move(index, index + 1)}><ArrowDown size={16} /></button>
              <button className="admin-secondary" onClick={() => setEditing(index)}><Pencil size={14} />Editar</button>
              <button className="admin-icon admin-danger" aria-label={'Quitar tarjeta ' + (index + 1)}
                onClick={() => change({ items: items.filter((_, i) => i !== index) })}><Trash2 size={16} /></button>
            </div>
          </li>;
        })}
      </ol>}
      {(draft || message || error) && <div className="admin-editor-actions category-design__actions">
        <p role={error ? 'alert' : 'status'} className={error ? 'admin-login-error' : ''}>
          {error || (draft ? 'Cambios sin publicar' : message)}
        </p>
        <button className="admin-text-button" disabled={!draft} onClick={() => change(null)}>Deshacer cambios</button>
        <button className="admin-primary" disabled={!draft} onClick={save}><Check size={16} />{saving ? 'Guardando…' : 'Guardar y publicar'}</button>
      </div>}
    </fieldset>
    {editing !== null && <PosterEditor initial={items[editing]} listings={listings} images={images}
      used={new Set(items.filter((_, index) => index !== editing).map(({ link }) => link))}
      onUpload={onUpload} onClose={() => setEditing(null)}
      onApply={(item) => {
        const next = items.slice();
        next[editing] = item;
        change({ items: next });
        setEditing(null);
      }} />}
  </section>;
}
