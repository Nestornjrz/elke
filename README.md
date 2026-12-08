# Menú Pizza

App web instalable (PWA) para hacer publicidad del menú de pizzas. Muestra las pizzas con sus precios, deja armar el pedido y lo envía por WhatsApp. El menú se ve aun sin internet. Tiene el mismo estilo que la app [Control de Servicios](https://nestornjrz.github.io/control/) (Fluent 2), con el rojo del flyer como color de marca.

## Secciones (barra de abajo)

- **Menú**: la portada del flyer, las pizzas con descripción y precio, el botón **Agregar** (y − / + para la cantidad) y el botón flotante **Ver pedido**. En el pedido se elige *Paso a retirar* o *Delivery* (con dirección), y **Enviar por WhatsApp** abre WhatsApp con el mensaje listo. Abajo está **Ver el menú en imagen** (el flyer completo).
- **Ajustes**: instalar la app, compartir la imagen del menú o descargarla, compartir la app (WhatsApp, otras apps, código QR) y vaciar el pedido.
- **Acerca de**: quién hizo la app. Está lista pero **oculta**; se muestra con `mostrarAcerca: true` en `js/menu.js`.

## Cambiar datos o precios

Todo está en [js/menu.js](js/menu.js):

- `NEGOCIO.whatsapp`: número que recibe los pedidos, con código de país y sin `+` (ej. `595981123456`). Vacío: WhatsApp pregunta a quién enviarlo.
- `NEGOCIO.telefono`: si se completa, aparece la tarjeta **¿Consultas?** con WhatsApp y Llamar.
- `MENU`: las pizzas. Cada una tiene una o más `opciones` con `desc` y `precio` (en guaraníes, sin puntos).

Después de cualquier cambio, sube `VERSION` en [sw.js](sw.js) (y `APP_VERSION` en [js/app.js](js/app.js)) para que los celulares que ya la tienen reciban el aviso **Hay una versión nueva del menú**.

## Google Analytics

Etiqueta de Google `GTM-5GRJ4WRF` en el `<head>` de [index.html](index.html). Los eventos se envían desde [js/app.js](js/app.js) con `track()`:

| Evento | Cuándo | Datos |
|---|---|---|
| `page_view` | Al abrir la app (automático) | |
| `ver_seccion` | Al cambiar de pestaña | `seccion` |
| `add_to_cart` / `remove_from_cart` | Agregar o quitar una pizza | `items`, `value` (PYG) |
| `view_cart` | Abrir **Ver pedido** | `items`, `value`, `cantidad` |
| `generate_lead` | **Enviar por WhatsApp** (conversión principal) | `items`, `value`, `cantidad`, `entrega` |
| `vaciar_pedido` | Vaciar el pedido | `items`, `value` |
| `share` | Compartir la app, la imagen del menú o el QR | `method`, `content_type` |
| `ver_imagen_menu`, `descargar_imagen_menu`, `mostrar_qr` | Ver o bajar el flyer, mostrar el QR | |
| `contacto_whatsapp`, `contacto_telefono` | Botones de **¿Consultas?** | |
| `instalar_respuesta`, `app_instalada` | Instalación de la app | `resultado` |

No se envían el nombre, la dirección ni el comentario del cliente. En Analytics conviene marcar `generate_lead` como **evento clave** (Administrar → Eventos clave).

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | Pantallas, barra de abajo y diálogos |
| `css/app.css` | Estilo (Fluent 2, igual que Control) |
| `js/menu.js` | Datos del negocio y del menú |
| `js/app.js` | Navegación, pedido, compartir, QR, instalación y actualizaciones |
| `sw.js` | Guarda la app para usarla sin internet |
| `img/portada.jpg`, `img/menu.jpg` | Parte de arriba del flyer y flyer completo |
| `icons/` | Íconos de la app |
| `vendor/qrcode/` | Librería del código QR (la misma de Control) |

## Probar en la computadora

```
python -m http.server 8765
```

y abrir http://localhost:8765. Para publicarla alcanza con GitHub Pages (el archivo `.nojekyll` ya está).
