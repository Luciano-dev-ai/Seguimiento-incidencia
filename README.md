# Seguimiento de Sprint

App estatica en `html + css + javascript` para registrar incidencias, moverlas por el flujo del sprint y medir tiempos por estado.

## Como usarla

1. Abri `index.html` en el navegador.
2. Usa la barra superior para navegar entre `Dashboard`, `Tablero` y `Nueva incidencia`.
3. Crea o edita incidencias desde el formulario.
4. Move las tarjetas desde el tablero o cambiando el estado en el formulario.
5. Exporta un archivo `.json` cuando quieras guardar una copia o compartirla.
6. Importa ese `.json` para recuperar la informacion en otro navegador o PC.

## Como guarda la informacion

- La app guarda automaticamente en el navegador usando JSON dentro de `localStorage`.
- Ademas permite exportar e importar archivos `.json`.

## Flujo incluido

- `To do`
- `En curso`
- `Revision funcional`
- `Revision de codigo (Lucas)`
- `Revision de codigo (Alejandro)`
- `A implementar`
- `Bloqueada`
- `Finalizada`
