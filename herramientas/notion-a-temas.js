// Convierte las tareas de los Consejos (leídas de Notion) en reuniones-datos.js.
//
// Entrada: herramientas/notion-entrada.json, con esta forma:
//   { "ECOA.RE Directorio": [filas], "GIGNiT": [filas] }
// Cada fila es tal cual la devuelve Notion: Tarea, Responsable, Estado,
// "date:Vence:start" y url.
//
// Si algo no cierra, corta con ERROR y no toca el archivo que ya está:
// mejor datos viejos que datos rotos.
const fs = require('fs');
const path = require('path');

const ENTRADA = path.join(__dirname, 'notion-entrada.json');
const DESTINO = path.join(__dirname, '..', 'reuniones-datos.js');
const CONSEJOS = ['ECOA.RE Directorio', 'GIGNiT'];
const ESTADOS = {
  'Sin empezar': '❌ Sin empezar',
  'En proceso':  '✏️ En proceso',
  'Hecho':       '✅️ Hecho',
  'No llegué':   '🔴 No llegué',
};
const VENTANA = 7;   // días: cuánto se siguen mostrando las hechas

function error(m) { console.log('ERROR: ' + m); process.exit(2); }

if (!fs.existsSync(ENTRADA)) error('no llegaron las tareas de Notion.');
const crudo = fs.readFileSync(ENTRADA, 'utf8');
fs.unlinkSync(ENTRADA);   // se usa una sola vez: nunca publicar una lectura vieja
let datos;
try { datos = JSON.parse(crudo); } catch (e) { error('las tareas de Notion llegaron mal escritas.'); }

const ahora = new Date();
const hoy = [ahora.getFullYear(), ahora.getMonth() + 1, ahora.getDate()]
  .map(n => String(n).padStart(2, '0')).join('-');
const diasDesdeHoy = iso => Math.round((new Date(iso + 'T12:00:00') - new Date(hoy + 'T12:00:00')) / 86400000);

const lineas = [];
const temas = [];
for (const reunion of CONSEJOS) {
  const filas = datos[reunion];
  if (!Array.isArray(filas) || !filas.length) error('no vino ninguna tarea del Consejo ' + reunion + '.');
  for (const f of filas) {
    const tema = String(f.Tarea || '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim();
    if (!tema) continue;
    const id = (String(f.url || '').match(/([0-9a-f]{32})(?:\?.*)?$/) || [])[1];
    if (!id) error('una tarea de ' + reunion + ' vino sin su dirección de Notion.');
    const iso = String(f['date:Vence:start'] || '').slice(0, 10);
    if (iso && !/^\d{4}-\d{2}-\d{2}$/.test(iso)) error('una fecha de ' + reunion + ' vino rota.');
    // Las hechas viejas no entran: taparían lo que importa.
    if (f.Estado === 'Hecho' && (!iso || Math.abs(diasDesdeHoy(iso)) > VENTANA)) continue;
    const t = {
      reunion, id,
      estado: ESTADOS[f.Estado] || f.Estado || '',
      tema, tarea: '',
      responsable: f.Responsable || '',
      vence: iso ? iso.split('-').reverse().map(Number).join('/') : '',
    };
    temas.push(t);
    lineas.push('  ' + JSON.stringify(t) + ',');
  }
}
lineas.sort();   // el orden en que Notion las devuelve no cuenta como cambio

const viejo = fs.existsSync(DESTINO) ? fs.readFileSync(DESTINO, 'utf8') : '';
if (viejo.split(/\r?\n/).filter(l => l.startsWith('  {')).join('\n') === lineas.join('\n')) {
  console.log('SIN-CAMBIOS\nPARA-MARCE: nada');
  process.exit(0);
}

fs.writeFileSync(DESTINO, `// Temas de reunión — GENERADO AUTOMÁTICAMENTE, no editar a mano.
// Sale de las "Tareas del Consejo" de Notion (ECOA.RE y GIGNiT).
// Lo regenera herramientas/actualizar-reuniones.sh

const REUNIONES_ACTUALIZADO = '${hoy}';
const REUNIONES = ${JSON.stringify(CONSEJOS)};

const TEMAS = [
${lineas.join('\n')}
];
`);
console.log('CAMBIO: ' + lineas.length + ' temas');

// Nuevos para Marce: los que no estaban antes, abiertos, suyos o de todos.
const nuevos = temas.filter(t => /^(Marce|Todos)/.test(t.responsable)
  && !/Hecho/.test(t.estado) && !viejo.includes(t.id));
if (!nuevos.length) console.log('PARA-MARCE: nada');
for (const t of nuevos) console.log(`PARA-MARCE: ${t.reunion} · ${t.tema} · ${t.vence ? 'vence ' + t.vence : 'sin fecha'}`);
