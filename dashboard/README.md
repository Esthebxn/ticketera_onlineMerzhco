# Panel Administrativo de Anuncios

Proyecto Vite independiente ubicado en `dashboard/`, al nivel raíz de `MerzPublicidad`.

## Desarrollo local

Desde la carpeta principal, inicia la web, el panel y la API con un solo comando.

```powershell
npm.cmd run dev
```

Abre el sitio público y agrega `/panel-anuncios/` a su dirección. Con los puertos predeterminados será `http://localhost:5173/panel-anuncios/`. La configuración de Vite envía `/panel-anuncios`, `/api` y `/uploads` a sus servicios correspondientes.

La portada se gestiona desde **Colecciones**, **Categorías**, **Home Collection** y **Slider**. Los partidos se editan en Colecciones.

En **Slider**, pulsa **Editar afiche** o **Nuevo afiche**. El carrusel ajusta la misma imagen al formato de 1700 × 492 px en computadora y a un marco más alto (9:4) en celular. Revisa ambas vistas antes de guardar para comprobar cómo se estira el diseño.

El panel admite imágenes JPG, PNG, WebP o GIF de hasta 32 MB por archivo. El servidor permite ajustar el límite del panel con `MAX_ADMIN_IMAGE_MB` en `backend/.env`. El formulario público conserva su propio límite de 8 MB.

En **Home Collection**, pulsa **Editar** sobre una tarjeta de Eventos o **Añadir tarjeta**. Comprueba los datos en la vista previa y guarda los cambios. En las tarjetas vinculadas a un evento existente, el importe «Desde» solo se modifica en la portada. Las tarjetas nuevas tienen su propia ficha de compra.

El mapa y las zonas de una tarjeta vinculada se comparten con el evento. Si agregas zonas, «Desde» se calcula automáticamente con el precio más bajo. Para el mapa del Complejo Santa Rosa puedes cargar VIP y General con un clic y escribir ambos precios antes de guardar.

En **Categorías**, pulsa **Ver contenido** para abrir el editor en una pestaña nueva. Con **Crear evento** y **Publicar evento** se crea la tarjeta en esa categoría, incluso sin afiche. Para publicar un afiche suelto o vincular un evento existente, usa **Agregar tarjeta** y después **Guardar y publicar**. Cada sección tiene su propia lista, incluida **Todas las categorías**.

**Página /eventos** tiene sus propias publicaciones. Usa **Nuevo evento** para añadir una tarjeta e indica su categoría como texto opcional. La página pública se divide automáticamente en grupos de diez eventos visibles.
