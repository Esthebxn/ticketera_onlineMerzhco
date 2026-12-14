import { pool } from './db.js';

const events = [
  ['Concierto de Los Auténticos Decadentes', 'https://picsum.photos/seed/merz-concierto/1000/650', '2026-12-12', '20:00', 'conciertos', 'Estadio Nacional, Lima', 89.90, true],
  ['Festival de Cumbia Tropical', 'https://picsum.photos/seed/merz-cumbia/1000/650', '2026-12-19', '18:00', 'cumbia', 'Arena Perú, Lima', 45.00, true],
  ['Noche de Salsa con Grupo 5', 'https://picsum.photos/seed/merz-salsa/1000/650', '2026-12-22', '21:00', 'salsa', 'Centro de Convenciones, Arequipa', 65.00, true],
  ['Teatro: El Fantasma de la Ópera', 'https://picsum.photos/seed/merz-teatro/1000/650', '2027-01-10', '19:30', 'teatro', 'Teatro Municipal, Lima', 120.00, true],
  ['Rock en Vivo: Tributo a Soda Stereo', 'https://picsum.photos/seed/merz-rock/1000/650', '2027-01-15', '20:00', 'rock', 'CC Barranco, Lima', 55.00, true],
  ['Festival Folklórico Nacional', 'https://picsum.photos/seed/merz-folk/1000/650', '2027-01-20', '16:00', 'folklore', 'Plaza de Armas, Cusco', 35.00, true],
  ['Tour Aventura: Valle Sagrado', 'https://picsum.photos/seed/merz-tour/1000/650', '2027-02-05', '06:00', 'turismo', 'Cusco', 150.00, false],
  ['Maratón Lima 42K', 'https://picsum.photos/seed/merz-maraton/1000/650', '2027-02-14', '06:00', 'deportes', 'Parque Kennedy, Lima', 80.00, false],
  ['Festival Gastronómico de Lima', 'https://picsum.photos/seed/merz-food/1000/650', '2027-02-20', '11:00', 'entretenimiento', 'Costa Verde, Lima', 30.00, false],
];
const football = [
  ['Universitario', 'Alianza Lima', '2026-12-17', '15:00', 'Estadio Monumental', 'Lima', 40.00],
  ['Sporting Cristal', 'Melgar', '2026-12-19', '17:30', 'Estadio Alberto Gallardo', 'Lima', 35.00],
  ['Cienciano', 'Cusco FC', '2026-12-22', '15:30', 'Estadio Garcilaso', 'Cusco', 25.00],
];

try {
  const [[eventCount]] = await pool.query('SELECT COUNT(*) AS count FROM events WHERE is_page_event=FALSE AND is_home_only=FALSE');
  if (!Number(eventCount.count)) {
    for (const [title,image,date,time,slug,location,price,isFeatured] of events) {
      const [[category]] = await pool.execute('SELECT id FROM categories WHERE slug=?', [slug]);
      await pool.execute('INSERT INTO events (title,image_url,event_date,event_time,category_id,location,price,currency,is_featured,is_on_home,is_in_collections) VALUES (?,?,?,?,?,?,?,?,?,TRUE,TRUE)', [title,image,date,time,category?.id || null,location,price,'PEN',isFeatured]);
    }
  }
  const [[matchCount]] = await pool.query('SELECT COUNT(*) AS count FROM football_matches');
  if (!Number(matchCount.count)) for (const match of football) await pool.execute('INSERT INTO football_matches (home_team,away_team,match_date,match_time,stadium,city,price,currency) VALUES (?,?,?,?,?,?,?,?)', [...match,'PEN']);
  console.log('Datos de demostración listos.');
} catch (error) {
  console.error(`No se pudo cargar la demostración: ${error.message}`);
  process.exitCode = 1;
} finally { await pool.end(); }
