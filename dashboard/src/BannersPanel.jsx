import { useState } from 'react';
import { ArrowDown, ArrowUp, Check, ImagePlus, Monitor, Plus, Smartphone, Trash2, Upload } from 'lucide-react';
import { Empty, Heading, LocalUploadPicker, Poster, ViewSite } from './AdminUI';
import { giveawayPath } from '../../shared/bannerDefaults';
import './BannersPanel.css';

const placements = [
  ['top', 'Superior', 'Debajo del carrusel principal'],
  ['middle', 'Intermedio', 'Entre la lista de eventos y las colecciones'],
  ['giveaway', 'Inferior', 'Debajo de «VER MÁS»'],
];

function BannerImage({ mobile, large, value, fallback, images, onChange, onUpload, publicSiteUrl }) {
  const title = mobile ? 'Celular' : 'Escritorio';
  const Icon = mobile ? Smartphone : Monitor;
  const dimensions = large ? (mobile ? '600 × 600' : '1700 × 536') : (mobile ? '1000 × 225' : '2400 × 320');
  const source = value || fallback || '';
  const preview = source.startsWith('/banners/') ? publicSiteUrl + source
    : /^(\/uploads\/|https:\/\/)/i.test(source) ? source : '';

  return <div className="banner-image" data-fallback={mobile && !value || undefined}
    style={{ '--banner-ratio': dimensions.replace('×', '/') }}>
    <div><Icon size={16} /><strong>{title}</strong><small>{dimensions} px</small></div>
    <Poster src={preview} alt={'Vista previa para ' + title} />
    <label className="admin-upload">
      <Upload size={15} /> Subir imagen
      <input type="file" aria-label={'Subir imagen para ' + title} accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onUpload(file);
        }} />
    </label>
    <LocalUploadPicker images={images} selected={value} onSelect={onChange} label="Elegir de la biblioteca" />
    <label>Imagen para {title.toLowerCase()}{mobile && ' (opcional)'}
      <input value={value} required={!mobile} maxLength={2048} onChange={(event) => onChange(event.target.value)}
        placeholder={mobile ? 'Usar la de escritorio' : 'Sube una imagen o pega un enlace HTTPS'} />
    </label>
  </div>;
}

export default function BannersPanel({ banners, images, publicSiteUrl, onUpload, onSave }) {
  const [placement, setPlacement] = useState('top');
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  if (!banners) return <Empty>No se pudieron cargar los banners. Pulsa «Reintentar» para volver a cargarlos.</Empty>;

  const draft = drafts[placement] ?? banners[placement];
  const { slides } = draft;
  const large = placement === 'giveaway';
  const change = (patch) => {
    setDrafts((current) => ({ ...current, [placement]: { ...draft, ...patch } }));
    setError('');
    setSaved(false);
  };
  const edit = (index, key, value) => change({
    slides: slides.map((slide, i) => i === index ? { ...slide, [key]: value } : slide),
  });
  const move = (index, delta) => {
    const next = [...slides];
    next.splice(index + delta, 0, ...next.splice(index, 1));
    change({ slides: next });
  };
  const reset = () => {
    setDrafts((current) => ({ ...current, [placement]: undefined }));
    setError('');
    setSaved(false);
  };
  const upload = async (file, index, key) => {
    setBusy('Subiendo imagen…');
    setError('');
    setSaved(false);
    try {
      const image = await onUpload(file);
      edit(index, key, image.url);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(''); }
  };
  const submit = async (event) => {
    event.preventDefault();
    if (busy || !drafts[placement]) return;
    setBusy('Guardando…');
    setError('');
    try {
      await onSave(placement, { ...draft, seconds: Number(draft.seconds) });
      reset();
      setSaved(true);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(''); }
  };
  return <>
    <Heading title="Banners" description="Edita las imágenes y los enlaces de cada espacio publicitario de la portada." />
    <form onSubmit={submit}>
      <fieldset className="banner-editor" disabled={Boolean(busy)}>
        <div className="admin-category-tabs" role="group" aria-label="Ubicación del banner">
          {placements.map(([id, name, location]) =>
            <button type="button" key={id} aria-pressed={id === placement} title={location}
              onClick={() => { setPlacement(id); setSaved(false); setError(''); }}>
              {name} {drafts[id] && <span>Sin guardar</span>}
            </button>)}
        </div>
        <section className="admin-panel banner-settings">
          <div>
            <h2>{placements.find(([id]) => id === placement)[2]}</h2>
            <p>{slides.length === 1 ? '1 anuncio fijo' : slides.length + ' anuncios'} · {draft.enabled ? 'Visible' : 'Oculto'}</p>
          </div>
          {large && <ViewSite href={publicSiteUrl + giveawayPath}>Ver página del sorteo</ViewSite>}
          <label>Cambiar cada <input type="number" min="2" max="60" step="1" required value={draft.seconds}
            onChange={(event) => change({ seconds: event.target.value })} /> segundos</label>
          <button type="button" className={'admin-toggle' + (draft.enabled ? ' is-on' : '')} aria-label="Mostrar este banner en la portada"
            aria-pressed={draft.enabled} onClick={() => change({ enabled: !draft.enabled })}><i /></button>
        </section>
        {slides.map((slide, index) => (
          <section className="admin-panel admin-fields banner-ad" key={placement + index} aria-label={'Anuncio ' + (index + 1)}>
            <div className="admin-panel__head">
              <h3>Anuncio {index + 1}</h3>
              <div className="admin-row-actions">
                <button type="button" aria-label="Mover arriba" title="Mover arriba" disabled={!index} onClick={() => move(index, -1)}><ArrowUp size={16} /></button>
                <button type="button" aria-label="Mover abajo" title="Mover abajo" disabled={index === slides.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /></button>
                <button type="button" className="admin-danger" aria-label="Quitar anuncio" title="Quitar anuncio"
                  onClick={() => change({ slides: slides.filter((_, i) => i !== index) })}><Trash2 size={16} /></button>
              </div>
            </div>
            <div className="banner-images">
              {['desktop', 'mobile'].map((key) => <BannerImage key={key} mobile={key === 'mobile'} large={large}
                publicSiteUrl={publicSiteUrl} value={slide[key]} fallback={key === 'mobile' ? slide.desktop : ''}
                images={images} onChange={(value) => edit(index, key, value)} onUpload={(file) => upload(file, index, key)} />)}
            </div>
            <div className="admin-form-row">
              <label>Texto alternativo<input required maxLength={220} value={slide.label} placeholder="Describe la promoción"
                onChange={(event) => edit(index, 'label', event.target.value)} /></label>
              <div>
                <label>Enlace al hacer clic (opcional)<input maxLength={2048} value={slide.href} placeholder="/eventos o https://…"
                  onChange={(event) => edit(index, 'href', event.target.value)} /></label>
                {large && slide.href !== giveawayPath && (
                  <button className="admin-text-button" type="button" onClick={() => edit(index, 'href', giveawayPath)}>
                    Usar página del sorteo del iPhone
                  </button>
                )}
              </div>
            </div>
          </section>
        ))}
        {!slides.length && <Empty icon={ImagePlus}>Añade un anuncio o desactiva este espacio para ocultarlo.</Empty>}
        <div className="admin-editor-actions banner-actions">
          <button type="button" className="admin-secondary" onClick={() => change({
            slides: [...slides, { desktop: '', mobile: '', label: '', href: '' }],
          })}><Plus size={16} /> Añadir anuncio</button>
          <p role={error ? 'alert' : 'status'} className={error ? 'admin-login-error' : ''}>
            {error || busy || (saved ? 'Cambios publicados en la portada.' : '')}
          </p>
          <button type="button" className="admin-text-button" onClick={reset} disabled={!drafts[placement]}>Deshacer cambios</button>
          <button className="admin-primary" disabled={!drafts[placement] || (draft.enabled && !slides.length)}>
            <Check size={16} /> Guardar banner
          </button>
        </div>
      </fieldset>
    </form>
  </>;
}
