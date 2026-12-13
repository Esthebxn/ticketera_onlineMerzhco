import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  LayoutDashboard, CalendarDays, Trophy, Tags, Images, Users, PanelsTopLeft, Plus, Pencil,
  Trash2, Check, Menu, LogOut, Image, ShoppingCart, FileText, PanelLeft, ChevronRight,
  ArrowRight, Upload, Settings2, X, Search, FolderOpen, Link2, RefreshCw, House, GalleryHorizontal,
} from 'lucide-react';
import DashboardOverview from './DashboardOverview';
import { Brand, Confirmation, Empty, Heading, LocalUploadPicker, Poster, SearchResults, SearchBox, ViewSite } from './AdminUI';
import BannersPanel from './BannersPanel';
import CategoryGridEditor from './CategoryGridEditor';
import { clean, dateLabel, price } from './format';
import { SubmissionsPanel, UsersPanel, OrdersPanel } from './ManagementPanels';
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
    { id: 'categoryPages', label: 'Eventos por categoría', icon: PanelsTopLeft },
    { id: 'football', label: 'Fútbol', icon: Trophy },
  ] },
  { label: 'Diseño del sitio', items: [
    { id: 'homeEvents', label: 'Eventos de inicio', icon: House },
    { id: 'slider', label: 'Carrusel', icon: Images },
    { id: 'banners', label: 'Banners', icon: GalleryHorizontal },
    { id: 'content', label: 'Portada y pie', icon: Settings2 },
    { id: 'images', label: 'Imágenes', icon: Image },
  ] },
  { label: 'Gestión', items: [
    { id: 'submissions', label: 'Propuestas', icon: FileText },
    { id: 'orders', label: 'Pedidos', icon: ShoppingCart },
    { id: 'users', label: 'Usuarios', icon: Users },
  ] },
];
const navItems = [overviewNav, ...navGroups.flatMap(({ items }) => items)];
const emptyEvent = { title: '', categoryId: '', extraCategoryIds: [], date: '', time: '', location: '', price: '', image: '', seatMap: '' };
const allCategories = { slug: 'todas', name: 'Todas las categorías' };

function categoryListings(event, categories) {
  const selectedIds = new Set([event.categoryId, ...(event.extraCategoryIds || [])]);
  return categories.filter(({ id }) => selectedIds.has(id));
}

function matchesEvent(event, categories, term) {
  if (!term) return true;
  const names = categoryListings(event, categories).map((item) => item.name);
  return clean([event.title, event.location, ...names].join(' ')).includes(term);
}

function eventsByCategory(events, categories) {
  const groups = new Map([[allCategories.slug, events]]);
  for (const category of categories) groups.set(category.slug, []);
  for (const event of events) {
    for (const category of categoryListings(event, categories)) groups.get(category.slug).push(event);
  }
  return groups;
}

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
  if (auth.checking) return <div className="admin-login-page" role="status">Verificando acceso…</div>;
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
  return <main className="admin-login-page">
    <form className="admin-login-card" onSubmit={submit}>
      <Brand />
      <h1>Inicia sesión</h1>
      <p>Accede al panel de administración de Merz Publicidad.</p>
      <label>Correo electrónico<input name="email" type="email" required autoComplete="username" placeholder="nombre@empresa.com" /></label>
      <label>Contraseña<input name="password" type="password" required autoComplete="current-password" /></label>
      {error && <p role="alert" className="admin-login-error">{error}</p>}
      <button className="admin-primary" disabled={busy}>{busy ? 'Validando…' : 'Entrar al panel'}<ArrowRight size={17} /></button>
      <a href={publicSiteUrl}>Volver al sitio</a>
    </form>
  </main>;
}

function Dashboard({ user }) {
  const [params, setParams] = useSearchParams();
  const activeNav = navItems.find(({ id }) => id === params.get('seccion')) || overviewNav;
  const section = activeNav.id;
  const [events, setEvents] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [matches, setMatches] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryPages, setCategoryPages] = useState([]);
  const [categoryDrafts, setCategoryDrafts] = useState({});
  const [uploadedImages, setUploadedImages] = useState([]);
  const [banners, setBanners] = useState(null);
  const [content, setContent] = useState({});
  const [query, setQuery] = useState('');
  const [revision, setRevision] = useState(0);
  const searchInput = useRef(null);
  const editor = params.get('editor');
  const form = editor === 'nuevo' ? {
    ...emptyEvent, categoryId: Number(params.get('principal')) || '',
    isOnHome: section === 'homeEvents', isFeatured: section === 'slider',
  } : events.find((item) => String(item.id) === editor);
  const setForm = (item) => {
    const next = new URLSearchParams(params);
    next.delete('principal');
    if (item) {
      next.set('editor', item.id || 'nuevo');
      if (!item.id && item.categoryId) next.set('principal', item.categoryId);
    } else next.delete('editor');
    setParams(next, { replace: !item });
    setConfirmation(null);
    setQuery('');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const [notice, setNotice] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const menuRef = useRef(null);
  const closeRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [loadWarnings, setLoadWarnings] = useState([]);
  const noticeTimer = useRef(null);
  const latestRefresh = useRef(0);
  const groupedEvents = useMemo(() => eventsByCategory(events, categories), [events, categories]);
  const selectedCategory = categories.find(({ slug }) => slug === params.get('categoria')) || allCategories;
  const selectCategory = (slug) => {
    setConfirmation(null);
    setParams({ seccion: 'categoryPages', categoria: slug });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const newEvent = (category = allCategories) => setForm({ categoryId: category.id });
  const setSection = (id) => {
    setSidebarOpen(false);
    setQuery('');
    setConfirmation(null);
    if (id !== section || editor) {
      setParams(id === 'overview' ? {} : { seccion: id });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  useEffect(() => {
    document.title = activeNav.label + ' | Merz Publicidad';
  }, [activeNav]);
  useEffect(() => {
    if (!sidebarOpen) return;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setSidebarOpen(false);
        menuRef.current?.focus();
      }
    };
    const desktop = window.matchMedia('(min-width: 951px)');
    const close = () => setSidebarOpen(false);
    desktop.addEventListener('change', close);
    document.addEventListener('keydown', onKey);
    return () => {
      desktop.removeEventListener('change', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [sidebarOpen]);

  useEffect(() => {
    const focusSearch = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !editor) {
        e.preventDefault();
        searchInput.current?.focus();
      }
    };
    document.addEventListener('keydown', focusSearch);
    return () => document.removeEventListener('keydown', focusSearch);
  }, [editor]);

  useEffect(() => {
    if (confirmation || notice) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [confirmation, notice]);

  const refresh = async () => {
    const requestId = ++latestRefresh.current;
    const resources = [
      ['eventos', '/api/events', ({ events }) => setEvents(events.map((event) => ({ ...event, isFeatured: Boolean(event.isFeatured), currency: event.currency === 'PEN' ? 'S/' : event.currency })))],
      ['partidos', '/api/football', ({ matches }) => setMatches(matches.map((match) => ({ ...match, currency: match.currency === 'PEN' ? 'S/' : match.currency })))],
      ['categorías', '/api/categories', ({ categories }) => setCategories(categories)],
      ['textos', '/api/settings', ({ content }) => setContent(content)],
      ['banners', '/api/banners', ({ banners }) => setBanners(banners)],
      ['propuestas', '/api/event-submissions', ({ submissions, inquiries = [] }) => {
        setSubmissions(submissions);
        setInquiries(inquiries);
      }],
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
    if (editor) setForm(null);
    await refresh();
    notify(event.id ? 'Cambios publicados en la web.' : 'Evento publicado y disponible en el buscador. Puedes añadir su afiche en «Eventos por categoría».');
  };
  const confirmDelete = (title, text, run) => setConfirmation({ title, text, run, label: 'Eliminar' });
  const deleteEvent = (id) => confirmDelete('¿Eliminar evento?', `«${events.find((event) => event.id === id)?.title}» se quitará del inicio, de todas las categorías y del carrusel.`, async () => { try { await apiRequest(`/api/events/${id}`, { method: 'DELETE' }); await refresh(); notify('Evento eliminado del sitio.'); } catch (error) { notify(error.message, 'error'); } });
  const togglePlacement = async (event, field) => {
    const path = field === 'isOnHome' ? 'home' : 'featured';
    const change = { [field]: !event[field] };
    try {
      await apiRequest(`/api/events/${event.id}/${path}`, { method: 'PATCH', body: JSON.stringify(change) });
      setEvents((current) => current.map((item) => item.id === event.id ? { ...item, ...change } : item));
    } catch (error) {
      notify(error.message, 'error');
    }
  };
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
  const deleteCategory = (category) => confirmDelete('¿Eliminar categoría?', `Se eliminarán «${category.name}» y su portada. Los eventos se conservarán.`, async () => { try { await apiRequest(`/api/categories/${category.id}`, { method: 'DELETE' }); await refresh(); notify('Categoría eliminada.'); } catch (error) { notify(error.message, 'error'); } });
  const saveContent = async (next) => { try { const result = await apiRequest('/api/settings', { method: 'PUT', body: JSON.stringify(next) }); setContent(result.content); notify('Se actualizaron la portada y el pie de página.'); } catch (error) { notify(error.message, 'error'); } };
  const saveCategoryPage = async (categoryId, page) => { try { const result = await apiRequest(`/api/category-pages/${categoryId}`, { method: 'PUT', body: JSON.stringify(page) }); setCategoryPages((current) => current.map((item) => String(item.categoryId) === String(categoryId) ? { ...item, ...result.page } : item)); notify('La página de categoría quedó actualizada.'); } catch (error) { notify(error.message, 'error'); } };
  const addMatch = async (match) => { try { await apiRequest('/api/football', { method: 'POST', body: JSON.stringify({ ...match, currency: 'PEN' }) }); await refresh(); notify('Partido guardado.'); return true; } catch (error) { notify(error.message, 'error'); return false; } };
  const saveMatch = async (match) => { try { await apiRequest(`/api/football/${match.id}`, { method: 'PUT', body: JSON.stringify({ ...match, currency: 'PEN' }) }); await refresh(); notify('Partido actualizado.'); return true; } catch (error) { notify(error.message, 'error'); return false; } };
  const deleteMatch = (id) => confirmDelete('¿Eliminar partido?', 'Dejará de aparecer en Fútbol y Deportes.', async () => { try { await apiRequest(`/api/football/${id}`, { method: 'DELETE' }); await refresh(); notify('Partido eliminado.'); } catch (error) { notify(error.message, 'error'); } });
  const reviewSubmission = async (id, action) => { try { await apiRequest(`/api/event-submissions/${id}/review`, { method: 'POST', body: JSON.stringify({ action }) }); await refresh(); notify(action === 'publish' ? 'El evento quedó publicado.' : action === 'confirm-payment' ? 'Comisión marcada como verificada.' : 'Propuesta rechazada.'); } catch (error) { notify(error.message, 'error'); } };
  const changeUserRole = async (userId, role) => { try { await apiRequest(`/api/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }); notify('Perfil de usuario actualizado.'); return true; } catch (error) { notify(error.message, 'error'); return false; } };
  const deleteImage = (image) => confirmDelete('¿Eliminar imagen?', `Se borrará «${image.originalName || image.name}». Si está en uso, dejará de verse en la web.`, async () => {
    try {
      await apiRequest('/api/images/' + image.id, { method: 'DELETE' });
      setUploadedImages((current) => current.filter((item) => item.id !== image.id));
      notify('Imagen eliminada.');
    } catch (error) { notify(error.message, 'error'); }
  });
  const uploadImage = async (file) => { const body = new FormData(); body.append('image', file); const image = await apiRequest('/api/images', { method: 'POST', body }); setUploadedImages((current) => [image, ...current]); return image; };
  const saveCategoryLayout = async (slug, draft) => {
    const { layout } = await apiRequest(`/api/category-pages/${encodeURIComponent(slug)}/layout`, {
      method: 'PUT', body: JSON.stringify(draft),
    });
    setCategoryPages((current) => current.map((page) => page.slug === slug ? { ...page, layout } : page));
  };
  const saveBanner = async (placement, draft) => {
    const { banner } = await apiRequest('/api/banners/' + placement, { method: 'PUT', body: JSON.stringify(draft) });
    setBanners((current) => ({ ...current, [placement]: banner }));
  };

  const signOut = () => {
    sessionStorage.removeItem('merz-panel-token');
    if (!localPanelAccess) {
      localStorage.removeItem('merz-auth-token');
      localStorage.removeItem('merz-user');
    }
    window.location.reload();
  };
  const refreshPanel = async () => {
    setRefreshing(true);
    try { await refresh(); setRevision((v) => v + 1); } finally { setRefreshing(false); }
  };
  const renderNavItem = ({ id, label, icon: Icon }) => (
    <button key={id} type="button" className={`admin-nav-item ${section === id ? 'is-active' : ''}`}
      aria-label={label} title={label} aria-current={section === id ? 'page' : undefined} onClick={() => setSection(id)}>
      <Icon size={18} aria-hidden="true" /><span>{label}</span>
      {id === 'events' && !loading && <small>{events.length}</small>}
    </button>
  );

  return <div className={`admin-shell${collapsed ? ' is-collapsed' : ''}`}>
    <aside className={`admin-sidebar ${sidebarOpen ? 'admin-sidebar--open' : ''}`}>
      <div className="admin-sidebar__top">
        <Link to="/" onClick={() => setSidebarOpen(false)} aria-label="Merz Publicidad"><Brand /></Link>
        <button className="admin-mobile-menu admin-icon" ref={closeRef} aria-label="Cerrar menú" onClick={() => { setSidebarOpen(false); menuRef.current?.focus(); }}><X size={20} /></button>
      </div>
      <nav aria-label="Secciones del panel" id="admin-navigation">
        {renderNavItem(overviewNav)}
        {navGroups.map(({ label, items }) => <div key={label} className="admin-nav-group" role="group" aria-label={label}>
          <p>{label}</p>{items.map(renderNavItem)}
        </div>)}
      </nav>
      <div className="admin-profile">
        <span className="admin-avatar">{user.name?.[0]?.toUpperCase() || 'A'}</span>
        <div><strong title={user.name}>{user.name || 'Administrador'}</strong><small>Administrador</small></div>
        {(!localPanelAccess || getPanelToken()) && <button className="admin-icon" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={signOut}><LogOut size={16} /></button>}
      </div>
    </aside>
    <main className="admin-main">
      <header className="admin-topbar">
        <button type="button" className="admin-icon admin-mobile-menu" ref={menuRef} onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Menú del panel" aria-expanded={sidebarOpen} aria-controls="admin-navigation"><Menu size={21} /></button>
        <button type="button" className="admin-icon admin-collapse" onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? 'Expandir menú' : 'Contraer menú'} aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'} aria-expanded={!collapsed}><PanelLeft size={19} /></button>
        <div className="admin-breadcrumb"><span>Panel</span><ChevronRight size={14} /><strong>{activeNav.label}</strong></div>
        {!editor && <label className="admin-search admin-global-search">
          <Search size={17} />
          <input ref={searchInput} type="search" aria-label="Buscar en el panel" placeholder="Buscar en el panel"
            value={query} onChange={(e) => setQuery(e.target.value)} />
          {!query && <kbd>Ctrl K</kbd>}
        </label>}
        <button type="button" title="Actualizar datos" className="admin-icon admin-refresh" aria-label="Actualizar datos"
          onClick={refreshPanel} disabled={refreshing || loading}><RefreshCw size={17} /></button>
        <ViewSite href={publicSiteUrl} />
      </header>
      <div className="admin-content">
        {notice && <div className={`admin-notice admin-notice--${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.kind === 'success' && <Check size={17} aria-hidden="true" />}<span>{notice.message}</span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setNotice(null)}><X size={15} /></button>
        </div>}
        {loadWarnings.length > 0 && <div className="admin-load-warning" role="status">
          <span>No se pudieron actualizar: {loadWarnings.join(', ')}.</span>
          <button type="button" className="admin-secondary" onClick={refresh}>Reintentar</button>
        </div>}
        {confirmation && !editor && <Confirmation action={confirmation} onClose={() => setConfirmation(null)} />}
        {loading ? <section className="admin-panel">Cargando el panel…</section> : editor ? (
          form ? <EventEditor key={editor} initial={form} categories={categories} images={uploadedImages} onClose={() => setForm(null)} onSave={saveEvent} onUpload={uploadImage} />
          : <div className="admin-panel"><Empty>Este evento no está disponible.</Empty><button className="admin-secondary" onClick={() => setForm(null)}>Volver</button></div>
        ) : <>
          {query.trim() && <SearchResults query={query.trim()} items={navItems} events={events} categories={categories}
            onNavigate={setSection} onEdit={setForm} onCategory={selectCategory} close={() => setQuery('')} />}
          <div className="admin-section" hidden={Boolean(query.trim())}>
          {section === 'overview' && <DashboardOverview events={events} categories={categories} matches={matches} submissions={submissions} onEdit={setForm} onNavigate={setSection} onAdd={() => newEvent()} />}
          {section === 'content' && <ContentPanel initial={content} onSave={saveContent} />}
          {section === 'banners' && <BannersPanel banners={banners} images={uploadedImages} publicSiteUrl={publicSiteUrl}
            onUpload={uploadImage} onSave={saveBanner} />}
          {section === 'events' && <EventsPanel groups={groupedEvents} categories={categories} onAdd={newEvent} onEdit={setForm} onDelete={deleteEvent} onToggle={togglePlacement} />}
          {section === 'categoryPages' && <CategoryPagesPanel categories={categories} pages={categoryPages} groups={groupedEvents}
            drafts={categoryDrafts} setDrafts={setCategoryDrafts}
            selected={selectedCategory} onSelect={selectCategory} matches={matches} images={uploadedImages}
            onSavePage={saveCategoryPage} onSaveLayout={saveCategoryLayout} onAddEvent={newEvent} onEditEvent={setForm}
            onUpload={uploadImage} onManageMatches={() => setSection('football')} />}
          {section === 'submissions' && <SubmissionsPanel submissions={submissions} inquiries={inquiries} onReview={reviewSubmission} confirm={setConfirmation} />}
          {section === 'football' && <FootballPanel matches={matches} onAdd={addMatch} onEdit={saveMatch} onDelete={deleteMatch} />}
          {section === 'categories' && <CategoriesPanel items={categories} groups={groupedEvents} matchCount={matches.length} onSelect={selectCategory} onAdd={addCategory} onDelete={deleteCategory} />}
          {['homeEvents', 'slider'].includes(section) && <PlacementPanel key={section} home={section === 'homeEvents'}
            events={events} categories={categories} onToggle={togglePlacement} onEdit={setForm} onAdd={() => newEvent()} />}
          {section === 'images' && <ImagesPanel images={uploadedImages} onUpload={uploadImage} onDelete={deleteImage} />}
          {section === 'orders' && <OrdersPanel key={revision} />}
          {section === 'users' && <UsersPanel key={revision} onRoleChange={changeUserRole} />}
          </div>
        </>}
      </div>
    </main>
  </div>;
}

function EventsPanel({ groups, categories, onAdd, onEdit, onDelete, onToggle }) {
  const [search, setSearch] = useState('');
  const [slug, setSlug] = useState('todas');
  const selected = categories.find((item) => item.slug === slug) || allCategories;
  const term = clean(search);
  const events = groups.get(selected.slug).filter((event) => matchesEvent(event, categories, term));
  return <>
    <div className="admin-page-title">
      <div><h1>Eventos</h1>
        <p>Gestiona las categorías y el carrusel. Selecciona las tarjetas de portada en «Eventos de inicio».</p>
      </div>
      <button className="admin-primary" onClick={() => onAdd(selected)}><Plus size={17} /> Nuevo evento</button>
    </div>
    <section className="admin-panel">
      <div className="admin-table-tools admin-event-tools">
        <SearchBox value={search} onChange={setSearch} placeholder="Buscar evento o lugar" />
        <select aria-label="Filtrar eventos por categoría" value={selected.slug} onChange={(e) => setSlug(e.target.value)}>
          {[allCategories, ...categories].map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
        </select>
        <span>{events.length} {events.length === 1 ? 'evento' : 'eventos'}</span>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>EVENTO</th><th>CATEGORÍAS</th><th>FECHA</th><th>PRECIO</th><th>CARRUSEL</th><th>ACCIONES</th></tr></thead>
          <tbody>{events.map((event) => <tr key={event.id}>
            <td data-label="Evento"><button className="admin-event-cell" onClick={() => onEdit(event)}><Poster src={event.image} name={event.title} />
              <span><b>{event.title}</b><small>{event.location}</small></span></button></td>
            <td data-label="Categorías"><div className="admin-listings">
              {categoryListings(event, categories).map((item) => <span key={item.id} className="admin-category-pill">{item.name}</span>)}
            </div></td>
            <td data-label="Fecha">{dateLabel(event.date)}<small>{event.time?.slice(0, 5)}</small></td><td data-label="Precio">{price(event.price, event.currency)}</td>
            <td data-label="Carrusel"><PlacementToggle event={event} field="isFeatured" onToggle={onToggle} /></td>
            <td data-label="Acciones"><div className="admin-row-actions">
              <button onClick={() => onEdit(event)} title="Editar" aria-label={`Editar ${event.title}`}><Pencil size={16}/></button>
              <button onClick={() => onDelete(event.id)} title="Eliminar" aria-label={`Eliminar ${event.title}`}><Trash2 size={16}/></button>
            </div></td>
          </tr>)}</tbody>
        </table>
        {!events.length && <div className="admin-empty">No hay eventos para mostrar.</div>}
      </div>
    </section>
  </>;
}

function CategoryPagesPanel({ categories, pages, groups, selected, onSelect, matches, images, drafts, setDrafts,
  onSavePage, onSaveLayout, onAddEvent, onEditEvent, onUpload, onManageMatches }) {
  const page = pages.find((item) => item.slug === selected.slug);
  const publicRoute = selected.slug === 'futbol' ? '/futbol' : `/categoria/${encodeURIComponent(selected.slug)}`;
  const hasMatches = selected.slug === 'todas' || selected.slug === 'futbol';

  return <>
    <div className="admin-page-title">
      <div><h1>Eventos por categoría</h1><p>Cada categoría tiene sus propios afiches, orden y diseño. Los cambios solo se publican en la pestaña elegida.</p></div>
      <ViewSite href={publicSiteUrl + publicRoute}>Ver en la web</ViewSite>
    </div>
    <nav className="admin-category-tabs" aria-label="Categorías de eventos">
      {[allCategories, ...categories].map((item) => {
        const count = pages.find((entry) => entry.slug === item.slug)?.layout?.items.length ?? 0;
        return <button key={item.slug} type="button" aria-pressed={selected.slug === item.slug} onClick={() => onSelect(item.slug)}>
          {item.name} <span aria-label={`${count} publicados`}>{count}</span>
          {drafts[item.id ?? 0] && <span>Sin guardar</span>}
        </button>;
      })}
    </nav>
    {selected.id && <CategoryCoverEditor key={selected.id} category={selected} page={page}
      images={images} onSave={onSavePage} onUpload={onUpload} />}
    <CategoryGridEditor key={selected.slug} category={selected} layout={page?.layout} events={groups.get(selected.slug)}
      draft={drafts[selected.id ?? 0]} setDraft={(value) => setDrafts((current) => ({ ...current, [selected.id ?? 0]: value }))}
      matches={hasMatches ? matches : null} images={images} onSave={onSaveLayout} onUpload={onUpload}
      onAddEvent={onAddEvent} onEditEvent={onEditEvent} onManageMatches={onManageMatches} />
  </>;
}

function CategoryCoverEditor({ category, page, images, onSave, onUpload }) {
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
  const submit = async (event) => {
    event.preventDefault();
    if (saving || uploading) return;
    setSaving(true);
    try { await onSave(category.id, draft); }
    finally { setSaving(false); }
  };
  return (
    <details className="admin-category-cover">
      <summary>Editar portada de {category.name}</summary>
      <form className="admin-category-page-form" onSubmit={submit}>
      <label>Nombre accesible de la página<input maxLength="180" value={draft.heroTitle} onChange={(e)=>change('heroTitle',e.target.value)} placeholder={category.name}/></label>
      <label>Descripción<textarea rows="3" maxLength="500" value={draft.heroDescription} onChange={(e)=>change('heroDescription',e.target.value)} placeholder={`Encuentra los próximos eventos de ${category.name.toLocaleLowerCase('es')}.`}/></label>
      <div className="admin-category-page-image-row"><label>Subir imagen horizontal<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploading} onChange={(e)=>uploadBanner(e.target.files?.[0])}/></label><label>Enlace del banner<input value={draft.bannerImage} onChange={(e)=>change('bannerImage',e.target.value)} placeholder="/uploads/imagen.jpg"/></label></div>
      {uploading&&<small>Subiendo imagen…</small>}{error&&<p className="admin-login-error">{error}</p>}
      <LocalUploadPicker images={images} selected={draft.bannerImage} onSelect={(url)=>change('bannerImage',url)} label="Elegir de la biblioteca"/>
      {draft.bannerImage&&<img className="admin-category-page-preview" src={draft.bannerImage} alt={`Vista previa de portada de ${category.name}`}/>}
      <button className="admin-primary" disabled={uploading || saving}><Check size={16}/> {saving ? 'Guardando…' : 'Guardar portada'}</button>
      </form>
    </details>
  );
}

function EventEditor({ initial, categories, images, onClose, onSave, onUpload }) {
  const [event, setEvent] = useState(initial); const [uploading, setUploading] = useState(false); const [uploadError, setUploadError] = useState('');
  const [saving, setSaving] = useState(false);
  const change = (key, value) => setEvent((current) => ({ ...current, [key]: value }));
  const changeCategory = (value) => {
    const categoryId = Number(value);
    setEvent((current) => ({
      ...current, categoryId, extraCategoryIds: (current.extraCategoryIds || []).filter((id) => id !== categoryId),
    }));
  };
  const toggleExtra = (id) => {
    setEvent((current) => {
      const ids = current.extraCategoryIds || [];
      return { ...current, extraCategoryIds: ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id] };
    });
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
  const listings = categoryListings(event, categories);
  return <form className="admin-editor" onSubmit={submit}>
    <Heading title={event.id ? 'Editar evento' : event.isOnHome ? 'Nuevo evento de inicio' : 'Nuevo evento'}
      description={event.isOnHome ? 'Este evento se mostrará en inicio. Para añadir un afiche, abre «Eventos por categoría».'
        : 'Para mostrar este evento en la portada, actívalo en «Eventos de inicio».'}>
      <button type="button" disabled={saving} className="admin-secondary" onClick={onClose}>Volver</button>
    </Heading>
    <div className="admin-editor-grid">
      <section className="admin-panel admin-fields">
        <h2>Información del evento</h2>
    <label>Nombre del evento<input required value={event.title} onChange={(e)=>change('title',e.target.value)}/></label>
    <div className="admin-form-row">
      <label>Categoría principal
        <select required value={event.categoryId || ''} onChange={(e) => changeCategory(e.target.value)}>
          <option value="" disabled>Selecciona una categoría</option>
          {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label>Fecha<input type="date" required value={event.date} onChange={(e) => change('date', e.target.value)}/></label>
    </div>
    {event.categoryId && <fieldset className="admin-event-categories">
      <legend>Categorías adicionales <span>(opcional)</span></legend>
      <div className="admin-listings">
        {categories.filter((item) => item.id !== event.categoryId).map(({ id, name }) => {
          const checked = event.extraCategoryIds?.includes(id) || false;
          return <label key={id} className="admin-extra-category">
            <input type="checkbox" checked={checked} onChange={() => toggleExtra(id)} />
            {name}
          </label>;
        })}
      </div>
      <p aria-live="polite">Podrás vincular un afiche a este evento en <strong>{listings.map((item) => item.name).join(', ')}</strong> y en Todas las categorías.</p>
    </fieldset>}
    <div className="admin-form-row"><label>Hora<input type="time" value={event.time || ''} onChange={(e)=>change('time',e.target.value)}/></label>
    <label>Precio desde<input type="number" min="0" step="0.01" value={event.price} onChange={(e)=>change('price',e.target.value)}/></label></div>
    <label>Lugar y ciudad<input required placeholder="Ej. Arena Perú, Lima" value={event.location} onChange={(e)=>change('location',e.target.value)}/></label>
    <label className="admin-checkbox"><input type="checkbox" checked={Boolean(event.isFeatured)} onChange={(e)=>change('isFeatured',e.target.checked)}/> Incluir en el carrusel</label>
      </section>
      <section className="admin-panel admin-fields">
        <h2>Imágenes</h2>
        {['image', 'seatMap'].map((key) => {
          const title = key === 'image' ? 'Afiche del evento' : 'Mapa de zonas (opcional)';
          return <div className="admin-media-input" key={key}>
            <div className="admin-media-row">
              <Poster src={event[key]} alt={title} />
              <div><h3>{title}</h3>
                <label className="admin-upload"><Upload size={15} /> Subir imagen
                  <input type="file" aria-label={title} disabled={uploading || saving} accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => upload(e.target.files?.[0], key)} />
                </label>
              </div>
              {event[key] && <button type="button" className="admin-icon" aria-label={'Quitar ' + title} onClick={() => change(key, '')}><X size={17} /></button>}
            </div>
            <input type="text" value={event[key] || ''} aria-label={'Enlace de ' + title} onChange={(e) => change(key, e.target.value)} placeholder="Pega un enlace o una ruta de imagen" />
            <LocalUploadPicker images={images} selected={event[key]} onSelect={(url) => change(key, url)} label="Elegir de la biblioteca" />
          </div>;
        })}
      </section>
    </div>
    <footer className="admin-editor-actions">
      {uploadError && <p role="alert" className="admin-login-error">{uploadError}</p>}
      {uploading && <small role="status">Subiendo imagen…</small>}
      <button type="button" className="admin-secondary" disabled={saving} onClick={onClose}>Cancelar</button>
      <button className="admin-primary" disabled={uploading || saving}><Check size={16}/> {saving ? 'Guardando…' : event.id ? 'Guardar cambios' : 'Publicar evento'}</button>
    </footer>
  </form>;
}

function CategoriesPanel({ items, groups, matchCount, onSelect, onAdd, onDelete }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { if (await onAdd(name.trim())) setName(''); } finally { setBusy(false); }
  };
  return <>
    <Heading title="Categorías" description="Organiza el menú de la web y publica en cada categoría." />
    <form className="admin-panel admin-add-category" onSubmit={submit}>
      <input aria-label="Nombre de la categoría" value={name} onChange={(e) => setName(e.target.value)}
        placeholder="Nombre de la nueva categoría" required minLength={2} maxLength={120} />
      <button className="admin-primary" disabled={busy}><Plus size={16} /> Añadir categoría</button>
    </form>
    <div className="admin-category-list">
      {items.map((item) => {
        const count = groups.get(item.slug).length + (item.slug === 'futbol' ? matchCount : 0);
        return <article key={item.id} className="admin-panel">
          <Tags size={19} /><div><h3>{item.name}</h3><small>{count} {count === 1 ? 'evento disponible' : 'eventos disponibles'}</small></div>
          <button className="admin-icon admin-danger" onClick={() => onDelete(item)} aria-label={'Eliminar ' + item.name}><Trash2 size={16} /></button>
          <button className="admin-text-button" onClick={() => onSelect(item.slug)}>Ver y publicar <ArrowRight size={15} /></button>
        </article>;
      })}
    </div>
  </>;
}

function PlacementToggle({ event, field, onToggle, showStatus = false }) {
  const [pending, setPending] = useState(false);
  const home = field === 'isOnHome';
  const active = event[field];
  const status = home ? (active ? 'En inicio' : 'Fuera de inicio') : (active ? 'Visible' : 'Oculto');
  const toggle = async () => {
    setPending(true);
    try { await onToggle(event, field); } finally { setPending(false); }
  };
  return <div className="admin-placement-status">
    {showStatus && <small aria-live="polite">{pending ? 'Guardando…' : status}</small>}
    <button type="button" className={`admin-toggle ${active ? 'is-on' : ''}`} onClick={toggle} disabled={pending}
      aria-pressed={active} aria-label={`Mostrar ${event.title} en ${home ? 'inicio' : 'el carrusel'}`}><i /></button>
  </div>;
}

function PlacementPanel({ home, events, categories, onToggle, onEdit, onAdd }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const field = home ? 'isOnHome' : 'isFeatured';
  const term = clean(search);
  const total = events.filter((event) => event[field]).length;
  const visible = events.filter((event) =>
    (filter === 'all' || event[field] === (filter === 'active')) &&
    matchesEvent(event, categories, term));
  return <>
    <Heading title={home ? 'Eventos de inicio' : 'Carrusel'}
      description={home ? 'Elige las tarjetas de la sección «Eventos» de inicio. Ocultarlas aquí conserva sus categorías y su lugar en el carrusel.'
        : 'Elige qué eventos aparecen en el carrusel. Si falta el afiche, se mostrarán el nombre, la fecha y el lugar.'}>
      <button className="admin-primary" onClick={onAdd}><Plus size={16} /> {home ? 'Nuevo evento de inicio' : 'Nuevo afiche'}</button>
    </Heading>
    <div className="admin-placement-tools">
      <div className="admin-category-tabs">
        {[['all', 'Todos', events.length], ['active', home ? 'En inicio' : 'Visibles', total], ['hidden', home ? 'Fuera de inicio' : 'Ocultos', events.length - total]].map(([id,label,count]) =>
          <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}<span>{count}</span></button>)}
      </div>
      <SearchBox value={search} onChange={setSearch} placeholder="Buscar evento o categoría" />
    </div>
    <div className="admin-slider-grid">
      {visible.map((event) => <article key={event.id} className="admin-slider-card">
        <Poster src={event.image} name={event.title} />
        <div><small>{event.category} · {dateLabel(event.date)}</small><h3>{event.title}</h3>
          <footer>
            <button className="admin-text-button" onClick={() => onEdit(event)}><Pencil size={15} /> {home ? 'Editar' : 'Editar afiche'}</button>
            <PlacementToggle event={event} field={field} onToggle={onToggle} showStatus />
          </footer>
        </div>
      </article>)}
    </div>
    {!visible.length && <Empty icon={Images}>{home ? 'No hay eventos en esta vista.' : 'No hay afiches en esta vista.'}</Empty>}
  </>;
}

function FootballPanel({ matches, onAdd, onEdit, onDelete }) {
  const blank = { homeTeam: '', awayTeam: '', date: '', time: '', stadium: '', city: '', price: '' };
  const [draft, setDraft] = useState(blank);
  const [editingId, setEditingId] = useState(null);
  const change = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const startEdit = (match) => { setEditingId(match.id); setDraft({ ...match, price: String(match.price) }); window.scrollTo({ top: 0, behavior: 'instant' }); };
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
  return <>
    <Heading title="Fútbol" description="Puedes vincular afiches a estos partidos desde «Eventos por categoría»." />
    <form className="admin-panel admin-fields" onSubmit={submit}>
      <h2>{editingId ? 'Editar partido' : 'Nuevo partido'}</h2>
      <div className="admin-match-form">
        {[
          ['homeTeam', 'Equipo local'], ['awayTeam', 'Equipo visitante'], ['stadium', 'Estadio'], ['city', 'Ciudad'],
          ['date', 'Fecha', 'date'], ['time', 'Hora', 'time'], ['price', 'Precio desde (S/)', 'number'],
        ].map(([key, label, type = 'text']) => <label key={key}>{label}
          <input required={key !== 'time'} type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 0.01 : undefined}
            value={draft[key] || ''} onChange={(e) => change(key, e.target.value)} />
        </label>)}
        <button className="admin-primary" disabled={saving}>{editingId ? <Check size={16}/> : <Plus size={16}/>}
          {editingId ? 'Guardar cambios' : 'Agregar partido'}</button>
      </div>
      {editingId && <button type="button" className="admin-text-button" onClick={cancelEdit}>Cancelar edición</button>}
    </form>
    <section className="admin-panel">
      <div className="admin-panel__head"><h2>Partidos publicados</h2><span className="admin-readonly-tag">{matches.length}</span></div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>Partido</th><th>Fecha</th><th>Estadio</th><th>Precio</th><th>Acciones</th></tr></thead>
          <tbody>{matches.map((match) => <tr key={match.id}>
            <td data-label="Partido"><b>{match.homeTeam} vs {match.awayTeam}</b></td>
            <td data-label="Fecha">{dateLabel(match.date)}<small>{match.time}</small></td>
            <td data-label="Estadio">{match.stadium}<small>{match.city}</small></td><td data-label="Precio">{price(match.price)}</td>
            <td data-label="Acciones"><div className="admin-row-actions">
              <button onClick={() => startEdit(match)} aria-label="Editar partido"><Pencil size={16}/></button>
              <button onClick={() => onDelete(match.id)} aria-label="Eliminar partido"><Trash2 size={16}/></button>
            </div></td>
          </tr>)}</tbody>
        </table>
        {!matches.length && <Empty icon={Trophy}>Aquí aparecerán los partidos que publiques.</Empty>}
      </div>
    </section>
  </>;
}

const footerLinks = [
  ['instagramUrl', 'Instagram'],
  ['youtubeUrl', 'YouTube'],
  ['facebookUrl', 'Facebook'],
  ['tiktokUrl', 'TikTok'],
  ['complaintsUrl', 'Libro de Reclamaciones'],
];

function ContentPanel({ initial, onSave }) {
  const [content,setContent]=useState(initial);
  const change=(key,value)=>setContent((current)=>({...current,[key]:value}));
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await onSave(content); } finally { setBusy(false); }
  };
  return <form onSubmit={save}>
    <Heading title="Portada y pie de página" description="Actualiza los textos y los enlaces de tu sitio.">
      <button className="admin-primary" disabled={busy}><Check size={16} /> {busy ? 'Guardando…' : 'Guardar cambios'}</button>
    </Heading>
    <div className="admin-editor-grid">
      <div className="admin-content-fields">
        <section className="admin-panel admin-fields">
          <h2>Portada</h2>
          <label>Título principal<input value={content.heroTitle || ''} onChange={(e) => change('heroTitle', e.target.value)} /></label>
          <label>Descripción<textarea rows="3" value={content.heroSubtitle || ''} onChange={(e) => change('heroSubtitle', e.target.value)} /></label>
        </section>
        <section className="admin-panel admin-fields">
          <h2>Pie de página</h2>
          <label>Saludo<input value={content.footerDescription || ''} onChange={(e) => change('footerDescription', e.target.value)} /></label>
          <label>Derechos de autor<textarea rows="2" value={content.footerCopyright || ''} onChange={(e) => change('footerCopyright', e.target.value)} /></label>
        </section>
      </div>
      <section className="admin-panel admin-fields">
        <h2>Enlaces</h2>
        {footerLinks.map(([key, label]) => (
          <label key={key}>{label}
            <span className="admin-search"><Link2 size={16} /><input type="url" placeholder="https://" pattern="https://.+" maxLength={2048}
              value={content[key] || ''} onChange={(e) => change(key, e.target.value)} /></span>
          </label>
        ))}
        <p>Los campos vacíos usan los enlaces predeterminados del sitio.</p>
      </section>
    </div>
  </form>;
}

function ImagesPanel({ images, onUpload, onDelete }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    setBusy(true);
    setError('');
    try { await onUpload(file); setSearch(''); }
    catch (failure) { setError(failure.message); } finally { setBusy(false); }
  };
  const results = images.filter((image) => clean(image.originalName || image.name).includes(clean(search)));
  return <>
    <Heading title="Imágenes" description="Organiza los afiches, mapas y portadas de tus eventos.">
      <label className="admin-primary admin-upload">
        <Upload size={17} />{busy ? 'Subiendo…' : 'Subir imagen'}
        <input type="file" disabled={busy} accept="image/jpeg,image/png,image/webp,image/gif" onChange={upload} />
      </label>
    </Heading>
    <div className="admin-table-tools">
      <SearchBox value={search} onChange={setSearch} placeholder="Buscar imagen" />
      <small>{results.length} {results.length === 1 ? 'imagen' : 'imágenes'}</small>
    </div>
    {error && <p role="alert" className="admin-login-error">{error}</p>}
    <div className="admin-image-library">
      {results.map((image) => {
        const name = image.originalName || image.name;
        return <article key={image.id}>
          <a href={image.url} target="_blank" rel="noreferrer" aria-label={'Ver ' + name}><Poster src={image.url} alt={name} /></a>
          <div><span><b title={name}>{name}</b><small>{Math.ceil(image.size / 1024)} KB</small></span>
            <button className="admin-icon admin-danger" aria-label={'Eliminar ' + name} onClick={() => onDelete(image)}><Trash2 size={16} /></button>
          </div>
        </article>;
      })}
    </div>
    {!results.length && <Empty icon={FolderOpen}>{search ? 'No se encontraron imágenes.' : 'Tu biblioteca está vacía.'}</Empty>}
  </>;
}
