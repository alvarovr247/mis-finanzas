// Versión de la app. Súbela cada vez que publiques cambios.
const VERSION_APP = '1.3.1';

// ===== Utilidades =====

// Herramienta del navegador que da formato de euros al estilo español.
const formatoEuros = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  useGrouping: 'always'
});

// Convierte céntimos (número entero) en texto con formato de euros.
// Ejemplo: formatearEuros(123456) devuelve "1.234,56 €"
function formatearEuros(centimos) {
  return formatoEuros.format(centimos / 100);
}

// Convierte céntimos en el texto que se escribe en el campo Importe.
// Ejemplo: centimosATexto(123456) devuelve "1234,56"
function centimosATexto(centimos) {
  return (centimos / 100).toFixed(2).replace('.', ',');
}

// Devuelve el mes y el año con la primera letra en mayúscula.
// Ejemplo: "Octubre de 2026"
function nombreDelMes(fecha) {
  const texto = fecha.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Pinta un importe en verde si es positivo, en rojo si es negativo
// y en color normal si es cero.
function colorearSegunSigno(elemento, centimos) {
  elemento.classList.remove('positivo', 'negativo');

  if (centimos > 0) {
    elemento.classList.add('positivo');
  } else if (centimos < 0) {
    elemento.classList.add('negativo');
  }
}

// Fecha de hoy en el formato que usan los campos de fecha: "AAAA-MM-DD".
// Usamos la hora local del teléfono (no la hora universal) para que,
// cerca de medianoche, no aparezca el día equivocado.
function fechaDeHoy() {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0'); // los meses empiezan en 0
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

// Convierte "2026-10-23" en un texto corto como "23 oct 2026".
function formatearFechaCorta(textoFecha) {
  const [anio, mes, dia] = textoFecha.split('-').map(Number);
  const fecha = new Date(anio, mes - 1, dia); // fecha local, sin líos de zonas horarias
  return fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Convierte lo que escribe el usuario en céntimos (número entero).
// Acepta: "12", "12,5", "12,50", "12.50", "1.234,56", "1234,56 €"
// Devuelve null si el texto no es un importe válido.
function convertirACentimos(texto) {
  let limpio = texto.trim().replace(/€/g, '').replace(/\s/g, '');

  if (limpio.includes(',') && limpio.includes('.')) {
    // Formato español con miles: "1.234,56" -> quitamos los puntos
    limpio = limpio.replace(/\./g, '');
  }
  limpio = limpio.replace(',', '.'); // la coma decimal pasa a ser punto

  // Solo números, con 1 o 2 decimales opcionales. Nada de letras ni signos.
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) {
    return null;
  }

  // Separamos euros y céntimos y los sumamos como ENTEROS (sin decimales = exacto)
  const [euros, decimales = ''] = limpio.split('.');
  const centimos = Number(euros) * 100 + Number(decimales.padEnd(2, '0'));

  if (!Number.isSafeInteger(centimos)) {
    return null; // número absurdamente grande
  }
  return centimos;
}

// Crea un identificador único para cada movimiento.
function crearId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Cuánto suma (+) o resta (−) un movimiento al dinero de tu cuenta.
// Es la ÚNICA regla sobre esto en toda la app: úsala siempre.
function efectoEnCuenta(mov) {
  if (mov.tipo === 'ingreso') {
    return mov.importe;
  }
  if (mov.tipo === 'apartado' && mov.sentido === 'entrada') {
    return mov.importe; // recuperas dinero del ahorro o la inversión
  }
  return -mov.importe; // gastos y dinero que apartas
}
// ===== Categorías =====

// Categoría especial: mueve la cuenta, pero no cuenta como gasto ni ingreso
const NO_APLICA = 'No aplica';

const categorias = {
  gasto: ['Vivienda', 'Alimentación', 'Transporte', 'Ocio', 'Suscripciones', 'Salud', 'Otros gastos', NO_APLICA],
  ingreso: ['Nómina', 'Otros ingresos', NO_APLICA],
  apartado: ['Ahorro', 'Inversión']
};

// ¿Cuenta este movimiento como gasto/ingreso en panel, informes y presupuestos?
// (Son la ÚNICA regla sobre esto: úsalas siempre.)
function cuentaComoGasto(mov) {
  return mov.tipo === 'gasto' && mov.categoria !== NO_APLICA;
}

function cuentaComoIngreso(mov) {
  return mov.tipo === 'ingreso' && mov.categoria !== NO_APLICA;
}

// Rellena el desplegable con las categorías del tipo elegido ('gasto' o 'ingreso')
function rellenarCategorias(tipo) {
  const desplegable = document.getElementById('campo-categoria');
  desplegable.innerHTML = ''; // vacía las opciones anteriores

  for (const nombre of categorias[tipo]) {
    const opcion = document.createElement('option');
    opcion.value = nombre;
    opcion.textContent = nombre;
    desplegable.appendChild(opcion);
  }
}

// Prepara el formulario según el tipo: categorías y, si es "apartado", el sentido
function actualizarCamposSegunTipo(tipo) {
  rellenarCategorias(tipo);
  document.getElementById('bloque-sentido').hidden = tipo !== 'apartado';
  actualizarCampoObjetivo();
}

// Muestra "Objetivo de ahorro" solo si apartas a "Ahorro" y tienes objetivos
// Muestra "Cuenta de inversión" solo si apartas a "Inversión" y tienes cuentas de inversión
function actualizarCampoActivo() {
  const tipo = formulario.elements.tipo.value;
  const categoria = document.getElementById('campo-categoria').value;
  const cuentas = patrimonio.activos.filter((activo) => TIPOS_INVERTIDOS.includes(activo.tipo));
  const mostrar = tipo === 'apartado' && categoria === 'Inversión' && cuentas.length > 0;

  document.getElementById('bloque-activo').hidden = !mostrar;
  if (!mostrar) {
    return;
  }

  const opciones = [{ valor: '', texto: 'Sin cuenta concreta' }];
  for (const cuenta of cuentas) {
    opciones.push({ valor: cuenta.id, texto: cuenta.nombre });
  }
  rellenarDesplegable(document.getElementById('campo-activo'), opciones);
}

function actualizarCampoObjetivo() {
   actualizarCampoActivo(); // también la cuenta de inversión
  const tipo = formulario.elements.tipo.value;
  const categoria = document.getElementById('campo-categoria').value;
  const mostrar = tipo === 'apartado' && categoria === 'Ahorro' && objetivos.length > 0;

  document.getElementById('bloque-objetivo').hidden = !mostrar;
  if (!mostrar) {
    return;
  }

  const opciones = [{ valor: '', texto: 'Sin objetivo' }];
  for (const objetivo of objetivos) {
    opciones.push({ valor: objetivo.id, texto: objetivo.nombre });
  }
  rellenarDesplegable(document.getElementById('campo-objetivo'), opciones);
}
// ===== Datos =====

// Nombre del "cajón" donde guardamos los datos en el almacenamiento del navegador
const CLAVE_ALMACEN = 'mis-finanzas';
const VERSION_DATOS = 1;

// Lee los movimientos guardados. Si no hay ninguno, devuelve una lista vacía.
function cargarMovimientos() {
  const texto = localStorage.getItem(CLAVE_ALMACEN);
  if (!texto) {
    return []; // primera vez que se abre la app
  }

  try {
    const datos = JSON.parse(texto);
    if (Array.isArray(datos.movimientos)) {
      return datos.movimientos;
    }
    throw new Error('Formato desconocido');
  } catch (error) {
    // Si los datos estuvieran dañados, guardamos una copia aparte
    // ANTES de seguir, para no perderlos al sobrescribir.
    console.error('No se pudieron leer los datos guardados:', error);
    localStorage.setItem(CLAVE_ALMACEN + ':copia-danada', texto);
    alert('No se pudieron leer tus datos guardados. Se ha guardado una copia de seguridad interna.');
    return [];
  }
}
// Reúne TODOS los datos de la app en un solo objeto.
// Se usa para guardar en el almacenamiento y para exportar copias.
function obtenerDatosCompletos() {
  return {
    version: VERSION_DATOS,
    movimientos: movimientos,
    ajusteCuenta: ajusteCuenta,
    presupuestos: presupuestos,
    objetivos: objetivos,
        patrimonio: patrimonio,
    categorias: { gasto: categorias.gasto, ingreso: categorias.ingreso }
  };
}

// Guarda todos los movimientos. Devuelve true si ha ido bien y false si ha fallado.
function guardarMovimientos() {
  try {
           const datos = obtenerDatosCompletos();
    localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(datos));
    return true;
  } catch (error) {
    console.error('No se pudieron guardar los datos:', error);
    return false;
  }
}

// Al abrir la app, cargamos lo que hubiera guardado
const movimientos = cargarMovimientos();

// Lo último que nos dijiste que tenías en la cuenta, y cuándo:
// { importe: 125030, fecha: '2026-10-23', momento: 1792745000000 }  (o null si nunca)
function cargarAjusteCuenta() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_ALMACEN));
    return datos && datos.ajusteCuenta ? datos.ajusteCuenta : null;
  } catch (error) {
    return null;
  }
}
let ajusteCuenta = cargarAjusteCuenta();

// Límite mensual de cada categoría, en céntimos. Ejemplo: { 'Alimentación': 30000, 'Ocio': 10000 }
function cargarPresupuestos() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_ALMACEN));
    return datos && datos.presupuestos ? datos.presupuestos : {};
  } catch (error) {
    return {};
  }
}
let presupuestos = cargarPresupuestos();

// Objetivos de ahorro. Ejemplo:
// [{ id: 'abc', nombre: 'Viaje a Japón', meta: 150000, ahorrado: 45000, fechaLimite: '2027-06-01' }]
function cargarObjetivos() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_ALMACEN));
    return datos && Array.isArray(datos.objetivos) ? datos.objetivos : [];
  } catch (error) {
    return [];
  }
}
let objetivos = cargarObjetivos();

// Patrimonio: activos (con su valor actual) e historial mensual (lección 40). Ejemplo:
// { activos: [{ id, nombre: 'Fondo S&P 500', tipo: 'fondos', valor: 250000, actualizado: '2026-12-09' }],
//   historial: [] }
function cargarPatrimonio() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_ALMACEN));
    const guardado = datos && datos.patrimonio;
    if (guardado && Array.isArray(guardado.activos)) {
      return {
        activos: guardado.activos,
        historial: Array.isArray(guardado.historial) ? guardado.historial : []
      };
    }
  } catch (error) {
    // si algo falla, empezamos con un patrimonio vacío
  }
  return { activos: [], historial: [] };
}
let patrimonio = cargarPatrimonio();
// Categorías de la app tal como venían de fábrica (antes de personalizarlas)
const CATEGORIAS_POR_DEFECTO = { gasto: [...categorias.gasto], ingreso: [...categorias.ingreso] };

// Aplica unas categorías guardadas (o las de fábrica si no hay o están mal)
function aplicarCategoriasGuardadas(guardadas) {
  const esValida = (lista) => Array.isArray(lista) && lista.every((nombre) => typeof nombre === 'string');

  categorias.gasto = guardadas && esValida(guardadas.gasto) ? [...guardadas.gasto] : [...CATEGORIAS_POR_DEFECTO.gasto];
  categorias.ingreso = guardadas && esValida(guardadas.ingreso) ? [...guardadas.ingreso] : [...CATEGORIAS_POR_DEFECTO.ingreso];

  // Las categorías de reserva tienen que existir siempre
  if (!categorias.gasto.includes('Otros gastos')) {
    categorias.gasto.push('Otros gastos');
  }
  if (!categorias.ingreso.includes('Otros ingresos')) {
    categorias.ingreso.push('Otros ingresos');
  }

  // "No aplica" siempre existe y siempre va al final
  for (const tipo of ['gasto', 'ingreso']) {
    categorias[tipo] = categorias[tipo].filter((nombre) => nombre !== NO_APLICA);
    categorias[tipo].push(NO_APLICA);
  }
}
try {
  const datosGuardados = JSON.parse(localStorage.getItem(CLAVE_ALMACEN));
  aplicarCategoriasGuardadas(datosGuardados ? datosGuardados.categorias : null);
} catch (error) {
  aplicarCategoriasGuardadas(null);
}
// Pedimos al sistema que no borre nuestros datos para liberar espacio.
// (Solo está disponible cuando la app se abre por https; ahora no hará nada.)
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist();
}

// ===== Cálculos =====

// Calcula las cifras del panel a partir de una lista de movimientos.
// 'hoyTexto' es la fecha de hoy en formato "AAAA-MM-DD".
// Solo calcula: no toca la pantalla (así podemos probarla por separado).
function calcularResumen(lista, hoyTexto) {
  const mesActual = hoyTexto.slice(0, 7); // "2026-10-23" -> "2026-10"

  let saldo = 0;
  let ingresosMes = 0;
  let gastosMes = 0;

  for (const mov of lista) {
    // Saldo: todo lo que haya ocurrido hasta hoy (incluido)
    if (mov.fecha <= hoyTexto) {
      saldo += efectoEnCuenta(mov);
    }

    // Totales del mes en curso (lo apartado NO cuenta como ingreso ni gasto)
    if (mov.fecha.startsWith(mesActual)) {
      if (cuentaComoIngreso(mov)) {
        ingresosMes += mov.importe;
      } else if (cuentaComoGasto(mov)) {
        gastosMes += mov.importe;
      }
    }
  }

  return {
    saldo: saldo,
    ingresosMes: ingresosMes,
    gastosMes: gastosMes,
    balanceMes: ingresosMes - gastosMes
  };
}

// ===== Panel principal =====

// Calcula el dinero que hay en la cuenta: lo que nos dijiste + lo que ha pasado después.
// Solo calcula: no toca la pantalla. Devuelve null si nunca nos lo has dicho.
function calcularDineroEnCuenta(lista, ajuste, hoyTexto) {
  if (!ajuste) {
    return null;
  }

  let total = ajuste.importe;

  for (const mov of lista) {
    if (mov.fecha > hoyTexto) {
      continue; // movimientos futuros: todavía no han pasado
    }

    // ¿Ocurrió DESPUÉS del ajuste?
    // - Si es de un día posterior: sí.
    // - Si es del mismo día: solo si lo apuntaste después de ajustar.
    // - Si es de un día anterior: no (tu banco ya lo tenía descontado).
    const creado = mov.creado || 0; // los antiguos no tienen fecha de creación
    const esPosterior = mov.fecha > ajuste.fecha ||
                        (mov.fecha === ajuste.fecha && creado > ajuste.momento);

    if (esPosterior) {
      total += efectoEnCuenta(mov);
    }
  }

  return total;
}

function mostrarPanel() {
  const hoyTexto = fechaDeHoy();
  document.getElementById('mes-actual').textContent = nombreDelMes(new Date());

  // --- Dinero en cuenta ---
  const elementoCuenta = document.getElementById('dinero-cuenta');
  const pistaCuenta = document.getElementById('pista-cuenta');
  const dinero = calcularDineroEnCuenta(movimientos, ajusteCuenta, hoyTexto);

  if (dinero === null) {
    elementoCuenta.textContent = '—';
    colorearSegunSigno(elementoCuenta, 0);
    pistaCuenta.textContent = 'Toca para indicar cuánto tienes en tu cuenta';
  } else {
    elementoCuenta.textContent = formatearEuros(dinero);
    colorearSegunSigno(elementoCuenta, dinero < 0 ? dinero : 0); // rojo solo si es negativo
    pistaCuenta.textContent = `Ajustado el ${formatearFechaCorta(ajusteCuenta.fecha)} · Toca para corregir`;
  }

  // --- Resumen del mes ---
  const resumen = calcularResumen(movimientos, hoyTexto);
  const elementoBalance = document.getElementById('balance-mes');

  document.getElementById('ingresos-mes').textContent = formatearEuros(resumen.ingresosMes);
  document.getElementById('gastos-mes').textContent = formatearEuros(resumen.gastosMes);

  elementoBalance.textContent = formatearEuros(resumen.balanceMes);
  colorearSegunSigno(elementoBalance, resumen.balanceMes);
}

// Redibuja todo lo que depende de los datos: el panel y la lista
function actualizarPantalla() {
  mostrarPanel();
  mostrarMovimientos();
  mostrarInformes();
  mostrarPatrimonio();
  mostrarAhorroEInversion();
  mostrarPresupuestos();
  mostrarObjetivos();
}
// ===== Gráfico: gastos por categoría =====

// Color de cada categoría (se usará en todos los gráficos)
const COLORES_CATEGORIA = {
  'Vivienda': '#5b8cff',
  'Alimentación': '#34c759',
  'Transporte': '#ff9f0a',
  'Ocio': '#bf5af2',
  'Suscripciones': '#ff375f',
  'Salud': '#40c8e0',
  'Otros gastos': '#8e8e93',
  'Nómina': '#00c7be',
  'Otros ingresos': '#66d4cf',
  'Ahorro': '#0a84ff',
  'Inversión': '#5e5ce6',
  'No aplica': '#aeaeb2'
};
const COLOR_POR_DEFECTO = '#8e8e93';

// Suma los gastos de un mes ("AAAA-MM") por categoría, de mayor a menor.
// Solo calcula: no toca la pantalla.
function calcularGastosPorCategoria(lista, mes) {
  const totales = new Map();

  for (const mov of lista) {
    if (!cuentaComoGasto(mov) || !mov.fecha.startsWith(mes)) {
      continue; // nos saltamos ingresos y gastos de otros meses
    }
    totales.set(mov.categoria, (totales.get(mov.categoria) || 0) + mov.importe);
  }

  const resultado = [];
  for (const [categoria, importe] of totales) {
    resultado.push({ categoria, importe });
  }
  return resultado.sort((a, b) => b.importe - a.importe);
}

// Dibuja las barras en la tarjeta del panel
function mostrarGraficoCategorias() {
  const contenedor = document.getElementById('grafico-categorias');
  contenedor.innerHTML = '';

  const mesActual = fechaDeHoy().slice(0, 7);
  const datos = calcularGastosPorCategoria(movimientos, mesActual);

  if (datos.length === 0) {
    const vacio = document.createElement('p');
    vacio.className = 'grafico-vacio';
    vacio.textContent = 'Todavía no hay gastos este mes.';
    contenedor.appendChild(vacio);
    return;
  }

  // Total de gastos del mes, para calcular porcentajes
  let total = 0;
  for (const dato of datos) {
    total += dato.importe;
  }

  for (const dato of datos) {
    const porcentaje = Math.round((dato.importe * 100) / total);

    const fila = document.createElement('div');

    // Línea de texto: nombre a la izquierda, importe y % a la derecha
    const texto = document.createElement('div');
    texto.className = 'fila-categoria-texto';

    const nombre = document.createElement('span');
    nombre.textContent = dato.categoria;

    const cantidad = document.createElement('span');
    cantidad.className = 'cantidad';
    cantidad.textContent = `${formatearEuros(dato.importe)} · ${porcentaje} %`;

    texto.append(nombre, cantidad);

    // La barra: una caja gris con otra de color dentro, tan ancha como el %
    const fondo = document.createElement('div');
    fondo.className = 'barra-fondo';

    const barra = document.createElement('div');
    barra.className = 'barra';
    barra.style.width = Math.max(porcentaje, 2) + '%'; // mínimo 2 % para que siempre se vea
    barra.style.background = colorDeCategoria(dato.categoria);

    fondo.appendChild(barra);
    fila.append(texto, fondo);
    contenedor.appendChild(fila);
  }
}
// ===== Lista de movimientos =====

const filtroMes = document.getElementById('filtro-mes');
const filtroCategoria = document.getElementById('filtro-categoria');

// Rellena un desplegable con una lista de opciones { valor, texto }.
// Si la opción que estaba elegida sigue existiendo, la mantiene.
function rellenarDesplegable(desplegable, opciones) {
  const elegido = desplegable.value;
  desplegable.innerHTML = '';

  for (const datos of opciones) {
    const opcion = document.createElement('option');
    opcion.value = datos.valor;
    opcion.textContent = datos.texto;
    desplegable.appendChild(opcion);
  }

  if (opciones.some((datos) => datos.valor === elegido)) {
    desplegable.value = elegido;
  }
}

// Prepara las opciones de los filtros según los movimientos que existen
function rellenarFiltros() {
  // Meses: el actual + todos los que tengan movimientos (más reciente primero)
  const meses = new Set([fechaDeHoy().slice(0, 7)]);
  for (const mov of movimientos) {
    meses.add(mov.fecha.slice(0, 7)); // "2026-10-23" -> "2026-10"
  }
  const mesesOrdenados = [...meses].sort().reverse();

  const opcionesMes = [{ valor: 'todos', texto: 'Todos los meses' }];
  for (const mes of mesesOrdenados) {
    const [anio, numeroMes] = mes.split('-').map(Number);
    opcionesMes.push({ valor: mes, texto: nombreDelMes(new Date(anio, numeroMes - 1, 1)) });
  }
  rellenarDesplegable(filtroMes, opcionesMes);

  // Categorías: las de la app + cualquier otra que aparezca en tus movimientos
  const nombres = new Set([...categorias.gasto, ...categorias.ingreso]);
  for (const mov of movimientos) {
    nombres.add(mov.categoria);
  }

  const opcionesCategoria = [{ valor: 'todas', texto: 'Todas las categorías' }];
  for (const nombre of nombres) {
    opcionesCategoria.push({ valor: nombre, texto: nombre });
  }
  rellenarDesplegable(filtroCategoria, opcionesCategoria);
}

// Muestra el mensaje gris de "no hay nada" dentro de la lista
function mostrarListaVacia(lista, titulo, pista) {
  const vacio = document.createElement('div');
  vacio.className = 'lista-vacia';

  const parrafoTitulo = document.createElement('p');
  parrafoTitulo.textContent = titulo;

  const parrafoPista = document.createElement('p');
  parrafoPista.className = 'pista';
  parrafoPista.textContent = pista;

  vacio.append(parrafoTitulo, parrafoPista);
  lista.appendChild(vacio);
}

// Crea la fila de un movimiento: icono, categoría, descripción e importe
function crearFilaMovimiento(mov) {
  const fila = document.createElement('div');
  fila.className = 'movimiento';

  // Icono: círculo de color con la inicial de la categoría
  const icono = document.createElement('div');
  icono.className = 'icono-categoria';
  icono.textContent = mov.categoria.charAt(0).toUpperCase();
  icono.style.background = colorDeCategoria(mov.categoria);

  // Centro: categoría y, debajo, la descripción (o el tipo si no hay)
  const info = document.createElement('div');
  info.className = 'movimiento-info';

  const categoria = document.createElement('p');
  categoria.className = 'movimiento-categoria';
  categoria.textContent = mov.categoria;

  const detalle = document.createElement('p');
  detalle.className = 'movimiento-detalle';
  if (mov.descripcion) {
    detalle.textContent = mov.descripcion;
  } else if (mov.tipo === 'apartado') {
    detalle.textContent = mov.sentido === 'entrada' ? 'Recuperado' : 'Apartado';
  } else {
    detalle.textContent = mov.tipo === 'ingreso' ? 'Ingreso' : 'Gasto';
  }

  info.append(categoria, detalle);

  // Derecha: el importe con signo y color
  const importe = document.createElement('p');
  importe.className = 'movimiento-importe';
  const efecto = efectoEnCuenta(mov);
  importe.textContent = (efecto > 0 ? '+' : '') + formatearEuros(efecto);
  if (mov.tipo === 'apartado') {
    importe.classList.add('apartado'); // en azul: ni gasto ni ingreso
  } else if (mov.categoria === NO_APLICA) {
    importe.classList.add('neutro');   // en gris: no cuenta en las estadísticas
  } else {
    importe.classList.add(efecto > 0 ? 'positivo' : 'negativo');
  }

  fila.append(icono, info, importe);

  // Al tocar la fila, abrimos el formulario para editar ESTE movimiento
  fila.addEventListener('click', () => abrirFormulario(mov));

  return fila;
}

// Texto del encabezado de cada día: "Hoy", "Ayer" o "Lunes, 20 de octubre"
function etiquetaDia(fechaTexto, hoyTexto) {
  if (fechaTexto === hoyTexto) {
    return 'Hoy';
  }
  if (fechaTexto === restarDias(hoyTexto, 1)) {
    return 'Ayer';
  }
  const [anio, mes, dia] = fechaTexto.split('-').map(Number);
  const opciones = { weekday: 'long', day: 'numeric', month: 'long' };
  if (anio !== Number(hoyTexto.slice(0, 4))) {
    opciones.year = 'numeric'; // de otro año: lo indicamos
  }
  const texto = new Date(anio, mes - 1, dia).toLocaleDateString('es-ES', opciones);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Dibuja la lista aplicando los filtros elegidos
function mostrarMovimientos() {
  rellenarFiltros();

  const lista = document.getElementById('lista-movimientos');
  const resumenFiltro = document.getElementById('resumen-filtro');
  lista.innerHTML = ''; // vaciamos y volvemos a dibujar

  const mes = filtroMes.value;
  const categoria = filtroCategoria.value;

  // Nos quedamos solo con los movimientos que cumplen los dos filtros
  const filtrados = movimientos.filter((mov) => {
    const cumpleMes = mes === 'todos' || mov.fecha.startsWith(mes);
    const cumpleCategoria = categoria === 'todas' || mov.categoria === categoria;
    return cumpleMes && cumpleCategoria;
  });

  if (filtrados.length === 0) {
    resumenFiltro.textContent = '';
    if (movimientos.length === 0) {
      mostrarListaVacia(lista, 'Todavía no hay movimientos.', 'Pulsa el botón + para añadir el primero.');
    } else {
      mostrarListaVacia(lista, 'No hay movimientos con estos filtros.', 'Prueba con otro mes o categoría.');
    }
    return;
  }

  // Resumen: cuántos hay y cuánto suman (ingresos − gastos)
  let total = 0;
  for (const mov of filtrados) {
    total += mov.tipo === 'ingreso' ? mov.importe : -mov.importe;
  }
  const palabra = filtrados.length === 1 ? 'movimiento' : 'movimientos';
  resumenFiltro.textContent = `${filtrados.length} ${palabra} · Total: ${formatearEuros(total)}`;

  // Los más recientes primero (y, dentro del mismo día, el último añadido arriba)
  const ordenados = [...filtrados].reverse().sort((a, b) => b.fecha.localeCompare(a.fecha));

  // Dibujamos las filas, con un encabezado cada vez que cambia el día
  const hoyTexto = fechaDeHoy();
  let diaAnterior = null;

  for (const mov of ordenados) {
    if (mov.fecha !== diaAnterior) {
      const encabezado = document.createElement('p');
      encabezado.className = 'encabezado-dia';
      encabezado.textContent = etiquetaDia(mov.fecha, hoyTexto);
      lista.appendChild(encabezado);
      diaAnterior = mov.fecha;
    }
    lista.appendChild(crearFilaMovimiento(mov));
  }
}

// Al cambiar un filtro, redibujamos la lista
filtroMes.addEventListener('change', mostrarMovimientos);
filtroCategoria.addEventListener('change', mostrarMovimientos);

// ===== Formulario =====

const dialogo = document.getElementById('dialogo-movimiento');
const formulario = document.getElementById('formulario-movimiento');

// NUEVO: id del movimiento que se está editando (null = creando uno nuevo)
let idEditando = null;

// Abre el formulario. Si recibe un movimiento, lo rellena para editarlo.
function abrirFormulario(movimiento) {
  formulario.reset(); // deja todos los campos vacíos
  mostrarError('');

  const titulo = document.getElementById('titulo-formulario');
  const botonEliminar = document.getElementById('boton-eliminar');

  if (movimiento) {
    // Modo EDITAR: rellenamos los campos con sus datos
    idEditando = movimiento.id;
    titulo.textContent = 'Editar movimiento';
    botonEliminar.hidden = false;

    formulario.elements.tipo.value = movimiento.tipo;
    actualizarCamposSegunTipo(movimiento.tipo);
    document.getElementById('campo-sentido').value = movimiento.sentido || 'salida';
    document.getElementById('campo-importe').value = centimosATexto(movimiento.importe);
    document.getElementById('campo-fecha').value = movimiento.fecha;
    document.getElementById('campo-categoria').value = movimiento.categoria;
        // Si su categoría ya no existe (la eliminaste), la añadimos solo para este movimiento
    const desplegableCategoria = document.getElementById('campo-categoria');
    if (desplegableCategoria.value !== movimiento.categoria) {
      const opcion = document.createElement('option');
      opcion.value = movimiento.categoria;
      opcion.textContent = movimiento.categoria;
      desplegableCategoria.appendChild(opcion);
      desplegableCategoria.value = movimiento.categoria;
    }
    document.getElementById('campo-descripcion').value = movimiento.descripcion;
        actualizarCampoObjetivo();
    document.getElementById('campo-objetivo').value = movimiento.objetivoId || '';
        document.getElementById('campo-activo').value = movimiento.activoId || '';
  } else {
    // Modo NUEVO
    idEditando = null;
    titulo.textContent = 'Nuevo movimiento';
    botonEliminar.hidden = true;

    document.getElementById('campo-fecha').value = fechaDeHoy();
    actualizarCamposSegunTipo('gasto');
  }

  dialogo.showModal();
}

function cerrarFormulario() {
  dialogo.close();
}

// Muestra un mensaje en rojo dentro del formulario (o lo borra si es '')
function mostrarError(mensaje) {
  document.getElementById('mensaje-error').textContent = mensaje;
}

// ----- Menú del botón + -----
const menuAnadir = document.getElementById('menu-anadir');

// "Cuando pulsen el botón +, abre el menú de opciones"
document.getElementById('boton-anadir').addEventListener('click', () => menuAnadir.showModal());

// Opción: añadir a mano
document.getElementById('opcion-manual').addEventListener('click', () => {
  menuAnadir.close();
  abrirFormulario();
});
// Opción: importar un extracto del banco en Excel
document.getElementById('opcion-extracto').addEventListener('click', () => {
  menuAnadir.close();
  document.getElementById('entrada-extracto').click();
});

// Opción: importar desde captura (abre las fotos del iPhone)
document.getElementById('opcion-captura').addEventListener('click', () => {
  menuAnadir.close();
  entradaCaptura.click();
});

// Tocar fuera del menú (en la zona oscura) también lo cierra
menuAnadir.addEventListener('click', (evento) => {
  if (evento.target === menuAnadir) {
    menuAnadir.close();
  }
});

// "Cuando pulsen Cancelar, ciérralo"
document.getElementById('boton-cancelar').addEventListener('click', cerrarFormulario);

// Al cambiar entre Gasto e Ingreso, cambian las categorías
formulario.addEventListener('change', (evento) => {
  if (evento.target.name === 'tipo') {
    actualizarCamposSegunTipo(evento.target.value);
  }
  if (evento.target.id === 'campo-categoria') {
    actualizarCampoObjetivo(); // al cambiar entre Ahorro e Inversión
  }
});

// Al pulsar Guardar: leemos, comprobamos y guardamos (nuevo o editado)
formulario.addEventListener('submit', (evento) => {
  evento.preventDefault(); // evita que la página se recargue

  const datos = new FormData(formulario);
  const importe = convertirACentimos(datos.get('importe'));
  const fecha = datos.get('fecha');

  // Comprobaciones: si algo falla, avisamos y NO guardamos
  if (importe === null) {
    mostrarError('Escribe un importe válido, por ejemplo 12,50');
    return;
  }
  if (importe === 0) {
    mostrarError('El importe tiene que ser mayor que 0');
    return;
  }
  if (!fecha) {
    mostrarError('Elige una fecha');
    return;
  }

      const tipo = datos.get('tipo');
  const categoria = datos.get('categoria');
  const datosMovimiento = {
    tipo: tipo,                       // 'gasto', 'ingreso' o 'apartado'
    importe: importe,                 // en céntimos, siempre positivo
    fecha: fecha,                     // "AAAA-MM-DD"
    categoria: categoria,
    descripcion: datos.get('descripcion').trim(),
    sentido: tipo === 'apartado' ? datos.get('sentido') : null,   // 'salida' o 'entrada'
    objetivoId: tipo === 'apartado' && categoria === 'Ahorro' ? (datos.get('objetivo') || null) : null,
    activoId: tipo === 'apartado' && categoria === 'Inversión' ? (datos.get('activo') || null) : null
  };

  if (idEditando === null) {
    // --- NUEVO movimiento ---
    movimientos.push({ id: crearId(), creado: Date.now(), ...datosMovimiento });

    if (!guardarMovimientos()) {
      movimientos.pop(); // deshacemos
      mostrarError('No se ha podido guardar el movimiento. Inténtalo de nuevo.');
      return;
    }
  } else {
    // --- EDITAR movimiento existente ---
    const posicion = movimientos.findIndex((m) => m.id === idEditando);
    if (posicion === -1) {
      mostrarError('No se ha encontrado el movimiento.');
      return;
    }

    const anterior = movimientos[posicion];
    movimientos[posicion] = { ...anterior, ...datosMovimiento }; // conserva id y fecha de creación

    if (!guardarMovimientos()) {
      movimientos[posicion] = anterior; // deshacemos
      mostrarError('No se han podido guardar los cambios. Inténtalo de nuevo.');
      return;
    }
  }

  actualizarPantalla();
  cerrarFormulario();
});

// NUEVO: al pulsar Eliminar, pedimos confirmación y borramos
document.getElementById('boton-eliminar').addEventListener('click', () => {
  if (idEditando === null) {
    return;
  }

  const confirmado = confirm('¿Seguro que quieres eliminar este movimiento? No se puede deshacer.');
  if (!confirmado) {
    return;
  }

  const posicion = movimientos.findIndex((m) => m.id === idEditando);
  if (posicion === -1) {
    return;
  }

  const [eliminado] = movimientos.splice(posicion, 1); // lo sacamos de la lista

  if (!guardarMovimientos()) {
    movimientos.splice(posicion, 0, eliminado); // lo devolvemos a su sitio
    mostrarError('No se ha podido eliminar. Inténtalo de nuevo.');
    return;
  }

  actualizarPantalla();
  cerrarFormulario();
});
// ===== Importar desde captura =====

const dialogoImportar = document.getElementById('dialogo-importar');
const entradaCaptura = document.getElementById('entrada-captura');
const estadoImportar = document.getElementById('estado-importar');
const textoOCR = document.getElementById('texto-ocr');
const listaImportar = document.getElementById('lista-importar');
const botonConfirmarImportar = document.getElementById('boton-confirmar-importar');

// Gastos detectados en la última captura (pendientes de revisar)
let detectados = [];

// --- Fechas ---

// Convierte un objeto Date en texto "AAAA-MM-DD" (hora local)
function fechaATexto(fecha) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

// Resta días a una fecha "AAAA-MM-DD". Ejemplo: restarDias('2026-10-23', 1) -> '2026-10-22'
function restarDias(textoFecha, dias) {
  const [anio, mes, dia] = textoFecha.split('-').map(Number);
  return fechaATexto(new Date(anio, mes - 1, dia - dias));
}

// Quita tildes y pasa a minúsculas: "Sábado" -> "sabado"
function normalizar(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

// Intenta entender una fecha tal como la escribe el Wallet.
// Devuelve "AAAA-MM-DD" o null si la línea no es una fecha.
function interpretarFechaWallet(linea, hoyTexto) {
  const texto = normalizar(linea);

  // "14/10/26" o "9/10/2026"
  const partes = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (partes) {
    const dia = Number(partes[1]);
    const mes = Number(partes[2]);
    let anio = Number(partes[3]);
    if (anio < 100) {
      anio += 2000;
    }
    const fecha = new Date(anio, mes - 1, dia);
    // Comprobamos que la fecha existe de verdad (que no sea, por ejemplo, 31/02)
    if (fecha.getDate() !== dia || fecha.getMonth() !== mes - 1) {
      return null;
    }
    return fechaATexto(fecha);
  }

  if (texto === 'hoy' || texto.startsWith('hace ')) {
    return hoyTexto; // "Hoy", "Hace 5 minutos", "Hace 2 horas"
  }
  if (texto === 'ayer') {
    return restarDias(hoyTexto, 1);
  }

  // Días de la semana: el último que hubo antes de hoy
  const posicion = DIAS_SEMANA.indexOf(texto);
  if (posicion !== -1) {
    const [anio, mes, dia] = hoyTexto.split('-').map(Number);
    const diaHoy = new Date(anio, mes - 1, dia).getDay(); // 0 = domingo
    let diferencia = (diaHoy - posicion + 7) % 7;
    if (diferencia === 0) {
      diferencia = 7; // mismo día de la semana que hoy = hace una semana
    }
    return restarDias(hoyTexto, diferencia);
  }

  return null;
}

// --- Intérprete del texto del Wallet ---

// Una línea con importe: "Saona 16,58 €" (admite "+" delante para devoluciones)
const PATRON_LINEA_IMPORTE = /^(.*\S)\s+([+\-−]?)\s?(\d{1,3}(?:\.\d{3})*,\d{2})\s*(?:€|EUR)?[^\d]*$/i;

// Convierte el texto leído en una lista de movimientos detectados.
// Solo interpreta: no toca la pantalla (así podemos probarla en la consola).
function interpretarTextoWallet(texto, hoyTexto) {
  const resultado = [];
  let actual = null; // el movimiento que estamos "rellenando"

  const lineas = texto.split('\n').map((linea) => linea.trim()).filter((linea) => linea !== '');

  for (const linea of lineas) {
    const coincidencia = linea.match(PATRON_LINEA_IMPORTE);

    if (coincidencia) {
      // Empieza un movimiento nuevo
      const importe = convertirACentimos(coincidencia[3]);
      if (importe === null || importe === 0) {
        continue;
      }
      actual = {
        descripcion: coincidencia[1].trim(),
        importe: importe,
        tipo: coincidencia[2] === '+' ? 'ingreso' : 'gasto', // "+" = devolución
        fecha: null
      };
      resultado.push(actual);
    } else if (actual !== null && actual.fecha === null) {
      // Si todavía no tiene fecha, miramos si esta línea lo es
      actual.fecha = interpretarFechaWallet(linea, hoyTexto);
    }
    // Cualquier otra línea (ciudad, "Apple Pay", la hora…) se ignora
  }

  // Si de alguno no encontramos la fecha, ponemos hoy y lo marcamos como dudoso
  for (const mov of resultado) {
    mov.fechaDudosa = mov.fecha === null;
    if (mov.fechaDudosa) {
      mov.fecha = hoyTexto;
    }
  }

  return resultado;
}
// --- Categoría sugerida y duplicados ---

// Palabras que delatan la categoría de un comercio (en minúsculas y sin tildes).
// Puedes añadir las tuyas. El orden importa: gana la primera regla que coincida.
const PALABRAS_CATEGORIA = [
  { categoria: 'Transporte', palabras: ['bp pulse', 'free2move', 'seitt', 'renfe', 'metro', 'emt', 'crtm', 'cabify', 'uber', 'bolt', 'repsol', 'cepsa', 'galp', 'shell', 'gasolinera', 'parking', 'peaje', 'autopista'] },
  { categoria: 'Alimentación', palabras: ['mercadona', 'carrefour', 'lidl', 'aldi', 'alcampo', 'eroski', 'dia', 'ahorramas', 'consum', 'hipercor', 'supermercado', 'express'] },
  { categoria: 'Suscripciones', palabras: ['netflix', 'vivagym', 'anthropic', 'claude', 'spotify', 'hbo', 'disney', 'prime', 'apple com', 'icloud', 'youtube', 'gimnasio', 'gym'] },
  { categoria: 'Salud', palabras: ['farmacia', 'clinica', 'dentista', 'optica', 'hospital'] },
  { categoria: 'Vivienda', palabras: ['iberdrola', 'endesa', 'naturgy', 'alquiler', 'comunidad', 'ikea', 'leroy merlin'] },
  { categoria: 'Ocio', palabras: ['restaurante', 'bar', 'cafe', 'cafeteria', 'burger', 'pizza', 'cine', 'tortilla', 'mcdonalds', 'telepizza'] }
];

// Prepara el nombre de un comercio para compararlo:
// "Iberdrola | bp pulse" -> " iberdrola bp pulse "
// La parte "principal" de una descripción, sin el concepto:
// "Bizum de Jose Luis · Pipsas" -> "Bizum de Jose Luis"
function claveDescripcion(descripcion) {
  return (descripcion || '').split(' · ')[0];
}

function textoComercio(texto) {
  return ' ' + normalizar(texto).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
}

// Propone una categoría para un movimiento detectado
function sugerirCategoria(mov) {
  const comercio = textoComercio(claveDescripcion(mov.descripcion));
  const categoriaGenerica = mov.tipo === 'ingreso' ? 'Otros ingresos' : 'Otros gastos';

  // 1. Memoria: ¿ya tienes movimientos de este comercio? Usamos el más reciente.
  const anteriores = movimientos.filter((m) =>
    m.tipo === mov.tipo &&
    m.categoria !== categoriaGenerica &&
      categorias[mov.tipo].includes(m.categoria) &&  
    textoComercio(claveDescripcion(m.descripcion)) === comercio
  );
  if (anteriores.length > 0) {
    anteriores.sort((a, b) => b.fecha.localeCompare(a.fecha));
    return anteriores[0].categoria;
  }
  // Las nóminas
  if (mov.tipo === 'ingreso' && /n[oó]mina/i.test(mov.descripcion) && categorias.ingreso.includes('Nómina')) {
    return 'Nómina';
  }

  // 2. Palabras clave (solo para gastos)
  if (mov.tipo === 'gasto') {
    for (const regla of PALABRAS_CATEGORIA) {
      if (categorias.gasto.includes(regla.categoria) &&
          regla.palabras.some((palabra) => comercio.includes(' ' + palabra + ' '))) {
        return regla.categoria;
      }
    }
  }

  // 3. Si nada encaja
  return categoriaGenerica;
}

// Marca como "duplicado" lo que ya tengas apuntado (misma fecha, importe y tipo)
function marcarDuplicados(lista) {
  // Contamos cuántos movimientos existentes hay de cada combinación
  const existentes = new Map();
  for (const m of movimientos) {
    const clave = `${m.fecha}|${m.importe}|${m.tipo}`;
    existentes.set(clave, (existentes.get(clave) || 0) + 1);
  }

  // Cada movimiento existente "tapa" como mucho a uno detectado.
  // Así, si de verdad pagaste dos veces lo mismo el mismo día, el segundo no se marca.
  for (const mov of lista) {
    const clave = `${mov.fecha}|${mov.importe}|${mov.tipo}`;
    const cuantos = existentes.get(clave) || 0;
    mov.duplicado = cuantos > 0;
    if (mov.duplicado) {
      existentes.set(clave, cuantos - 1);
    }
  }
}
// --- Lector OCR ---

// El "lector" de texto. Se crea una sola vez y se reutiliza.
let lectorOCR = null;

// Crea el lector la primera vez que se necesita (descarga el idioma español)
async function obtenerLector() {
  if (lectorOCR === null) {
    lectorOCR = await Tesseract.createWorker('spa', 1, {
      logger: (mensaje) => {
        if (mensaje.status === 'recognizing text') {
          estadoImportar.textContent = `Leyendo la captura… ${Math.round(mensaje.progress * 100)} %`;
        }
      }
    });
  }
  return lectorOCR;
}

// Lee el texto de una imagen y lo devuelve
async function leerTextoDeImagen(archivo) {
  estadoImportar.textContent = 'Preparando el lector (la primera vez puede tardar un poco)…';
  const lector = await obtenerLector();

  estadoImportar.textContent = 'Leyendo la captura…';
  const resultado = await lector.recognize(archivo);
  return resultado.data.text;
}

// --- Pantalla de revisión ---

function mostrarRevision() {
  listaImportar.innerHTML = '';

  detectados.forEach((mov, indice) => {
    const item = document.createElement('div');
    item.className = 'item-importar';

    // Casilla: los posibles duplicados empiezan desmarcados
    const casilla = document.createElement('input');
    casilla.type = 'checkbox';
    casilla.checked = !mov.duplicado;
    casilla.dataset.indice = indice;
    item.classList.toggle('item-desmarcado', !casilla.checked);
    casilla.addEventListener('change', () => {
      item.classList.toggle('item-desmarcado', !casilla.checked);
    });

    // Comercio y fecha (con avisos si hace falta)
    const info = document.createElement('div');
    info.className = 'movimiento-info';

    const nombre = document.createElement('p');
    nombre.className = 'movimiento-categoria';
    nombre.textContent = mov.descripcion;

    const fecha = document.createElement('p');
    fecha.className = 'movimiento-detalle';
    if (mov.fechaDudosa) {
      fecha.textContent = '⚠️ Fecha no reconocida: se usará hoy';
      fecha.classList.add('aviso-fecha');
    } else if (mov.duplicado) {
      fecha.textContent = `${formatearFechaCorta(mov.fecha)} · ⚠️ Ya apuntado`;
      fecha.classList.add('aviso-fecha');
    } else {
      fecha.textContent = formatearFechaCorta(mov.fecha);
    }
    info.append(nombre, fecha);

    // Importe
    const importe = document.createElement('p');
    importe.className = 'movimiento-importe';
    if (mov.tipo === 'ingreso') {
      importe.textContent = '+' + formatearEuros(mov.importe);
      importe.classList.add('positivo');
    } else {
      importe.textContent = formatearEuros(-mov.importe);
      importe.classList.add('negativo');
    }

    // Desplegable de categoría, con la sugerida ya elegida
    const desplegable = document.createElement('select');
    desplegable.setAttribute('aria-label', 'Categoría');
    for (const nombreCategoria of categorias[mov.tipo]) {
      const opcion = document.createElement('option');
      opcion.value = nombreCategoria;
      opcion.textContent = nombreCategoria;
      desplegable.appendChild(opcion);
    }
    desplegable.value = mov.categoriaSugerida;

    item.append(casilla, info, importe, desplegable);
    listaImportar.appendChild(item);
  });
}

// --- Eventos ---

// Cuando eliges una imagen: leer, interpretar y mostrar la revisión
entradaCaptura.addEventListener('change', async () => {
  const archivo = entradaCaptura.files[0];
  entradaCaptura.value = ''; // permite volver a elegir la misma imagen después
  if (!archivo) {
    return;
  }

  detectados = [];
  listaImportar.innerHTML = '';
  textoOCR.textContent = '';
  document.getElementById('error-importar').textContent = '';
  botonConfirmarImportar.disabled = true;
  dialogoImportar.showModal();

  try {
    const texto = await leerTextoDeImagen(archivo);
    textoOCR.textContent = texto;

    detectados = interpretarTextoWallet(texto, fechaDeHoy());
    marcarDuplicados(detectados);
    for (const mov of detectados) {
      mov.categoriaSugerida = sugerirCategoria(mov);
    }

    if (detectados.length === 0) {
      estadoImportar.textContent = 'No se han encontrado movimientos en esta captura.';
      return;
    }

    const palabra = detectados.length === 1 ? 'movimiento detectado' : 'movimientos detectados';
    const repetidos = detectados.filter((mov) => mov.duplicado).length;
    const avisoRepetidos = repetidos > 0 ? ` (${repetidos} ya apuntados)` : '';
    estadoImportar.textContent = `${detectados.length} ${palabra}${avisoRepetidos}. Revisa y elige la categoría:`;
    mostrarRevision();
    botonConfirmarImportar.disabled = false;
  } catch (error) {
    console.error('Error al leer la captura:', error);
    estadoImportar.textContent = 'No se ha podido leer la captura. ' +
      'Comprueba que tienes conexión a internet (la primera vez se descarga el lector) e inténtalo de nuevo.';
  }
});

// Al pulsar "Añadir": guardamos los marcados
botonConfirmarImportar.addEventListener('click', () => {
  const nuevos = [];

  for (const item of listaImportar.querySelectorAll('.item-importar')) {
    const casilla = item.querySelector('input[type="checkbox"]');
    if (!casilla.checked) {
      continue;
    }
    const mov = detectados[Number(casilla.dataset.indice)];
    nuevos.push({
      id: crearId(),
       creado: Date.now(),
      tipo: mov.tipo,
      importe: mov.importe,
      fecha: mov.fecha,
      categoria: item.querySelector('select').value,
      descripcion: mov.descripcion
    });
  }

  if (nuevos.length === 0) {
    document.getElementById('error-importar').textContent = 'Marca al menos un movimiento.';
    return;
  }

  movimientos.push(...nuevos);

  if (!guardarMovimientos()) {
    movimientos.splice(movimientos.length - nuevos.length, nuevos.length); // deshacemos
    document.getElementById('error-importar').textContent = 'No se han podido guardar. Inténtalo de nuevo.';
    return;
  }

  actualizarPantalla();
  dialogoImportar.close();
});
// ===== Informes =====

// Devuelve los últimos 'cantidad' meses hasta 'mesFinal' (incluido), del más antiguo al más reciente.
// Ejemplo: listaDeMeses('2026-10', 3) -> ['2026-08', '2026-09', '2026-10']
function listaDeMeses(mesFinal, cantidad) {
  const [anio, mes] = mesFinal.split('-').map(Number);
  const meses = [];
  for (let i = cantidad - 1; i >= 0; i--) {
    const fecha = new Date(anio, mes - 1 - i, 1); // JavaScript ajusta solo el cambio de año
    meses.push(fechaATexto(fecha).slice(0, 7));
  }
  return meses;
}

// Suma ingresos y gastos de cada uno de los últimos meses.
// Solo calcula: no toca la pantalla.
function calcularEvolucion(lista, mesFinal, cantidad) {
  const resultado = listaDeMeses(mesFinal, cantidad).map((mes) => ({ mes, ingresos: 0, gastos: 0 }));

  for (const mov of lista) {
    const datosMes = resultado.find((dato) => mov.fecha.startsWith(dato.mes));
    if (!datosMes) {
      continue; // es de un mes fuera del periodo
    }
    if (cuentaComoIngreso(mov)) {
      datosMes.ingresos += mov.importe;
    } else if (cuentaComoGasto(mov)) {
      datosMes.gastos += mov.importe;
    }
  }
  return resultado;
}

// Nombre corto del mes: '2026-10' -> 'oct'
function nombreCortoMes(mes) {
  const [anio, numeroMes] = mes.split('-').map(Number);
  return new Date(anio, numeroMes - 1, 1)
    .toLocaleDateString('es-ES', { month: 'short' })
    .replace('.', '');
}

const ALTURA_GRAFICO = 140; // en píxeles, igual que .par-barras en el CSS

function mostrarGraficoEvolucion() {
  const contenedor = document.getElementById('grafico-evolucion');
  contenedor.innerHTML = '';

  const datos = calcularEvolucion(movimientos, fechaDeHoy().slice(0, 7), 6);

  // El valor más alto marca el 100 % de la altura
  let maximo = 0;
  for (const dato of datos) {
    maximo = Math.max(maximo, dato.ingresos, dato.gastos);
  }

  for (const dato of datos) {
    const columna = document.createElement('div');
    columna.className = 'columna-mes';

    const par = document.createElement('div');
    par.className = 'par-barras';

    const barraIngresos = document.createElement('div');
    barraIngresos.className = 'barra-vertical barra-ingresos';

    const barraGastos = document.createElement('div');
    barraGastos.className = 'barra-vertical barra-gastos';

    if (maximo > 0) {
      barraIngresos.style.height = Math.round((dato.ingresos / maximo) * ALTURA_GRAFICO) + 'px';
      barraGastos.style.height = Math.round((dato.gastos / maximo) * ALTURA_GRAFICO) + 'px';
    }

    // Al mantener el dedo (o pasar el ratón) se ven las cifras exactas
    columna.title = `Ingresos: ${formatearEuros(dato.ingresos)}\nGastos: ${formatearEuros(dato.gastos)}`;

    const etiqueta = document.createElement('span');
    etiqueta.className = 'etiqueta-mes';
    etiqueta.textContent = nombreCortoMes(dato.mes);

    par.append(barraIngresos, barraGastos);
    columna.append(par, etiqueta);
    contenedor.appendChild(columna);
  }
}
// --- Comparación con el mes anterior ---

// Suma ingresos y gastos entre dos fechas "AAAA-MM-DD" (ambas incluidas)
function totalesEntre(lista, desde, hasta) {
  let ingresos = 0;
  let gastos = 0;
  for (const mov of lista) {
    if (mov.fecha >= desde && mov.fecha <= hasta) {
      if (cuentaComoIngreso(mov)) {
        ingresos += mov.importe;
      } else if (cuentaComoGasto(mov)) {
        gastos += mov.importe;
      }
    }
  }
  return { ingresos, gastos };
}

// Compara del día 1 a hoy de este mes con el mismo periodo del mes anterior.
// Solo calcula: no toca la pantalla.
function calcularComparacion(lista, hoyTexto) {
  const [anio, mes, dia] = hoyTexto.split('-').map(Number);

  const mesActual = hoyTexto.slice(0, 7);
  const mesAnterior = fechaATexto(new Date(anio, mes - 2, 1)).slice(0, 7);

  // El día 0 de un mes es el último día del mes anterior
  const ultimoDiaAnterior = new Date(anio, mes - 1, 0).getDate();
  const diaLimite = Math.min(dia, ultimoDiaAnterior);

  return {
    mesActual,
    mesAnterior,
    dia,
    diaLimite,
    actual: totalesEntre(lista, `${mesActual}-01`, hoyTexto),
    anterior: totalesEntre(lista, `${mesAnterior}-01`, `${mesAnterior}-${String(diaLimite).padStart(2, '0')}`)
  };
}

// Variación en %: de 100 a 120 es +20. Devuelve null si no se puede calcular (antes era 0).
function variacionPorcentaje(actual, anterior) {
  if (anterior === 0) {
    return null;
  }
  return Math.round(((actual - anterior) * 100) / anterior);
}

// Nombre largo del mes en minúsculas: '2026-09' -> 'septiembre'
function nombreLargoMes(mes) {
  const [anio, numeroMes] = mes.split('-').map(Number);
  return new Date(anio, numeroMes - 1, 1).toLocaleDateString('es-ES', { month: 'long' });
}

function mostrarComparacion() {
  const datos = calcularComparacion(movimientos, fechaDeHoy());
  const nombreActual = nombreLargoMes(datos.mesActual);
  const nombreAnterior = nombreLargoMes(datos.mesAnterior);

  document.getElementById('periodo-comparacion').textContent =
    `Del 1 al ${datos.dia} de ${nombreActual}, frente al 1 al ${datos.diaLimite} de ${nombreAnterior}`;

  const contenedor = document.getElementById('comparacion');
  contenedor.innerHTML = '';

  // Añade una fila: concepto | importe | variación
  function anadirFila(concepto, importe, textoVariacion, tipoVariacion) {
    const celdaConcepto = document.createElement('span');
    celdaConcepto.textContent = concepto;

    const celdaValor = document.createElement('span');
    celdaValor.className = 'valor';
    celdaValor.textContent = formatearEuros(importe);

    const celdaVariacion = document.createElement('span');
    celdaVariacion.className = 'variacion ' + tipoVariacion;
    celdaVariacion.textContent = textoVariacion;

    contenedor.append(celdaConcepto, celdaValor, celdaVariacion);
  }

  // Convierte un % en texto con flecha. 'subirEsBueno' decide el color.
  function describirVariacion(porcentaje, subirEsBueno) {
    if (porcentaje === null) {
      return { texto: '—', tipo: 'neutra' };
    }
    if (porcentaje === 0) {
      return { texto: '= 0 %', tipo: 'neutra' };
    }
    const sube = porcentaje > 0;
    return {
      texto: `${sube ? '▲' : '▼'} ${Math.abs(porcentaje)} %`,
      tipo: sube === subirEsBueno ? 'buena' : 'mala'
    };
  }

  const varIngresos = describirVariacion(
    variacionPorcentaje(datos.actual.ingresos, datos.anterior.ingresos), true);
  const varGastos = describirVariacion(
    variacionPorcentaje(datos.actual.gastos, datos.anterior.gastos), false);

  anadirFila('Ingresos', datos.actual.ingresos, varIngresos.texto, varIngresos.tipo);
  anadirFila('Gastos', datos.actual.gastos, varGastos.texto, varGastos.tipo);

  // Para el ahorro mostramos la diferencia en euros (con negativos, el % confunde)
  const ahorroActual = datos.actual.ingresos - datos.actual.gastos;
  const ahorroAnterior = datos.anterior.ingresos - datos.anterior.gastos;
  const diferencia = ahorroActual - ahorroAnterior;
  const textoDiferencia = (diferencia > 0 ? '+' : '') + formatearEuros(diferencia);
  const tipoDiferencia = diferencia > 0 ? 'buena' : (diferencia < 0 ? 'mala' : 'neutra');
  anadirFila('Ahorro', ahorroActual, textoDiferencia, tipoDiferencia);

  // Frase resumen sobre los gastos
  const porcentajeGastos = variacionPorcentaje(datos.actual.gastos, datos.anterior.gastos);
  let frase;
  if (porcentajeGastos === null) {
    frase = `No hay gastos de ${nombreAnterior} en ese periodo para comparar.`;
  } else if (porcentajeGastos < 0) {
    frase = `Has gastado un ${Math.abs(porcentajeGastos)} % menos que en ${nombreAnterior}. 👏`;
  } else if (porcentajeGastos > 0) {
    frase = `Has gastado un ${porcentajeGastos} % más que en ${nombreAnterior}.`;
  } else {
    frase = `Has gastado lo mismo que en ${nombreAnterior}.`;
  }
  document.getElementById('frase-comparacion').textContent = frase;
}

// --- Tabla de ahorro mes a mes ---

function mostrarTablaMeses() {
  const tabla = document.getElementById('tabla-meses');
  tabla.innerHTML = '';

  // Reutilizamos el cálculo del gráfico; damos la vuelta para ver primero el más reciente
  const datos = calcularEvolucion(movimientos, fechaDeHoy().slice(0, 7), 6).reverse();

  // Crea una fila de la tabla con las celdas indicadas
  function crearFila(etiquetaCelda, textos) {
    const fila = document.createElement('tr');
    for (const texto of textos) {
      const celda = document.createElement(etiquetaCelda);
      celda.textContent = texto;
      fila.appendChild(celda);
    }
    return fila;
  }

  // Cabecera
  const cabecera = document.createElement('thead');
  cabecera.appendChild(crearFila('th', ['Mes', 'Ingresos', 'Gastos', 'Ahorro']));

  // Cuerpo: un mes por fila
  const cuerpo = document.createElement('tbody');
  let totalIngresos = 0;
  let totalGastos = 0;

  for (const dato of datos) {
    const ahorro = dato.ingresos - dato.gastos;
    totalIngresos += dato.ingresos;
    totalGastos += dato.gastos;

    const nombre = nombreCortoMes(dato.mes);
    const fila = crearFila('td', [
      nombre.charAt(0).toUpperCase() + nombre.slice(1),
      formatearEuros(dato.ingresos),
      formatearEuros(dato.gastos),
      formatearEuros(ahorro)
    ]);
    colorearSegunSigno(fila.lastChild, ahorro); // ahorro en verde o rojo
    cuerpo.appendChild(fila);
  }

  // Pie: el total de los 6 meses
  const totalAhorro = totalIngresos - totalGastos;
  const pie = document.createElement('tfoot');
  const filaTotal = crearFila('td', [
    'Total',
    formatearEuros(totalIngresos),
    formatearEuros(totalGastos),
    formatearEuros(totalAhorro)
  ]);
  colorearSegunSigno(filaTotal.lastChild, totalAhorro);
  pie.appendChild(filaTotal);

  tabla.append(cabecera, cuerpo, pie);
}
function mostrarInformes() {
  mostrarComparacion();
  mostrarGraficoCategorias();
  mostrarGraficoEvolucion();
  mostrarTablaMeses();
}

// ===== Navegación entre pantallas =====

function mostrarVista(idVista) {
  // Mostramos solo la pantalla elegida
  for (const vista of document.querySelectorAll('.vista')) {
    vista.hidden = vista.id !== idVista;
  }
  // Coloreamos la pestaña activa
  for (const pestana of document.querySelectorAll('.pestana')) {
    pestana.classList.toggle('activa', pestana.dataset.vista === idVista);
  }
  window.scrollTo(0, 0); // volvemos arriba
}

for (const pestana of document.querySelectorAll('.pestana')) {
  pestana.addEventListener('click', () => mostrarVista(pestana.dataset.vista));
}
// ===== Dinero en cuenta =====

const dialogoCuenta = document.getElementById('dialogo-cuenta');
const formularioCuenta = document.getElementById('formulario-cuenta');

// Al tocar la tarjeta, abrimos la ventana con el importe actual ya escrito
document.getElementById('tarjeta-cuenta').addEventListener('click', () => {
  formularioCuenta.reset();
  document.getElementById('error-cuenta').textContent = '';

  const actual = calcularDineroEnCuenta(movimientos, ajusteCuenta, fechaDeHoy());
  if (actual !== null && actual >= 0) {
    document.getElementById('campo-cuenta').value = centimosATexto(actual);
  }
  dialogoCuenta.showModal();
});

document.getElementById('cancelar-cuenta').addEventListener('click', () => dialogoCuenta.close());

formularioCuenta.addEventListener('submit', (evento) => {
  evento.preventDefault();

  const importe = convertirACentimos(document.getElementById('campo-cuenta').value);
  if (importe === null) {
    document.getElementById('error-cuenta').textContent = 'Escribe un importe válido, por ejemplo 1250,30';
    return;
  }

  const anterior = ajusteCuenta;
  ajusteCuenta = { importe: importe, fecha: fechaDeHoy(), momento: Date.now() };

  if (!guardarMovimientos()) {
    ajusteCuenta = anterior; // deshacemos
    document.getElementById('error-cuenta').textContent = 'No se ha podido guardar. Inténtalo de nuevo.';
    return;
  }

  actualizarPantalla();
  dialogoCuenta.close();
});
// ===== Presupuestos =====

// Compara lo gastado este mes con el límite de cada categoría.
// Solo calcula: no toca la pantalla.
function calcularPresupuestos(lista, limites, mes) {
  // Reutilizamos el cálculo del gráfico de categorías
  const gastado = new Map();
  for (const dato of calcularGastosPorCategoria(lista, mes)) {
    gastado.set(dato.categoria, dato.importe);
  }

  const resultado = [];
  for (const categoria of categorias.gasto) {
    const limite = limites[categoria];
    if (!limite) {
      continue; // esta categoría no tiene presupuesto
    }
    const gastadoCategoria = gastado.get(categoria) || 0;
    resultado.push({
      categoria: categoria,
      limite: limite,
      gastado: gastadoCategoria,
      restante: limite - gastadoCategoria,
      porcentaje: Math.round((gastadoCategoria * 100) / limite)
    });
  }
  return resultado;
}

function mostrarPresupuestos() {
  const contenedor = document.getElementById('lista-presupuestos');
  contenedor.innerHTML = '';

  const datos = calcularPresupuestos(movimientos, presupuestos, fechaDeHoy().slice(0, 7));

  if (datos.length === 0) {
    const vacio = document.createElement('p');
    vacio.className = 'grafico-vacio';
    vacio.textContent = 'Aún no tienes presupuestos. Pulsa «Editar» para crear el primero.';
    contenedor.appendChild(vacio);
    return;
  }

  let totalLimite = 0;
  let totalGastado = 0;

  for (const dato of datos) {
    totalLimite += dato.limite;
    totalGastado += dato.gastado;

    // Estado: ok (verde), aviso (naranja) o pasado (rojo)
    let estado = 'ok';
    if (dato.restante < 0) {
      estado = 'pasado';
    } else if (dato.porcentaje >= 80) {
      estado = 'aviso';
    }

    const fila = document.createElement('div');

    // Nombre y "gastado de límite"
    const texto = document.createElement('div');
    texto.className = 'fila-categoria-texto';
    const nombre = document.createElement('span');
    nombre.textContent = dato.categoria;
    const cantidad = document.createElement('span');
    cantidad.className = 'cantidad';
    cantidad.textContent = `${formatearEuros(dato.gastado)} de ${formatearEuros(dato.limite)}`;
    texto.append(nombre, cantidad);

    // Barra de progreso (como mucho llena al 100 %)
    const fondo = document.createElement('div');
    fondo.className = 'barra-fondo';
    const barra = document.createElement('div');
    barra.className = 'barra estado-' + estado;
    barra.style.width = Math.min(Math.max(dato.porcentaje, 2), 100) + '%';
    fondo.appendChild(barra);

    // Cuánto queda o cuánto te has pasado
    const detalle = document.createElement('p');
    detalle.className = 'detalle-presupuesto';
    if (estado === 'pasado') {
      detalle.textContent = `Te has pasado ${formatearEuros(-dato.restante)} · ${dato.porcentaje} %`;
      detalle.classList.add('pasado');
    } else {
      detalle.textContent = `Quedan ${formatearEuros(dato.restante)} · ${dato.porcentaje} %`;
    }

    fila.append(texto, fondo, detalle);
    contenedor.appendChild(fila);
  }

  // Resumen total
  const resumen = document.createElement('p');
  resumen.className = 'resumen-presupuestos';
  resumen.textContent = `Total: ${formatearEuros(totalGastado)} de ${formatearEuros(totalLimite)} presupuestados`;
  contenedor.appendChild(resumen);
}

// --- Ventana para editar presupuestos ---

const dialogoPresupuestos = document.getElementById('dialogo-presupuestos');
const formularioPresupuestos = document.getElementById('formulario-presupuestos');
const camposPresupuestos = document.getElementById('campos-presupuestos');

// Al pulsar "Editar", creamos un campo por cada categoría de gasto
document.getElementById('boton-editar-presupuestos').addEventListener('click', () => {
  camposPresupuestos.innerHTML = '';

  for (const categoria of categorias.gasto) {
    if (categoria === NO_APLICA) {
      continue; // no tiene sentido ponerle presupuesto
    }
    const fila = document.createElement('label');
    fila.className = 'campo-presupuesto';

    const nombre = document.createElement('span');
    nombre.textContent = categoria;

    const entrada = document.createElement('input');
    entrada.type = 'text';
    entrada.inputMode = 'decimal';
    entrada.placeholder = 'Sin límite';
    entrada.autocomplete = 'off';
    entrada.dataset.categoria = categoria;
    if (presupuestos[categoria]) {
      entrada.value = centimosATexto(presupuestos[categoria]);
    }

    fila.append(nombre, entrada);
    camposPresupuestos.appendChild(fila);
  }

  document.getElementById('error-presupuestos').textContent = '';
  dialogoPresupuestos.showModal();
});

document.getElementById('cancelar-presupuestos').addEventListener('click', () => dialogoPresupuestos.close());

formularioPresupuestos.addEventListener('submit', (evento) => {
  evento.preventDefault();

  const nuevos = {};
  for (const entrada of camposPresupuestos.querySelectorAll('input')) {
    const texto = entrada.value.trim();
    if (texto === '') {
      continue; // en blanco = sin presupuesto
    }
    const importe = convertirACentimos(texto);
    if (importe === null) {
      document.getElementById('error-presupuestos').textContent =
        `El importe de ${entrada.dataset.categoria} no es válido (ejemplo: 250 o 99,90).`;
      entrada.focus();
      return;
    }
    if (importe > 0) {
      nuevos[entrada.dataset.categoria] = importe;
    }
  }

  const anteriores = presupuestos;
  presupuestos = nuevos;

  if (!guardarMovimientos()) {
    presupuestos = anteriores; // deshacemos
    document.getElementById('error-presupuestos').textContent = 'No se han podido guardar. Inténtalo de nuevo.';
    return;
  }

  actualizarPantalla();
  dialogoPresupuestos.close();
});
// ===== Ahorro e inversión =====

// Suma lo apartado (menos lo recuperado) a Ahorro e Inversión.
// Solo calcula: no toca la pantalla.
function calcularApartados(lista, mes) {
  const resultado = { ahorroTotal: 0, inversionTotal: 0, ahorroMes: 0, inversionMes: 0 };

  for (const mov of lista) {
    if (mov.tipo !== 'apartado') {
      continue;
    }
    // Apartar suma; recuperar resta
    const cantidad = mov.sentido === 'entrada' ? -mov.importe : mov.importe;
    const esInversion = mov.categoria === 'Inversión';

    if (esInversion) {
      resultado.inversionTotal += cantidad;
    } else {
      resultado.ahorroTotal += cantidad;
    }

    if (mov.fecha.startsWith(mes)) {
      if (esInversion) {
        resultado.inversionMes += cantidad;
      } else {
        resultado.ahorroMes += cantidad;
      }
    }
  }
  return resultado;
}

function mostrarAhorroEInversion() {
  const datos = calcularApartados(movimientos, fechaDeHoy().slice(0, 7));
  const contenedor = document.getElementById('resumen-apartado');
  contenedor.innerHTML = '';

  // Una "cajita" con etiqueta e importe
  function crearDato(etiqueta, importe) {
    const caja = document.createElement('div');
    const textoEtiqueta = document.createElement('p');
    textoEtiqueta.className = 'etiqueta';
    textoEtiqueta.textContent = etiqueta;
    const textoImporte = document.createElement('p');
    textoImporte.className = 'importe';
    textoImporte.textContent = formatearEuros(importe);
    caja.append(textoEtiqueta, textoImporte);
    return caja;
  }

  contenedor.append(
    crearDato('Ahorrado', datos.ahorroTotal),
    crearDato('Invertido', datos.inversionTotal)
  );

  document.getElementById('apartado-mes').textContent =
    `Este mes: ${formatearEuros(datos.ahorroMes)} ahorrados y ${formatearEuros(datos.inversionMes)} invertidos.`;
}

// Lo ahorrado en un objetivo: lo que ya tenías + lo apartado a él − lo recuperado de él
function ahorradoDeObjetivo(objetivo) {
  let total = objetivo.ahorrado;
  for (const mov of movimientos) {
    if (mov.tipo === 'apartado' && mov.objetivoId === objetivo.id) {
      total += mov.sentido === 'entrada' ? -mov.importe : mov.importe;
    }
  }
  return Math.max(total, 0);
}
// ===== Objetivos de ahorro =====

// Calcula el progreso de un objetivo. Solo calcula: no toca la pantalla.
function calcularObjetivo(objetivo, hoyTexto) {
  const falta = Math.max(objetivo.meta - objetivo.ahorrado, 0);
  // Redondeamos hacia abajo para que un 99,9 % no se muestre como 100 %
  const porcentaje = Math.floor((objetivo.ahorrado * 100) / objetivo.meta);
  const conseguido = objetivo.ahorrado >= objetivo.meta;

  let mesesRestantes = null;
  let aporteMensual = null;
  let vencido = false;

  if (objetivo.fechaLimite && !conseguido) {
    if (objetivo.fechaLimite <= hoyTexto) {
      vencido = true;
    } else {
      const [anioHoy, mesHoy] = hoyTexto.split('-').map(Number);
      const [anioLimite, mesLimite] = objetivo.fechaLimite.split('-').map(Number);
      // Meses que quedan (como mínimo 1: el mes actual)
      mesesRestantes = Math.max((anioLimite - anioHoy) * 12 + (mesLimite - mesHoy), 1);
      // Redondeamos hacia arriba al céntimo para no quedarnos cortos
      aporteMensual = Math.ceil(falta / mesesRestantes);
    }
  }

  return { falta, porcentaje, conseguido, mesesRestantes, aporteMensual, vencido };
}

function mostrarObjetivos() {
  const contenedor = document.getElementById('lista-objetivos');
  contenedor.innerHTML = '';

  if (objetivos.length === 0) {
    const vacio = document.createElement('p');
    vacio.className = 'grafico-vacio';
    vacio.textContent = 'Aún no tienes objetivos. Pulsa «Nuevo» para crear el primero.';
    contenedor.appendChild(vacio);
    return;
  }

  const hoyTexto = fechaDeHoy();

  for (const objetivo of objetivos) {
    const ahorradoTotal = ahorradoDeObjetivo(objetivo);
    const calculo = calcularObjetivo({ ...objetivo, ahorrado: ahorradoTotal }, hoyTexto);

    const fila = document.createElement('div');
    fila.className = 'objetivo';

    // Nombre y "ahorrado de meta"
    const texto = document.createElement('div');
    texto.className = 'fila-categoria-texto';
    const nombre = document.createElement('span');
    nombre.textContent = objetivo.nombre;
    const cantidad = document.createElement('span');
    cantidad.className = 'cantidad';
    cantidad.textContent = `${formatearEuros(ahorradoTotal)} de ${formatearEuros(objetivo.meta)}`;
    texto.append(nombre, cantidad);

    // Barra de progreso
    const fondo = document.createElement('div');
    fondo.className = 'barra-fondo';
    const barra = document.createElement('div');
    barra.className = 'barra ' + (calculo.conseguido ? 'estado-conseguido' : 'estado-objetivo');
    barra.style.width = Math.min(Math.max(calculo.porcentaje, 2), 100) + '%';
    fondo.appendChild(barra);

    // Detalle
    const detalle = document.createElement('p');
    detalle.className = 'detalle-presupuesto';
    if (calculo.conseguido) {
      detalle.textContent = '🎉 ¡Objetivo conseguido!';
      detalle.classList.add('conseguido');
    } else {
      const partes = [`Faltan ${formatearEuros(calculo.falta)}`, `${calculo.porcentaje} %`];
      if (calculo.aporteMensual !== null) {
        partes.push(`Aparta ${formatearEuros(calculo.aporteMensual)}/mes`);
      }
      if (calculo.vencido) {
        partes.push('⚠️ Fecha límite superada');
        detalle.classList.add('pasado');
      }
      detalle.textContent = partes.join(' · ');
    }

    fila.append(texto, fondo, detalle);
    fila.addEventListener('click', () => abrirObjetivo(objetivo));
    contenedor.appendChild(fila);
  }
}

// --- Ventana de objetivo ---

const dialogoObjetivo = document.getElementById('dialogo-objetivo');
const formularioObjetivo = document.getElementById('formulario-objetivo');
const campoAhorrado = document.getElementById('objetivo-ahorrado');

// id del objetivo que se está editando (null = creando uno nuevo)
let idObjetivoEditando = null;

function mostrarErrorObjetivo(mensaje) {
  document.getElementById('error-objetivo').textContent = mensaje;
}

// Abre la ventana. Si recibe un objetivo, lo rellena para editarlo.
function abrirObjetivo(objetivo) {
  formularioObjetivo.reset();
  mostrarErrorObjetivo('');

  const editando = Boolean(objetivo);
  idObjetivoEditando = editando ? objetivo.id : null;
  document.getElementById('titulo-objetivo').textContent = editando ? objetivo.nombre : 'Nuevo objetivo';
  document.getElementById('eliminar-objetivo').hidden = !editando;

  if (editando) {
    document.getElementById('objetivo-nombre').value = objetivo.nombre;
    document.getElementById('objetivo-meta').value = centimosATexto(objetivo.meta);
    campoAhorrado.value = centimosATexto(objetivo.ahorrado);
    document.getElementById('objetivo-fecha').value = objetivo.fechaLimite || '';
  }

  dialogoObjetivo.showModal();
}

document.getElementById('boton-nuevo-objetivo').addEventListener('click', () => abrirObjetivo());
document.getElementById('cancelar-objetivo').addEventListener('click', () => dialogoObjetivo.close());


// Guardar (nuevo o editado)
formularioObjetivo.addEventListener('submit', (evento) => {
  evento.preventDefault();

  const nombre = document.getElementById('objetivo-nombre').value.trim();
  const meta = convertirACentimos(document.getElementById('objetivo-meta').value);
  const ahorrado = campoAhorrado.value.trim() === '' ? 0 : convertirACentimos(campoAhorrado.value);
  const fechaLimite = document.getElementById('objetivo-fecha').value || null;

  if (nombre === '') {
    mostrarErrorObjetivo('Ponle un nombre al objetivo.');
    return;
  }
  if (meta === null || meta === 0) {
    mostrarErrorObjetivo('Escribe cuánto quieres ahorrar, por ejemplo 1500.');
    return;
  }
  if (ahorrado === null) {
    mostrarErrorObjetivo('Escribe un importe válido en «Ahorrado hasta ahora».');
    return;
  }

  const datosObjetivo = { nombre, meta, ahorrado, fechaLimite };

  if (idObjetivoEditando === null) {
    objetivos.push({ id: crearId(), ...datosObjetivo });
    if (!guardarMovimientos()) {
      objetivos.pop();
      mostrarErrorObjetivo('No se ha podido guardar. Inténtalo de nuevo.');
      return;
    }
  } else {
    const posicion = objetivos.findIndex((o) => o.id === idObjetivoEditando);
    if (posicion === -1) {
      mostrarErrorObjetivo('No se ha encontrado el objetivo.');
      return;
    }
    const anterior = objetivos[posicion];
    objetivos[posicion] = { ...anterior, ...datosObjetivo };
    if (!guardarMovimientos()) {
      objetivos[posicion] = anterior;
      mostrarErrorObjetivo('No se han podido guardar los cambios. Inténtalo de nuevo.');
      return;
    }
  }

  actualizarPantalla();
  dialogoObjetivo.close();
});

// Eliminar
document.getElementById('eliminar-objetivo').addEventListener('click', () => {
  if (idObjetivoEditando === null) {
    return;
  }
  if (!confirm('¿Seguro que quieres eliminar este objetivo? No se puede deshacer.')) {
    return;
  }
  const posicion = objetivos.findIndex((o) => o.id === idObjetivoEditando);
  if (posicion === -1) {
    return;
  }
  const [eliminado] = objetivos.splice(posicion, 1);
  if (!guardarMovimientos()) {
    objetivos.splice(posicion, 0, eliminado);
    mostrarErrorObjetivo('No se ha podido eliminar. Inténtalo de nuevo.');
    return;
  }
  actualizarPantalla();
  dialogoObjetivo.close();
});
// ===== Copias de seguridad =====

const CLAVE_ULTIMA_COPIA = CLAVE_ALMACEN + ':ultima-copia';
const estadoCopia = document.getElementById('estado-copia');
const entradaCopia = document.getElementById('entrada-copia');

// Muestra cuándo se hizo la última copia (en rojo si hace más de 30 días)
function mostrarInfoCopia() {
  const info = document.getElementById('info-copia');
  const ultima = localStorage.getItem(CLAVE_ULTIMA_COPIA);

  if (!ultima) {
    info.textContent = 'Todavía no has hecho ninguna copia.';
    info.classList.add('antigua');
    return;
  }
  info.textContent = `Última copia: ${formatearFechaCorta(ultima)}`;
  info.classList.toggle('antigua', ultima < restarDias(fechaDeHoy(), 30));
}

// Comprueba que un objeto leído de un archivo es una copia válida.
// Devuelve un mensaje de error, o null si todo está bien.
function validarCopia(datos) {
  if (!datos || typeof datos !== 'object') {
    return 'El archivo no es una copia de Mis Finanzas.';
  }
  if (typeof datos.version === 'number' && datos.version > VERSION_DATOS) {
    return 'Esta copia es de una versión más nueva de la app.';
  }
  if (!Array.isArray(datos.movimientos)) {
    return 'El archivo no contiene movimientos de Mis Finanzas.';
  }
  for (const mov of datos.movimientos) {
    const correcto = mov &&
      ['gasto', 'ingreso', 'apartado'].includes(mov.tipo) &&
      Number.isSafeInteger(mov.importe) && mov.importe > 0 &&
      /^\d{4}-\d{2}-\d{2}$/.test(mov.fecha) &&
      typeof mov.categoria === 'string';
    if (!correcto) {
      return 'La copia tiene algún movimiento dañado y no se puede restaurar.';
    }
  }
  if (datos.objetivos !== undefined && !Array.isArray(datos.objetivos)) {
    return 'La copia tiene los objetivos dañados.';
  }
  return null;
}

// Crea el archivo de copia y lo comparte o descarga
async function exportarCopia() {
  const datos = { ...obtenerDatosCompletos(), exportado: new Date().toISOString() };
  const texto = JSON.stringify(datos, null, 2); // con sangría, para que se pueda leer
  const nombre = `mis-finanzas-copia-${fechaDeHoy()}.json`;
  const archivo = new File([texto], nombre, { type: 'application/json' });

  try {
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      // App instalada (https): menú Compartir de iOS
      await navigator.share({ files: [archivo], title: 'Copia de Mis Finanzas' });
    } else {
      // Modo desarrollo (http) u ordenador: descarga normal
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(archivo);
      enlace.download = nombre;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
    }
    localStorage.setItem(CLAVE_ULTIMA_COPIA, fechaDeHoy());
    mostrarInfoCopia();
    estadoCopia.textContent = `Copia creada con ${movimientos.length} movimientos. Guárdala en un lugar seguro.`;
  } catch (error) {
    if (error.name === 'AbortError') {
      estadoCopia.textContent = 'Has cancelado la copia.';
      return;
    }
    console.error('Error al exportar:', error);
    estadoCopia.textContent = 'No se ha podido crear la copia. Inténtalo de nuevo.';
  }
}

// Lee un archivo de copia y sustituye los datos actuales
async function restaurarCopia(archivo) {
  let datos;
  try {
    datos = JSON.parse(await archivo.text());
  } catch (error) {
    estadoCopia.textContent = 'No se ha podido leer el archivo. ¿Seguro que es una copia de Mis Finanzas?';
    return;
  }

  const problema = validarCopia(datos);
  if (problema) {
    estadoCopia.textContent = problema;
    return;
  }

  const confirmado = confirm(
    `Se sustituirán tus datos actuales (${movimientos.length} movimientos) ` +
    `por los de la copia (${datos.movimientos.length} movimientos). ¿Continuar?`
  );
  if (!confirmado) {
    estadoCopia.textContent = 'Restauración cancelada. No se ha cambiado nada.';
    return;
  }

  // Por seguridad, guardamos aparte los datos actuales antes de sustituirlos
  try {
    localStorage.setItem(CLAVE_ALMACEN + ':antes-de-restaurar', JSON.stringify(obtenerDatosCompletos()));
  } catch (error) {
    console.warn('No se pudo guardar la copia interna previa:', error);
  }

  // Recordamos lo actual por si hay que deshacer
  const anteriores = {
    movimientos: [...movimientos],
    ajusteCuenta: ajusteCuenta,
    presupuestos: presupuestos,
    objetivos: objetivos,
    patrimonio: patrimonio,
    categorias: { gasto: [...categorias.gasto], ingreso: [...categorias.ingreso] }
  };

  // Sustituimos los datos
  movimientos.splice(0, movimientos.length, ...datos.movimientos);
  ajusteCuenta = datos.ajusteCuenta || null;
  presupuestos = datos.presupuestos || {};
  objetivos = Array.isArray(datos.objetivos) ? datos.objetivos : [];
    aplicarCategoriasGuardadas(datos.categorias); // las copias antiguas, sin categorías, usan las de fábrica
      patrimonio = datos.patrimonio && Array.isArray(datos.patrimonio.activos)
    ? datos.patrimonio
    : { activos: [], historial: [] }; // las copias antiguas no tienen patrimonio

  if (!guardarMovimientos()) {
    // Deshacemos
    movimientos.splice(0, movimientos.length, ...anteriores.movimientos);
    ajusteCuenta = anteriores.ajusteCuenta;
    presupuestos = anteriores.presupuestos;
    objetivos = anteriores.objetivos;
        aplicarCategoriasGuardadas(anteriores.categorias);
            patrimonio = anteriores.patrimonio;
    estadoCopia.textContent = 'No se ha podido restaurar la copia. Tus datos no han cambiado.';
    return;
  }

  actualizarPantalla();
  estadoCopia.textContent = `✅ Copia restaurada: ${movimientos.length} movimientos.`;
}

// --- Eventos ---

document.getElementById('boton-ajustes').addEventListener('click', () => {
  estadoCopia.textContent = '';
  mostrarInfoCopia();
  mostrarEditorCategorias();
  document.getElementById('dialogo-ajustes').showModal();
});

document.getElementById('boton-exportar').addEventListener('click', exportarCopia);

document.getElementById('boton-restaurar').addEventListener('click', () => entradaCopia.click());

entradaCopia.addEventListener('change', () => {
  const archivo = entradaCopia.files[0];
  entradaCopia.value = '';
  if (archivo) {
    restaurarCopia(archivo);
  }
});
// ===== Categorías personalizadas =====

const CATEGORIAS_FIJAS = ['Otros gastos', 'Otros ingresos', NO_APLICA];

// Colores para las categorías que no tienen uno propio
const PALETA_EXTRA = ['#ff6482', '#ffd60a', '#30b0c7', '#ac8e68', '#64d2ff', '#ff9f0a', '#bf5af2', '#32d74b'];

// Color de una categoría: el suyo, o uno de la paleta calculado a partir del nombre
// (así la misma categoría tiene siempre el mismo color)
function colorDeCategoria(nombre) {
  if (COLORES_CATEGORIA[nombre]) {
    return COLORES_CATEGORIA[nombre];
  }
  let suma = 0;
  for (const letra of nombre) {
    suma += letra.charCodeAt(0);
  }
  return PALETA_EXTRA[suma % PALETA_EXTRA.length];
}

// ¿Existe ya una categoría con ese nombre (sin importar mayúsculas)?
function nombreYaExiste(nombre) {
  const buscado = nombre.toLowerCase();
  return [...categorias.gasto, ...categorias.ingreso, ...categorias.apartado]
    .some((existente) => existente.toLowerCase() === buscado);
}

// Pide un nombre con la ventanita del sistema. Devuelve null si se cancela o no vale.
function pedirNombre(mensaje, valorInicial) {
  const respuesta = prompt(mensaje, valorInicial);
  if (respuesta === null) {
    return null; // ha pulsado Cancelar
  }
  const nombre = respuesta.trim().replace(/\s+/g, ' ');
  if (nombre === '') {
    alert('El nombre no puede estar vacío.');
    return null;
  }
  if (nombre.length > 25) {
    alert('Usa un nombre de 25 caracteres como máximo.');
    return null;
  }
  return nombre;
}

// Aplica un cambio y lo guarda. Si no se puede guardar, lo deshace todo.
function aplicarCambioCategorias(cambio) {
  // Copia "profunda" de todo lo que el cambio puede tocar
  const copia = JSON.parse(JSON.stringify({
    movimientos: movimientos,
    presupuestos: presupuestos,
    gasto: categorias.gasto,
    ingreso: categorias.ingreso
  }));

  cambio();

  if (!guardarMovimientos()) {
    movimientos.splice(0, movimientos.length, ...copia.movimientos);
    presupuestos = copia.presupuestos;
    categorias.gasto = copia.gasto;
    categorias.ingreso = copia.ingreso;
    alert('No se ha podido guardar el cambio. Inténtalo de nuevo.');
  }

  actualizarPantalla();
  mostrarEditorCategorias();
}

function anadirCategoria(tipo) {
  const mensaje = tipo === 'gasto' ? 'Nombre de la nueva categoría de gasto:' : 'Nombre de la nueva categoría de ingreso:';
  const nombre = pedirNombre(mensaje, '');
  if (nombre === null) {
    return;
  }
  if (nombreYaExiste(nombre)) {
    alert(`Ya existe una categoría llamada «${nombre}».`);
    return;
  }

  aplicarCambioCategorias(() => {
    const lista = categorias[tipo];
    // La colocamos justo antes de "Otros…", que siempre queda al final
    const posicionOtros = lista.findIndex((c) => CATEGORIAS_FIJAS.includes(c));
    lista.splice(posicionOtros === -1 ? lista.length : posicionOtros, 0, nombre);
  });
}

function renombrarCategoria(tipo, nombreViejo) {
  const nombre = pedirNombre(`Nuevo nombre para «${nombreViejo}»:`, nombreViejo);
  if (nombre === null || nombre === nombreViejo) {
    return;
  }
  // Se permite cambiar solo mayúsculas ("ocio" -> "Ocio"), pero no repetir otra categoría
  if (nombre.toLowerCase() !== nombreViejo.toLowerCase() && nombreYaExiste(nombre)) {
    alert(`Ya existe una categoría llamada «${nombre}».`);
    return;
  }

  aplicarCambioCategorias(() => {
    const lista = categorias[tipo];
    lista[lista.indexOf(nombreViejo)] = nombre;

    // Actualizamos los movimientos que la usaban
    for (const mov of movimientos) {
      if (mov.tipo === tipo && mov.categoria === nombreViejo) {
        mov.categoria = nombre;
      }
    }
    // Y su presupuesto, si tenía
    if (presupuestos[nombreViejo] !== undefined) {
      presupuestos[nombre] = presupuestos[nombreViejo];
      delete presupuestos[nombreViejo];
    }
  });
}

function eliminarCategoria(tipo, nombre) {
  const usos = movimientos.filter((m) => m.tipo === tipo && m.categoria === nombre).length;
  const aviso = usos > 0
    ? `\n\nTus ${usos} movimientos con esta categoría se conservarán, pero ya no podrás elegirla para movimientos nuevos.`
    : '';

  if (!confirm(`¿Eliminar la categoría «${nombre}»?${aviso}`)) {
    return;
  }

  aplicarCambioCategorias(() => {
    const lista = categorias[tipo];
    lista.splice(lista.indexOf(nombre), 1);
    delete presupuestos[nombre];
  });
}

// Dibuja las dos listas del editor dentro de Ajustes
function mostrarEditorCategorias() {
  for (const tipo of ['gasto', 'ingreso']) {
    const contenedor = document.getElementById('lista-categorias-' + tipo);
    contenedor.innerHTML = '';

    for (const nombre of categorias[tipo]) {
      const fila = document.createElement('div');
      fila.className = 'fila-categoria-editable';

      const punto = document.createElement('span');
      punto.className = 'punto';
      punto.style.background = colorDeCategoria(nombre);

      const texto = document.createElement('span');
      texto.className = 'nombre-categoria';
      texto.textContent = nombre;

      fila.append(punto, texto);

      if (CATEGORIAS_FIJAS.includes(nombre)) {
        const fija = document.createElement('span');
        fija.className = 'etiqueta-fija';
        fija.textContent = 'Fija';
        fila.appendChild(fija);
      } else {
        // type = 'button' es IMPRESCINDIBLE: dentro de un <form method="dialog">,
        // un botón normal cerraría la ventana de Ajustes
        const botonRenombrar = document.createElement('button');
        botonRenombrar.type = 'button';
        botonRenombrar.className = 'boton-icono';
        botonRenombrar.textContent = '✏️';
        botonRenombrar.setAttribute('aria-label', `Renombrar ${nombre}`);
        botonRenombrar.addEventListener('click', () => renombrarCategoria(tipo, nombre));

        const botonEliminar = document.createElement('button');
        botonEliminar.type = 'button';
        botonEliminar.className = 'boton-icono';
        botonEliminar.textContent = '🗑️';
        botonEliminar.setAttribute('aria-label', `Eliminar ${nombre}`);
        botonEliminar.addEventListener('click', () => eliminarCategoria(tipo, nombre));

        fila.append(botonRenombrar, botonEliminar);
      }

      contenedor.appendChild(fila);
    }
  }
}

document.getElementById('boton-anadir-cat-gasto').addEventListener('click', () => anadirCategoria('gasto'));
document.getElementById('boton-anadir-cat-ingreso').addEventListener('click', () => anadirCategoria('ingreso'));

// ===== Patrimonio neto =====

// Tipos de activo, con su color (lo usaremos también en el donut de la lección 39)
const TIPOS_ACTIVO = [
  { id: 'liquidez', nombre: 'Liquidez', color: '#c5f04a' },
  { id: 'acciones', nombre: 'Acciones', color: '#5b8cff' },
  { id: 'fondos', nombre: 'Fondos indexados', color: '#bf5af2' },
  { id: 'cripto', nombre: 'Cripto', color: '#ff9f0a' },
  { id: 'bienes', nombre: 'Bienes', color: '#40c8e0' },
  { id: 'otros', nombre: 'Otros', color: '#8e8e93' },
  { id: 'deuda', nombre: 'Deudas', color: '#ff7a93' }
];

// Busca la información de un tipo por su id ('fondos' -> { nombre: 'Fondos indexados', ... })
function tipoActivo(id) {
  return TIPOS_ACTIVO.find((tipo) => tipo.id === id) || TIPOS_ACTIVO[5]; // si no existe: "Otros"
}

// Suma el patrimonio. 'dineroCuenta' es el Dinero en cuenta de Inicio (o null si no lo has indicado).
// Solo calcula: no toca la pantalla.
function calcularPatrimonio(activos, dineroCuenta) {
  const porTipo = {};
  let totalActivos = 0;
  let totalDeudas = 0;

  function sumar(tipo, valor) {
    porTipo[tipo] = (porTipo[tipo] || 0) + valor;
    if (tipo === 'deuda') {
      totalDeudas += valor;
    } else {
      totalActivos += valor;
    }
  }

  if (dineroCuenta !== null) {
    sumar('liquidez', dineroCuenta); // la cuenta principal cuenta como liquidez
  }
  for (const activo of activos) {
    sumar(activo.tipo, activo.valor);
  }

  return { totalActivos, totalDeudas, neto: totalActivos - totalDeudas, porTipo };
}
// Valor actual de un activo: el que escribiste + lo apartado a él después − lo recuperado.
// (Misma idea que el Dinero en cuenta: solo cuenta lo posterior a tu último ajuste.)
function valorDeActivo(activo, lista) {
  let valor = activo.valor;
  const momento = activo.momento || 0;

  for (const mov of lista) {
    if (mov.tipo !== 'apartado' || mov.activoId !== activo.id) {
      continue;
    }
    const creado = mov.creado || 0;
    const esPosterior = mov.fecha > activo.actualizado ||
                        (mov.fecha === activo.actualizado && creado > momento);
    if (esPosterior) {
      valor += mov.sentido === 'entrada' ? -mov.importe : mov.importe;
    }
  }
  return valor;
}

// Copia de los activos con su valor actual ya calculado
function activosConValorActual() {
  return patrimonio.activos.map((activo) => ({ ...activo, valor: valorDeActivo(activo, movimientos) }));
}


// Crea una fila de la lista (mismo aspecto que los movimientos)
function crearFilaActivo(nombre, tipo, valor, detalle, alTocar) {
  const fila = document.createElement('div');
  fila.className = 'movimiento';

  const icono = document.createElement('div');
  icono.className = 'icono-categoria';
  icono.textContent = nombre.charAt(0).toUpperCase();
  icono.style.background = tipoActivo(tipo).color;
  icono.style.color = tipo === 'liquidez' ? '#121410' : '#ffffff'; // texto oscuro sobre el lima

  const info = document.createElement('div');
  info.className = 'movimiento-info';
  const textoNombre = document.createElement('p');
  textoNombre.className = 'movimiento-categoria';
  textoNombre.textContent = nombre;
  const textoDetalle = document.createElement('p');
  textoDetalle.className = 'movimiento-detalle';
  textoDetalle.textContent = detalle;
  info.append(textoNombre, textoDetalle);

  const importe = document.createElement('p');
  importe.className = 'movimiento-importe';
  if (tipo === 'deuda') {
    importe.textContent = formatearEuros(-valor);
    importe.classList.add('negativo');
  } else {
    importe.textContent = formatearEuros(valor);
  }

  fila.append(icono, info, importe);
  if (alTocar) {
    fila.addEventListener('click', alTocar);
  } else {
    fila.style.cursor = 'default';
  }
  return fila;
}

function mostrarPatrimonio() {
  const dinero = calcularDineroEnCuenta(movimientos, ajusteCuenta, fechaDeHoy());
  const activos = activosConValorActual();
  const datos = calcularPatrimonio(activos, dinero);

  // Tarjeta oscura con el total
  const elementoNeto = document.getElementById('patrimonio-neto');
  elementoNeto.textContent = formatearEuros(datos.neto);
  colorearSegunSigno(elementoNeto, datos.neto < 0 ? datos.neto : 0); // rosa solo si es negativo
  document.getElementById('patrimonio-detalle').textContent =
    `Activos ${formatearEuros(datos.totalActivos)} · Deudas ${formatearEuros(datos.totalDeudas)}`;

  mostrarReparto(datos.porTipo);
    mostrarEvolucionPatrimonio();
  // Lista
  const lista = document.getElementById('lista-activos');
  lista.innerHTML = '';

  if (dinero === null && patrimonio.activos.length === 0) {
    mostrarListaVacia(lista, 'Todavía no tienes activos.', 'Pulsa «Añadir» para apuntar tus cuentas e inversiones.');
    return;
  }

  // La cuenta principal (sale sola del Dinero en cuenta de Inicio)
  if (dinero !== null) {
    lista.appendChild(crearFilaActivo('Cuenta principal', 'liquidez', dinero, 'Liquidez · desde Dinero en cuenta', null));
  }

  // El resto: primero los activos de mayor valor y las deudas al final
  const ordenados = [...activos].sort((a, b) => {
    if ((a.tipo === 'deuda') !== (b.tipo === 'deuda')) {
      return a.tipo === 'deuda' ? 1 : -1;
    }
    return b.valor - a.valor;
  });

  for (const activo of ordenados) {
    const detalle = `${tipoActivo(activo.tipo).nombre} · actualizado ${formatearFechaCorta(activo.actualizado)}`;
    lista.appendChild(crearFilaActivo(activo.nombre, activo.tipo, activo.valor, detalle, () => abrirActivo(activo)));
  }
}
// --- Reparto (donut) ---

// Tipos que cuentan como "invertido"
const TIPOS_INVERTIDOS = ['acciones', 'fondos', 'cripto'];

// Calcula qué parte del patrimonio (sin deudas) hay en cada tipo.
// Solo calcula: no toca la pantalla.
function calcularReparto(porTipo) {
  // Solo los tipos con valor positivo, y sin las deudas
  const partes = TIPOS_ACTIVO
    .filter((tipo) => tipo.id !== 'deuda' && (porTipo[tipo.id] || 0) > 0)
    .map((tipo) => ({ id: tipo.id, nombre: tipo.nombre, color: tipo.color, valor: porTipo[tipo.id] }));

  // reduce: recorre la lista acumulando un resultado (aquí, la suma de valores)
  const total = partes.reduce((suma, parte) => suma + parte.valor, 0);

  for (const parte of partes) {
    parte.porcentaje = Math.round((parte.valor * 100) / total);
  }
  partes.sort((a, b) => b.valor - a.valor);

  const invertido = partes
    .filter((parte) => TIPOS_INVERTIDOS.includes(parte.id))
    .reduce((suma, parte) => suma + parte.valor, 0);

  return {
    partes: partes,
    total: total,
    porcentajeInvertido: total > 0 ? Math.round((invertido * 100) / total) : 0
  };
}

function mostrarReparto(porTipo) {
  const reparto = calcularReparto(porTipo);
  const donut = document.getElementById('donut');
  const leyenda = document.getElementById('leyenda-reparto');
  leyenda.innerHTML = '';

  if (reparto.partes.length === 0) {
    donut.style.background = ''; // vuelve al gris del CSS
    document.getElementById('donut-valor').textContent = '—';
    const vacio = document.createElement('p');
    vacio.className = 'grafico-vacio';
    vacio.textContent = 'Añade activos para ver el reparto.';
    leyenda.appendChild(vacio);
    return;
  }

  // Los trozos del donut: cada tipo ocupa los grados que le tocan de 360°
  const tramos = [];
  let acumulado = 0;
  for (const parte of reparto.partes) {
    const inicio = (acumulado / reparto.total) * 360;
    acumulado += parte.valor;
    const fin = (acumulado / reparto.total) * 360;
    tramos.push(`${parte.color} ${inicio}deg ${fin}deg`);
  }
  donut.style.background = `conic-gradient(${tramos.join(', ')})`;

  document.getElementById('donut-valor').textContent = `${reparto.porcentajeInvertido} %`;

  // La leyenda: punto de color | nombre e importe | porcentaje
  for (const parte of reparto.partes) {
    const fila = document.createElement('div');
    fila.className = 'fila-reparto';

    const punto = document.createElement('span');
    punto.className = 'punto';
    punto.style.background = parte.color;

    const textos = document.createElement('div');
    const nombre = document.createElement('p');
    nombre.textContent = parte.nombre;
    const importe = document.createElement('p');
    importe.className = 'importe-reparto';
    importe.textContent = formatearEuros(parte.valor);
    textos.append(nombre, importe);

    const porcentaje = document.createElement('p');
    porcentaje.className = 'porcentaje';
    porcentaje.textContent = `${parte.porcentaje} %`;

    fila.append(punto, textos, porcentaje);
    leyenda.appendChild(fila);
  }
}
// --- Evolución (una "foto" por mes) ---

// Guarda (o actualiza) la foto del patrimonio del mes en curso
function registrarFotoPatrimonio() {
  const dinero = calcularDineroEnCuenta(movimientos, ajusteCuenta, fechaDeHoy());
  if (dinero === null && patrimonio.activos.length === 0) {
    return; // todavía no hay nada que fotografiar
  }

  const datos = calcularPatrimonio(activosConValorActual(), dinero);
  const foto = {
    mes: fechaDeHoy().slice(0, 7),
    neto: datos.neto,
    activos: datos.totalActivos,
    deudas: datos.totalDeudas
  };

  const posicion = patrimonio.historial.findIndex((f) => f.mes === foto.mes);
  const anterior = posicion === -1 ? null : patrimonio.historial[posicion];

  // Si no ha cambiado nada, no guardamos
  if (anterior && anterior.neto === foto.neto && anterior.activos === foto.activos && anterior.deudas === foto.deudas) {
    return;
  }

  if (posicion === -1) {
    patrimonio.historial.push(foto);
    patrimonio.historial.sort((a, b) => a.mes.localeCompare(b.mes));
  } else {
    patrimonio.historial[posicion] = foto;
  }

  if (!guardarMovimientos()) {
    // Deshacemos
    if (posicion === -1) {
      patrimonio.historial = patrimonio.historial.filter((f) => f !== foto);
    } else {
      patrimonio.historial[posicion] = anterior;
    }
  }
}

const ALTURA_GRAFICO_PATRIMONIO = 120; // píxeles

function mostrarEvolucionPatrimonio() {
  const contenedor = document.getElementById('grafico-patrimonio');
  const variacion = document.getElementById('variacion-patrimonio');
  contenedor.innerHTML = '';

  const fotos = patrimonio.historial.slice(-12); // como mucho, los últimos 12 meses

  if (fotos.length === 0) {
    variacion.textContent = 'Aún no hay datos. El gráfico se irá llenando mes a mes.';
    return;
  }

  // Frase: cuánto ha cambiado respecto al mes anterior registrado
  if (fotos.length >= 2) {
    const actual = fotos[fotos.length - 1];
    const previa = fotos[fotos.length - 2];
    const diferencia = actual.neto - previa.neto;
    const signo = diferencia > 0 ? '+' : '';
    const porcentaje = previa.neto !== 0 ? Math.round((diferencia * 100) / Math.abs(previa.neto)) : null;
    variacion.textContent = `Este mes: ${signo}${formatearEuros(diferencia)} respecto a ${nombreLargoMes(previa.mes)}` +
      (porcentaje !== null ? ` (${signo}${porcentaje} %)` : '');
  } else {
    variacion.textContent = `Primer mes registrado: ${nombreLargoMes(fotos[0].mes)}. Vuelve el mes que viene para ver la evolución.`;
  }

  // Barras: la más alta marca el 100 % de la altura
  const maximo = Math.max(...fotos.map((f) => Math.abs(f.neto)), 1);

  for (const foto of fotos) {
    const columna = document.createElement('div');
    columna.className = 'columna-patrimonio';
    columna.title = `${nombreLargoMes(foto.mes)}: ${formatearEuros(foto.neto)}`;

    const barra = document.createElement('div');
    barra.className = 'barra-patrimonio' + (foto.neto < 0 ? ' negativa' : '');
    barra.style.height = Math.round((Math.abs(foto.neto) / maximo) * ALTURA_GRAFICO_PATRIMONIO) + 'px';

    const etiqueta = document.createElement('span');
    etiqueta.className = 'etiqueta-mes';
    etiqueta.textContent = nombreCortoMes(foto.mes);

    columna.append(barra, etiqueta);
    contenedor.appendChild(columna);
  }
}

// --- Ventana de activo ---

const dialogoActivo = document.getElementById('dialogo-activo');
const formularioActivo = document.getElementById('formulario-activo');
let idActivoEditando = null; // null = creando uno nuevo

function mostrarErrorActivo(mensaje) {
  document.getElementById('error-activo').textContent = mensaje;
}

function abrirActivo(activo) {
  formularioActivo.reset();
  mostrarErrorActivo('');

  // Rellenamos el desplegable de tipos
  rellenarDesplegable(
    document.getElementById('activo-tipo'),
    TIPOS_ACTIVO.map((tipo) => ({ valor: tipo.id, texto: tipo.nombre }))
  );

  const editando = Boolean(activo);
  idActivoEditando = editando ? activo.id : null;
  document.getElementById('titulo-activo').textContent = editando ? activo.nombre : 'Nuevo activo';
  document.getElementById('eliminar-activo').hidden = !editando;

  if (editando) {
    document.getElementById('activo-nombre').value = activo.nombre;
    document.getElementById('activo-tipo').value = activo.tipo;
    document.getElementById('activo-valor').value = centimosATexto(activo.valor);
  } else {
    document.getElementById('activo-tipo').value = 'acciones';
  }

  dialogoActivo.showModal();
}

document.getElementById('boton-nuevo-activo').addEventListener('click', () => abrirActivo());
document.getElementById('cancelar-activo').addEventListener('click', () => dialogoActivo.close());

// Guardar (nuevo o editado)
formularioActivo.addEventListener('submit', (evento) => {
  evento.preventDefault();

  const nombre = document.getElementById('activo-nombre').value.trim();
  const tipo = document.getElementById('activo-tipo').value;
  const valor = convertirACentimos(document.getElementById('activo-valor').value);

  if (nombre === '') {
    mostrarErrorActivo('Ponle un nombre, por ejemplo «Acciones Trade Republic».');
    return;
  }
  if (valor === null) {
    mostrarErrorActivo('Escribe un valor válido, por ejemplo 2500 o 1234,56.');
    return;
  }

  const datosActivo = { nombre, tipo, valor, actualizado: fechaDeHoy(), momento: Date.now() };

  if (idActivoEditando === null) {
    patrimonio.activos.push({ id: crearId(), ...datosActivo });
    if (!guardarMovimientos()) {
      patrimonio.activos.pop();
      mostrarErrorActivo('No se ha podido guardar. Inténtalo de nuevo.');
      return;
    }
  } else {
    const posicion = patrimonio.activos.findIndex((a) => a.id === idActivoEditando);
    if (posicion === -1) {
      mostrarErrorActivo('No se ha encontrado el activo.');
      return;
    }
    const anterior = patrimonio.activos[posicion];
    patrimonio.activos[posicion] = { ...anterior, ...datosActivo };
    if (!guardarMovimientos()) {
      patrimonio.activos[posicion] = anterior;
      mostrarErrorActivo('No se han podido guardar los cambios. Inténtalo de nuevo.');
      return;
    }
  }

  actualizarPantalla();
  dialogoActivo.close();
});

// Eliminar
document.getElementById('eliminar-activo').addEventListener('click', () => {
  if (idActivoEditando === null) {
    return;
  }
  if (!confirm('¿Seguro que quieres eliminar este activo? No se puede deshacer.')) {
    return;
  }
  const posicion = patrimonio.activos.findIndex((a) => a.id === idActivoEditando);
  if (posicion === -1) {
    return;
  }
  const [eliminado] = patrimonio.activos.splice(posicion, 1);
  if (!guardarMovimientos()) {
    patrimonio.activos.splice(posicion, 0, eliminado);
    mostrarErrorActivo('No se ha podido eliminar. Inténtalo de nuevo.');
    return;
  }
  actualizarPantalla();
  dialogoActivo.close();
});
// ===== Importar extracto (Excel) =====

// --- 1. Abrir el ZIP ---

// Busca un archivo dentro de un ZIP y devuelve su contenido como texto (o null si no está).
// 'datos' es el archivo entero como ArrayBuffer (una lista de bytes).
async function leerArchivoDelZip(datos, nombreBuscado) {
  const vista = new DataView(datos);
  const decodificador = new TextDecoder();

  // El "índice" del ZIP está al final. Buscamos su firma (0x06054b50) desde el final hacia atrás.
  let finIndice = -1;
  for (let i = datos.byteLength - 22; i >= Math.max(0, datos.byteLength - 65557); i--) {
    if (vista.getUint32(i, true) === 0x06054b50) {
      finIndice = i;
      break;
    }
  }
  if (finIndice === -1) {
    throw new Error('El archivo no es un Excel (.xlsx) válido.');
  }

  const numeroArchivos = vista.getUint16(finIndice + 10, true);
  let posicion = vista.getUint32(finIndice + 16, true); // dónde empieza el índice

  // Recorremos el índice: una entrada por cada archivo del ZIP
  for (let n = 0; n < numeroArchivos; n++) {
    if (vista.getUint32(posicion, true) !== 0x02014b50) {
      throw new Error('El índice del archivo está dañado.');
    }
    const metodo = vista.getUint16(posicion + 10, true);          // 0 = sin comprimir, 8 = comprimido
    const tamanoComprimido = vista.getUint32(posicion + 20, true);
    const largoNombre = vista.getUint16(posicion + 28, true);
    const largoExtra = vista.getUint16(posicion + 30, true);
    const largoComentario = vista.getUint16(posicion + 32, true);
    const inicioLocal = vista.getUint32(posicion + 42, true);
    const nombre = decodificador.decode(new Uint8Array(datos, posicion + 46, largoNombre));

    if (nombre === nombreBuscado) {
      // Saltamos la cabecera propia del archivo para llegar a sus datos
      const largoNombreLocal = vista.getUint16(inicioLocal + 26, true);
      const largoExtraLocal = vista.getUint16(inicioLocal + 28, true);
      const inicioDatos = inicioLocal + 30 + largoNombreLocal + largoExtraLocal;
      const comprimido = new Uint8Array(datos, inicioDatos, tamanoComprimido);

      if (metodo === 0) {
        return decodificador.decode(comprimido);
      }
      if (metodo === 8) {
        // Descompresión con la herramienta que ya trae el navegador
        const flujo = new Blob([comprimido]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return await new Response(flujo).text();
      }
      throw new Error('El Excel usa una compresión que no sé leer.');
    }

    posicion += 46 + largoNombre + largoExtra + largoComentario; // siguiente entrada
  }
  return null; // no estaba
}

// --- 2. Leer las hojas de cálculo ---

// Convierte la letra de columna en número: 'A' -> 0, 'B' -> 1, 'AB' -> 27
function columnaANumero(letras) {
  let numero = 0;
  for (const letra of letras) {
    numero = numero * 26 + (letra.charCodeAt(0) - 64);
  }
  return numero - 1;
}

// Lee la primera hoja de un .xlsx y devuelve una tabla: lista de filas, cada fila una lista de textos
async function leerExcel(archivo) {
  const datos = await archivo.arrayBuffer();
  const lector = new DOMParser();

  // Textos compartidos (puede no existir si el Excel no tiene textos)
  const textoCompartidos = await leerArchivoDelZip(datos, 'xl/sharedStrings.xml');
  const compartidos = [];
  if (textoCompartidos) {
    const xml = lector.parseFromString(textoCompartidos, 'application/xml');
    for (const si of xml.getElementsByTagName('si')) {
      compartidos.push(si.textContent);
    }
  }

  // La primera hoja
  const textoHoja = await leerArchivoDelZip(datos, 'xl/worksheets/sheet1.xml');
  if (!textoHoja) {
    throw new Error('No he encontrado ninguna hoja en el Excel.');
  }
  const hoja = lector.parseFromString(textoHoja, 'application/xml');

  const filas = [];
  for (const fila of hoja.getElementsByTagName('row')) {
    const valores = [];
    for (const celda of fila.getElementsByTagName('c')) {
      const referencia = celda.getAttribute('r');            // por ejemplo "C8"
      const columna = columnaANumero(referencia.replace(/[0-9]/g, ''));
      const tipo = celda.getAttribute('t');                  // 's' = texto compartido
      const v = celda.getElementsByTagName('v')[0];

      let valor = '';
      if (tipo === 's' && v) {
        valor = compartidos[Number(v.textContent)] || '';
      } else if (tipo === 'inlineStr') {
        valor = celda.textContent;
      } else if (v) {
        valor = v.textContent;                               // números y fórmulas
      }
      valores[columna] = valor.trim();
    }
    // Rellenamos huecos (celdas vacías) con ''
    filas.push(Array.from(valores, (valor) => valor || ''));
  }
  return filas;
}
// --- 2b. Entender las filas del extracto ---

// "27/11/2026" -> "2026-11-27". También entiende fechas guardadas como número de Excel.
// Devuelve null si no es una fecha.
function fechaExtracto(texto) {
  const limpio = texto.trim();

  const partes = limpio.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (partes) {
    const dia = Number(partes[1]);
    const mes = Number(partes[2]);
    const anio = Number(partes[3]);
    const fecha = new Date(anio, mes - 1, dia);
    if (fecha.getDate() !== dia || fecha.getMonth() !== mes - 1) {
      return null; // fecha imposible, como 31/02
    }
    return fechaATexto(fecha);
  }

  // Excel guarda a veces las fechas como "días desde el 30/12/1899" (p. ej. 46345)
  if (/^\d{5}(\.\d+)?$/.test(limpio)) {
    const fecha = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(limpio)) * 86400000);
    return fecha.toISOString().slice(0, 10);
  }
  return null;
}

// "−1.714,16" -> -171416 (céntimos, CON signo). Devuelve null si no es un importe.
function importeExtracto(texto) {
  let limpio = texto.replace(/\s/g, '').replace(/[−–]/g, '-').replace(/€|EUR/gi, '');
  const negativo = limpio.startsWith('-');
  limpio = limpio.replace(/^[-+]/, '');
  const centimos = convertirACentimos(limpio); // reutilizamos la función del formulario
  if (centimos === null) {
    return null;
  }
  return negativo ? -centimos : centimos;
}

// "LEIRE LOPEZ JIMENEZ" -> "Leire Lopez Jimenez" (las siglas con puntos, como S.L.U., se quedan igual)
function aTitulo(texto) {
  return texto.trim().split(/\s+/).map((palabra) => {
    if (palabra.includes('.') && palabra.length <= 6) {
      return palabra.toUpperCase();
    }
    return palabra.charAt(0).toUpperCase() + palabra.slice(1).toLowerCase();
  }).join(' ');
}

// Quita asteriscos, códigos de referencia y la palabra PENDING
function quitarCodigos(texto) {
  return texto
    .replace(/\*/g, ' ')
    .replace(/\b\w*\d{5,}\w*\b/g, '')                    // códigos con 5 o más cifras seguidas
    .replace(/\b(?=\w*\d)(?=\w*[a-z])\w{10,}\b/g, '')    // códigos largos de letras y números
    .replace(/\bPENDING\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Añade el concepto de un Bizum o transferencia, si aporta algo
function conConcepto(base, concepto) {
  const limpio = (concepto || '').trim().replace(/[.\s]+$/, '');
  if (limpio === '' || /^sin concepto$/i.test(limpio)) {
    return base;
  }
  if (/n[oó]mina/i.test(limpio)) {
    return base + ' · Nómina';
  }
  if (limpio.length > 30 || /\d{5,}/.test(limpio)) {
    return base; // conceptos llenos de códigos: no aportan
  }
  return base + ' · ' + limpio;
}

// Convierte el concepto del banco en una descripción corta y legible
function limpiarConcepto(original) {
  // Primero, fuera los números de tarjeta (de 13 a 19 cifras)
  const texto = original.replace(/\d{13,19}/g, '').replace(/\s+/g, ' ').trim();
  let partes;

  if ((partes = texto.match(/^BIZUM A FAVOR DE (.+?) CONCEPTO:?\s*(.*)$/i))) {
    return conConcepto('Bizum a ' + aTitulo(partes[1]), partes[2]);
  }
  if ((partes = texto.match(/^BIZUM DE (.+?) CONCEPTO:?\s*(.*)$/i))) {
    return conConcepto('Bizum de ' + aTitulo(partes[1]), partes[2]);
  }
  if ((partes = texto.match(/^COMPRA BIZUM (.+?)(?:\s+\d{2}\/\d{2}\/\d{4})?$/i))) {
    return aTitulo(quitarCodigos(partes[1]));
  }
  if ((partes = texto.match(/^TRANSFERENCIA (?:INMEDIATA )?A FAVOR DE (.+?)(?:,?\s*CONCEPTO:?\s*(.*))?$/i))) {
    return conConcepto('Transferencia a ' + aTitulo(partes[1]), partes[2]);
  }
  if ((partes = texto.match(/^TRANSFERENCIA (?:INMEDIATA )?DE (.+?)(?:,?\s*CONCEPTO:?\s*(.*))?$/i))) {
    return conConcepto('Transferencia de ' + aTitulo(partes[1]), partes[2]);
  }
  if ((partes = texto.match(/^RECIBO (.+?)\s+N\S{0,2}\s*RECIBO/i))) {
    return aTitulo(partes[1]);
  }
  if ((partes = texto.match(/^(?:COMPRA INTERNET EN|PAGO MOVIL EN|COMPRA)\s+(.+)$/i))) {
    return aTitulo(quitarCodigos(partes[1].split(',')[0])); // el comercio va antes de la primera coma
  }
  // Cualquier otra cosa: lo que haya antes de la primera coma, limpio
  return aTitulo(quitarCodigos(texto.split(',')[0])).slice(0, 60);
}

// Convierte las filas del Excel en movimientos.
// Busca sola la fila de títulos (la que tiene "Concepto" e "Importe"), esté donde esté.
// Solo interpreta: no toca la pantalla.
function interpretarExtracto(filas) {
  const filaTitulos = filas.findIndex((fila) =>
    fila.some((celda) => normalizar(celda).startsWith('concepto')) &&
    fila.some((celda) => normalizar(celda).startsWith('importe'))
  );
  if (filaTitulos === -1) {
    throw new Error('No encuentro la tabla de movimientos (columnas «Concepto» e «Importe»).');
  }

  // Averiguamos en qué columna está cada dato
  const titulos = filas[filaTitulos].map(normalizar);
  const columna = (inicio) => titulos.findIndex((titulo) => titulo.startsWith(inicio));
  const colFecha = columna('fecha operaci') !== -1 ? columna('fecha operaci') : columna('fecha');
  const colValor = columna('fecha valor');
  const colConcepto = columna('concepto');
  const colImporte = columna('importe');
  const colSaldo = columna('saldo');

  const resultado = [];
  let masReciente = null;

  for (const fila of filas.slice(filaTitulos + 1)) {
    const fechaOperacion = fechaExtracto(fila[colFecha] || '');
    const importe = importeExtracto(fila[colImporte] || '');
    if (!fechaOperacion || importe === null || importe === 0) {
      continue; // filas vacías o de otra cosa
    }

    // La fecha más antigua de las dos (normalmente, el día real del pago)
    const fechaValor = colValor !== -1 ? fechaExtracto(fila[colValor] || '') : null;
    const fecha = fechaValor && fechaValor < fechaOperacion ? fechaValor : fechaOperacion;

    const movimiento = {
      fecha: fecha,
      tipo: importe < 0 ? 'gasto' : 'ingreso',
      importe: Math.abs(importe),
      descripcion: limpiarConcepto(fila[colConcepto] || ''),
      saldo: colSaldo !== -1 ? importeExtracto(fila[colSaldo] || '') : null,
      fechaOperacion: fechaOperacion
    };
    resultado.push(movimiento);

    // El saldo final del extracto es el del movimiento más reciente
    if (!masReciente || fechaOperacion > masReciente.fechaOperacion) {
      masReciente = movimiento;
    }
  }

  return {
    movimientos: resultado,
    saldoFinal: masReciente ? masReciente.saldo : null,
    fechaSaldo: masReciente ? masReciente.fechaOperacion : null
  };
}

// --- 2c. Revisión del extracto ---

// Movimientos leídos del último extracto (pendientes de revisar)
let extractoActual = null;

// Busca el nombre del titular en el Excel (la celda que hay debajo de "Titular")
function titularDelExtracto(filas) {
  for (let i = 0; i < filas.length - 1; i++) {
    const columna = filas[i].findIndex((celda) => normalizar(celda) === 'titular');
    if (columna !== -1) {
      return filas[i + 1][columna] || '';
    }
  }
  return '';
}

// ¿Es una transferencia a mí mismo? (todas las palabras del titular aparecen en la descripción)
function esTransferenciaPropia(mov, titular) {
  if (!titular || mov.tipo !== 'gasto' || !/^Transferencia a /.test(mov.descripcion)) {
    return false;
  }
  const palabras = normalizar(titular).split(/\s+/).filter((palabra) => palabra.length > 2);
  const texto = ' ' + normalizar(mov.descripcion).replace(/[^a-z0-9]+/g, ' ') + ' ';
  return palabras.length > 0 && palabras.every((palabra) => texto.includes(' ' + palabra + ' '));
}

// Días entre dos fechas "AAAA-MM-DD" (a − b)
function diasEntre(a, b) {
  const [a1, a2, a3] = a.split('-').map(Number);
  const [b1, b2, b3] = b.split('-').map(Number);
  return Math.round((Date.UTC(a1, a2 - 1, a3) - Date.UTC(b1, b2 - 1, b3)) / 86400000);
}

// Marca como duplicado lo que ya esté apuntado: mismo importe, misma dirección
// (sale o entra dinero) y como mucho 3 días de diferencia. Solo calcula.
function marcarDuplicadosExtracto(lista, existentes) {
  const usados = new Set(); // cada movimiento existente "tapa" como mucho a uno
  for (const mov of lista) {
    const signo = mov.tipo === 'gasto' ? -1 : 1;
    const igual = existentes.find((m) =>
      !usados.has(m) &&
      m.importe === mov.importe &&
      Math.sign(efectoEnCuenta(m)) === signo &&
      Math.abs(diasEntre(m.fecha, mov.fecha)) <= 3
    );
    mov.duplicado = Boolean(igual);
    if (igual) {
      usados.add(igual);
    }
  }
}

// Qué opción proponer en el desplegable: 'cat:Ocio' o 'apartar:Inversión:<cuenta>'
function sugerirOpcionExtracto(mov, titular) {
  const clave = textoComercio(claveDescripcion(mov.descripcion));
  const sentido = mov.tipo === 'gasto' ? 'salida' : 'entrada';

  // 1. Memoria: el movimiento más reciente con la misma persona o comercio
  if (clave.trim() !== '') {
    const parecidos = movimientos
      .filter((m) => textoComercio(claveDescripcion(m.descripcion)) === clave &&
        (m.tipo === mov.tipo || (m.tipo === 'apartado' && m.sentido === sentido)))
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
    if (parecidos.length > 0 && parecidos[0].tipo === 'apartado') {
      return `apartar:${parecidos[0].categoria}:${parecidos[0].activoId || ''}`;
    }
    if (parecidos.length > 0) {
      return 'cat:' + sugerirCategoria(mov);
    }
  }

  // 2. Transferencias a mí mismo: a invertir
  if (esTransferenciaPropia(mov, titular)) {
    return 'apartar:Inversión:';
  }

  // 3. Palabras clave (o "Otros")
  return 'cat:' + sugerirCategoria(mov);
}

// El desplegable de cada movimiento, con dos grupos de opciones
function crearDesplegableExtracto(mov) {
  const desplegable = document.createElement('select');
  desplegable.setAttribute('aria-label', 'Categoría');

  function anadirGrupo(etiqueta, opciones) {
    const grupo = document.createElement('optgroup');
    grupo.label = etiqueta;
    for (const [valor, texto] of opciones) {
      const opcion = document.createElement('option');
      opcion.value = valor;
      opcion.textContent = texto;
      grupo.appendChild(opcion);
    }
    desplegable.appendChild(grupo);
  }

  anadirGrupo(mov.tipo === 'gasto' ? 'Gasto' : 'Ingreso',
    categorias[mov.tipo].map((nombre) => ['cat:' + nombre, nombre]));

  const cuentas = patrimonio.activos.filter((activo) => TIPOS_INVERTIDOS.includes(activo.tipo));
  anadirGrupo(mov.tipo === 'gasto' ? 'Apartar (sale de la cuenta)' : 'Recuperar (vuelve a la cuenta)', [
    ['apartar:Inversión:', 'Inversión'],
    ...cuentas.map((cuenta) => ['apartar:Inversión:' + cuenta.id, 'Inversión → ' + cuenta.nombre]),
    ['apartar:Ahorro:', 'Ahorro']
  ]);

  desplegable.value = mov.sugerencia;
  if (desplegable.value !== mov.sugerencia) {
    // La sugerencia ya no existe (p. ej. borraste esa cuenta): "Otros"
    desplegable.value = 'cat:' + (mov.tipo === 'gasto' ? 'Otros gastos' : 'Otros ingresos');
  }
  return desplegable;
}

// Dibuja la pantalla de revisión
function mostrarRevisionExtracto() {
  const contenedor = document.getElementById('lista-extracto');
  contenedor.innerHTML = '';

  extractoActual.movimientos.forEach((mov, indice) => {
    const item = document.createElement('div');
    item.className = 'item-importar';

    const casilla = document.createElement('input');
    casilla.type = 'checkbox';
    casilla.checked = !mov.duplicado;
    casilla.dataset.indice = indice;
    item.classList.toggle('item-desmarcado', !casilla.checked);
    casilla.addEventListener('change', () => item.classList.toggle('item-desmarcado', !casilla.checked));

    const info = document.createElement('div');
    info.className = 'movimiento-info';
    const nombre = document.createElement('p');
    nombre.className = 'movimiento-categoria';
    nombre.textContent = mov.descripcion;
    const fecha = document.createElement('p');
    fecha.className = 'movimiento-detalle';
    fecha.textContent = formatearFechaCorta(mov.fecha);
    if (mov.duplicado) {
      fecha.textContent += ' · ⚠️ Ya apuntado';
      fecha.classList.add('aviso-fecha');
    }
    info.append(nombre, fecha);

    const importe = document.createElement('p');
    importe.className = 'movimiento-importe ' + (mov.tipo === 'ingreso' ? 'positivo' : 'negativo');
    importe.textContent = (mov.tipo === 'ingreso' ? '+' : '') +
      formatearEuros(mov.tipo === 'ingreso' ? mov.importe : -mov.importe);

    item.append(casilla, info, importe, crearDesplegableExtracto(mov));
    contenedor.appendChild(item);
  });
}

// --- 3. Eventos ---

const dialogoExtracto = document.getElementById('dialogo-extracto');
const entradaExtracto = document.getElementById('entrada-extracto');
const estadoExtracto = document.getElementById('estado-extracto');

entradaExtracto.addEventListener('change', async () => {
  const archivo = entradaExtracto.files[0];
  entradaExtracto.value = ''; // permite volver a elegir el mismo archivo
  if (!archivo) {
    return;
  }

  const bloqueSaldo = document.getElementById('bloque-saldo-extracto');
  extractoActual = null;
  bloqueSaldo.hidden = true;
  document.getElementById('lista-extracto').innerHTML = '';
  document.getElementById('datos-extracto').textContent = '';
  document.getElementById('error-extracto').textContent = '';
  document.getElementById('boton-confirmar-extracto').disabled = true;
  estadoExtracto.textContent = 'Leyendo el extracto…';
  dialogoExtracto.showModal();

  try {
    const filas = await leerExcel(archivo);
    document.getElementById('datos-extracto').textContent =
      filas.map((fila, numero) => `${numero + 1}: ${fila.join(' | ')}`).join('\n');

    const extracto = interpretarExtracto(filas);
    if (extracto.movimientos.length === 0) {
      estadoExtracto.textContent = 'No he encontrado movimientos en este extracto.';
      return;
    }

    // Duplicados y sugerencias
    const titular = titularDelExtracto(filas);
    marcarDuplicadosExtracto(extracto.movimientos, movimientos);
    for (const mov of extracto.movimientos) {
      mov.sugerencia = sugerirOpcionExtracto(mov, titular);
    }
    extractoActual = extracto;
    mostrarRevisionExtracto();

    const repetidos = extracto.movimientos.filter((mov) => mov.duplicado).length;
    estadoExtracto.textContent = `${extracto.movimientos.length} movimientos` +
      (repetidos > 0 ? ` (${repetidos} ya apuntados)` : '') + '. Revisa y elige la categoría:';

    // Opción de cuadrar el Dinero en cuenta con el banco
    if (extracto.saldoFinal !== null) {
      bloqueSaldo.hidden = false;
      document.getElementById('ajustar-saldo-extracto').checked = true;
      document.getElementById('texto-saldo-extracto').textContent =
        `Poner mi Dinero en cuenta a ${formatearEuros(extracto.saldoFinal)} ` +
        `(saldo del extracto a ${formatearFechaCorta(extracto.fechaSaldo)})`;
    }

    document.getElementById('boton-confirmar-extracto').disabled = false;
  } catch (error) {
    console.error('Error al leer el extracto:', error);
    estadoExtracto.textContent = 'No he podido leer el archivo: ' + error.message;
  }
});

// Al pulsar "Añadir": guardamos los marcados (y, si se pide, ajustamos el saldo)
document.getElementById('boton-confirmar-extracto').addEventListener('click', () => {
  if (!extractoActual) {
    return;
  }

  const nuevos = [];
  for (const item of document.querySelectorAll('#lista-extracto .item-importar')) {
    const casilla = item.querySelector('input[type="checkbox"]');
    if (!casilla.checked) {
      continue;
    }
    const mov = extractoActual.movimientos[Number(casilla.dataset.indice)];
    const opcion = item.querySelector('select').value;
    const base = {
      id: crearId(),
      creado: Date.now(),
      importe: mov.importe,
      fecha: mov.fecha,
      descripcion: mov.descripcion,
      objetivoId: null
    };

    if (opcion.startsWith('apartar:')) {
      const [, categoria, activoId] = opcion.split(':');
      nuevos.push({
        ...base,
        tipo: 'apartado',
        categoria: categoria,
        sentido: mov.tipo === 'gasto' ? 'salida' : 'entrada',
        activoId: categoria === 'Inversión' ? (activoId || null) : null
      });
    } else {
      nuevos.push({ ...base, tipo: mov.tipo, categoria: opcion.slice(4), sentido: null, activoId: null });
    }
  }

  const ajustar = !document.getElementById('bloque-saldo-extracto').hidden &&
                  document.getElementById('ajustar-saldo-extracto').checked;

  if (nuevos.length === 0 && !ajustar) {
    document.getElementById('error-extracto').textContent = 'Marca al menos un movimiento.';
    return;
  }

  const ajusteAnterior = ajusteCuenta;
  movimientos.push(...nuevos);
  if (ajustar) {
    // El saldo del banco ya incluye todo lo de esa fecha o antes
    ajusteCuenta = { importe: extractoActual.saldoFinal, fecha: extractoActual.fechaSaldo, momento: Date.now() };
  }

  if (!guardarMovimientos()) {
    movimientos.splice(movimientos.length - nuevos.length, nuevos.length); // deshacemos
    ajusteCuenta = ajusteAnterior;
    document.getElementById('error-extracto').textContent = 'No se ha podido guardar. Inténtalo de nuevo.';
    return;
  }

  actualizarPantalla();
  dialogoExtracto.close();
});
// ===== Arranque =====
actualizarPantalla();
document.getElementById('version-app').textContent = `Mis Finanzas · versión ${VERSION_APP}`;
// ===== Modo sin conexión =====
// Instala el service worker (solo funciona con https o en el propio ordenador)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((error) => {
    console.error('No se pudo activar el modo sin conexión:', error);
  });
}