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
    documentLayout: true,
    intro: 'Merz Publicidad recoge en este documento su Política de Cookies y Almacenamiento Local. El sitio utiliza tecnologías esenciales del navegador para garantizar el funcionamiento correcto de las distintas secciones de la plataforma, recordar tu sesión y conservar tu carrito de entradas.',
    sections: [
      [
        '¿Qué son las cookies?',
        [
          'Las cookies son pequeños archivos de texto ubicados en el directorio del navegador de tu computadora o dispositivo móvil. Cuando visitas un sitio web, se envía información al navegador que permite recordar ciertos datos técnicos durante tu navegación.',
          'Además de cookies técnicas, Merz Publicidad utiliza almacenamiento local (localStorage) y almacenamiento de sesión (sessionStorage) del navegador para que la plataforma funcione de forma rápida y segura.',
        ],
      ],
      [
        '¿Para qué sirven en nuestra plataforma?',
        [
          'Nos permiten conservar el estado técnico de tu navegación mientras exploras eventos, inicias sesión o agregas entradas a tu carrito:',
          '• Autenticación y sesión de cuenta: recordar que iniciaste sesión para acceder a tus compras o al envío de propuestas.',
          '• Carrito de compras: mantener las entradas seleccionadas aunque recargues la página.',
          '• Flujo de regreso y borradores: recordar la página desde la que iniciaste sesión y conservar temporalmente los datos mientras creas o editas una propuesta de evento.',
          '• Preferencias de usuario: guardar eventos marcados como favoritos en tu navegador.',
        ],
      ],
      [
        '¿Cuáles son los tipos de almacenamiento y cookies?',
        [
          'Almacenamiento esencial de sesión: datos necesarios para funciones básicas como mantener tu sesión activa y navegar entre las secciones protegidas del sitio.',
          'Almacenamiento persistente local: datos que permanecen en tu navegador entre visitas (como tu carrito o eventos favoritos) hasta que decidas cerrarlos o borrarlos.',
          'Almacenamiento temporal de navegación: información guardada únicamente durante la pestaña o flujo actual, como la ruta de retorno tras iniciar sesión.',
        ],
      ],
      [
        'Control y eliminación desde tu navegador',
        [
          'Puedes configurar tu navegador para bloquear o eliminar las cookies y los datos de almacenamiento local en cualquier momento desde la sección de privacidad o historial.',
          'Ten en cuenta que, si eliminas estos datos, es posible que debas volver a iniciar sesión y que el contenido guardado en tu carrito o tus favoritos locales se restablezca.',
        ],
      ],
    ], action: ['/ayuda', 'Ir al centro de ayuda'],
  },
  '/privacidad': {
    icon: ShieldCheck, eyebrow: 'TUS DATOS', title: 'Política de privacidad',
    documentLayout: true,
    intro: 'En Merz Publicidad usamos únicamente la información necesaria para operar las funciones de la plataforma, gestionar tus pedidos y revisar las propuestas de eventos que envías.',
    sections: [
      [
        'Datos de cuenta',
        [
          'Al registrarte en la plataforma se solicitan tu nombre, correo electrónico y una contraseña. La contraseña se almacena protegida mediante un algoritmo de cifrado (hash) y nunca en texto plano.',
        ],
      ],
      [
        'Pedidos y publicaciones',
        [
          'Cuando registras un pedido o envías una propuesta de evento, se guardan los datos relacionados (título, fecha, lugar, precios e información de contacto) para procesar y revisar esas solicitudes.',
        ],
      ],
      [
        'Imágenes y afiches',
        [
          'Las imágenes y mapas de zonas que adjuntas al publicar un evento se almacenan en nuestros servidores para mostrarse en el catálogo público una vez aprobada la publicación.',
        ],
      ],
      [
        'Datos en tu navegador',
        [
          'Tu sesión iniciada, eventos favoritos y carrito de entradas pueden permanecer guardados localmente en tu navegador. Consulta la Política de cookies para más detalles sobre cómo gestionarlos.',
        ],
      ],
    ], action: ['/ayuda', 'Consultar ayuda'],
  },
  '/terminos': {
    icon: FileText, eyebrow: 'CONDICIONES DE USO', title: 'Términos y condiciones',
    documentLayout: true,
    intro: 'Al usar Merz Publicidad, aceptas estas condiciones básicas para navegar por el catálogo, publicar propuestas de eventos y gestionar pedidos.',
    sections: [
      [
        'Información de eventos',
        [
          'Los organizadores envían los datos, precios y afiches de sus eventos. Las propuestas pueden requerir revisión del equipo antes de quedar visibles en el catálogo público.',
        ],
      ],
      [
        'Pedidos y entradas',
        [
          'Al confirmar un pedido se registra una solicitud pendiente. La plataforma todavía no procesa pagos en línea; no se confirma un cobro ni una entrada pagada automáticamente desde este sitio.',
        ],
      ],
      [
        'Uso de la cuenta',
        [
          'Mantén tus credenciales de acceso privadas y proporciona información veraz y actualizada al registrarte o al enviar una propuesta de evento.',
        ],
      ],
      [
        'Disponibilidad y cambios',
        [
          'Los horarios, ubicaciones, precios y disponibilidad de los eventos pueden cambiar. Revisa siempre la ficha del evento antes de continuar con tu solicitud.',
        ],
      ],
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

  if (page.documentLayout) {
    return (
      <main className="footer-info footer-info--document">
        <section className="footer-info__content footer-info__content--document" aria-labelledby="legal-page-title">
          <div className="footer-info__document-body">
            <h1 id="legal-page-title">{page.title}</h1>
            <p className="footer-info__document-intro">{page.intro}</p>
            {page.sections.map(([title, paragraphs]) => (
              <div className="footer-info__document-block" key={title}>
                <h2>{title}</h2>
                {(Array.isArray(paragraphs) ? paragraphs : [paragraphs]).map((text, index) => (
                  <p key={index}>{text}</p>
                ))}
              </div>
            ))}
          </div>
          <div className="footer-info__actions">
            <Link className="footer-info__button" to={page.action[0]}>{page.action[1]}<ArrowRight size={16} /></Link>
          </div>
        </section>
      </main>
    );
  }

  return <main className="footer-info"><header className="footer-info__hero"><span><Icon size={16} /> {page.eyebrow}</span><h1>{page.title}</h1><p>{page.intro}</p></header><section className="footer-info__content"><div className="footer-info__sections">{page.sections.map(([title, text]) => <article className="footer-info__section" key={title}><h2>{title}</h2><p>{text}</p></article>)}</div><div className="footer-info__actions"><Link className="footer-info__button" to={page.action[0]}>{page.action[1]}<ArrowRight size={16} /></Link>{page.secondaryAction && <Link className="footer-info__button footer-info__button--secondary" to={page.secondaryAction[0]}>{page.secondaryAction[1]}<ArrowRight size={16} /></Link>}</div></section></main>;
}
