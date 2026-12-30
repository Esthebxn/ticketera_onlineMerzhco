import { Heart, History, IdCard, Settings, Ticket } from 'lucide-react';

export const accountSections = [
  { path: '/cuenta', label: 'Mis entradas', icon: Ticket },
  { path: '/favoritos', label: 'Favoritos', icon: Heart },
  { path: '/historial-compras', label: 'Historial de compras', icon: History },
  { path: '/abonados', label: 'Mis abonados', icon: IdCard },
  { path: '/ajustes-cuenta', label: 'Ajustes de cuenta', icon: Settings },
];
