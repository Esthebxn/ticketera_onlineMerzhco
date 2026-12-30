# BrillaFest — desarrollo local

Este repositorio contiene la web pública, el panel independiente y una API conectada a MariaDB/MySQL.

## Iniciar los servicios

Abre tres terminales en `MerzPublicidad` y ejecuta uno por terminal:

```powershell
npm.cmd run dev
npm.cmd run dev --prefix dashboard
npm.cmd run dev --prefix backend
```

Abre `http://localhost:5173` para la web y `http://localhost:5173/panel-anuncios/` para el panel. La API responde en `http://localhost:4000/api/health`. Vite reserva el puerto 5173 para la web y el 5175 para el panel. Si ya están ocupados, comprueba si los servicios ya están en marcha antes de iniciar otra copia.

## Base de datos

La base local se llama `Merz_anuncios`. El API usa el usuario local `merz_app`; sus claves están en `backend/.env`, archivo excluido de Git. La cuenta de administración inicial también se configura ahí. En Workbench puedes abrir el esquema `Merz_anuncios`.

## Panel y API

El panel está en `dashboard/` y cuenta con su propio proyecto Vite. Las imágenes cargadas quedan en `backend/uploads` y sus metadatos en MySQL.

La web y el panel cargan los fondos de las tarjetas desde `/uploads/`. Al arrancar, la API copia los tres fondos predeterminados que falten en la carpeta de subida y conserva los archivos existentes. Las fotos elegidas para cada tarjeta tienen prioridad.

La compra comienza al seleccionar una entrada en un evento y continúa por identificación, entradas, adicionales, pago y confirmación. Solo las cuentas registradas pueden crear pedidos. El checkout de Culqi se activa al configurar las llaves en `backend/.env`; hasta entonces los pedidos se registran como pendientes.

### Configurar Culqi

Añade `CULQI_PUBLIC_KEY=pk_test_...` y `CULQI_SECRET_KEY=sk_test_...` en `backend/.env`, reinicia la API y prueba con las credenciales de integración de Culqi. La llave privada se usa únicamente en el servidor. Para pagos diferidos, registra el webhook `https://TU_DOMINIO/api/payments/culqi/webhook` para el evento `order.status.changed`. El servidor consulta la orden en Culqi antes de marcarla como pagada. Al pasar a producción, cambia ambas llaves por las `live` y verifica el flujo completo con tu cuenta.

### Publicación en portada

- **Colecciones** permite editar partidos y eventos. Cada fila muestra las primeras cuatro tarjetas activas que coincidan con los filtros. Los partidos y los eventos de fútbol y deportes aparecen en la primera fila. El resto aparece en **Otros eventos**.
- **Categorías** muestra un botón **Ver contenido** por categoría. Abre el editor en otra pestaña. **Crear evento** y **Publicar evento** añaden la tarjeta a la sección elegida, incluso sin afiche. Para agregar, editar, ordenar o quitar tarjetas manualmente, pulsa **Guardar y publicar** después de los cambios. El interruptor de cada categoría controla su visibilidad en el menú.
- **Home Collection** permite editar las tarjetas de **Eventos** y añadir otras al final de la misma sección, sin paginación. Cada tarjeta tiene su propia fecha, hora, sección, título, descripción, precio «Desde» en soles e imagen. Editar una tarjeta vinculada a un evento compartido conserva la ficha y el precio de compra originales. Las tarjetas nuevas tienen su propia ficha y solo se listan en esta sección.
- **Slider** permite activar los afiches del carrusel. El editor muestra cómo queda cada imagen en computadora y celular. Si falta una imagen se muestran el título, la fecha y el lugar.

La visibilidad de cada sección se guarda por separado. Los afiches de las páginas de categoría y los banners guardados siguen disponibles en la web.

El carrusel mantiene la misma altura al cambiar de afiche, tanto en computadora como en celular. Cada afiche se muestra completo de borde a borde. Las imágenes con otras proporciones se estiran para llenar el marco. Usa el formato de 1700 × 492 px para conservar las proporciones del diseño.

Con dos o más eventos, el carrusel avanza cada 5 segundos y vuelve al primero al terminar. Al cambiar de pestaña se detiene hasta que vuelvas. Con la opción de reducir movimiento activada, usa las flechas o los puntos para cambiar de evento. En computadora las flechas aparecen a los lados del afiche y en celular se sitúan debajo.

### Página independiente de eventos

En **Página /eventos** del panel, usa **Nuevo evento** para publicar una tarjeta exclusiva de `/eventos`. El nombre de categoría es una etiqueta de texto opcional. Estas publicaciones quedan fuera del buscador, las categorías, el slider y las colecciones de inicio.

Cada página admite diez eventos visibles en orden de publicación. El evento 11 abre la página 2 y el 21 abre la página 3. Al ocultar una tarjeta, la lista se reajusta. Puedes compartir una página con un enlace como `/eventos?pagina=2`.

### Buscador de inicio

Cada evento o partido del catálogo general entra automáticamente en el buscador, aunque esté fuera del inicio y del carrusel. Las sugerencias y los resultados reconocen palabras del título, lugar, ciudad, categorías y descripciones de los afiches vinculados. Para encontrar a un artista, incluye su nombre en el título del evento o en la descripción del afiche.

Para buscar por ciudad, escribe su nombre en el buscador. Los afiches sin evento se buscan por descripción y categoría, y abren la imagen en su sección. Como carecen de fecha, se muestran al buscar con **Todas las fechas**.

Al pulsar **Buscar** o elegir una sugerencia, la dirección conserva la consulta, el filtro de fecha y la página de resultados. Puedes copiarla para compartir la búsqueda o usar **Volver a resultados** en la ficha. Cambiar un filtro devuelve la lista a la primera página. Los filtros **Hoy**, **Mañana** y **Este fin de semana** se calculan al abrir el enlace según la hora de Lima.

Usa las flechas ↑ y ↓ para recorrer las sugerencias, **Enter** para abrir una y **Escape** para cerrar la lista sin borrar el texto.

La web consulta `/api/search-catalog` al abrir el buscador y al buscar. También escucha los cambios del panel en otras pestañas del mismo origen y actualiza el catálogo cada 8 segundos mientras la página está visible.

### Banners publicitarios

Los banners superior, intermedio e inferior se conservan en la web pública. Las dos imágenes iniciales del banner inferior abren `/sorteos/iphone-18-pro`.

Un anuncio queda fijo. Con dos o más, la portada los alterna en el orden elegido cada 2 a 60 segundos. Los cambios se guardan en `site_settings` y la portada los consulta cada 8 segundos mientras está visible. Los archivos iniciales están en `public/banners`.

### Pruebas locales

Desde la raíz del proyecto, ejecuta `npm.cmd test` para verificar el carrusel, los filtros del buscador, las sugerencias y el regreso a los resultados. Las pruebas de navegación usan jsdom y un catálogo simulado.

Para comprobar la publicación por categoría y los controles de portada, ejecuta `npm.cmd run test:catalog --prefix backend`. Esta prueba requiere el esquema de MariaDB configurado en `backend/.env` y permiso para crear tablas temporales. Los datos de prueba se descartan al cerrar la conexión.

Para verificar el guardado independiente de los banners con la misma base de datos temporal, ejecuta `npm.cmd run test:banners --prefix backend`.

# ticketera_onlineMerzhco
