# BrillaFest — desarrollo local

Este repositorio contiene la web pública, el panel independiente y una API conectada a MariaDB/MySQL.

## Iniciar los servicios

Abre tres terminales en `MerzPublicidad` y ejecuta uno por terminal:

```powershell
npm.cmd run dev
npm.cmd run dev --prefix dashboard
npm.cmd run dev --prefix backend
```

Abre la dirección que Vite imprima para la web pública y agrega `/panel-anuncios/` para entrar al panel. En la configuración normal, el sitio es `http://localhost:5173` y el panel `http://localhost:5173/panel-anuncios/`. El API responde en `http://localhost:4000/api/health`.

## Base de datos

La base local se llama `Merz_anuncios`. El API usa el usuario local `merz_app`; sus claves están en `backend/.env`, archivo excluido de Git. La cuenta de administración inicial también se configura ahí. En Workbench puedes abrir el esquema `Merz_anuncios`.

## Panel y API

El panel está en `dashboard/` y cuenta con su propio proyecto Vite. Las imágenes cargadas quedan en `backend/uploads` y sus metadatos en MySQL.

Registro, inicio de sesión y pedidos pendientes usan la base de datos. Para cobrar de verdad aún falta integrar una pasarela de pago.

### Publicación en portada

- **Colecciones** permite editar partidos y eventos. Cada fila muestra las primeras cuatro tarjetas activas que coincidan con los filtros. Los partidos y los eventos de fútbol y deportes aparecen en la primera fila. El resto aparece en **Otros eventos**.
- **Categorías** permite crear, renombrar y ocultar botones del menú. Cambiar el nombre conserva el enlace y ocultar el botón conserva la página.
- **Catálogo de eventos** controla las tarjetas de **Eventos** en la portada. El catálogo y las dos filas de colecciones se muestran sin paginación.
- **Slider** permite activar los afiches del carrusel. Si falta una imagen se muestran el título, la fecha y el lugar.

La visibilidad de cada sección se guarda por separado. Al editar los datos de un evento cambian en todos los lugares donde esté publicado. Los afiches de las páginas de categoría y los banners guardados siguen disponibles en la web.

Con dos o más eventos, el carrusel avanza cada 5 segundos y vuelve al primero al terminar. El botón de la esquina inferior derecha permite pausar o reanudar el recorrido. Al cambiar de pestaña se detiene hasta que vuelvas. Si tienes activada la opción de reducir movimiento, puedes iniciar el recorrido con el botón de reproducción.

### Buscador de inicio

Cada evento o partido publicado entra automáticamente en el buscador, aunque esté fuera del inicio y del carrusel. Las sugerencias y los resultados reconocen palabras del título, lugar, ciudad, categorías y descripciones de los afiches vinculados. Para encontrar a un artista, incluye su nombre en el título del evento o en la descripción del afiche.

Los afiches sin evento se buscan por descripción y categoría, y abren la imagen en su sección. Como carecen de fecha y ciudad, se muestran al buscar con **Todas las fechas** y **Todas las ciudades**.

Al pulsar **Buscar** o elegir una sugerencia, la dirección conserva la consulta, la ciudad, el filtro de fecha y la página de resultados. Puedes copiarla para compartir la búsqueda o usar **Volver a resultados** en la ficha. Cambiar un filtro devuelve la lista a la primera página. Los filtros **Hoy**, **Mañana** y **Este fin de semana** se calculan al abrir el enlace según la hora de Lima.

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
