import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ImagePlus, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { categoryListings, emptyPoster, posterRatios } from '../../shared/categoryLayout';
import CategoryArtwork from '../../shared/CategoryArtwork';
import { LocalUploadPicker } from './AdminUI';
import './CategoryGridEditor.css';

const formats = { vertical: 'Vertical', square: 'Cuadrado', horizontal: 'Horizontal' };

function PosterEditor({ initial, images, listings, used, onUpload, onApply, onClose }) {
  const dialog = useRef(null);
  const [poster, setPoster] = useState(initial ?? emptyPoster);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const change = (patch) => setPoster((current) => ({ ...current, ...patch }));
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
      if (poster.image && !uploading) onApply({ ...poster, alt: poster.alt.trim() || listings.get(poster.link)?.title || 'Afiche' });
    }}>
      <header>
        <h2 id="poster-editor-heading">{initial ? 'Editar afiche' : 'Añadir afiche'}</h2>
        <button type="button" className="admin-icon" aria-label="Cerrar" onClick={onClose}><X size={19} /></button>
      </header>
      <div className="poster-editor__body">
        <div className="poster-editor__preview">
          {poster.image ? <CategoryArtwork poster={poster} /> :
            <span style={{ aspectRatio: posterRatios[poster.format] }}><ImagePlus size={36} />Vista previa</span>}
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
          <label>Evento vinculado
            <select value={poster.link} onChange={(event) => change({ link: event.target.value })}>
              <option value="">Solo imagen, sin enlace</option>
              {[...listings].map(([key, item]) => <option key={key} value={key} disabled={used.has(key)}>{item.title}</option>)}
            </select>
          </label>
          <label>Descripción de la imagen
            <input value={poster.alt} maxLength={220} placeholder={listings.get(poster.link)?.title || 'Nombre del evento, artista o lugar'}
              onChange={(event) => change({ alt: event.target.value })} />
            <small>El buscador también usa esta descripción al publicar el afiche.</small>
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
        <button className="admin-primary" disabled={!poster.image || uploading}><Check size={16} />Aplicar al diseño</button>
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
  const [capacity, setCapacity] = useState(6);
  const grid = useRef(null);
  const ready = Boolean(layout);
  useEffect(() => {
    if (!grid.current) return;
    const resize = new ResizeObserver(([entry]) => setCapacity(Math.max(1, Math.floor((entry.contentRect.width + 14) / 212))));
    resize.observe(grid.current);
    return () => resize.disconnect();
  }, [ready]);

  if (!ready) return <p className="admin-load-warning">Actualiza el panel para cargar los afiches de esta categoría.</p>;
  const listings = categoryListings(events, matches ?? []);
  const { items, columns } = draft ?? layout;
  const perRow = Math.min(columns, capacity);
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
      <div><h2>{category.name}</h2><p>Solo se muestran los afiches que guardes aquí. Se leen de izquierda a derecha, fila por fila.</p></div>
      <button className="admin-primary" onClick={() => setEditing(items.length)} disabled={saving}>
        <ImagePlus size={17} /> Añadir afiche
      </button>
    </div>
    <fieldset className="category-design" disabled={saving}>
      <div className="category-design__tools">
        <label>Afiches por fila en escritorio
          <select value={columns} onChange={(event) => change({ columns: Number(event.target.value) })}>
            {[1, 2, 3, 4, 5, 6].map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <button className="admin-text-button" onClick={() => onAddEvent(category)}><Plus size={15} />Crear evento</button>
        {matches && <button className="admin-text-button" onClick={onManageMatches}>Gestionar partidos</button>}
      </div>
      <div ref={grid} className="admin-category-event-grid" style={{ '--columns': perRow }}>
        {items.map((item, index) => {
          const event = listings.get(item.link);
          const moves = [
            [ArrowLeft, 'izquierda', -1, index % perRow === 0],
            [ArrowRight, 'derecha', 1, index % perRow === perRow - 1],
            [ArrowUp, 'arriba', -perRow], [ArrowDown, 'abajo', perRow],
          ];
          return <article className="admin-category-event-card" key={index}>
            <button className="category-design__image" onClick={() => setEditing(index)} aria-label={'Editar afiche ' + (index + 1)}>
              <CategoryArtwork poster={item} /><b>{index + 1}</b>
            </button>
            <div>
              <h3>{event?.title || item.alt}</h3>
              <span>{formats[item.format]} · {item.link ? 'Con evento' : 'Solo imagen'}</span>
              {item.link && !event && <p className="admin-login-error">Cambia el evento vinculado. Ya no está disponible aquí.</p>}
              {event && <button className="admin-text-button" onClick={() => event.type === 'football' ? onManageMatches() : onEditEvent(event)}>Editar evento</button>}
              <div className="category-design__arrows">
                {moves.map(([Icon, name, step, edge]) =>
                  <button key={name} aria-label={`Mover afiche ${index + 1} hacia ${name}`} title={`Mover hacia ${name}`}
                    disabled={edge || index + step < 0 || index + step >= items.length}
                    onClick={() => move(index, index + step)}><Icon size={17} /></button>)}
              </div>
              <footer>
                <button className="admin-secondary" onClick={() => setEditing(index)}><Pencil size={14} />Diseño</button>
                <button className="admin-icon admin-danger" aria-label={'Quitar afiche ' + (index + 1)}
                  onClick={() => change({ items: items.filter((_, i) => i !== index) })}><Trash2 size={16} /></button>
              </footer>
            </div>
          </article>;
        })}
        {!items.length && <button className="category-design__empty" onClick={() => setEditing(0)}>
          <ImagePlus size={30} />Añade el primer afiche de esta categoría
        </button>}
      </div>
      <div className="admin-editor-actions category-design__actions">
        <p role={error ? 'alert' : 'status'} className={error ? 'admin-login-error' : ''}>
          {error || (draft ? 'Cambios sin publicar' : message)}
        </p>
        <button className="admin-text-button" disabled={!draft} onClick={() => change(null)}>Deshacer cambios</button>
        <button className="admin-primary" disabled={!draft} onClick={save}><Check size={16} />{saving ? 'Guardando…' : 'Guardar y publicar'}</button>
      </div>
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
