# Merz Publicidad

El proyecto reúne la web pública, el panel de administración y la API. En desarrollo usa MariaDB en la PC. En Vercel usa PostgreSQL en Neon.

## Versión publicada

[Web](https://merz-publicidad.vercel.app/) · [Panel](https://merz-publicidad.vercel.app/panel-anuncios/) · [Estado de la API](https://merz-publicidad.vercel.app/api/health)

La importación inicial copió el catálogo público. Las dos bases son independientes. Para cambiar el contenido publicado, inicia sesión en el panel de Vercel. Las imágenes nuevas se guardan en PostgreSQL y admiten hasta 4 MB por archivo.

El despliegue conjunto usa el código de `dashboard/` y la carpeta compartida `shared/`. La carpeta local `dahboard/` corresponde al [repositorio independiente del panel](https://github.com/Esthebxn/dahboard) y está excluida del proyecto principal. Un cambio en ese repositorio no actualiza automáticamente el sitio de Vercel.

Para comprobar la compilación conjunta ejecuta `npm.cmd run build:vercel`. La web se genera en `dist/` y el panel en `dist/panel-anuncios/`. La función `api/handler.js` sirve la API y las imágenes. En producción se necesitan las variables de servidor `DATABASE_URL` y `JWT_SECRET`. Conserva los archivos de acceso y las variables de entorno fuera de Git.

El esquema de PostgreSQL está en `backend/sql/postgres.sql`. El script `backend/src/initialize-cloud.js` es para la importación inicial a una base vacía y no forma parte de la compilación. Los cobros con Culqi requieren configurar las claves de producción en Vercel y volver a desplegar.

## Acceso con Google

En [Iniciar sesión](https://merz-publicidad.vercel.app/iniciar-sesion), elige **Continuar con Google**. En el primer ingreso, Merz pide aceptar los términos para crear la cuenta. Si ya tienes una cuenta personal con el mismo correo y contraseña de Merz, puedes confirmar esa contraseña una vez para vincularla. Las cuentas administradoras quedan fuera de esta vinculación.

La aplicación web de Google usa la URL de retorno `https://merz-publicidad.vercel.app/auth/google/callback`. Las variables `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` se configuran en el servidor de Vercel. La ruta `/api/auth/social/providers` indica qué proveedores están configurados. Al preparar una base existente, ejecuta `npm.cmd run migrate:social --prefix backend` con la conexión de destino para crear la tabla de identidades.

Para probar en desarrollo, usa un cliente web de Google con la URL de retorno `http://localhost:5173/auth/google/callback`. Configura ambas variables en `backend/.env` junto con `AUTH_ORIGIN=http://localhost:5173` y reinicia la API. Las pruebas con `node --test backend/test/socialAuth.test.js` utilizan una base temporal y respuestas simuladas de Google.

## Menú de cuenta

Al iniciar sesión, pulsa tu nombre en la barra superior o abre el menú móvil. Si entras mediante un enlace a una sección privada, la web te devuelve a esa sección después de identificarte.

- **Mis entradas** reúne las entradas de eventos y partidos con pago confirmado. Indica la cantidad, la zona y el número de pedido. La referencia ME sirve para consultas y no sustituye al boleto.
- **Favoritos** muestra los eventos y partidos que marcaste con el corazón en este navegador. Puedes abrir la ficha o quitar un favorito, incluso si el evento dejó de publicarse.
- **Historial de compras** incluye los pedidos de tu cuenta y las comisiones de publicación. Muestra la fecha de Lima, el estado y el total por pedido.
- **Mis abonados** indica que los abonos aún no están disponibles.
- **Ajustes de cuenta** permite editar tu nombre. El correo se muestra solo para consulta.

## Iniciar los servicios

Con MariaDB en ejecución, abre una terminal en `MerzPublicidad` y ejecuta el siguiente comando.

```powershell
npm.cmd run dev
```

El comando comprueba la API y el panel antes de iniciar la web. Reutiliza los servicios de Merz que ya estén en los puertos previstos. Deja la terminal abierta mientras trabajas.

Abre [la web](http://localhost:5173/) o [el panel](http://localhost:5173/panel-anuncios/). Si otra aplicación ocupa el puerto 5173, usa la dirección que indique Vite y añade `/panel-anuncios/` para acceder al panel.

Si aparece `ECONNREFUSED` en las rutas de la API, comprueba [el estado de la API](http://127.0.0.1:4000/api/health). Si no responde, verifica que MariaDB esté iniciada y ejecuta `npm.cmd run dev` desde la raíz. La API usa el puerto 4000 y el panel independiente usa el 5175.

Para trabajar por separado, usa `npm.cmd run dev:web` para la web, `npm.cmd run dev --prefix backend` para la API con recarga automática y `npm.cmd run dev --prefix dashboard` para el panel.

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
- **Home Collection** permite editar las tarjetas de **Eventos** y añadir otras al final de la misma sección, sin paginación. Cada tarjeta tiene su propia fecha, hora, sección, título, descripción, precio «Desde» en soles e imagen. En las tarjetas vinculadas, cambiar estos datos solo afecta a la portada. Los cambios de mapa y zonas se aplican al evento compartido. Las tarjetas nuevas tienen su propia ficha y solo se listan en esta sección.
- **Slider** permite activar los afiches del carrusel. El editor muestra cómo queda cada imagen en computadora y celular. Si falta una imagen se muestran el título, la fecha y el lugar.

La visibilidad de cada sección se guarda por separado. Los afiches de las páginas de categoría y los banners guardados siguen disponibles en la web.

El carrusel mantiene la misma altura al cambiar de afiche. En pantallas de hasta 768 px usa un marco más alto (9:4). En computadora conserva el formato de 1700 × 492 px. La misma imagen llena ambos marcos de borde a borde y se estira si sus proporciones son distintas.

Con dos o más eventos, el carrusel avanza cada 5 segundos y vuelve al primero al terminar. Al cambiar de pestaña se detiene hasta que vuelvas. Con la opción de reducir movimiento activada, usa las flechas o los puntos para cambiar de evento. En computadora las flechas aparecen a los lados del afiche y en celular se sitúan debajo.

### Croquis y entradas por zona

1. Abre el editor del evento, partido o tarjeta. Puedes subir un mapa, elegir una imagen de la biblioteca o pulsar **Usar croquis del Complejo Santa Rosa 2027**.
2. En **Entradas por zona**, añade hasta 20 zonas con nombres distintos e indica el precio de cada una. Para el croquis de Santa Rosa, **Usar las zonas VIP y General del croquis** prepara las dos filas sin fijar los precios.
3. Guarda los cambios. El precio «Desde» se calcula con la zona más económica. Si eliminas todas las zonas, revisa el precio de la entrada general antes de guardar.

La ficha permite ampliar el croquis y elegir la zona. Si falta el mapa, se muestra el afiche disponible. Cada zona ocupa una línea independiente en el carrito y el servidor verifica su precio al registrar el pedido.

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

Desde la raíz del proyecto, ejecuta `npm.cmd test` para verificar el carrusel, el buscador, la compra y el menú de cuenta. Las pruebas de navegación usan jsdom y un catálogo simulado.

Para comprobar la publicación por categoría, los controles de portada y el acceso de cada cuenta a sus pedidos, ejecuta `npm.cmd run test:catalog --prefix backend`. Esta prueba requiere el esquema de MariaDB configurado en `backend/.env` y permiso para crear tablas temporales. Los datos de prueba se descartan al cerrar la conexión.

Para verificar el guardado independiente de los banners con la misma base de datos temporal, ejecuta `npm.cmd run test:banners --prefix backend`.

# ticketera_onlineMerzhco <img width="1566" height="756" alt="image" src="https://github.com/user-attachments/assets/1be79e4b-550f-4ebf-9c74-378778fc4be5" />  <img width="488" height="671" alt="image" src="https://github.com/user-attachments/assets/63e03bc5-92e8-4385-bb8f-4823fe142122" />


