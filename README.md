# Mis Finanzas

App web personal para registrar ingresos y gastos. Costo: $0.

## Cómo funciona

- Es un sitio estático (HTML, CSS y JavaScript), sin servidor ni base de datos.
- Los datos se guardan solo en el navegador del dispositivo. Nunca se suben a GitHub.
- No hay sincronización automática entre dispositivos. Para pasar los datos, usa Ajustes > Descargar respaldo y Restaurar respaldo.
- Después de abrirla una vez, funciona sin internet.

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
- Pruebas de la lógica: `node pruebas.mjs`
