const events = ['/eventos', 'Ver eventos'];
const cart = ['/carrito', 'Ir al carrito'];
const contact = ['/contacto', 'Contáctanos'];
const publish = ['/crear-evento', 'Publica tu evento'];
const details = ['/crear-evento/detalles', 'Completar la publicación'];

function topic(id, title, action, entries) {
  return {
    id,
    title,
    articles: entries.map(([slug, question, summary, answer, link = action]) => ({
      slug, question, summary, answer, link, topicId: id, topic: title,
    })),
  };
}

export const buyers = [
  topic('comprar', '¿Cómo comprar mis entradas?', events, [
    ['comprar-entradas', '¿Cómo compro mis entradas?', 'Elige un evento y registra tu pedido en Merz Publicidad.', [
      'Abre Eventos y selecciona el afiche de la función que te interesa.',
      'Comprueba la fecha, el lugar y el precio. Pulsa «Añadir al carrito».',
      'En el carrito, ajusta la cantidad con los botones + y − y revisa el total.',
      'Inicia sesión y pulsa «Continuar con el pedido». Guarda el número ME que aparece al finalizar.',
      'El pedido queda pendiente de pago. El registro por sí solo no sirve como entrada.',
    ]],
    ['entrega', '¿Cómo me entregan mis entradas?', 'La entrega depende de la confirmación de tu pedido.', 'Conserva el número ME y revisa el correo de tu cuenta. Si necesitas confirmar cómo recibirás tus entradas, indica ese número y el evento al equipo de atención.', contact],
    ['donde-comprar', '¿Dónde compro mis entradas?', 'Explora el catálogo desde la portada o la sección Eventos.', 'Pulsa «Ver más» al final de Eventos para abrir el catálogo. Elige un afiche y consulta la información de la función antes de agregarla al carrito.'],
    ['venta-presencial', '¿Merz Publicidad tiene puntos de venta presencial?', 'Consulta las opciones de venta para cada evento.', 'Si el organizador ofrece venta presencial, pídele la dirección y los horarios del punto autorizado antes de desplazarte.', contact],
    ['imprimir', '¿Tengo que imprimir mis entradas?', 'El formato de ingreso depende del organizador.', 'Revisa las indicaciones de tu entrada. Si se acepta el formato digital, guarda una copia en el teléfono para poder mostrarla sin conexión.'],
    ['no-llegan', '¿Por qué no me llegan mis boletos?', 'Comprueba el estado de tu pedido y el correo de tu cuenta.', 'Busca el nombre del evento en la bandeja de entrada, promociones y correo no deseado. Si solo tienes un número ME, verifica si el pago sigue pendiente antes de repetir el pedido.', contact],
    ['menores', '¿Puede comprar entradas un menor de edad?', 'Consulta las condiciones de edad de la función.', 'Comprueba las restricciones con el organizador antes de comprar. Pregunta si se requiere acompañante adulto o autorización para el ingreso.'],
    ['ninos', '¿Desde qué edad pagan entrada los niños?', 'Cada evento establece sus requisitos de ingreso.', 'Indica la edad del menor y la función que te interesa al consultar con la organización. Confirma si necesita una entrada propia.'],
    ['compartir', '¿Puedo compartir mis boletos con otra persona?', 'Confirma si tu entrada permite cambios de titular.', 'Revisa si la entrada está a nombre de una persona y consulta el procedimiento de transferencia. Evita publicar el código de acceso o enviarlo a varias personas.', contact],
    ['reserva', '¿Puedo reservar mis entradas?', 'El carrito te permite guardar tu selección en este navegador.', 'Guardar un evento en el carrito no bloquea el aforo. Para registrar tu solicitud, revisa la cantidad e inicia sesión antes de continuar con el pedido.', cart],
  ]),
  topic('durante-el-evento', 'Durante el evento', events, [
    ['ingreso', '¿Qué debo llevar al evento?', 'Ten lista tu entrada y revisa las condiciones de acceso.', 'Comprueba la fecha y la zona de tu boleto. Lleva tu documento de identidad si el organizador lo solicita.'],
    ['hora', '¿A qué hora abren las puertas?', 'La hora de inicio y la de apertura pueden ser distintas.', 'Revisa el afiche y la ficha del evento. Si solo figura la hora de la función, consulta al organizador con anticipación.'],
    ['ubicacion', '¿Cómo encuentro la dirección del evento?', 'El lugar figura en la ficha junto a la fecha.', 'Busca el evento por nombre en Inicio, abre su ficha y revisa la sede. Confirma el distrito cuando haya varias funciones en distintas ciudades.'],
    ['lectura-qr', '¿Qué hago si mi entrada no se puede leer?', 'Muestra el boleto original en el punto de acceso.', 'Sube el brillo de la pantalla y muestra el código completo. Si el problema continúa, solicita ayuda al personal de ingreso con tu número de pedido.'],
  ]),
  topic('devoluciones', 'Devoluciones', contact, [
    ['devolucion', '¿Cómo solicito la devolución de mi compra?', 'Reúne tu número de pedido y los datos del evento.', 'Indica el motivo de tu solicitud, la fecha, el evento y el número ME. El equipo podrá revisar el caso y orientarte sobre el proceso que corresponda.'],
  ]),
  topic('metodos-de-pago', 'Métodos de pago', cart, [
    ['pagar', '¿Qué métodos de pago están disponibles?', 'La web registra pedidos pendientes de pago.', 'Actualmente no se procesa el cobro en línea. Consulta con el equipo los canales habilitados para el evento antes de realizar un pago.', contact],
    ['pendiente', '¿Qué significa «pendiente de pago»?', 'Tu solicitud se registró y el pago aún no está confirmado.', 'Guarda la referencia ME. Si ya realizaste un pago, solicita la verificación con el comprobante antes de intentar pagar otra vez.', contact],
    ['total', '¿Dónde puedo revisar el total?', 'Consulta el resumen del carrito antes de continuar.', 'Revisa el precio por entrada, la cantidad y el importe de cada evento. Al aumentar o reducir la cantidad, el total se actualiza.'],
    ['monedas', '¿Puedo combinar soles y dólares en un pedido?', 'Cada pedido debe tener una sola moneda.', 'Retira los artículos de una moneda y confirma los demás. Después registra un pedido separado para los artículos que retiraste.'],
    ['precio', '¿Qué significa el precio «Desde»?', 'Es el precio de referencia que se muestra en el catálogo.', 'Abre la ficha para revisar las zonas disponibles y comprueba el importe final en el carrito.', events],
    ['cantidad', '¿Cómo cambio la cantidad de entradas?', 'Usa los controles + y − junto al evento del carrito.', 'Puedes seleccionar hasta diez entradas por evento en un pedido. Para eliminar una selección, usa el botón de la papelera.'],
    ['vaciar', '¿Cómo elimino una entrada del carrito?', 'Quita una selección o vacía el carrito completo.', 'Pulsa la papelera junto al evento. Para empezar de nuevo usa «Vaciar carrito». Esto solo afecta a los artículos que todavía tienes en el carrito.'],
    ['pedido-duplicado', '¿Qué hago si registré dos pedidos?', 'Identifica los números de ambos pedidos.', 'Comunica las dos referencias ME e indica cuál quieres conservar. Evita registrar un tercer pedido mientras el equipo revisa tu solicitud.', contact],
    ['comprobante', '¿Cómo consulto por un comprobante?', 'Ten a mano el número de pedido y la fecha de la operación.', 'Indica el evento, el monto y el correo de tu cuenta al equipo de atención. Evita incluir claves o números completos de tarjetas.', contact],
    ['gratis', '¿Cómo identifico un evento gratuito?', 'Revisa el precio publicado en la ficha del evento.', 'Si el monto es cero, consulta si la organización exige registro o una entrada para controlar el aforo.', events],
  ]),
  topic('entradas', 'Entradas', contact, [
    ['mis-entradas', '¿Dónde encuentro mis entradas?', 'Abre «Mis entradas» en el menú de tu cuenta para ver las compras pagadas.', [
      'Inicia sesión con el correo que usaste al comprar. Pulsa tu nombre y elige «Mis entradas».',
      'Si el evento no aparece, revisa el estado del pedido en «Historial de compras». Los pedidos pendientes se mostrarán en «Mis entradas» cuando se confirme el pago.',
      'Guarda el número de pedido que empieza por ME. Si ya pagaste y aún no recibes el boleto, indica ese número, el correo de tu cuenta y el evento al equipo de atención.',
    ]],
    ['correo-equivocado', '¿Qué hago si me equivoqué de correo?', 'Solicita una revisión de los datos asociados a tu pedido.', 'Prepara el número ME, el nombre del evento y la dirección correcta. El equipo podrá verificar tu identidad y orientarte sobre el cambio.'],
    ['buscar', '¿Cómo encuentro un evento?', 'Escribe el nombre, la categoría o la ciudad en el buscador de inicio.', 'Prueba con una palabra del título y selecciona «Todas las fechas» para ampliar los resultados.', ['/', 'Ir al inicio']],
    ['cuenta', '¿Necesito una cuenta para comprar?', 'Puedes explorar eventos y preparar el carrito sin registrarte.', 'Para completar el pedido, inicia sesión. Si aún no tienes una cuenta, usa el botón «Registrar» y vuelve al carrito.', ['/registro', 'Registrar mi cuenta']],
    ['zonas', '¿Dónde veo el mapa de zonas?', 'Los eventos destacados pueden incluir un plano del recinto.', 'Abre el evento desde el carrusel y busca «Entradas y zonas». Si no aparece un mapa, consulta la distribución con el organizador.', events],
  ]),
  topic('ticket-seguro', 'Ticket Seguro', contact, [
    ['ticket-seguro', '¿Qué es Ticket Seguro?', 'Es una cobertura que algunos organizadores ofrecen por separado.', 'Merz Publicidad no añade un seguro al registrar tu pedido. Si te ofrecieron una cobertura, consulta quién la emite y cuáles son sus condiciones.'],
    ['seguro-incluido', '¿Mi entrada incluye un seguro?', 'Verifica si recibiste una constancia de cobertura.', 'El resumen del pedido identifica lo que solicitaste. Una entrada o una referencia ME no acredita por sí sola la contratación de un seguro.'],
    ['comprar-seguro', '¿Dónde puedo comprar el seguro?', 'Comprueba si el organizador ofrece esta opción.', 'El carrito de Merz Publicidad no incluye la contratación de seguros. Solicita al organizador la información del proveedor para tu función.'],
    ['seguro-obligatorio', '¿Es obligatorio comprar el seguro?', 'La web permite registrar el pedido sin contratar un seguro.', 'Si tienes dudas sobre los requisitos particulares de ingreso, confirma las condiciones con el organizador antes de la función.', events],
    ['seguro-varias-entradas', 'Si compro varias entradas, ¿quedan todas cubiertas?', 'Revisa qué boletos y personas figuran en tu constancia.', 'Un mismo pedido puede tener varias entradas. Confirma con el proveedor cuáles aparecen identificadas en el documento de cobertura.'],
    ['seguro-reembolso', '¿Cómo solicito un reembolso por inasistencia?', 'Identifica quién emitió la cobertura y el número de constancia.', 'Consulta el canal de atención y el procedimiento que figuran en el documento del proveedor. Para dudas sobre tu pedido, ten a mano la referencia ME.'],
    ['seguro-cambio', '¿Qué pasa si cambia la fecha del evento?', 'Comprueba la nueva fecha de tu función.', 'Conserva la comunicación del organizador. Si contrataste una cobertura, pregunta al proveedor si debe actualizar la fecha de la constancia.'],
    ['seguro-cancelacion', '¿Qué hago si el evento se cancela?', 'Revisa el anuncio oficial del organizador.', 'Conserva el número del pedido y la comunicación de cancelación. Consulta el procedimiento del evento y, por separado, las condiciones de cualquier cobertura contratada.'],
    ['proteger-entrada', '¿Cómo protejo el código de mi entrada?', 'Guarda el boleto en un lugar privado.', 'Evita publicar fotos del código QR o compartir el archivo en grupos. Si otra persona tuvo acceso al boleto, comunícalo al organizador.'],
    ['validar-entrada', '¿Cómo puedo consultar si mi entrada es válida?', 'Ten a mano la referencia del pedido y el nombre del evento.', 'Contacta con el canal que emitió el boleto. Comparte primero el número de pedido y evita enviar imágenes del QR en canales públicos.'],
  ]),
];

export const organizers = [
  topic('organizadores', 'Ayuda a Organizadores', publish, [
    ['validar-entradas', '¿Ya sabes cómo validar entradas el día del evento?', 'Prepara el control de accesos de tu evento.', 'Define las puertas y las zonas, asigna responsables y prueba la lectura de los códigos antes de abrir. Si requieres asistencia, indícalo al coordinar el servicio.'],
    ['reporte', 'Visualiza tu reporte de ventas de entradas', 'Consulta los pedidos registrados para tu evento.', 'Pide al equipo el reporte indicando el nombre del evento y el periodo que necesitas. Distingue las solicitudes pendientes de los pagos confirmados.', contact],
    ['vender-mas', '5 pasos para vender más entradas a tu evento', 'Prepara una publicación fácil de encontrar y compartir.', ['Elige un título que identifique el evento.', 'Confirma fecha, hora, lugar y ciudad.', 'Prepara un afiche legible en el teléfono.', 'Indica el precio y las zonas disponibles.', 'Comparte el enlace publicado en tus redes.']],
    ['evitar-falsificaciones', 'Dile adiós a las entradas falsificadas', 'Organiza un punto de validación para cada acceso.', 'Coordina la emisión de identificadores únicos y define cómo se registrará cada ingreso. Separa las consultas de la fila de validación para poder revisar incidencias.'],
  ]),
  topic('impresos', 'Impresos', publish, [
    ['precintos', '¿Miedo a que falsifiquen tus entradas?', 'Consulta las opciones de tickets y precintos impresos con QR.', 'En «Publica tu evento» selecciona el servicio de impresos. Indica al equipo las cantidades y zonas que necesitas identificar.'],
    ['orden', '¿Cómo tener orden y control en tu evento?', 'Distingue los accesos por zona y tipo de entrada.', 'Asigna identificadores distintos a cada zona y comunica al personal cómo reconocerlos. Revisa el plano del recinto con el equipo antes del evento.'],
    ['material', '¿Qué información preparo para los impresos?', 'Ten listos los datos que deben aparecer en cada pieza.', 'Reúne el nombre, fecha, lugar, horario, zonas y cantidades. Verifica la ortografía y la información de acceso antes de aprobar el diseño.'],
  ]),
  topic('pauta', 'Pauta', publish, [
    ['pauta-publicitaria', '¿Cómo solicito publicidad en redes sociales?', 'Selecciona «Pauta publicitaria en redes sociales» en el formulario.', 'Envía tus datos de contacto, fecha y ubicación. Durante la coordinación indica a qué público quieres llegar y en qué ciudades.'],
    ['planificar-campana', '¿Qué necesito para planificar una campaña?', 'Define a quién quieres llegar y cuándo.', 'Prepara el enlace de tu evento, piezas gráficas y un presupuesto de referencia. Indica la fecha de cierre de la venta.'],
    ['comision', '¿Cómo se calcula la comisión de publicación?', 'El formulario completo muestra el porcentaje y el monto estimado.', 'Al ingresar el precio base verás la comisión correspondiente. Si hay un cargo, se añade al carrito para que registres el pedido. Los eventos gratuitos no generan comisión.', details],
  ]),
  topic('contenido', 'Contenido', publish, [
    ['publicar', '¿Cómo publico mi evento?', 'Completa los datos de contacto y elige los servicios que necesitas.', 'Después de enviar la solicitud, pulsa «Completar la publicación». Agrega los datos del evento y envía tu propuesta con tu cuenta para que el equipo la revise.'],
    ['afiche', '¿Puedo subir el afiche y el mapa de zonas?', 'Puedes adjuntar ambas imágenes al completar la publicación.', 'Elige una imagen JPEG, PNG, WebP o GIF de hasta 8 MB por archivo. Revisa la vista previa y confirma que tienes permiso para usar el material.', details],
    ['revision', '¿Cuándo aparecerá publicado mi evento?', 'El equipo revisa los datos antes de publicar la propuesta.', 'Si se genera una comisión, primero se debe verificar el pago. Una vez aprobada la propuesta, busca tu evento en el catálogo.', events],
  ]),
  topic('validadores', 'Validadores', publish, [
    ['organizar-acceso', '¿Cómo organizo al equipo de validadores?', 'Asigna responsables por acceso y por zona.', 'Calcula cuántas personas llegarán en la hora de mayor asistencia. Coordina los puntos de ingreso y una fila para incidencias.'],
    ['prueba-qr', '¿Cómo preparo una prueba de ingreso?', 'Ensaya la lectura de códigos antes de abrir el recinto.', 'Usa boletos de prueba para cada zona y comprueba qué ocurre si se presenta dos veces el mismo código. Verifica batería y conectividad en las puertas.'],
    ['privados', '¿Cómo gestiono el acceso a un evento privado?', 'Solicita el servicio de ticketing para eventos privados.', 'Marca esa opción en el formulario y coordina el aforo, la lista de invitados y el procedimiento para validar cada entrada.'],
  ]),
];
