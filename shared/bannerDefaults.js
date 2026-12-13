const art = (name, label, href = '/eventos') => ({
  desktop: `/banners/${name}.jpg`,
  mobile: `/banners/${name}-movil.jpg`,
  label,
  href,
});

const newYear = art('ano-nuevo-2027', 'Ver eventos de Año Nuevo');
const summer = art('verano', 'Ver eventos de verano');
export const giveawayPath = '/sorteos/iphone-18-pro';
const prize = 'Ver el sorteo del iPhone 18 Pro del 23 de diciembre. S/ 3.00 por participación.';

export const bannerDefaults = {
  top: { enabled: true, seconds: 5, slides: [newYear, summer] },
  middle: { enabled: true, seconds: 5, slides: [summer, newYear] },
  giveaway: { enabled: true, seconds: 5, slides: [
    art('sorteo-iphone', prize, giveawayPath),
    art('sorteo-iphone-dorado', prize, giveawayPath),
  ] },
};
