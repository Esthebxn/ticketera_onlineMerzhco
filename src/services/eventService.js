export const normalizeSearch = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim();

export function eventCity(event) {
  return event.city?.trim() || event.location?.split(',').at(-1).trim() || '';
}

export { asFootballEvent } from '../../shared/categoryLayout.js';

const seedFeaturedEvents = [
  {
    id: 1,
    title: "Concierto de Los Auténticos Decadentes",
    image: "https://picsum.photos/seed/event1/600/400",
    date: "2024-12-15",
    time: "20:00",
    category: "Conciertos",
    location: "Estadio Nacional, Lima",
    price: 89.90,
    currency: "S/"
  },
  {
    id: 2,
    title: "Festival de Cumbia Tropical 2024",
    image: "https://picsum.photos/seed/event2/600/400",
    date: "2024-12-20",
    time: "18:00",
    category: "Cumbia",
    location: "Arena Perú, Lima",
    price: 45.00,
    currency: "S/"
  },
  {
    id: 3,
    title: "Noche de Salsa con Grupo 5",
    image: "https://picsum.photos/seed/event3/600/400",
    date: "2024-12-22",
    time: "21:00",
    category: "Salsa",
    location: "Centro de Convenciones, Arequipa",
    price: 65.00,
    currency: "S/"
  },
  {
    id: 4,
    title: "Teatro: El Fantasma de la Ópera",
    image: "https://picsum.photos/seed/event4/600/400",
    date: "2025-01-10",
    time: "19:30",
    category: "Teatro",
    location: "Teatro Municipal, Lima",
    price: 120.00,
    currency: "S/"
  },
  {
    id: 5,
    title: "Rock en Vivo - Tributo a Soda Stereo",
    image: "https://picsum.photos/seed/event5/600/400",
    date: "2025-01-15",
    time: "20:00",
    category: "Rock",
    location: "CC Barranco, Lima",
    price: 55.00,
    currency: "S/"
  },
  {
    id: 6,
    title: "Festival Folklórico Nacional",
    image: "https://picsum.photos/seed/event6/600/400",
    date: "2025-01-20",
    time: "16:00",
    category: "Folklore",
    location: "Plaza de Armas, Cusco",
    price: 35.00,
    currency: "S/"
  }
];

const seedFootballEvents = [
  {
    id: 101,
    homeTeam: "Universitario",
    awayTeam: "Alianza Lima",
    date: "2024-12-18",
    time: "15:00",
    stadium: "Estadio Monumental",
    city: "Lima",
    price: 40.00,
    currency: "S/"
  },
  {
    id: 102,
    homeTeam: "Sporting Cristal",
    awayTeam: "Melgar",
    date: "2024-12-20",
    time: "17:30",
    stadium: "Estadio Alberto Gallardo",
    city: "Lima",
    price: 35.00,
    currency: "S/"
  },
  {
    id: 103,
    homeTeam: "Cienciano",
    awayTeam: "FBC Cusco",
    date: "2024-12-22",
    time: "15:30",
    stadium: "Estadio Garcilaso",
    city: "Cusco",
    price: 25.00,
    currency: "S/"
  },
  {
    id: 104,
    homeTeam: "Sport Huancayo",
    awayTeam: "ADT",
    date: "2024-12-25",
    time: "13:00",
    stadium: "Estadio Huancayo",
    city: "Huancayo",
    price: 20.00,
    currency: "S/"
  }
];

const seedOtherEvents = [
  {
    id: 201,
    title: "Sorteo Navideño 2024",
    image: "https://picsum.photos/seed/event7/600/400",
    date: "2024-12-24",
    time: "12:00",
    category: "Sorteos",
    location: "Online",
    price: 10.00,
    currency: "S/"
  },
  {
    id: 202,
    title: "Tour Aventura - Valle Sagrado",
    image: "https://picsum.photos/seed/event8/600/400",
    date: "2025-01-05",
    time: "06:00",
    category: "Turismo",
    location: "Cusco",
    price: 150.00,
    currency: "S/"
  },
  {
    id: 203,
    title: "Stand Up Comedy con Carlos Vílchez",
    image: "https://picsum.photos/seed/event9/600/400",
    date: "2025-01-12",
    time: "20:00",
    category: "Entretenimiento",
    location: "Teatro Pirandello, Lima",
    price: 75.00,
    currency: "S/"
  },
  {
    id: 204,
    title: "Fiesta de Año Nuevo - Countdown 2025",
    image: "https://picsum.photos/seed/event10/600/400",
    date: "2024-12-31",
    time: "22:00",
    category: "Entretenimiento",
    location: "Costa Verde, Miraflores",
    price: 200.00,
    currency: "S/"
  },
  {
    id: 205,
    title: "Maratón Lima 42K",
    image: "https://picsum.photos/seed/event11/600/400",
    date: "2025-02-01",
    time: "06:00",
    category: "Deportes",
    location: "Parque Kennedy, Miraflores",
    price: 80.00,
    currency: "S/"
  },
  {
    id: 206,
    title: "Festival Gastronómico Mistura",
    image: "https://picsum.photos/seed/event12/600/400",
    date: "2025-02-15",
    time: "11:00",
    category: "Entretenimiento",
    location: "Explanada Costa Verde, Lima",
    price: 30.00,
    currency: "S/"
  }
];

const adminData = (() => {
  try { return JSON.parse(localStorage.getItem('merz-admin-data') || '{}'); }
  catch { return {}; }
})();
export const featuredEvents = adminData.events ? adminData.events.filter((event) => event.isFeatured !== false) : seedFeaturedEvents;
export const otherEvents = adminData.events ? adminData.events.filter((event) => event.isFeatured === false) : seedOtherEvents;
export const footballEvents = adminData.footballEvents || seedFootballEvents;
const defaultContent = {
  heroTitle: 'Encuentra un evento en tu ciudad',
  heroSubtitle: 'Descubre eventos, conciertos y espectáculos cerca de ti',
  footerDescription: "Habla, vao'?",
  footerCopyright: `© ${new Date().getFullYear()}\nTodos los derechos reservados`,
};

export const siteContent = { ...defaultContent, ...adminData.content };
// Browsers with the original local demo can still have the old footer saved.
if (siteContent.footerDescription === 'Descubre, crea y comparte experiencias inolvidables.') {
  siteContent.footerDescription = defaultContent.footerDescription;
}
if (siteContent.footerCopyright === '© 2026 Merz Publicidad. Todos los derechos reservados.') {
  siteContent.footerCopyright = defaultContent.footerCopyright;
}

// Helper function to format date
export const formatDate = (dateString) => {
  if (!dateString) return 'Fecha por confirmar';
  const date = new Date(`${String(dateString).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return 'Fecha por confirmar';
  const options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' };
  return date.toLocaleDateString('es-PE', options);
};

export { formatEventSchedule } from '../../shared/eventSchedule.js';

export function eventDetailsPath(event, linkToTickets = false) {
  if (event.type === 'football') return `/partido/${event.id}`;
  const featured = linkToTickets && (event.isFeatured ?? true);
  return `/${featured ? 'evento-destacado' : 'evento'}/${event.id}`;
}

const musicCategories = new Set(['conciertos', 'cumbia', 'salsa', 'rock', 'folklore']);

export function buildTicketListings(event, catalog) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
  const others = (catalog?.events ?? []).filter((item) => item.id !== event.id && item.date >= today);
  const title = normalizeSearch(event.title);
  const dates = [event, ...others.filter((item) => normalizeSearch(item.title) === title)];
  // The catalog is chronological. Keep other shows out of the date count.
  const priority = (item) => {
    if (event.category && item.category === event.category) return 0;
    if (musicCategories.has(event.categorySlug) && musicCategories.has(item.categorySlug)) return 1;
    return 2;
  };
  const suggestions = dates.length === 1
    ? others.sort((a, b) => priority(a) - priority(b)).slice(0, 2)
    : [];
  return { dates, suggestions };
}

// Helper function to format price
export const formatPrice = (price, currency = 'S/') => {
  const displayCurrency = !currency || currency === 'PEN' ? 'S/' : currency;
  return `${displayCurrency} ${Number(price).toFixed(2)}`;
};

// Get all categories
const seedCategories = [
  'Todos', 'Fútbol', 'Folklore', 'Cumbia', 'Salsa',
  'Teatro', 'Deportes', 'Rock', 'Conciertos',
  'Turismo', 'Sorteos', 'Entretenimiento'
];
export const categories = adminData.categories || seedCategories;
