#!/bin/sh
# Pasa a la app las tareas de los Consejos leídas de Notion y publica,
# pero SÓLO si algo cambió.
#
#   sh ".../herramientas/actualizar-reuniones.sh"
#
# Antes hay que dejar las filas de Notion en herramientas/notion-entrada.json
# (ver notion-a-temas.js). El comando va siempre igual, sin nada variable, para
# que la tarea automática no pida un permiso nuevo en cada corrida.
set -e
cd "$(dirname "$0")/.."

salida=$(node herramientas/notion-a-temas.js) || { echo "$salida"; exit 2; }
case "$salida" in
  SIN-CAMBIOS*) echo "$salida"; exit 0 ;;
esac

# Subir la versión hace que los teléfonos bajen la copia nueva en vez de
# quedarse con la vieja guardada. Ya pasó una vez: sin esto, no llega.
sh herramientas/subir-version.sh

git add reuniones-datos.js index.html sw.js
git commit -q -m "Actualiza los temas de reunión desde Notion ($(date +%d/%m/%Y))

Regenerado por herramientas/actualizar-reuniones.sh.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push -q || { echo "ERROR: los temas se actualizaron en la compu pero no se pudieron publicar."; exit 3; }
echo "PUBLICADO"
echo "$salida"
