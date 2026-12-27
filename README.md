# Al día

**Suscripciones y próximos cargos en un calendario de espiral.** Aplicación web instalable, en español, que responde de un vistazo a cuánto queda por pagar este mes, cuál es el próximo cargo y cuánto habrá que pagar el siguiente.

**[Probar la aplicación](https://subscription-calendar-elm.pages.dev)** · Incluye datos de demostración y no hace falta registrarse.

![Pantalla principal en escritorio](docs/capturas/escritorio.png)

| Claro | Oscuro | Estadísticas | Widgets |
| --- | --- | --- | --- |
| ![Calendario en modo claro](docs/capturas/movil-claro.png) | ![Calendario en modo oscuro](docs/capturas/movil-oscuro.png) | ![Estadísticas](docs/capturas/estadisticas.png) | ![Widgets](docs/capturas/widgets.png) |

*Capturas con los datos de demostración.*

## Lo más destacado

- **Calendario de espiral propio.** La hoja se levanta sobre las anillas al cambiar de mes y sigue el dedo al deslizar.
- **Cálculo exacto.** Importes en céntimos enteros y fechas sin horas ni zonas. Un cargo del día 31 pasa al último día de los meses cortos sin perder el día original.
- **Privada por diseño.** Sin registro ni conexión bancaria. Todo se guarda en IndexedDB, en el dispositivo; solo salen los gastos que se comparten en un grupo, y salen cifrados.
- **Funciona sin conexión** y se instala en el móvil y en el escritorio.
- **Catálogo de 46 servicios y 29 recibos del hogar** (luz, agua, alquiler, seguros…) que se reconocen al escribir su nombre.
- **Recibos variables.** Cobro cada 1, 2, 3, 6 o 12 meses, con un importe estimado que se corrige recibo a recibo.
- **Grupos.** El alquiler con quien vives o un plan familiar entre seis: se reparte a partes iguales o a medida, solo suma tu parte y se marca quién ha pagado ya. Se entra con un código.
- **Widgets web en tres tamaños y tres diseños**, con un contrato de datos listo para WidgetKit y Glance.
- **Accesible.** Teclado, lectores de pantalla, movimiento reducido y contraste AA revisado con axe en ambos modos.

**Tecnología:** React, TypeScript, Vite, Tailwind CSS, Motion, Zustand, IndexedDB y Workbox.

## Uso

```bash
npm install
npm run dev        # desarrollo
npm test           # pruebas de cálculo, fechas, copias y catálogo
npm run build      # versión final en dist/
npm run preview    # sirve dist/ en local
```

### Publicarla en Cloudflare Pages

Conecta el repositorio desde **Workers & Pages** y usa estos ajustes. Cada cambio en la rama principal se publica solo.

| Ajuste | Valor |
| --- | --- |
| Framework preset | React (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Variables de entorno | Ninguna |

Los grupos necesitan una base de datos D1. La función de `functions/api/group.ts` se publica junto con la web y crea su tabla sola:

1. En **Storage & databases › D1 SQL database**, crea una base de datos, por ejemplo `al-dia`.
2. En el proyecto de Pages, **Settings › Bindings › Add › D1 database**, enlázala con el nombre de variable `DB`, en producción y en vista previa.
3. Vuelve a publicar el último despliegue.

Sin ese paso todo lo demás funciona igual. Para probarlo en local: `npm run build && npx wrangler pages dev dist --d1 DB=al-dia`.

La versión de Node se toma de `.node-version`. También sirve cualquier otro alojamiento estático con HTTPS, imprescindible para instalarla y usarla sin conexión, aunque sin grupos.

### Instalarla

- **iPhone y iPad:** Safari › Compartir › Añadir a pantalla de inicio.
- **Android y escritorio:** Ajustes › Instalar Al día, o el icono de instalación del navegador.

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `src/domain` | Reglas puras, sin React: fechas, importes en céntimos, cargos, estadísticas, copias y datos de los widgets |
| `src/data` | IndexedDB, estado de la aplicación, catálogo de servicios y demostración |
| `src/features` | Pantallas y paneles: calendario, cargos, suscripciones, estadísticas, widgets, ajustes y bienvenida |
| `functions` | Servidor de los grupos: un buzón cifrado por grupo |
| `src/ui` | Piezas compartidas: panel inferior, controles, iconos y cifras animadas |
| `src/assets/logos` | Logotipos SVG locales |
| `docs/WIDGETS-NATIVOS.md` | Cómo llevar los widgets a iOS y Android |

## Decisiones

- **Importes** como enteros en céntimos. Solo se divide entre 100 al pintar.
- **Fechas** como año, mes y día, sin horas ni zonas. El día elegido (por ejemplo, 31) se guarda siempre; el ajuste al último día del mes se calcula al vuelo.
- **Los cargos son previsiones.** Hoy cuenta como pendiente durante todo el día. Los meses pasados se calculan con las suscripciones y los importes actuales, porque no se guarda un historial de precios. La excepción son los recibos variables: el importe real anotado en un mes se conserva solo para ese mes.
- **Gastos compartidos:** se guarda siempre el importe completo y la parte de cada uno se calcula al vuelo, de modo que las partes suman el recibo exacto. `contentOf` es el único punto que prepara datos para enviar, y deja fuera lo personal y lo de otros grupos.
- **Sincronización:** primero se guarda en el dispositivo y después se envía. Cada móvil recuerda lo último que tenían todos y une los cambios campo a campo; si el servidor falla o llega a su límite, la aplicación sigue funcionando y reintenta más tarde.
- **Cifrado:** el código tiene 100 bits y de él se deducen la clave (AES-GCM) y el identificador del buzón. El servidor solo ve un texto cifrado, su tamaño y cuándo cambia. Quien tenga el código puede leer y editar el grupo; quitar a alguien de la lista no invalida el código.
- **Versiones nuevas:** se descargan solas y se estrenan al abrir la aplicación o cuando queda en segundo plano, nunca con un panel abierto.
- **Si los datos no se pueden leer**, la aplicación avisa y no escribe nada encima.
- **Suscripciones en pausa:** no cuentan en ningún mes ni en las estadísticas.

## Añadir un servicio al catálogo

1. Guarda su SVG en `src/assets/logos/<id>.svg`. Usa `currentColor` si es de un solo color.
2. Añade una fila en `src/data/catalog.ts` con nombre, categoría, colores y variantes del nombre.

Los recibos sin logotipo están en `src/data/bills.ts`, con su símbolo, periodicidad habitual y si el importe varía.

## Logotipos

Proceden de Simple Icons (CC0), SVG Logos (CC0), Custom Brand Icons (MIT) y Devicon (MIT). Esas licencias cubren los archivos, no las marcas, que pertenecen a sus titulares. Es un proyecto personal, sin relación con ninguna de ellas.
