const shortDate = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const shortTime = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

export function formatEventSchedule(date, time) {
  if (!date) return 'Fecha por confirmar';
  const start = new Date(`${String(date).slice(0, 10)}T${time || '12:00'}`);
  if (Number.isNaN(start.getTime())) return 'Fecha por confirmar';
  return time ? `${shortDate.format(start)} - ${shortTime.format(start)}` : shortDate.format(start);
}
