# Mis Finanzas

App web personal para registrar ingresos y gastos. Costo: $0.

## Cómo funciona

- Es un sitio estático (HTML, CSS y JavaScript), sin servidor ni base de datos.
- Los datos se guardan solo en el navegador del dispositivo. Nunca se suben a GitHub.
- No hay sincronización automática entre dispositivos. Para pasar los datos, usa Ajustes > Descargar respaldo y Restaurar respaldo.
- Después de abrirla una vez, funciona sin internet.

## Avisos de Banco de Chile (opcional)

En Ajustes > Conectar mi correo, la app guía la creación de un lector en tu Google Apps Script (gratis). Lee con permiso de solo lectura los avisos de compras, transferencias, pagos de comercios y cuotas de crédito, y devuelve a la app solo fecha, monto y comercio.

- La URL del lector es pública, pero no responde sin la clave secreta que genera la app. El lector guarda solo la huella SHA-256 de la clave. La clave no va en este repositorio ni en los respaldos.
- Ajustes > Pasar al celular muestra un código QR para usar la misma conexión en otro dispositivo. Cada dispositivo guarda sus propios movimientos.
- El pago de la tarjeta de crédito no se importa: las compras ya cuentan como gasto.
- Los abonos y el sueldo solo aparecen si el banco manda un aviso de transferencia recibida.
- Tras cambiar `correo.gs.txt`, hay que volver a copiarlo en Apps Script y publicar una nueva versión de la implementación.

## Publicar en GitHub Pages

1. Crea un repositorio público (Pages gratis lo requiere) y sube esta carpeta.
2. En Settings > Pages elige "Deploy from a branch", rama `main`, carpeta `/docs`.
3. Abre `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

El código queda público; tus movimientos no. No subas tus respaldos al repositorio.

## Instalar en el celular

- Android (Chrome): menú > Instalar aplicación.
- iPhone (Safari): Compartir > Agregar a inicio. Hazlo antes de registrar datos: Safari puede borrar los de una página que no se usa en varios días.

## Desarrollo

- Probar: `python -m http.server 8123 --directory docs` y abrir http://localhost:8123
- Pruebas: `node pruebas.mjs` y `node pruebas-correo.mjs`
