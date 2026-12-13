import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, BookOpen, Building2, Cookie, FileText, Mail, ShieldCheck } from 'lucide-react';
import './FooterInfoPage.css';

const pages = {
  '/sobre-nosotros': {
    icon: Building2, eyebrow: 'QUIÉNES SOMOS', title: 'Sobre Merz Publicidad',
    intro: 'Merz Publicidad reúne eventos para que encuentres fácilmente tu próximo plan y conozcas nuevas experiencias.',
    sections: [
      ['Descubre', 'Explora eventos, conciertos y partidos publicados en la plataforma.'],
      ['Organiza', 'Si organizas un evento, puedes enviar sus datos y afiche para que el equipo los revise.'],
      ['Compra', 'Agrega eventos al carrito y consulta el estado de tu pedido desde tu cuenta. Los pedidos actuales quedan pendientes mientras se integra el pago en línea.'],
    ], action: ['/eventos', 'Explorar eventos'],
  },
  '/cookies': {
    icon: Cookie, eyebrow: 'INFORMACIÓN DE NAVEGACIÓN', title: 'Política de cookies',
    intro: 'Merz Publicidad no usa cookies propias para guardar tu sesión. El sitio utiliza almacenamiento del navegador para que algunas funciones trabajen correctamente.',
    sections: [
      ['Almacenamiento local', 'Se guarda la sesión de tu cuenta y el contenido del carrito en el almacenamiento local del navegador.'],
      ['Almacenamiento de sesión', 'Se usa temporalmente para recordar a qué página volver después de iniciar sesión y para conservar un borrador de publicación durante el proceso.'],
      ['Control', 'Puedes borrar estos datos desde la configuración de tu navegador. Si los eliminas, quizá tengas que iniciar sesión otra vez y el carrito guardado se vaciará.'],
    ], action: ['/ayuda', 'Ir al centro de ayuda'],
  },
  '/privacidad': {
    icon: ShieldCheck, eyebrow: 'TUS DATOS', title: 'Política de privacidad',
    intro: 'Usamos la información necesaria para operar las funciones de Merz Publicidad y gestionar las solicitudes que envías.',
    sections: [
      ['Datos de cuenta', 'Al registrarte se solicitan nombre, correo y contraseña. La contraseña se almacena protegida mediante un hash.'],
      ['Pedidos y publicaciones', 'Al enviar pedidos o propuestas de eventos, se guardan los datos relacionados para procesar y revisar esas solicitudes.'],
      ['Imágenes', 'Las imágenes que adjuntas a una propuesta se almacenan para que el equipo pueda revisarla.'],
      ['Tu navegador', 'La sesión y el carrito pueden permanecer guardados localmente en tu navegador. Consulta la Política de cookies para más información.'],
    ], action: ['/ayuda', 'Consultar ayuda'],
  },
  '/terminos': {
    icon: FileText, eyebrow: 'CONDICIONES DE USO', title: 'Términos y condiciones',
    intro: 'Al usar Merz Publicidad, aceptas estas condiciones básicas para navegar, publicar propuestas y gestionar pedidos.',
    sections: [
      ['Información de eventos', 'Los organizadores envían la información de sus eventos. Las propuestas pueden requerir revisión antes de publicarse.'],
      ['Pedidos', 'Al confirmar un pedido se registra una solicitud pendiente. La plataforma todavía no procesa pagos en línea; no se confirma un cobro ni una entrada pagada desde este sitio.'],
      ['Uso de la cuenta', 'Mantén tus datos de acceso privados y proporciona información correcta al registrarte o enviar una propuesta.'],
      ['Disponibilidad', 'Los eventos y sus datos pueden cambiar. Revisa la información disponible en la página del evento antes de continuar.'],
    ], action: ['/eventos', 'Ver eventos'],
  },
  '/libro-de-reclamaciones': {
    icon: BookOpen, eyebrow: 'AYUDA', title: 'Libro de Reclamaciones',
    intro: 'El registro de reclamaciones en línea aún no está disponible.',
    sections: [
      ['Datos de tu compra', 'Ten a mano el nombre del evento, la fecha de compra y el número de pedido, si lo tienes.'],
      ['Detalle de la solicitud', 'Anota qué ocurrió y qué solución solicitas. Conserva los comprobantes relacionados con tu pedido.'],
    ], action: ['/contacto', 'Consultar opciones de contacto'], secondaryAction: ['/ayuda', 'Centro de ayuda'],
  },
  '/contacto': {
    icon: Mail, eyebrow: 'ESTAMOS PARA AYUDARTE', title: 'Contacto',
    intro: 'Cuéntanos qué necesitas y elige el canal más útil para resolverlo.',
    sections: [
      ['Preguntas sobre tu cuenta o pedidos', 'Visita el centro de ayuda para consultar respuestas sobre compras, acceso y pedidos.'],
      ['¿Quieres publicar un evento?', 'Envía los datos y el afiche de tu evento desde el formulario de publicación.'],
    ], action: ['/ayuda', 'Abrir centro de ayuda'], secondaryAction: ['/crear-evento', 'Publicar un evento'],
  },
};

const articles = [
  { title: 'Cómo encontrar tu próximo evento', text: 'Explora el catálogo y filtra las opciones para descubrir planes que te interesen.', to: '/eventos', link: 'Explorar eventos' },
  { title: 'Qué necesitas para publicar un evento', text: 'Prepara los datos del evento y su afiche antes de enviar la propuesta para revisión.', to: '/crear-evento', link: 'Publicar evento' },
  { title: 'Cómo funciona el carrito', text: 'Revisa lo que agregaste y consulta cómo se registran los pedidos en la plataforma.', to: '/ayuda', link: 'Leer preguntas frecuentes' },
];

export default function FooterInfoPage() {
  const { pathname } = useLocation();
  if (pathname === '/blog') return <main className="footer-info"><header className="footer-info__hero"><span><BookOpen size={16} /> IDEAS Y GUÍAS</span><h1>Blog Merz Publicidad</h1><p>Consejos prácticos para descubrir eventos y compartir tus experiencias.</p></header><section className="footer-info__articles">{articles.map((article) => <article className="footer-info__article" key={article.title}><h2>{article.title}</h2><p>{article.text}</p><Link to={article.to}>{article.link}<ArrowRight size={16} /></Link></article>)}</section></main>;

  const page = pages[pathname] || pages['/sobre-nosotros'];
  const Icon = page.icon;
  return <main className="footer-info"><header className="footer-info__hero"><span><Icon size={16} /> {page.eyebrow}</span><h1>{page.title}</h1><p>{page.intro}</p></header><section className="footer-info__content"><div className="footer-info__sections">{page.sections.map(([title, text]) => <article className="footer-info__section" key={title}><h2>{title}</h2><p>{text}</p></article>)}</div><div className="footer-info__actions"><Link className="footer-info__button" to={page.action[0]}>{page.action[1]}<ArrowRight size={16} /></Link>{page.secondaryAction && <Link className="footer-info__button footer-info__button--secondary" to={page.secondaryAction[0]}>{page.secondaryAction[1]}<ArrowRight size={16} /></Link>}</div></section></main>;
}
