# Panel Administrativo de Anuncios

Proyecto Vite independiente ubicado en `dashboard/`, al nivel raíz de `MerzPublicidad`.

## Desarrollo local

Desde la carpeta principal, inicia tres terminales:

```powershell
npm.cmd run dev
npm.cmd run dev --prefix dashboard
npm.cmd run dev --prefix backend
```

Abre el sitio público y agrega `/panel-anuncios/` a su dirección. Con los puertos predeterminados será `http://localhost:5173/panel-anuncios/`. La configuración de Vite envía `/panel-anuncios`, `/api` y `/uploads` a sus servicios correspondientes.

La portada se gestiona desde **Colecciones**, **Categorías**, **Home Collection** y **Slider**. Los partidos se editan en Colecciones.

En **Slider**, pulsa **Editar afiche** o **Nuevo afiche**. Al elegir una imagen aparecen las vistas de computadora y celular. El carrusel mantiene una altura uniforme y ajusta cada imagen completa al ancho y alto del marco. Usa afiches de 1700 × 492 px para evitar que los diseños se estiren.

El panel admite imágenes JPG, PNG, WebP o GIF de hasta 32 MB por archivo. El servidor permite ajustar el límite del panel con `MAX_ADMIN_IMAGE_MB` en `backend/.env`. El formulario público conserva su propio límite de 8 MB.

En **Home Collection**, pulsa **Editar** sobre una tarjeta de Eventos o **Añadir tarjeta**. Comprueba los datos en la vista previa y guarda los cambios. En las tarjetas vinculadas a un evento existente, el importe «Desde» solo se modifica en la portada. Las tarjetas nuevas tienen su propia ficha de compra.

En **Categorías**, pulsa **Ver contenido** para abrir el editor en una pestaña nueva. Con **Crear evento** y **Publicar evento** se crea la tarjeta en esa categoría, incluso sin afiche. Para publicar un afiche suelto o vincular un evento existente, usa **Agregar tarjeta** y después **Guardar y publicar**. Cada sección tiene su propia lista, incluida **Todas las categorías**.

**Página /eventos** tiene sus propias publicaciones. Usa **Nuevo evento** para añadir una tarjeta e indica su categoría como texto opcional. La página pública se divide automáticamente en grupos de diez eventos visibles.
