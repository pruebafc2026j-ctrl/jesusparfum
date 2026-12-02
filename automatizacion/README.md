# Actualización del catálogo desde Excel

## Estado actual

- `index.html` ya consume `datos-tienda.js` para el catálogo, precios, contacto, textos, promoción, preguntas frecuentes y textos legales.
- `datos-tienda.js` es **una instantánea** del libro recuperado del historial del repositorio. No está conectado a OneDrive y no refleja por sí solo cambios posteriores.
- `ExportarTiendaWeb.ts` es el Office Script preparado para convertir las tablas del libro en el JavaScript que lee la web. Los nombres `CatalogoWeb`, `ConfiguracionWeb`, `PromocionesWeb`, `TextosWeb` y `PreguntasLegales` se comprobaron contra la copia recuperada del historial, **no contra el archivo actual de OneDrive**; hay que confirmar que sus tablas y columnas coinciden antes de ejecutarlo.
- No se publicó una copia del Excel ni se configuró una automatización. El sitio solo debe recibir el archivo JavaScript de datos, nunca el libro privado.

## Preparar el libro en Excel Online

1. Abre el libro maestro desde OneDrive en Excel para la web.
2. En **Automatizar → Nuevo script**, pega el contenido de `ExportarTiendaWeb.ts` y guarda el script como `ExportarTiendaWeb`.
3. Ejecútalo una vez. El resultado debe ser texto JavaScript que comienza con `window.JP_WEB_DATA =`.
4. No cambies los nombres de las tablas ni las columnas identificadas como **no editar**. El script se detiene si encuentra IDs de producto repetidos o filas de catálogo incompletas.

## Automatización pendiente

Para que cada guardado del Excel actualice la tienda hace falta un flujo de Power Automate con autorización del propietario de OneDrive y del repositorio GitHub. El flujo deberá detectar cambios en el libro, ejecutar `ExportarTiendaWeb` y actualizar `datos-tienda.js` en la rama publicada. La actualización de un archivo existente en GitHub requiere su `sha` actual; no se debe subir el XLSX ni almacenar contraseñas o tokens en el código o en el libro.

Ese flujo todavía **no está creado ni autorizado**. Antes de activarlo hay que confirmar cuál es el archivo maestro de OneDrive y a qué rama de publicación debe escribir. Hasta entonces, los cambios del Excel no se reflejan en la web.
