import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LayoutDashboard, CalendarDays, Trophy, Tags, Images, Users, PanelsTopLeft, Plus, Pencil, Trash2, Search, ExternalLink, X, Check, Menu, LogOut, Image, ShoppingCart, FileText } from 'lucide-react';
import { apiRequest, getPanelToken, localPanelAccess } from './api';
import './PanelAnuncios.css';

const publicSiteUrl = (import.meta.env.VITE_PUBLIC_SITE_URL || (
  import.meta.env.DEV && !['5173', '5174'].includes(window.location.port) ? 'http://localhost:5173' : window.location.origin
)).replace(/\/$/, '');
const overviewNav = { id: 'overview', label: 'Resumen', icon: LayoutDashboard };
const navGroups = [
  { label: 'Publicación', items: [
    { id: 'events', label: 'Eventos', icon: CalendarDays },
    { id: 'categories', label: 'Categorías', icon: Tags },
    { id: 'categoryPages', label: 'Cajas por categoría', icon: PanelsTopLeft },
    { id: 'football', label: 'Fútbol', icon: Trophy },
  ] },
  { label: 'Diseño del sitio', items: [
    { id: 'slider', label: 'Carrusel', icon: Images },
    { id: 'content', label: 'Portada y pie', icon: PanelsTopLeft },
    { id: 'images', label: 'Imágenes', icon: Image },
  ] },
  { label: 'Gestión', items: [
    { id: 'submissions', label: 'Propuestas', icon: FileText },
    { id: 'orders', label: 'Pedidos', icon: ShoppingCart },
    { id: 'users', label: 'Usuarios', icon: Users },
  ] },
];
const navItems = [overviewNav, ...navGroups.flatMap(({ items }) => items)];
const emptyEvent = { title: '', category: 'Conciertos', date: '', time: '', location: '', price: '', image: '', seatMap: '', isFeatured: true };

export default function PanelAnuncios() {
  const [auth, setAuth] = useState(() => ({ checking: localPanelAccess || Boolean(getPanelToken()), user: null }));
  useEffect(() => {
    const token = getPanelToken();
    if (!token && !localPanelAccess) return;
    let cancelled = false;
    const check = async () => {
      if (localPanelAccess) {
        try {
          const result = await apiRequest('/api/auth/me', { token: null });
          sessionStorage.removeItem('merz-panel-token');
          return result;
        } catch (error) {
          if (!token || error.status !== 401) throw error;
        }
      }
      return apiRequest('/api/auth/me', { token });
    };
    check().then(({ user }) => {
      if (!cancelled) setAuth({ checking: false, user: user.role === 'admin' ? user : null });
    }).catch((error) => {
      if (cancelled) return;
      if (error.status === 401) sessionStorage.removeItem('merz-panel-token');
      setAuth({ checking: false, user: null });
    });
    return () => { cancelled = true; };
  }, []);
  if (auth.checking) return <div className="admin-login-page">Verificando acceso…</div>;
  if (!auth.user) return <AdminLogin onSuccess={(user) => setAuth({ checking: false, user })} />;
  return <Dashboard user={auth.user} />;
}

function AdminLogin({ onSuccess }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiRequest('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) });
      if (result.user.role !== 'admin') throw new Error('Esta cuenta no tiene permisos de administración.');
      sessionStorage.setItem('merz-panel-token', result.token);
      onSuccess(result.user);
    } catch (failure) { setError(failure.message); } finally { setBusy(false); }
  };
  return <main className="admin-login-page"><form className="admin-login-card" onSubmit={submit}><span className="admin-brand__mark">M</span><span className="admin-eyebrow">PANEL ADMINISTRATIVO DE ANUNCIOS</span><h1>Inicia sesión</h1><p>Ingresa con una cuenta administradora de Merz Publicidad.</p><label>Correo electrónico<input name="email" type="email" required autoComplete="username" /></label><label>Contraseña<input name="password" type="password" required autoComplete="current-password" /></label>{error && <p className="admin-login-error">{error}</p>}<button className="admin-primary" disabled={busy}>{busy ? 'Validando…' : 'Entrar al panel'}</button><a href={publicSiteUrl}>Volver al sitio</a></form></main>;
}

function Dashboard({ user }) {
  const [params, setParams] = useSearchParams();
  const activeNav = navItems.find(({ id }) => id === params.get('seccion')) || overviewNav;
  const section = activeNav.id;
  const [events, setEvents] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [matches, setMatches] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryPages, setCategoryPages] = useState([]);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [content, setContent] = useState({});
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(null);
  const [notice, setNotice] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadWarnings, setLoadWarnings] = useState([]);
  const noticeTimer = useRef(null);
  const latestRefresh = useRef(0);
  const visibleEvents = useMemo(() => events.filter((event) => `${event.title} ${event.category} ${event.location}`.toLowerCase().includes(search.toLowerCase())), [events, search]);
  const setSection = (id) => {
    setSidebarOpen(false);
    if (id !== section) {
      setParams(id === 'overview' ? {} : { seccion: id });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const refresh = async () => {
    const requestId = ++latestRefresh.current;
    const resources = [
      ['eventos', '/api/events', ({ events }) => setEvents(events.map((event) => ({ ...event, isFeatured: Boolean(event.isFeatured), currency: event.currency === 'PEN' ? 'S/' : event.currency })))],
      ['partidos', '/api/football', ({ matches }) => setMatches(matches.map((match) => ({ ...match, currency: match.currency === 'PEN' ? 'S/' : match.currency })))],
      ['categorías', '/api/categories', ({ categories }) => setCategories(categories)],
      ['textos', '/api/settings', ({ content }) => setContent(content)],
      ['propuestas', '/api/event-submissions', ({ submissions }) => setSubmissions(submissions)],
      ['imágenes', '/api/images', ({ images }) => setUploadedImages(images)],
      ['páginas de categoría', '/api/category-pages', ({ pages }) => setCategoryPages(pages)],
    ];
    const results = await Promise.allSettled(resources.map(([, path, apply]) => apiRequest(path).then((data) => {
      if (requestId === latestRefresh.current) apply(data);
    })));
    if (requestId !== latestRefresh.current) return;
    setLoadWarnings(resources.filter((_, index) => results[index].status === 'rejected').map(([label]) => label));
    setLoading(false);
  };
  // Loading the initial dashboard state is an effectful API sync.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    refresh();
    return () => {
      latestRefresh.current += 1;
      window.clearTimeout(noticeTimer.current);
    };
  }, []);
  const notify = (message, kind = 'success') => {
    window.clearTimeout(noticeTimer.current);
    setNotice({ message, kind });
    if (kind === 'success') noticeTimer.current = window.setTimeout(() => setNotice(null), 3200);
  };
  const saveEvent = async (event) => {
    const payload = { ...event, price: Number(event.price) || 0, currency: event.currency === 'S/' ? 'PEN' : event.currency || 'PEN', isPublished: true };
    await apiRequest(event.id ? `/api/events/${event.id}` : '/api/events', { method: event.id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    setForm(null);
    await refresh();
    notify(event.id ? 'Cambios publicados en la web.' : 'Evento publicado en Más eventos y en su categoría.');
  };
  const deleteEvent = async (id) => { try { await apiRequest(`/api/events/${id}`, { method: 'DELETE' }); await refresh(); notify('Evento eliminado de la base de datos.'); } catch (error) { notify(error.message, 'error'); } };
  const toggleFeatured = (event) => saveEvent({ ...event, isFeatured: !event.isFeatured }).catch((error) => notify(error.message, 'error'));
  const addCategory = async (name) => {
    try {
      await apiRequest('/api/categories', { method: 'POST', body: JSON.stringify({ name }) });
      await refresh();
      notify('Categoría guardada.');
      return true;
    } catch (error) {
      notify(error.message, 'error');
      return false;
    }
  };
  const deleteCategory = async (category) => { try { await apiRequest(`/api/categories/${category.id}`, { method: 'DELETE' }); await refresh(); notify('Categoría eliminada.'); } catch (error) { notify(error.message, 'error'); } };
  const saveContent = async (next) => { try { const result = await apiRequest('/api/settings', { method: 'PUT', body: JSON.stringify(next) }); setContent(result.content); notify('Los textos se guardaron en Merz_anuncios.'); } catch (error) { notify(error.message, 'error'); } };
  const saveCategoryPage = async (categoryId, page) => { try { const result = await apiRequest(`/api/category-pages/${categoryId}`, { method: 'PUT', body: JSON.stringify(page) }); setCategoryPages((current) => current.map((item) => String(item.categoryId) === String(categoryId) ? { ...item, ...result.page } : item)); notify('La página de categoría quedó actualizada.'); } catch (error) { notify(error.message, 'error'); } };
  const addMatch = async (match) => { try { await apiRequest('/api/football', { method: 'POST', body: JSON.stringify({ ...match, currency: 'PEN' }) }); await refresh(); notify('Partido guardado.'); return true; } catch (error) { notify(error.message, 'error'); return false; } };
  const saveMatch = async (match) => { try { await apiRequest(`/api/football/${match.id}`, { method: 'PUT', body: JSON.stringify({ ...match, currency: 'PEN' }) }); await refresh(); notify('La caja del partido quedó actualizada.'); return true; } catch (error) { notify(error.message, 'error'); return false; } };
  const deleteMatch = async (id) => { try { await apiRequest(`/api/football/${id}`, { method: 'DELETE' }); await refresh(); notify('Partido eliminado.'); } catch (error) { notify(error.message, 'error'); } };
  const reviewSubmission = async (id, action) => { try { await apiRequest(`/api/event-submissions/${id}/review`, { method: 'POST', body: JSON.stringify({ action }) }); await refresh(); notify(action === 'publish' ? 'El evento quedó publicado.' : action === 'confirm-payment' ? 'Comisión marcada como verificada.' : 'Propuesta rechazada.'); } catch (error) { notify(error.message, 'error'); } };
  const changeUserRole = async (userId, role) => { try { await apiRequest(`/api/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }); notify('Perfil de usuario actualizado.'); return true; } catch (error) { notify(error.message, 'error'); throw error; } };
  const uploadImage = async (file) => { const body = new FormData(); body.append('image', file); const image = await apiRequest('/api/images', { method: 'POST', body }); setUploadedImages((current) => [image, ...current]); return image; };

  const renderNavItem = ({ id, label, icon: Icon }) => (
    <button key={id} type="button" className={`admin-nav-item ${section === id ? 'is-active' : ''}`}
      aria-current={section === id ? 'page' : undefined} onClick={() => setSection(id)}>
      <Icon size={18} aria-hidden="true" /><span>{label}</span>{id === 'events' && <small>{events.length}</small>}
    </button>
  );

  return <div className="admin-shell">
    {sidebarOpen && <button className="admin-sidebar-overlay" type="button" aria-label="Cerrar menú lateral" onClick={() => setSidebarOpen(false)} />}
    <aside className={`admin-sidebar ${sidebarOpen ? 'admin-sidebar--open' : ''}`}>
      <Link to="/" className="admin-brand"><span className="admin-brand__mark">M</span><span>Merz<span className="admin-brand__light">Anuncios</span></span></Link>
      <p className="admin-side-label">PANEL ADMINISTRATIVO</p>
      <nav aria-label="Secciones del panel" id="admin-navigation">
        {renderNavItem(overviewNav)}
        {navGroups.map(({ label, items }) => <div key={label} className="admin-nav-group" role="group" aria-label={label}>
          <p>{label}</p>{items.map(renderNavItem)}
        </div>)}
      </nav>
      <div className="admin-sidebar__bottom"><a href={publicSiteUrl} className="admin-back"><ExternalLink size={16} /> Ver sitio web</a><div className="admin-profile"><span className="admin-avatar">{user.name?.[0] || 'A'}</span><div><b>{user.name || 'Administrador'}</b><small>{localPanelAccess && !getPanelToken() ? "Acceso local" : "Sesión segura"}</small></div>{(!localPanelAccess || getPanelToken()) && <button className="admin-logout" title="Cerrar sesión" onClick={() => { sessionStorage.removeItem('merz-panel-token'); if (!localPanelAccess) { localStorage.removeItem('merz-auth-token'); localStorage.removeItem('merz-user'); } window.location.reload(); }}><LogOut size={15} /></button>}</div></div>
    </aside>
    <main className="admin-main">
      <header className="admin-topbar"><button type="button" className="admin-mobile-menu" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Menú del panel" aria-expanded={sidebarOpen} aria-controls="admin-navigation"><Menu /></button><div><span>Merz Publicidad</span><b>/ {activeNav.label}</b></div><a href={publicSiteUrl} className="admin-view-site"><ExternalLink size={15} /> Ver sitio</a></header>
      <div className="admin-content">
        {notice && <div className={`admin-notice admin-notice--${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.kind === 'success' && <Check size={17} aria-hidden="true" />}<span>{notice.message}</span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setNotice(null)}><X size={15} /></button>
        </div>}
        {loadWarnings.length > 0 && <div className="admin-load-warning" role="status">
          <span>No se pudieron actualizar: {loadWarnings.join(', ')}.</span>
          <button type="button" className="admin-secondary" onClick={refresh}>Reintentar</button>
        </div>}
        {loading ? <section className="admin-panel">Cargando información de Merz_anuncios…</section> : <>
          {section === 'overview' && <Overview events={events} categories={categories} matches={matches} onNavigate={setSection} onAdd={() => setForm({ ...emptyEvent })} />}
          {section === 'content' && <ContentPanel initial={content} onSave={saveContent} />}
          {section === 'events' && <EventsPanel events={visibleEvents} search={search} setSearch={setSearch} onAdd={() => setForm({ ...emptyEvent })} onEdit={(event) => setForm({ ...event })} onDelete={deleteEvent} onToggle={toggleFeatured} />}
          {section === 'categoryPages' && <CategoryPagesPanel categories={categories} pages={categoryPages} events={events} matches={matches} images={uploadedImages} onSavePage={saveCategoryPage} onAddEvent={(category) => setForm({ ...emptyEvent, category: category.name, categoryId: category.id, isFeatured: false })} onEditEvent={(event) => setForm({ ...event })} onDeleteEvent={deleteEvent} onUpload={uploadImage} onManageMatches={() => setSection('football')} />}
          {section === 'submissions' && <SubmissionsPanel submissions={submissions} onReview={reviewSubmission} />}
          {section === 'football' && <FootballPanel matches={matches} onAdd={addMatch} onEdit={saveMatch} onDelete={deleteMatch} />}
          {section === 'categories' && <CategoriesPanel items={categories} onAdd={addCategory} onDelete={deleteCategory} />}
          {section === 'slider' && <SliderPanel events={events} onToggle={toggleFeatured} onEdit={(event) => setForm({ ...event })} onAdd={() => setForm({ ...emptyEvent, isFeatured: true })} />}
          {section === 'images' && <ImagesPanel onDelete={(id) => apiRequest(`/api/images/${id}`, { method: 'DELETE' }).then(() => { setUploadedImages((current) => current.filter((image) => image.id !== id)); notify('Imagen eliminada.'); }).catch((error) => notify(error.message, 'error'))} />}
          {section === 'orders' && <OrdersPanel />}
          {section === 'users' && <UsersPanel onRoleChange={changeUserRole} />}
        </>}
      </div>
    </main>
    {form && <EventModal initial={form} categories={categories} images={uploadedImages} onClose={() => setForm(null)} onSave={saveEvent} onUpload={uploadImage} />}
  </div>;
}

function Overview({ events, categories, matches, onNavigate, onAdd }) {
  const featured = events.filter((event) => event.isFeatured).length;
  return <><div className="admin-page-title"><div><span className="admin-eyebrow">CENTRO DE CONTROL</span><h1>Resumen</h1><p>Gestiona el contenido de tu plataforma de eventos.</p></div><button className="admin-primary" onClick={onAdd}><Plus size={17} /> Crear evento</button></div>
    <div className="admin-stat-grid">{[[CalendarDays,'Eventos publicados',events.length,'en toda la plataforma'],[Images,'En carrusel',featured,'eventos destacados'],[Tags,'Categorías',categories.length,'secciones disponibles'],[Trophy,'Partidos',matches.length,'encuentros de fútbol']].map(([Icon,label,count,note]) => <article className="admin-stat" key={label}><span className="admin-stat__icon"><Icon size={19} /></span><p>{label}</p><strong>{count}</strong><small>{note}</small></article>)}</div>
    <div className="admin-overview-grid"><section className="admin-panel"><div className="admin-panel__head"><div><h2>Eventos publicados</h2><p>Contenido publicado desde la base de datos</p></div><button onClick={() => onNavigate('events')}>Ver todos</button></div><div className="admin-recent-list">{events.slice(0,5).map((event) => <div className="admin-recent" key={event.id}><img src={event.image} alt="" /><div><b>{event.title}</b><small>{event.category} · {event.location}</small></div><span className="admin-status">Publicado</span></div>)}</div></section><section className="admin-panel admin-shortcuts"><div className="admin-panel__head"><div><h2>Accesos rápidos</h2><p>Gestiona las secciones principales</p></div></div>{navGroups[0].items.map(({id,label,icon:Icon})=><button key={id} onClick={()=>onNavigate(id)}><Icon size={18}/>{label}<span>→</span></button>)}</section></div>
  </>;
}

function EventsPanel({ events, search, setSearch, onAdd, onEdit, onDelete, onToggle }) {
  return <><div className="admin-page-title"><div><span className="admin-eyebrow">CONTENIDO DEL SITIO</span><h1>Eventos</h1><p>Los cambios se guardan directamente en Merz_anuncios.</p></div><button className="admin-primary" onClick={onAdd}><Plus size={17} /> Nuevo evento</button></div><section className="admin-panel"><div className="admin-table-tools"><label className="admin-search"><Search size={17}/><input placeholder="Buscar evento..." value={search} onChange={(e)=>setSearch(e.target.value)}/></label><span>{events.length} eventos</span></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>EVENTO</th><th>CATEGORÍA</th><th>FECHA</th><th>PRECIO</th><th>CARRUSEL</th><th>ACCIONES</th></tr></thead><tbody>{events.map((event)=><tr key={event.id}><td><div className="admin-event-cell"><img src={event.image} alt=""/><b>{event.title}</b></div></td><td><span className="admin-category-pill">{event.category}</span></td><td>{event.date}</td><td>{event.currency} {Number(event.price).toFixed(2)}</td><td><button className={`admin-toggle ${event.isFeatured?'is-on':''}`} onClick={()=>onToggle(event)} aria-label="Cambiar estado en carrusel"><i/></button></td><td><div className="admin-row-actions"><button onClick={()=>onEdit(event)} aria-label="Editar"><Pencil size={16}/></button><button onClick={()=>onDelete(event.id)} aria-label="Eliminar"><Trash2 size={16}/></button></div></td></tr>)}</tbody></table>{events.length===0&&<div className="admin-empty">No hay eventos para mostrar.</div>}</div></section></>;
}

function CategoryPagesPanel({ categories, pages, events, matches, images, onSavePage, onAddEvent, onEditEvent, onDeleteEvent, onUpload, onManageMatches }) {
  const [selectedId, setSelectedId] = useState(null);
  const category = categories.find((item) => item.id === selectedId) || categories[0];
  const page = pages.find((item) => String(item.categoryId) === String(category?.id));
  const eventsByCategory = new Map();
  for (const event of events) {
    const id = String(event.categoryId);
    if (!eventsByCategory.has(id)) eventsByCategory.set(id, []);
    eventsByCategory.get(id).push(event);
  }
  const categoryEvents = eventsByCategory.get(String(category?.id)) || [];
  const publicRoute = category?.slug === 'futbol' ? '/futbol' : `/categoria/${encodeURIComponent(category?.slug || '')}`;

  return <>
    <div className="admin-page-title">
      <div><h1>Cajas por categoría</h1><p>Elige una categoría para editar su portada y los eventos que muestra en la web.</p></div>
      {category && <a className="admin-secondary" href={publicSiteUrl + publicRoute} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Ver {category.name} en la web</a>}
    </div>
    {categories.length > 0 ? <>
      <nav className="admin-category-tabs" aria-label="Categorías de eventos">
        {categories.map((item) => {
          const count = (eventsByCategory.get(String(item.id))?.length || 0) + (item.slug === 'futbol' ? matches.length : 0);
          return <button key={item.id} type="button" aria-pressed={category.id === item.id} onClick={() => setSelectedId(item.id)}>
            {item.name} <span aria-label={`${count} publicados`}>{count}</span>
          </button>;
        })}
      </nav>
      <CategoryPageEditor key={category.id} category={category} page={page} events={categoryEvents} matches={matches} images={images} onSave={onSavePage} onAddEvent={onAddEvent} onEditEvent={onEditEvent} onDeleteEvent={onDeleteEvent} onUpload={onUpload} onManageMatches={onManageMatches} />
    </> : <p className="admin-panel">Crea una categoría para empezar a organizar tus eventos.</p>}
  </>;
}

function CategoryPageEditor({ category, page, events, matches, images, onSave, onAddEvent, onEditEvent, onDeleteEvent, onUpload, onManageMatches }) {
  const [draft, setDraft] = useState(() => ({ heroTitle: page?.heroTitle || '', heroDescription: page?.heroDescription || '', bannerImage: page?.bannerImage || '' }));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const change = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const uploadBanner = async (file) => {
    if (!file) return;
    setUploading(true); setError('');
    try { const result = await onUpload(file); change('bannerImage', result.url); }
    catch (failure) { setError(failure.message); }
    finally { setUploading(false); }
  };
  const isFootball = category.slug === 'futbol';
  const submit = async (event) => {
    event.preventDefault();
    if (saving || uploading) return;
    setSaving(true);
    try { await onSave(category.id, draft); }
    finally { setSaving(false); }
  };
  return <>
    <form className="admin-category-page-form" onSubmit={submit}>
      <div className="admin-panel__head"><div><h2>Portada de {category.name}</h2><p>Estos cambios se verán al abrir esta categoría en el sitio.</p></div></div>
      <label>Título de la página<input maxLength="180" value={draft.heroTitle} onChange={(e)=>change('heroTitle',e.target.value)} placeholder={category.name}/></label>
      <label>Descripción<textarea rows="3" maxLength="500" value={draft.heroDescription} onChange={(e)=>change('heroDescription',e.target.value)} placeholder={`Encuentra los próximos eventos de ${category.name.toLocaleLowerCase('es')}.`}/></label>
      <div className="admin-category-page-image-row"><label>Subir banner local<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploading} onChange={(e)=>uploadBanner(e.target.files?.[0])}/></label><label>Ruta del banner<input value={draft.bannerImage} onChange={(e)=>change('bannerImage',e.target.value)} placeholder="/uploads/imagen.jpg"/></label></div>
      {uploading&&<small>Subiendo imagen…</small>}{error&&<p className="admin-login-error">{error}</p>}
      <LocalUploadPicker images={images} selected={draft.bannerImage} onSelect={(url)=>change('bannerImage',url)} label="Elegir banner desde uploads"/>
      {draft.bannerImage&&<img className="admin-category-page-preview" src={draft.bannerImage} alt={`Vista previa de portada de ${category.name}`}/>}
      <button className="admin-primary" disabled={uploading || saving}><Check size={16}/> {saving ? 'Guardando…' : 'Guardar portada'}</button>
    </form>
    <section className="admin-category-boxes">
      <div className="admin-page-title">
        <div><h2>Eventos de {category.name}</h2><p>{events.length} {events.length === 1 ? 'evento publicado' : 'eventos publicados'}</p></div>
        <button className="admin-primary" onClick={() => onAddEvent(category)}><Plus size={16} /> Añadir evento</button>
      </div>
      {events.length === 0 ? <p className="admin-empty">Aún no hay eventos publicados en esta categoría.</p> :
        <div className="admin-category-event-grid">
          {events.map((event) => <article className="admin-category-event-card" key={event.id}>
            {event.image ? <img src={event.image} alt="" loading="lazy" /> : <div className="admin-category-event-placeholder"><Image size={26} aria-hidden="true" /></div>}
            <div>
              <span>{event.date}</span><h3>{event.title}</h3><p>{event.location}</p>
              <strong>{event.currency} {Number(event.price).toFixed(2)}</strong>
              <footer>
                <button className="admin-secondary" onClick={() => onEditEvent(event)}><Pencil size={14} /> Editar caja</button>
                <button className="admin-small-action admin-small-action--reject" onClick={() => onDeleteEvent(event.id)} aria-label={`Eliminar ${event.title}`}><Trash2 size={15} /></button>
              </footer>
            </div>
          </article>)}
        </div>}
    </section>
    {isFootball && <section className="admin-category-boxes">
      <div className="admin-page-title">
        <div><h2>Partidos de fútbol</h2><p>{matches.length} {matches.length === 1 ? 'partido publicado' : 'partidos publicados'}</p></div>
        <button className="admin-secondary" onClick={onManageMatches}>Gestionar partidos</button>
      </div>
      {matches.length > 0 && <div className="admin-category-event-grid">
        {matches.map((match) => <article className="admin-category-event-card" key={match.id}>
          <div><span>{match.date}</span><h3>{match.homeTeam} vs {match.awayTeam}</h3><p>{match.stadium}, {match.city}</p></div>
        </article>)}
      </div>}
    </section>}
  </>;
}

function EventModal({ initial, categories, images, onClose, onSave, onUpload }) {
  const [event, setEvent] = useState(initial); const [uploading, setUploading] = useState(false); const [uploadError, setUploadError] = useState('');
  const [saving, setSaving] = useState(false);
  const change = (key, value) => setEvent((current) => ({ ...current, [key]: value }));
  const changeCategory = (value) => {
    const category = categories.find(({ id }) => String(id) === value);
    setEvent((current) => ({ ...current, categoryId: category?.id ?? null, category: category?.name || '' }));
  };
  const submit = async (action) => {
    action.preventDefault();
    if (uploading || saving) return;
    setSaving(true);
    setUploadError('');
    try { await onSave(event); }
    catch (error) { setUploadError(error.message); }
    finally { setSaving(false); }
  };
  const upload = async (file, key = 'image') => { if (!file) return; setUploading(true); setUploadError(''); try { const result=await onUpload(file); change(key,result.url); } catch(error) { setUploadError(error.message); } finally { setUploading(false); } };
  return <div className="admin-modal-backdrop" onMouseDown={(e)=>e.target===e.currentTarget&&onClose()}><form className="admin-modal" onSubmit={submit}><header><div><span className="admin-eyebrow">CONTENIDO</span><h2>{event.id?'Editar evento':'Nuevo evento'}</h2></div><button type="button" onClick={onClose} aria-label="Cerrar"><X/></button></header><label>Nombre del evento<input required value={event.title} onChange={(e)=>change('title',e.target.value)}/></label><div className="admin-form-row"><label>Categoría<select value={event.categoryId ?? categories.find(({ name }) => name === event.category)?.id ?? ""} onChange={(e) => changeCategory(e.target.value)}><option value="">Sin categoría</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label>Fecha<input type="date" required value={event.date} onChange={(e)=>change('date',e.target.value)}/></label></div><div className="admin-form-row"><label>Hora<input type="time" value={event.time||''} onChange={(e)=>change('time',e.target.value)}/></label><label>Precio desde<input type="number" min="0" step="0.01" value={event.price} onChange={(e)=>change('price',e.target.value)}/></label></div><label>Lugar<input required value={event.location} onChange={(e)=>change('location',e.target.value)}/></label><label>Subir afiche local<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e)=>upload(e.target.files?.[0])}/></label>{uploading&&<small>Subiendo imagen…</small>}{uploadError&&<p className="admin-login-error">{uploadError}</p>}<label>URL o ruta del afiche<input type="text" value={event.image||''} onChange={(e)=>change('image',e.target.value)} placeholder="/uploads/imagen.jpg o URL externa"/></label><LocalUploadPicker images={images} selected={event.image} onSelect={(url)=>change('image',url)} label="Seleccionar afiche desde uploads"/><label>Subir mapa de zonas (opcional)<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e)=>upload(e.target.files?.[0],'seatMap')}/></label><label>URL o ruta del mapa de zonas<input type="text" value={event.seatMap||''} onChange={(e)=>change('seatMap',e.target.value)} placeholder="/uploads/mapa.jpg o URL externa"/></label><LocalUploadPicker images={images} selected={event.seatMap} onSelect={(url)=>change('seatMap',url)} label="Seleccionar mapa desde uploads"/><label className="admin-checkbox"><input type="checkbox" checked={Boolean(event.isFeatured)} onChange={(e)=>change('isFeatured',e.target.checked)}/> Incluir en el carrusel</label><footer><button type="button" className="admin-secondary" onClick={onClose}>Cancelar</button><button className="admin-primary" disabled={uploading || saving}><Check size={16}/> {saving ? "Guardando…" : "Guardar evento"}</button></footer></form></div>;
}

function LocalUploadPicker({ images, selected, onSelect, label }) {
  return <details className="admin-upload-picker"><summary>{label} ({images.length})</summary>{images.length===0?<p>No hay imágenes locales aún. Súbelas aquí mismo usando el selector de archivo.</p>:<div className="admin-upload-picker-grid">{images.map((image)=><button type="button" className={selected===image.url?'is-selected':''} key={image.id||image.url} onClick={()=>onSelect(image.url)} title={image.originalName||image.name}><img src={image.url} alt=""/><span>{image.originalName||image.name||image.url.split('/').pop()}</span></button>)}</div>}</details>;
}

function SubmissionsPanel({ submissions, onReview }) {
  const statusLabel = { awaiting_payment: 'Falta agregar al carrito', payment_pending: 'Pago pendiente', payment_confirmed: 'Pago verificado', awaiting_review: 'Lista para revisión', approved: 'Publicada', rejected: 'Rechazada' };
  return <><div className="admin-page-title"><div><span className="admin-eyebrow">EVENTOS DE LA COMUNIDAD</span><h1>Propuestas</h1><p>Verifica las comisiones y revisa cada evento antes de publicarlo.</p></div><span className="admin-readonly-tag">{submissions.filter((item) => !['approved','rejected'].includes(item.status)).length} pendientes</span></div><div className="admin-submissions-note">Los pedidos de comisión todavía no cobran en línea. Confirma manualmente el pago recibido antes de aprobar una propuesta.</div><section className="admin-panel"><div className="admin-table-wrap"><table className="admin-table admin-submissions-table"><thead><tr><th>EVENTO</th><th>ORGANIZADOR</th><th>FECHA Y LUGAR</th><th>PRECIO BASE</th><th>COMISIÓN</th><th>ESTADO</th><th>REVISIÓN</th></tr></thead><tbody>{submissions.map((item)=><tr key={item.id}><td><div className="admin-event-cell">{item.image&&<a href={item.image} target="_blank" rel="noreferrer" aria-label={`Ver afiche de ${item.title}`}><img src={item.image} alt=""/></a>}{item.seatMap&&<a href={item.seatMap} target="_blank" rel="noreferrer" aria-label={`Ver mapa de zonas de ${item.title}`}><img src={item.seatMap} alt=""/></a>}<div><b>{item.title}</b><small className="admin-cell-sub">{item.category}</small></div></div></td><td><b>{item.organizerName}</b><small className="admin-cell-sub">{item.organizerEmail}{item.contactPhone?` · ${item.contactPhone}`:''}</small></td><td>{item.date}<small className="admin-cell-sub">{item.location}</small></td><td>{item.currency} {Number(item.basePrice).toFixed(2)}</td><td>{item.currency} {Number(item.commissionAmount).toFixed(2)}</td><td><span className="admin-category-pill">{statusLabel[item.status]||item.status}</span></td><td><div className="admin-submission-actions">{item.status==='payment_pending'&&<button className="admin-small-action" onClick={()=>onReview(item.id,'confirm-payment')}>Confirmar pago</button>}{['payment_confirmed','awaiting_review'].includes(item.status)&&<button className="admin-small-action admin-small-action--publish" onClick={()=>onReview(item.id,'publish')}>Aprobar y publicar</button>}{!['approved','rejected'].includes(item.status)&&<button className="admin-small-action admin-small-action--reject" onClick={()=>onReview(item.id,'reject')} aria-label="Rechazar propuesta"><X size={15}/></button>}</div></td></tr>)}</tbody></table>{submissions.length===0&&<div className="admin-empty">Todavía no hay propuestas de eventos.</div>}</div></section></>;
}

function CategoriesPanel({ items, onAdd, onDelete }) {
  const [name,setName]=useState('');
  return <><div className="admin-page-title"><div><span className="admin-eyebrow">ORGANIZACIÓN</span><h1>Categorías</h1><p>Las categorías ordenan eventos y páginas independientes.</p></div></div><section className="admin-panel"><form className="admin-add-category" onSubmit={async (e) => { e.preventDefault(); if (await onAdd(name)) setName(''); }}><input value={name} onChange={(e)=>setName(e.target.value)} placeholder="Nombre de categoría" required/><button className="admin-primary"><Plus size={16}/> Añadir categoría</button></form><div className="admin-category-list">{items.map((item)=><div key={item.id}><span className="admin-category-pill">{item.name}</span><small>Base de datos</small><button onClick={()=>onDelete(item)} aria-label={`Eliminar ${item.name}`}><Trash2 size={16}/></button></div>)}</div></section></>;
}

function SliderPanel({ events, onToggle, onEdit, onAdd }) {
  const featuredCount = events.filter((event) => event.isFeatured).length;
  return <><div className="admin-page-title"><div><span className="admin-eyebrow">PORTADA</span><h1>Carrusel</h1><p>Edita los afiches y elige qué eventos aparecen en el slider principal.</p></div><div className="admin-slider-header-actions"><span className="admin-readonly-tag">{featuredCount} visibles</span><button className="admin-primary" onClick={onAdd}><Plus size={16}/> Nuevo afiche</button></div></div><div className="admin-slider-grid">{events.map((event)=><article key={event.id} className="admin-slider-card"><img src={event.image} alt={event.title}/><div><b>{event.title}</b><small>{event.category}</small><button className={`admin-toggle ${event.isFeatured?'is-on':''}`} onClick={()=>onToggle(event)} aria-label={event.isFeatured?'Quitar del carrusel':'Incluir en el carrusel'}><i/></button><button className="admin-slider-edit" onClick={()=>onEdit(event)}><Pencil size={14}/> Editar evento y afiche</button></div></article>)}</div>{events.length===0&&<section className="admin-panel admin-empty">Crea un afiche desde este apartado para añadirlo al carrusel.</section>}</>;
}

function FootballPanel({ matches, onAdd, onEdit, onDelete }) {
  const blank = { homeTeam: '', awayTeam: '', date: '', time: '', stadium: '', city: '', price: '' };
  const [draft, setDraft] = useState(blank);
  const [editingId, setEditingId] = useState(null);
  const change = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const startEdit = (match) => { setEditingId(match.id); setDraft({ ...match, price: String(match.price) }); };
  const cancelEdit = () => { setEditingId(null); setDraft(blank); };
  const [saving, setSaving] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const saved = editingId ? await onEdit({ ...draft, id: editingId }) : await onAdd(draft);
      if (saved) cancelEdit();
    } finally { setSaving(false); }
  };
  return <><div className="admin-page-title"><div><span className="admin-eyebrow">DEPORTES</span><h1>Fútbol</h1><p>Edita las cajas de partidos que aparecen en la página independiente.</p></div><span className="admin-readonly-tag">{matches.length} partidos</span></div><section className="admin-panel"><form className="admin-match-form" onSubmit={submit}><input required placeholder="Equipo local" value={draft.homeTeam} onChange={(e)=>change('homeTeam',e.target.value)}/><input required placeholder="Equipo visitante" value={draft.awayTeam} onChange={(e)=>change('awayTeam',e.target.value)}/><input required type="date" value={draft.date} onChange={(e)=>change('date',e.target.value)}/><input type="time" value={draft.time||''} onChange={(e)=>change('time',e.target.value)}/><input required placeholder="Estadio" value={draft.stadium} onChange={(e)=>change('stadium',e.target.value)}/><input required placeholder="Ciudad" value={draft.city} onChange={(e)=>change('city',e.target.value)}/><input required type="number" min="0" step="0.01" placeholder="Precio desde" value={draft.price} onChange={(e)=>change('price',e.target.value)}/><button className="admin-primary" disabled={saving}>{editingId?<Check size={16}/>:<Plus size={16}/>} {editingId?'Guardar cambios':'Agregar partido'}</button>{editingId&&<button type="button" className="admin-secondary" onClick={cancelEdit}>Cancelar edición</button>}</form><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>PARTIDO</th><th>FECHA</th><th>ESTADIO</th><th>PRECIO</th><th>ACCIONES</th></tr></thead><tbody>{matches.map((match)=><tr key={match.id}><td><b>{match.homeTeam} vs {match.awayTeam}</b></td><td>{match.date} · {match.time}</td><td>{match.stadium}, {match.city}</td><td>S/ {Number(match.price).toFixed(2)}</td><td><div className="admin-row-actions"><button onClick={()=>startEdit(match)} aria-label="Editar partido"><Pencil size={16}/></button><button onClick={()=>onDelete(match.id)} aria-label="Eliminar partido"><Trash2 size={16}/></button></div></td></tr>)}</tbody></table>{matches.length===0&&<div className="admin-empty">Agrega el primer partido para llenar esta página.</div>}</div></section></>;
}

function ContentPanel({ initial, onSave }) {
  const [content,setContent]=useState(initial);
  const change=(key,value)=>setContent((current)=>({...current,[key]:value}));
  return <><div className="admin-page-title"><div><span className="admin-eyebrow">CONTENIDO GLOBAL</span><h1>Portada y pie de página</h1><p>Guarda los textos directamente en Merz_anuncios.</p></div></div><section className="admin-panel admin-content-form"><h2>Portada</h2><label>Título principal<input value={content.heroTitle||''} onChange={(e)=>change('heroTitle',e.target.value)}/></label><label>Descripción de portada<textarea rows="3" value={content.heroSubtitle||''} onChange={(e)=>change('heroSubtitle',e.target.value)}/></label><h2>Pie de página</h2><label>Descripción de marca<textarea rows="3" value={content.footerDescription||''} onChange={(e)=>change('footerDescription',e.target.value)}/></label><label>Copyright<input value={content.footerCopyright||''} onChange={(e)=>change('footerCopyright',e.target.value)}/></label><button className="admin-primary" onClick={()=>onSave(content)}><Check size={16}/> Guardar textos</button></section></>;
}

function UsersPanel({ onRoleChange }) {
  const [users,setUsers]=useState([]); const [error,setError]=useState('');
  useEffect(()=>{apiRequest('/api/users').then((data)=>setUsers(data.users)).catch((failure)=>setError(failure.message));},[]);
  return <><div className="admin-page-title"><div><span className="admin-eyebrow">CUENTAS</span><h1>Usuarios</h1><p>Usuarios registrados en Merz_anuncios. Los cambios de perfil se aplican en el backend.</p></div><span className="admin-readonly-tag">{users.length} cuentas</span></div><section className="admin-panel">{error?<p className="admin-login-error">{error}</p>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>NOMBRE</th><th>CORREO</th><th>PERFIL</th><th>REGISTRO</th></tr></thead><tbody>{users.map((user)=><tr key={user.id}><td><b>{user.name}</b></td><td>{user.email}</td><td><select className="admin-role-select" value={user.role} onChange={(e) => { const role = e.currentTarget.value; onRoleChange(user.id, role).then(() => setUsers((current) => current.map((item) => item.id === user.id ? { ...item, role } : item))).catch((failure) => setError(failure.message)); }}><option value="user">Usuario</option><option value="admin">Administrador</option></select></td><td>{new Date(user.createdAt).toLocaleDateString('es-PE')}</td></tr>)}</tbody></table></div>}</section></>;
}

function ImagesPanel({ onDelete }) {
  const [images,setImages]=useState([]); const [error,setError]=useState('');
  const refresh=()=>apiRequest('/api/images').then((data)=>setImages(data.images)).catch((failure)=>setError(failure.message));
  useEffect(()=>{refresh();},[]);
  return <><div className="admin-page-title"><div><span className="admin-eyebrow">BIBLIOTECA</span><h1>Imágenes</h1><p>Afiche cargados al almacenamiento del servidor.</p></div><span className="admin-readonly-tag">{images.length} imágenes</span></div>{error&&<p className="admin-login-error">{error}</p>}<div className="admin-image-library">{images.map((image)=><article key={image.id}><img src={image.url} alt={image.originalName}/><div><b>{image.originalName}</b><small>{Math.ceil(image.size/1024)} KB</small><button onClick={()=>onDelete(image.id).then(refresh)}><Trash2 size={15}/> Eliminar</button></div></article>)}{images.length===0&&!error&&<div className="admin-panel">Aún no se han subido imágenes. Puedes cargar afiches al crear o editar un evento.</div>}</div></>;
}

function OrdersPanel() {
  const [orders,setOrders]=useState([]); const [error,setError]=useState('');
  useEffect(()=>{apiRequest('/api/orders').then((data)=>setOrders(data.orders)).catch((failure)=>setError(failure.message));},[]);
  return <><div className="admin-page-title"><div><span className="admin-eyebrow">VENTAS</span><h1>Pedidos</h1><p>Solicitudes de entradas guardadas en la base de datos.</p></div><span className="admin-readonly-tag">{orders.length} pedidos</span></div><section className="admin-panel">{error?<p className="admin-login-error">{error}</p>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>PEDIDO</th><th>CLIENTE</th><th>FECHA</th><th>TOTAL</th><th>ESTADO</th></tr></thead><tbody>{orders.map((order)=><tr key={order.id}><td><b>ME-{order.id}</b></td><td>{order.customerName}<small className="admin-cell-sub">{order.customerEmail}</small></td><td>{new Date(order.createdAt).toLocaleDateString('es-PE')}</td><td>{order.currency} {Number(order.total).toFixed(2)}</td><td><span className="admin-category-pill">{order.status}</span></td></tr>)}</tbody></table>{orders.length===0&&<div className="admin-empty">Todavía no hay pedidos.</div>}</div>}</section></>;
}
