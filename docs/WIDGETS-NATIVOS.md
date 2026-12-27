# Widgets nativos en iOS y Android

Una PWA no puede colocar widgets en la pantalla de inicio de iOS ni de Android. Para eso hace falta una envoltura nativa (por ejemplo, Capacitor) con una extensión de widgets. La aplicación ya está preparada: todos los cálculos se hacen en TypeScript y el widget nativo solo tiene que pintar un JSON.

> El código nativo de este documento es una guía de partida. No se ha compilado en este repositorio.

## Cómo viajan los datos

```
IndexedDB → buildWidgetSnapshot() → window.AlDiaWidgets.update(json) → almacén compartido → widget
```

`src/data/store.ts` llama a `window.AlDiaWidgets.update(json)` al abrir la aplicación y con cada cambio, si ese puente existe. En el navegador no existe y no ocurre nada.

El contrato es `WidgetSnapshot`, en `src/domain/widgetSnapshot.ts`:

```json
{
  "version": 1,
  "today": "2026-12-27",
  "design": "papel",
  "pendingCents": 7375,
  "pendingLabel": "73,75 €",
  "pendingCount": 5,
  "month": { "year": 2026, "month": 12, "days": [{ "day": 27, "colors": ["#d97757"] }] },
  "next": [{
    "id": "…", "name": "Claude", "amountCents": 2178, "amountLabel": "21,78 €",
    "date": "2026-12-27", "relative": "Hoy", "color": "#d97757",
    "icon": { "kind": "brand", "id": "claude" }
  }]
}
```

`amountLabel` empieza por «≈» cuando el importe es una estimación (recibos variables como la luz).

## iOS (WidgetKit)

1. Envuelve `dist/` con Capacitor y añade en Xcode una *Widget Extension*.
2. Activa el mismo *App Group* en la aplicación y en la extensión.
3. Define `window.AlDiaWidgets` con un `WKUserScript` inyectado al inicio del documento que reenvíe el JSON a un `WKScriptMessageHandler`:

```swift
final class WidgetBridge: NSObject, WKScriptMessageHandler {
  static let script = """
  window.AlDiaWidgets = { update: json => webkit.messageHandlers.widgets.postMessage(json) };
  """
  func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
    guard let json = message.body as? String else { return }
    UserDefaults(suiteName: "group.com.tuempresa.aldia")?.set(json, forKey: "snapshot")
    WidgetCenter.shared.reloadAllTimelines()
  }
}
```

4. En el `TimelineProvider`, lee `snapshot`, decodifícalo con `Codable` y pinta según la familia:

| Web | WidgetKit |
| --- | --- |
| `small` | `.systemSmall` |
| `medium` | `.systemMedium` |
| `large` | `.systemLarge` |

5. Usa `.widgetURL(URL(string: "aldia://calendario"))` para abrir la aplicación al pulsar.

## Android (Glance)

1. Añade el puente con `addJavascriptInterface(bridge, "AlDiaWidgets")`, con un método `update` anotado con `@JavascriptInterface`.
2. Guarda el JSON en `DataStore` y llama a `updateAll(context)` en tu `GlanceAppWidget`.
3. Usa `SizeMode.Responsive` con los tamaños 2×2, 4×2 y 4×4, y `actionStartActivity` para abrir la aplicación.

## El cambio de día

La instantánea vale para la fecha `today`. Si la persona no abre la aplicación, a medianoche queda anticuada. Hay dos soluciones:

- **Recomendada:** entregar varias instantáneas por adelantado. `buildWidgetSnapshot(subs, fecha, diseño)` es una función pura y acepta cualquier fecha, así que basta con generar los próximos 14 días y convertirlos en entradas de la línea temporal.
- Portar `chargesInMonth` a Swift y Kotlin. Las pruebas de `tests/domain.test.ts` sirven de especificación.

## Logotipos

Convierte los SVG de `src/assets/logos` a recursos nativos con el mismo nombre que `icon.id`. Para `kind: "initial"`, dibuja la inicial sobre `color`.
