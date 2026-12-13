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

El panel está en `dashboard/`, con Vite, dependencias y build propios. Los cambios de eventos, partidos, categorías, afiches y textos se guardan en MySQL y la web pública los lee desde el API. Las imágenes cargadas quedan en `backend/uploads` y sus metadatos en MySQL.

Registro, inicio de sesión y pedidos pendientes usan la base de datos. Para cobrar de verdad aún falta integrar una pasarela de pago.

### Publicación en portada

En **Diseño del sitio**, usa **Eventos de inicio** para elegir las tarjetas de la portada y **Carrusel** para elegir los afiches. Los dos controles son independientes. Ocultar un evento en cualquiera de esas secciones conserva su publicación en las categorías seleccionadas.

El carrusel incluye todos los eventos activados para la ciudad elegida. Si un afiche falta o no carga, se muestran el nombre del evento, su fecha y el lugar.

### Afiches por categoría

En **Eventos por categoría**, abre la pestaña que quieres editar. Cada sección comienza vacía y se guarda por separado, incluida **Todas las categorías**. Publicar en **Cumbia** solo modifica Cumbia. Los eventos y partidos del catálogo están disponibles para vincularlos a los afiches que elijas.

1. Pulsa **Añadir afiche** y sube una imagen o elígela de la biblioteca. Puedes mostrar la imagen sola o vincular un evento de esa categoría para incluir sus datos y el acceso a entradas.
2. Elige el formato, ajusta el encuadre y pulsa **Aplicar al diseño**. Para cambiar una imagen después, pulsa **Diseño** en su tarjeta.
3. Ajusta los afiches por fila y usa las flechas para cambiar el orden. En pantallas pequeñas se reduce la cantidad de columnas y se conserva la secuencia.
4. Pulsa **Guardar y publicar**. Los borradores se conservan al cambiar de pestaña dentro del panel hasta que lo recargues. Quitar un afiche de la cuadrícula conserva el archivo en la biblioteca.

### Buscador de inicio

Cada evento o partido publicado entra automáticamente en el buscador, aunque esté fuera del inicio y del carrusel. Las sugerencias y los resultados reconocen palabras del título, lugar, ciudad, categorías y descripciones de los afiches vinculados. Para encontrar a un artista, incluye su nombre en el título del evento o en la descripción del afiche.

Los afiches sin evento se buscan por descripción y categoría, y abren la imagen en su sección. Como carecen de fecha y ciudad, se muestran al buscar con **Todas las fechas** y **Todas las ciudades**.

La web consulta `/api/search-catalog` al abrir el buscador y al buscar. También escucha los cambios del panel en otras pestañas del mismo origen y actualiza el catálogo cada 8 segundos mientras la página está visible.

### Banners publicitarios

En **Diseño del sitio → Banners**, elige **Superior**, **Intermedio** o **Inferior**. El espacio inferior aparece debajo de «VER MÁS». Cada espacio tiene su propia lista de anuncios y se guarda por separado con **Guardar banner**.

Puedes subir imágenes, elegirlas de la biblioteca o pegar un enlace HTTPS. La versión para celular es opcional. El enlace de cada anuncio admite rutas internas como `/eventos` y direcciones HTTPS. Déjalo vacío si solo quieres mostrar la imagen.

Las dos imágenes iniciales del banner inferior abren `/sorteos/iphone-18-pro` en la misma pestaña. En **Inferior** puedes ver la página del sorteo y volver a asignarla a un anuncio. La página permite copiar el enlace y guardar la fecha en el calendario. El contenido de la página es independiente de las imágenes del banner.

Un anuncio queda fijo. Con dos o más, la portada los alterna en el orden elegido cada 2 a 60 segundos. Los cambios se guardan en `site_settings` y la portada los consulta cada 8 segundos mientras está visible. Los archivos iniciales están en `public/banners`.

### Pruebas locales

Desde la raíz del proyecto, ejecuta `npm.cmd test` para verificar la navegación del carrusel, la precarga de imágenes y la presentación sin afiche.

Para comprobar la publicación por categoría y los controles de portada, ejecuta `npm.cmd run test:catalog --prefix backend`. Esta prueba requiere el esquema de MariaDB configurado en `backend/.env` y permiso para crear tablas temporales. Los datos de prueba se descartan al cerrar la conexión.

Para verificar el guardado independiente de los banners con la misma base de datos temporal, ejecuta `npm.cmd run test:banners --prefix backend`.

# ticketera_onlineMerzhco
