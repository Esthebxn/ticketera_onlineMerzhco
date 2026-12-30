import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalendarDays, Tags, Images, Plus, Pencil, Check, Menu, LogOut, PanelLeft,
  ArrowRight, Upload, X, Search, RefreshCw, LayoutGrid, Trophy, Files,
  ArrowLeft, ArrowUpRight, Mail,
} from 'lucide-react';
import { Brand, Empty, Heading, LocalUploadPicker, Poster, SearchResults, SearchBox, StageMapPreset, TicketZonesEditor } from './AdminUI';
import { clean, dateLabel, price, startingPrice } from './format';
import { apiRequest, getPanelToken, localPanelAccess } from './api';
import { appendListing, cardKey } from '../../shared/categoryLayout';
import { groupHomeCollections, homeEventCard } from '../../shared/homeCollections';
import { defaultAdminImageMB, imageExtensions, imageFormatError, imageSizeError } from '../../shared/imageUpload';
import CategoryGridEditor from './CategoryGridEditor';
import { HomeCardsPanel, HomeCardEditor } from './HomeCardsPanel';
import ContactRequestsPanel from './ContactRequestsPanel';
import './PanelAnuncios.css';

const publicSiteUrl = (import.meta.env.VITE_PUBLIC_SITE_URL || (
  import.meta.env.DEV && !['5173', '5174'].includes(window.location.port) ? 'http://localhost:5173' : window.location.origin
)).replace(/\/$/, '');
const navItems = [
  { id: 'collections', label: 'Colecciones', icon: LayoutGrid, field: 'isInCollections', path: 'collections',
    description: 'Cada fila muestra las primeras cuatro tarjetas activas que coincidan con los filtros. La categoría principal determina la fila.' },
  { id: 'categories', label: 'Categorías', icon: Tags, field: 'isInNav' },
  { id: 'homeEvents', label: 'Home Collection', icon: CalendarDays },
  { id: 'slider', label: 'Slider', icon: Images, field: 'isFeatured', path: 'featured',
    description: 'Los afiches se muestran completos en computadora y celular. Puedes revisar ambas vistas en el editor.' },
  { id: 'pageEvents', label: 'Página /eventos', icon: Files, field: 'isPublished', path: 'visibility',
    description: 'Estos eventos solo aparecen en /eventos. Se muestran 10 por página en orden de publicación.' },
  { id: 'contactRequests', label: 'Solicitudes', icon: Mail },
];
const emptyEvent = { title: '', categoryId: '', extraCategoryIds: [], date: '', time: '', location: '', price: '', image: '', seatMap: '', ticketZones: [] };
const emptyMatch = { homeTeam: '', awayTeam: '', date: '', time: '', stadium: '', city: '', price: '', image: '', seatMap: '', ticketZones: [] };
const allCategories = { slug: 'todas', name: 'Todas las categorías' };

function categoryListings(event, categories) {
  const selectedIds = new Set([event.categoryId, ...(event.extraCategoryIds || [])]);
  return categories.filter(({ id }) => selectedIds.has(id));
}

function matchesEvent(event, categories, term) {
  if (!term) return true;
  const names = categoryListings(event, categories).map((item) => item.name);
  return clean([event.title, event.location, event.category, ...names].join(' ')).includes(term);
}

export default function PanelAnuncios() {
  if (localPanelAccess) return <Dashboard user={{ name: 'Administrador', role: 'admin' }} />;
  return <AuthenticatedPanel />;
}

function AuthenticatedPanel() {
  const [auth, setAuth] = useState(() => ({ checking: Boolean(getPanelToken()), user: null }));
  useEffect(() => {
    const token = getPanelToken();
    if (!token) return;
    let cancelled = false;
    apiRequest('/api/auth/me', { token }).then(({ user }) => {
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
  const activeNav = navItems.find(({ id }) => id === params.get('seccion')) || navItems[0];
  const section = activeNav.id;
  const [events, setEvents] = useState([]);
  const [homeCards, setHomeCards] = useState([]);
  const [pageEvents, setPageEvents] = useState([]);
  const isEventsPage = section === 'pageEvents';
  const isHomeCollection = section === 'homeEvents';
  const sectionEvents = isEventsPage ? pageEvents : isHomeCollection ? homeCards : events;
  const [matches, setMatches] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryPages, setCategoryPages] = useState([]);
  const [contactRequests, setContactRequests] = useState([]);
  const [categoryDrafts, setCategoryDrafts] = useState(new Map());
  const selectedCategory = section === 'categories'
    ? [allCategories, ...categories].find((item) => item.slug === params.get('categoria')) : null;
  const [uploadedImages, setUploadedImages] = useState([]);
  const [imageLimitMB, setImageLimitMB] = useState(defaultAdminImageMB);
  const [query, setQuery] = useState(null);
  const searchInput = useRef(null);
  const editor = params.get('editor');
  const canSearch = !editor && section !== 'contactRequests';
  const searchTerm = canSearch ? query?.trim() : '';
  const editingMatch = (section === 'collections' || selectedCategory) && editor?.startsWith('partido-');
  const newEvent = isHomeCollection ? emptyEvent : selectedCategory ? { ...emptyEvent, categoryId: selectedCategory.id || '' }
    : { ...emptyEvent, [activeNav.field]: true };
  const form = editingMatch
    ? (editor === 'partido-nuevo' ? emptyMatch : matches.find((item) => 'partido-' + item.id === editor))
    : (editor === 'nuevo' ? newEvent : sectionEvents.find((item) => String(item.id) === editor));
  const setForm = (item) => {
    const next = { seccion: section };
    if (selectedCategory) next.categoria = selectedCategory.slug;
    if (item) {
      const id = item.id || 'nuevo';
      next.editor = item.type === 'football' ? 'partido-' + id : id;
    }
    setParams(next, { replace: !item });
    setQuery(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const [notice, setNotice] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const menuRef = useRef(null);
  const closeRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [loadWarnings, setLoadWarnings] = useState([]);
  const noticeTimer = useRef(null);
  const latestRefresh = useRef(0);
  const selectCategory = (slug) => {
    setParams(slug ? { seccion: 'categories', categoria: slug } : { seccion: 'categories' });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const setSection = (id) => {
    setSidebarOpen(false);
    setQuery(null);
    setParams({ seccion: id });
    window.scrollTo({ top: 0, behavior: 'instant' });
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

  const openSearch = useCallback(() => {
    setSidebarOpen(false);
    setQuery((current) => current ?? '');
    searchInput.current?.focus();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  useEffect(() => {
    if (!canSearch) return;
    const focusSearch = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      }
    };
    document.addEventListener('keydown', focusSearch);
    return () => document.removeEventListener('keydown', focusSearch);
  }, [canSearch, openSearch]);

  useEffect(() => {
    if (notice) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [notice]);

  const refresh = async () => {
    const requestId = ++latestRefresh.current;
    const resources = [
      ['página /eventos', '/api/admin/page-events', ({ events }) => setPageEvents(events)],
      ['eventos', '/api/events?homeCards=true', ({ events, homeCards }) => {
        setEvents(events.map((event) => ({ ...event, isFeatured: Boolean(event.isFeatured), currency: event.currency === 'PEN' ? 'S/' : event.currency })));
        setHomeCards(homeCards ?? events.filter((item) => item.isOnHome));
      }],
      ['partidos', '/api/football', ({ matches }) => setMatches(matches.map((match) => ({ ...match, currency: match.currency === 'PEN' ? 'S/' : match.currency })))],
      ['categorías', '/api/categories', ({ categories }) => setCategories(categories)],
      ['tarjetas de categorías', '/api/category-pages', ({ pages }) => setCategoryPages(pages)],
      ['imágenes', '/api/images', ({ images, maxImageMB }) => {
        setUploadedImages(images);
        setImageLimitMB(maxImageMB ?? defaultAdminImageMB);
      }],
      ['solicitudes', '/api/contact-requests', ({ requests }) => setContactRequests(requests)],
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
  useEffect(() => {
    if (section !== 'categories' || editor) return;
    // Keep both the card count and open category in sync when returning from another tab.
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [section, editor]);
  const notify = (message, kind = 'success') => {
    window.clearTimeout(noticeTimer.current);
    setNotice({ message, kind });
    if (kind === 'success') noticeTimer.current = window.setTimeout(() => setNotice(null), 3200);
  };
  const saveCard = async (id, card) => {
    await apiRequest(id ? `/api/events/${id}/home-card` : '/api/events/home-card', {
      method: id ? 'PUT' : 'POST', body: JSON.stringify(card),
    });
    await refresh();
    setForm(null);
    notify(id ? 'Tarjeta actualizada en el inicio.' : 'Tarjeta publicada en Eventos del inicio.');
  };
  const saveEvent = async (record) => {
    const path = isEventsPage ? '/api/admin/page-events' : editingMatch ? '/api/football' : '/api/events';
    const payload = { ...record, price: Number(startingPrice(record)), currency: record.currency === 'S/' ? 'PEN' : record.currency || 'PEN' };
    if (selectedCategory && !record.id) payload.publishCategory = selectedCategory.slug;
    const result = await apiRequest(record.id ? path + '/' + record.id : path, {
      method: record.id ? 'PUT' : 'POST', body: JSON.stringify(payload),
    });
    if (payload.publishCategory) {
      const draft = categoryDrafts.get(selectedCategory.slug);
      if (draft) setCategoryDraft(selectedCategory.slug, appendListing(draft, (editingMatch ? 'football:' : 'event:') + result.id));
    }
    await refresh();
    setForm(null);
    notify(record.id ? 'Cambios guardados.' : selectedCategory
      ? 'Tarjeta publicada en ' + selectedCategory.name + '.' : 'Publicado en ' + activeNav.label + '.');
  };
  const togglePlacement = async (item) => {
    const { field, path } = activeNav;
    const category = section === 'categories';
    const football = item.type === 'football';
    const route = isEventsPage ? `/api/admin/page-events/${item.id}/visibility`
      : category ? '/api/categories/' + item.id
      : `/api/${football ? 'football' : 'events'}/${item.id}/${path}`;
    const update = isEventsPage ? setPageEvents : category ? setCategories : football ? setMatches : setEvents;
    const change = { [field]: !item[field] };
    try {
      await apiRequest(route, { method: 'PATCH', body: JSON.stringify(change) });
      update((current) => current.map((row) => row.id === item.id ? { ...row, ...change } : row));
    } catch (error) { notify(error.message, 'error'); }
  };

  const saveCategoryLayout = async (slug, draft) => {
    const { layout } = await apiRequest('/api/category-pages/' + encodeURIComponent(slug) + '/layout', {
      method: 'PUT', body: JSON.stringify(draft),
    });
    setCategoryPages((pages) => pages.map((page) => page.slug === slug ? { ...page, layout } : page));
  };
  const setCategoryDraft = (slug, draft) => setCategoryDrafts((drafts) => {
    const next = new Map(drafts);
    if (draft) next.set(slug, draft);
    else next.delete(slug);
    return next;
  });
  const uploadImage = async (file) => {
    if (!file?.size) throw new Error('La imagen está vacía. Selecciona otro archivo.');
    if (file.size > imageLimitMB * 1024 * 1024) throw new Error(imageSizeError(imageLimitMB));
    if (!imageExtensions.has(file.type)) throw new Error(imageFormatError);
    const body = new FormData();
    body.append('image', file, file.name);
    const image = await apiRequest('/api/images', { method: 'POST', body });
    setUploadedImages((current) => [image, ...current]);
    return image;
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
    try { await refresh(); } finally { setRefreshing(false); }
  };
  const renderNavItem = ({ id, label, icon: Icon }) => (
    <button key={id} type="button" className={`admin-nav-item ${section === id ? 'is-active' : ''}`}
      aria-label={label} title={label} aria-current={section === id ? 'page' : undefined} onClick={() => setSection(id)}>
      <Icon size={18} aria-hidden="true" /><span>{label}</span>
    </button>
  );

  return <div className={`admin-shell${collapsed ? ' is-collapsed' : ''}`}>
    <aside className={`admin-sidebar ${sidebarOpen ? 'admin-sidebar--open' : ''}`}>
      <div className="admin-sidebar__top">
        <Link to="/" onClick={() => setSidebarOpen(false)} aria-label="Merz Publicidad"><Brand /></Link>
        <button className="admin-mobile-menu admin-icon" ref={closeRef} aria-label="Cerrar menú" onClick={() => { setSidebarOpen(false); menuRef.current?.focus(); }}><X size={20} /></button>
      </div>
      <nav aria-label="Secciones del panel" id="admin-navigation">
        {navItems.map(renderNavItem)}
      </nav>
      <div className="admin-sidebar__tools">
        {canSearch && <button type="button" className="admin-icon" aria-label="Buscar en el panel"
          title="Buscar en el panel (Ctrl K)" onClick={openSearch}><Search size={18} /></button>}
        <button type="button" title="Actualizar datos" className="admin-icon admin-refresh" aria-label="Actualizar datos"
          onClick={refreshPanel} disabled={refreshing || loading}><RefreshCw size={17} /></button>
        <a className="admin-icon" title="Ver sitio" aria-label="Ver sitio" target="_blank" rel="noreferrer"
          href={publicSiteUrl + (selectedCategory
            ? (selectedCategory.slug === 'futbol' ? '/futbol' : '/categoria/' + encodeURIComponent(selectedCategory.slug))
            : isEventsPage ? '/eventos' : section === 'contactRequests' ? '/contacto' : '')}><ArrowUpRight size={19} /></a>
        <button type="button" className="admin-icon admin-collapse" onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? 'Expandir menú' : 'Contraer menú'} aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'} aria-expanded={!collapsed}><PanelLeft size={19} /></button>
      </div>
      <div className="admin-profile">
        <span className="admin-avatar">{user.name?.[0]?.toUpperCase() || 'A'}</span>
        <div><strong title={user.name}>{user.name || 'Administrador'}</strong><small>Administrador</small></div>
        {(!localPanelAccess || getPanelToken()) && <button className="admin-icon" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={signOut}><LogOut size={16} /></button>}
      </div>
    </aside>
    <main className="admin-main">
      <div className="admin-content">
        <button type="button" className="admin-icon admin-mobile-menu" ref={menuRef} onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Menú del panel" aria-expanded={sidebarOpen} aria-controls="admin-navigation"><Menu size={21} /></button>
        {notice && <div className={`admin-notice admin-notice--${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.kind === 'success' && <Check size={17} aria-hidden="true" />}<span>{notice.message}</span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setNotice(null)}><X size={15} /></button>
        </div>}
        {loadWarnings.length > 0 && <div className="admin-load-warning" role="status">
          <span>No se pudieron actualizar: {loadWarnings.join(', ')}.</span>
          <button type="button" className="admin-secondary" onClick={refresh}>Reintentar</button>
        </div>}
        {loading ? <section className="admin-panel">Cargando el panel…</section> : editor ? (
          !form ? <div className="admin-panel"><Empty>Este evento no está disponible.</Empty><button className="admin-secondary" onClick={() => setForm(null)}>Volver</button></div>
            : isHomeCollection ? <HomeCardEditor key={editor} event={form} images={uploadedImages} onClose={() => setForm(null)}
                onSave={saveCard} onUpload={uploadImage} />
            : editingMatch ? <MatchEditor key={editor} initial={form} onClose={() => setForm(null)} onSave={saveEvent} onUpload={uploadImage} images={uploadedImages} category={selectedCategory} />
            : <EventEditor key={section + editor} initial={form} pageEvent={isEventsPage} categories={categories} images={uploadedImages} onClose={() => setForm(null)}
                onSave={saveEvent} onUpload={uploadImage} section={activeNav} fromCategory={selectedCategory} />
        ) : <>
          {canSearch && query !== null && <div className="admin-search admin-global-search">
            <Search size={17} />
            <input ref={searchInput} autoFocus type="search" aria-label="Buscar en el panel" placeholder="Buscar en el panel"
              value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setQuery(null); }} />
            {!searchTerm && <button type="button" className="admin-icon" aria-label="Cerrar búsqueda" onClick={() => setQuery(null)}><X size={16} /></button>}
          </div>}
          {searchTerm && <SearchResults query={searchTerm} items={navItems}
            events={isHomeCollection ? sectionEvents.map((item) => homeEventCard(item)) : sectionEvents}
            categories={isEventsPage || isHomeCollection ? [] : categories}
            onNavigate={setSection} onEdit={setForm} onCategory={selectCategory} close={() => setQuery(null)} />}
          <div className="admin-section" hidden={Boolean(searchTerm)}>
            {section === 'contactRequests' ? <ContactRequestsPanel requests={contactRequests} />
              : isHomeCollection ? <HomeCardsPanel events={sectionEvents} onEdit={setForm} /> : section === 'categories'
              ? <CategoriesPanel key={selectedCategory?.slug} items={categories} pages={categoryPages} selected={selectedCategory}
                  onSelect={selectCategory} onToggle={togglePlacement}
                  drafts={categoryDrafts} onDraft={setCategoryDraft} onPublish={saveCategoryLayout}
                  events={events} matches={matches} images={uploadedImages} onUpload={uploadImage} onEdit={setForm} />
              : <PlacementPanel key={section} section={activeNav} events={sectionEvents} categories={isEventsPage ? [] : categories}
                  matches={matches} onToggle={togglePlacement} onEdit={setForm} />}
          </div>
        </>}
      </div>
    </main>
  </div>;
}

function EventEditor({ initial, categories, images, onClose, onSave, onUpload, section, pageEvent, fromCategory }) {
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
    <Heading title={event.id ? 'Editar evento' : 'Nuevo evento'}
      description={pageEvent ? 'Esta publicación es exclusiva de /eventos.' : event.id ? 'Los datos del evento se actualizan en todas las secciones donde aparece.'
        : fromCategory ? 'Al publicar se creará una tarjeta en ' + fromCategory.name + ', incluso si aún no tiene afiche.' : 'Se publicará en ' + section.label + '.'}>
      <button type="button" disabled={saving} className="admin-secondary" onClick={onClose}>Volver</button>
    </Heading>
    <div className="admin-editor-grid">
      <section className="admin-panel admin-fields">
        <h2>Información del evento</h2>
    <label>Nombre del evento<input required value={event.title} onChange={(e)=>change('title',e.target.value)}/></label>
    <div className="admin-form-row">
      {pageEvent ? <label>Categoría (opcional)
        <input maxLength={120} placeholder="Ej. Concierto" value={event.category ?? ''} onChange={(e) => change('category', e.target.value)} />
      </label> : <label>Categoría principal
        <select required disabled={Boolean(fromCategory?.id && !event.id)} value={event.categoryId || ''} onChange={(e) => changeCategory(e.target.value)}>
          <option value="" disabled>Selecciona una categoría</option>
          {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
      <label>Fecha<input type="date" required value={event.date} onChange={(e) => change('date', e.target.value)}/></label>
    </div>
    {!pageEvent && event.categoryId && <fieldset className="admin-event-categories">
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
      <p aria-live="polite">Categorías seleccionadas <strong>{listings.map((item) => item.name).join(', ')}</strong>.</p>
    </fieldset>}
    <div className="admin-form-row"><label>Hora<input type="time" value={event.time || ''} onChange={(e)=>change('time',e.target.value)}/></label>
    <label>Precio desde<input type="number" required min="0" step="0.01" readOnly={Boolean(event.ticketZones?.length)} value={startingPrice(event)} onChange={(e)=>change('price',e.target.value)}/></label></div>
    <label>Lugar y ciudad<input required placeholder="Ej. Arena Perú, Lima" value={event.location} onChange={(e)=>change('location',e.target.value)}/></label>
      </section>
      <section className="admin-panel admin-fields">
        <h2>Imágenes</h2>
        {['image', 'seatMap'].map((key) => {
          const title = key === 'image' ? 'Afiche del evento' : 'Croquis del escenario y zonas';
          const slider = key === 'image' && section.id === 'slider';
          return <div className="admin-media-input" key={key}>
            <div className="admin-media-row">
              {!slider && <Poster src={event[key]} alt={title} />}
              <div><h3>{title}</h3>
                {key === 'image' && <small className="admin-media-help">{slider
                  ? 'El afiche se ajusta al marco de 1700 × 492 px en computadora y de 9:4 en celular. Revisa ambas vistas antes de guardar.'
                  : 'Si no hay croquis, este afiche se muestra en la ficha de compra.'}</small>}
                {key === 'seatMap' && <small className="admin-media-help">Se muestra junto a las entradas y se puede ampliar.</small>}
                <label className="admin-upload"><Upload size={15} /> Subir imagen
                  <input type="file" aria-label={title} disabled={uploading || saving} accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => upload(e.target.files?.[0], key)} />
                </label>
              </div>
              {event[key] && <button type="button" className="admin-icon" aria-label={'Quitar ' + title} onClick={() => change(key, '')}><X size={17} /></button>}
            </div>
            <input type="text" value={event[key] || ''} aria-label={'Enlace de ' + title} onChange={(e) => change(key, e.target.value)} placeholder="Pega un enlace o una ruta de imagen" />
            <LocalUploadPicker images={images} selected={event[key]} onSelect={(url) => change(key, url)} label="Elegir de la biblioteca" />
            {slider && event.image && <div className="admin-slider-preview">
              <figure><figcaption>Computadora</figcaption><Poster slider src={event.image} alt="Afiche en computadora" /></figure>
              <figure className="admin-slider-preview__phone"><figcaption>Celular</figcaption><Poster slider src={event.image} alt="Afiche en celular" /></figure>
            </div>}
            {key === 'seatMap' && <StageMapPreset onSelect={(url) => change(key, url)} />}
          </div>;
        })}
        <TicketZonesEditor value={event.ticketZones} seatMap={event.seatMap} onChange={(zones) => change('ticketZones', zones)} disabled={saving || uploading} />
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

function VisibilityToggle({ item, active, label, onToggle, hiddenLabel = 'Oculto' }) {
  const [pending, setPending] = useState(false);
  const toggle = async () => {
    setPending(true);
    try { await onToggle(item); } finally { setPending(false); }
  };
  return <div className="admin-placement-status">
    <small aria-live="polite">{pending ? 'Guardando…' : active ? 'Visible' : hiddenLabel}</small>
    <button type="button" className={`admin-toggle ${active ? 'is-on' : ''}`} onClick={toggle} disabled={pending}
      aria-pressed={active} aria-label={label}><i /></button>
  </div>;
}

function CategoriesPanel({ items, pages, selected, onSelect, onToggle, drafts, onDraft, onPublish,
  events, matches, images, onUpload, onEdit }) {
  const layouts = new Map(pages.map((page) => [page.slug, page.layout]));
  if (selected) {
    const { slug, id } = selected;
    const available = slug === 'todas' ? events : events.filter((event) =>
      event.categoryId === id || event.extraCategoryIds?.includes(id));
    return <>
      <button className="admin-text-button category-manager__back" onClick={() => onSelect(null)}>
        <ArrowLeft size={17} /> Volver a categorías
      </button>
      <CategoryGridEditor category={selected} layout={layouts.get(slug)} draft={drafts.get(slug)}
        setDraft={(draft) => onDraft(slug, draft)} events={available} images={images}
        matches={slug === 'todas' || slug === 'futbol' ? matches : null}
        onSave={onPublish} onUpload={onUpload} onAddEvent={() => onEdit({})}
        onEditEvent={onEdit} onManageMatches={() => onEdit({ type: 'football' })} />
    </>;
  }

  return <>
    <Heading title="Categorías" />
    <div className="admin-category-list">
      {[allCategories, ...items].map((item) => {
        const count = layouts.get(item.slug)?.items.length;
        const Icon = item.id ? Tags : LayoutGrid;
        return <article className="admin-panel category-entry" key={item.slug}>
          <div className="category-entry__open">
            <Icon size={19} aria-hidden="true" />
            <div className="category-entry__detail">
              <strong>{item.name}</strong>
              {count !== undefined && <small>{count} {count === 1 ? 'tarjeta' : 'tarjetas'}</small>}
            </div>
          </div>
          {item.id && <VisibilityToggle item={item} active={item.isInNav} hiddenLabel="Oculta"
            label={`Mostrar ${item.name} en la barra de categorías`} onToggle={onToggle} />}
          <Link className="admin-text-button" to={`/?seccion=categories&categoria=${encodeURIComponent(item.slug)}`}
            aria-label={`Ver contenido de ${item.name} en otra pestaña`} target="_blank" rel="noopener noreferrer">
            Ver contenido <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </article>;
      })}
    </div>
  </>;
}


function PlacementPanel({ section, events, matches, categories, onToggle, onEdit }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const { field, label, description } = section;
  const collections = section.id === 'collections';
  const slider = section.id === 'slider';
  const groups = collections ? groupHomeCollections(events, matches) : [{ title: '', items: events }];
  const items = groups.flatMap((group) => group.items);
  const total = items.filter((item) => item[field]).length;
  const term = clean(search);
  const visible = groups.map((group) => ({
    ...group,
    items: group.items.filter((item) => (filter === 'all' || item[field] === (filter === 'active'))
      && matchesEvent(item, categories, term)),
  })).filter((group) => group.items.length);
  return <>
    <Heading title={label} description={description}>
      <div className="admin-placement-actions">
        {collections && <button className="admin-secondary" onClick={() => onEdit({ type: 'football' })}><Trophy size={16} /> Nuevo partido</button>}
        <button className="admin-primary" onClick={() => onEdit({})}><Plus size={16} /> {slider ? 'Nuevo afiche' : 'Nuevo evento'}</button>
      </div>
    </Heading>
    <div className="admin-placement-tools">
      <div className="admin-category-tabs">
        {[['all', 'Todos', items.length], ['active', 'Visibles', total], ['hidden', 'Ocultos', items.length - total]].map(([id, name, count]) =>
          <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}<span>{count}</span></button>)}
      </div>
      <SearchBox value={search} onChange={setSearch} placeholder="Buscar evento o categoría" />
    </div>
    {visible.map(({ title, items }) => <section key={title} className="admin-placement-group" aria-label={title || label}>
      {title && <h2>{title}</h2>}
      <div className="admin-slider-grid" data-placement={section.id}>
        {items.map((item) => <article key={cardKey(item)} className="admin-slider-card">
          {item.type === 'football'
            ? item.image ? <Poster src={item.image} name={`${item.homeTeam} vs ${item.awayTeam}`} alt={`${item.homeTeam} vs ${item.awayTeam}`} />
              : <div className="admin-match-poster"><Trophy size={24} /><strong>{item.homeTeam} vs {item.awayTeam}</strong></div>
            : <Poster src={item.image} name={item.title} />}
          <div>
            <small>{item.category && item.category + ' · '}{dateLabel(item.date)}</small>
            <h3>{item.title}</h3>
            <small>{item.location} · {price(item.price, item.currency)}</small>
            <footer>
              <button className="admin-text-button" aria-label={`Editar ${item.title}`} onClick={() => onEdit(item)}>
                <Pencil size={15} /> {slider ? 'Editar afiche' : 'Editar'}
              </button>
              <VisibilityToggle item={item} active={item[field]} label={`Mostrar ${item.title} en ${label}`} onToggle={onToggle} />
            </footer>
          </div>
        </article>)}
      </div>
    </section>)}
    {!visible.length && <Empty icon={Images}>No hay resultados en esta vista.</Empty>}
  </>;
}

function MatchEditor({ initial, onSave, onClose, category, images, onUpload }) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const upload = async (file, key = 'image') => {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const result = await onUpload(file);
      setDraft((current) => ({ ...current, [key]: result.url }));
    }
    catch (failure) { setError(failure.message); }
    finally { setUploading(false); }
  };
  const submit = async (event) => {
    event.preventDefault();
    if (saving || uploading) return;
    setSaving(true);
    try { await onSave(draft); }
    catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  };
  return <form onSubmit={submit}>
    <Heading title={initial.id ? 'Editar partido' : 'Nuevo partido'} description={category?.name || 'Colecciones · Fútbol y deportes'}>
      <button type="button" className="admin-secondary" onClick={onClose} disabled={saving}>Volver</button>
    </Heading>
    <div className="admin-panel admin-fields">
      <div className="admin-match-form">
        {[
          ['homeTeam', 'Equipo local'], ['awayTeam', 'Equipo visitante'], ['stadium', 'Estadio'], ['city', 'Ciudad'],
          ['date', 'Fecha', 'date'], ['time', 'Hora', 'time'], ['price', 'Precio desde (S/)', 'number'],
        ].map(([key, label, type = 'text']) => <label key={key}>{label}
          <input required={key !== 'time'} type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 0.01 : undefined}
            readOnly={key === 'price' && Boolean(draft.ticketZones?.length)}
            value={key === 'price' ? startingPrice(draft) : draft[key] ?? ''} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
        </label>)}
        <button className="admin-primary" disabled={saving || uploading}><Check size={16}/> {saving ? 'Guardando…' : initial.id ? 'Guardar cambios' : 'Publicar partido'}</button>
      </div>
      <div className="admin-media-input">
        <div className="admin-media-row">
          <Poster src={draft.image} alt="Afiche del partido" />
          <div><h3>Afiche del partido</h3><small className="admin-media-help">Si no hay croquis, este afiche se muestra en la ficha de compra.</small>
            <label className="admin-upload"><Upload size={15} />{uploading ? 'Subiendo…' : 'Subir imagen'}
              <input type="file" aria-label="Afiche del partido" disabled={uploading || saving} accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => { upload(e.target.files?.[0], 'image'); e.target.value = ''; }} />
            </label>
          </div>
          {draft.image && <button type="button" className="admin-icon" aria-label="Quitar afiche del partido" onClick={() => setDraft({ ...draft, image: '' })}><X size={17} /></button>}
        </div>
        <LocalUploadPicker images={images} selected={draft.image} onSelect={(url) => setDraft({ ...draft, image: url })} label="Elegir de la biblioteca" />
      </div>
      <div className="admin-media-input">
        <div className="admin-media-row">
          <Poster src={draft.seatMap} alt="Mapa del escenario y las zonas" />
          <div><h3>Mapa del escenario y las zonas</h3><small className="admin-media-help">Se muestra antes de elegir la entrada.</small>
            <label className="admin-upload"><Upload size={15} />{uploading ? 'Subiendo…' : 'Subir mapa'}
              <input type="file" aria-label="Mapa del escenario y las zonas" disabled={uploading || saving} accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => { upload(e.target.files?.[0], 'seatMap'); e.target.value = ''; }} />
            </label>
          </div>
          {draft.seatMap && <button type="button" className="admin-icon" aria-label="Quitar mapa del partido" onClick={() => setDraft({ ...draft, seatMap: '' })}><X size={17} /></button>}
        </div>
        <LocalUploadPicker images={images} selected={draft.seatMap} onSelect={(url) => setDraft({ ...draft, seatMap: url })} label="Elegir mapa de la biblioteca" />
        <StageMapPreset onSelect={(url) => setDraft({ ...draft, seatMap: url })} />
      </div>
      <TicketZonesEditor value={draft.ticketZones} seatMap={draft.seatMap} onChange={(zones) => setDraft({ ...draft, ticketZones: zones })} disabled={saving || uploading} />
      {error && <p role="alert" className="admin-login-error">{error}</p>}
    </div>
  </form>;
}
