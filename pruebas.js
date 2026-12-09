// ===== Pruebas automáticas de Mis Finanzas =====
// Cómo usarlas: abre la app en Chrome, pulsa F12 → Consola y escribe:
//   import('/pruebas.js?v=' + Date.now())
// No modifican tus datos: solo prueban los cálculos con datos inventados.

const HOY = '2026-10-23'; // fecha fija para que los resultados siempre sean iguales
const sinEspacios = (texto) => texto.replace(/\s/g, ' '); // el formato € usa un espacio especial

// Cada prueba: [nombre, función que calcula algo, resultado esperado]
const pruebas = [
  // --- Importes ---
  ['Importe "12,5" → 1250', () => convertirACentimos('12,5'), 1250],
  ['Importe "1.234,56" → 123456', () => convertirACentimos('1.234,56'), 123456],
  ['Importe "9.99" → 999', () => convertirACentimos('9.99'), 999],
  ['Importe "abc" → no válido', () => convertirACentimos('abc'), null],
  ['Importe "12,345" → no válido', () => convertirACentimos('12,345'), null],
  ['Importe vacío → no válido', () => convertirACentimos(''), null],
  ['Formato 123456 → "1.234,56 €"', () => sinEspacios(formatearEuros(123456)), '1.234,56 €'],
  ['Formato -1250 → "-12,50 €"', () => sinEspacios(formatearEuros(-1250)), '-12,50 €'],

  // --- Efecto de cada tipo de movimiento en la cuenta ---
  ['Efecto de un gasto', () => efectoEnCuenta({ tipo: 'gasto', importe: 500 }), -500],
  ['Efecto de un ingreso', () => efectoEnCuenta({ tipo: 'ingreso', importe: 500 }), 500],
  ['Efecto de apartar', () => efectoEnCuenta({ tipo: 'apartado', sentido: 'salida', importe: 500 }), -500],
  ['Efecto de recuperar', () => efectoEnCuenta({ tipo: 'apartado', sentido: 'entrada', importe: 500 }), 500],

  // --- Panel ---
  ['Resumen del mes (lo apartado no es gasto)', () => calcularResumen([
    { tipo: 'ingreso', importe: 150000, fecha: '2026-10-01' },
    { tipo: 'gasto', importe: 20000, fecha: '2026-10-05' },
    { tipo: 'apartado', importe: 30000, fecha: '2026-10-06', categoria: 'Inversión', sentido: 'salida' },
    { tipo: 'gasto', importe: 999, fecha: '2026-09-30' }
  ], HOY), { saldo: 99001, ingresosMes: 150000, gastosMes: 20000, balanceMes: 130000 }],

  ['Dinero en cuenta', () => calcularDineroEnCuenta([
    { tipo: 'gasto', importe: 5000, fecha: '2026-10-20' },
    { tipo: 'gasto', importe: 1000, fecha: '2026-10-23', creado: 100 },
    { tipo: 'gasto', importe: 250, fecha: '2026-10-23', creado: 300 },
    { tipo: 'ingreso', importe: 10000, fecha: '2026-10-24', creado: 50 },
    { tipo: 'gasto', importe: 999, fecha: '2026-12-01', creado: 400 }
  ], { importe: 100000, fecha: '2026-10-23', momento: 200 }, '2026-10-25'), 109750],

  // --- Informes ---
  ['Gastos por categoría', () => calcularGastosPorCategoria([
    { tipo: 'gasto', importe: 1000, fecha: '2026-10-01', categoria: 'A' },
    { tipo: 'gasto', importe: 500, fecha: '2026-10-05', categoria: 'B' },
    { tipo: 'gasto', importe: 300, fecha: '2026-10-07', categoria: 'A' },
    { tipo: 'gasto', importe: 9999, fecha: '2026-09-30', categoria: 'A' },
    { tipo: 'ingreso', importe: 50000, fecha: '2026-10-01', categoria: 'Nómina' }
  ], '2026-10'), [{ categoria: 'A', importe: 1300 }, { categoria: 'B', importe: 500 }]],

  ['Meses cruzando el año', () => listaDeMeses('2026-02', 4), ['2025-11', '2025-12', '2026-01', '2026-02']],
  ['Comparación: febrero corto', () => calcularComparacion([], '2026-03-31').diaLimite, 28],
  ['Comparación: gastos del mismo periodo', () => {
    const r = calcularComparacion([
      { tipo: 'gasto', importe: 20000, fecha: '2026-10-10' },
      { tipo: 'gasto', importe: 5000, fecha: '2026-10-25' },
      { tipo: 'gasto', importe: 25000, fecha: '2026-09-15' },
      { tipo: 'gasto', importe: 9000, fecha: '2026-09-28' }
    ], HOY);
    return [r.actual.gastos, r.anterior.gastos];
  }, [20000, 25000]],

  // --- Plan ---
  ['Presupuesto pasado', () => {
    const categoria = categorias.gasto[0]; // la primera de TUS categorías
    const r = calcularPresupuestos(
      [{ tipo: 'gasto', importe: 2500, fecha: '2026-10-10', categoria: categoria }],
      { [categoria]: 2000 },
      '2026-10'
    );
    return [r.length, r[0].restante, r[0].porcentaje];
  }, [1, -500, 125]],
  ['Objetivo: aporte mensual', () => calcularObjetivo({ meta: 150000, ahorrado: 45000, fechaLimite: '2027-06-01' }, HOY).aporteMensual, 13125],
  ['Objetivo: 99,9 % no es 100 %', () => calcularObjetivo({ meta: 1000, ahorrado: 999, fechaLimite: null }, HOY).porcentaje, 99],
  ['Ahorro e inversión', () => calcularApartados([
    { tipo: 'apartado', sentido: 'salida', importe: 30000, fecha: '2026-10-06', categoria: 'Inversión' },
    { tipo: 'apartado', sentido: 'salida', importe: 10000, fecha: '2026-09-06', categoria: 'Ahorro' },
    { tipo: 'apartado', sentido: 'salida', importe: 5000, fecha: '2026-10-08', categoria: 'Ahorro' },
    { tipo: 'apartado', sentido: 'entrada', importe: 2000, fecha: '2026-10-09', categoria: 'Ahorro' }
  ], '2026-10'), { ahorroTotal: 13000, inversionTotal: 30000, ahorroMes: 3000, inversionMes: 30000 }],

  // --- Importar desde el Wallet ---
  ['Wallet: fecha "Sábado"', () => interpretarFechaWallet('Sábado', HOY), '2026-10-17'],
  ['Wallet: fecha "9/10/26"', () => interpretarFechaWallet('9/10/26', HOY), '2026-10-09'],
  ['Wallet: fecha imposible "31/02/26"', () => interpretarFechaWallet('31/02/26', HOY), null],
  ['Wallet: texto completo', () => interpretarTextoWallet('11:38 N al) 7 E\nSaona 16,58 €\nMadrid, Madrid\n6/10/26', HOY)
    .map((m) => [m.descripcion, m.importe, m.fecha]), [['Saona', 1658, '2026-10-06']]],

  // --- Copias de seguridad ---
  ['Copia: tus datos actuales son válidos', () => validarCopia(obtenerDatosCompletos()), null],
  ['Copia: rechaza importes con decimales', () => validarCopia({
    movimientos: [{ tipo: 'gasto', importe: 12.5, fecha: '2026-10-01', categoria: 'X' }]
  }) !== null, true],

  // --- Historial ---
  ['Encabezado "Hoy"', () => etiquetaDia(HOY, HOY), 'Hoy'],
  ['Encabezado "Ayer"', () => etiquetaDia('2026-10-22', HOY), 'Ayer'],

  // --- Categoría "No aplica" ---
  ['No aplica: no cuenta en el resumen', () => calcularResumen([
    { tipo: 'gasto',   importe: 5000, fecha: '2026-10-05', categoria: 'No aplica' },
    { tipo: 'ingreso', importe: 5000, fecha: '2026-10-06', categoria: 'No aplica' },
    { tipo: 'gasto',   importe: 1000, fecha: '2026-10-07', categoria: 'Ocio' }
  ], HOY), { saldo: -1000, ingresosMes: 0, gastosMes: 1000, balanceMes: -1000 }],
  ['No aplica: sí mueve la cuenta', () => efectoEnCuenta({ tipo: 'gasto', importe: 5000, categoria: 'No aplica' }), -5000],
  ['No aplica: fuera del gráfico de categorías', () => calcularGastosPorCategoria([
    { tipo: 'gasto', importe: 5000, fecha: '2026-10-05', categoria: 'No aplica' }
  ], '2026-10'), []],

    
    ['No aplica: existe en gastos e ingresos', () => [categorias.gasto.at(-1), categorias.ingreso.at(-1)], ['No aplica', 'No aplica']],

  // --- Patrimonio ---
  ['Patrimonio: activos − deudas', () => {
    const r = calcularPatrimonio([
      { tipo: 'acciones', valor: 100000 },
      { tipo: 'deuda', valor: 30000 },
      { tipo: 'fondos', valor: 50000 }
    ], 20000);
    return [r.totalActivos, r.totalDeudas, r.neto, r.porTipo.liquidez];
  }, [170000, 30000, 140000, 20000]],
  ['Patrimonio: sin Dinero en cuenta', () => calcularPatrimonio([{ tipo: 'cripto', valor: 5000 }], null).neto, 5000],
   ['Reparto: porcentajes e invertido', () => {
    const r = calcularReparto({ liquidez: 20000, acciones: 50000, fondos: 30000, deuda: 99999 });
    return [r.partes.map((p) => [p.id, p.porcentaje]), r.porcentajeInvertido];
  }, [[['acciones', 50], ['fondos', 30], ['liquidez', 20]], 80]],
  ['Valor de una cuenta con aportaciones', () => valorDeActivo(
    { id: 'a1', valor: 100000, actualizado: '2026-12-01', momento: 500 },
    [
      { tipo: 'apartado', sentido: 'salida',  importe: 20000, fecha: '2026-11-26', activoId: 'a1', creado: 900 },
      { tipo: 'apartado', sentido: 'salida',  importe: 30000, fecha: '2026-12-05', activoId: 'a1', creado: 900 },
      { tipo: 'apartado', sentido: 'entrada', importe: 5000,  fecha: '2026-12-06', activoId: 'a1', creado: 900 },
      { tipo: 'apartado', sentido: 'salida',  importe: 1000,  fecha: '2026-12-01', activoId: 'a1', creado: 400 },
      { tipo: 'apartado', sentido: 'salida',  importe: 2000,  fecha: '2026-12-01', activoId: 'a1', creado: 600 },
      { tipo: 'apartado', sentido: 'salida',  importe: 7777,  fecha: '2026-12-07', activoId: 'otra', creado: 900 }
    ]
  ), 127000],
    ['Columnas de Excel', () => [columnaANumero('A'), columnaANumero('F'), columnaANumero('AB')], [0, 5, 27]],
      // --- Extracto del banco ---
  ['Extracto: fecha', () => [fechaExtracto('09/11/2026'), fechaExtracto('31/02/2026'), fechaExtracto('hola')], ['2026-11-09', null, null]],
  ['Extracto: importes con signo', () => [importeExtracto('−1.714,16'), importeExtracto('25,00'), importeExtracto('EUR')], [-171416, 2500, null]],
  ['Extracto: conceptos limpios', () => [
    limpiarConcepto('COMPRA UBER * EATS PENDING, AMSTERDAM, TARJETA 5489010540228515 , COMISION 0,00'),
    limpiarConcepto('BIZUM DE LEIRE LOPEZ JIMENEZ CONCEPTO Sin concepto'),
    limpiarConcepto('BIZUM A FAVOR DE JUAN DURAN RUIZ CONCEPTO: pasta'),
    limpiarConcepto('COMPRA BIZUM AMAZON 08/12/2026'),
    limpiarConcepto('RECIBO VivaGym Nº RECIBO 0049 0516 755 BBNNPBF REF. MANDATO P3JMPDMMLJMR2NX3, DE'),
    limpiarConcepto('PAGO MOVIL EN LAS BRAVAS, MADRID ES, TARJ. :*228515'),
    limpiarConcepto('TRANSFERENCIA DE AVVALE ESPANA S.L.U., CONCEPTO NOMINA/PID/11/B82276585000.')
  ], ['Uber Eats', 'Bizum de Leire Lopez Jimenez', 'Bizum a Juan Duran Ruiz · pasta', 'Amazon', 'Vivagym', 'Las Bravas',
      'Transferencia de Avvale Espana S.L.U. · Nómina']],
  ['Extracto: tabla completa', () => {
    const r = interpretarExtracto([
      ['', '', 'CUENTA ONLINE SANTANDER', 'FECHA'],
      ['Movimientos'],
      ['Fecha operaci\uFFFDn', 'Fecha valor', 'Concepto', 'Importe', 'Saldo', 'Divisa'],
      ['30/11/2026', '27/11/2026', 'COMPRA UBER * EATS PENDING, AMSTERDAM, TARJETA 5489010540228515 , COMISION 0,00', '−30,99', '520,88', 'EUR'],
      ['25/11/2026', '26/11/2026', 'TRANSFERENCIA DE AVVALE ESPANA S.L.U., CONCEPTO NOMINA/PID/11/B82276585000.', '1.714,16', '2.146,21', 'EUR']
    ]);
    return [r.movimientos.map((m) => [m.fecha, m.tipo, m.importe]), r.saldoFinal, r.fechaSaldo];
  }, [[['2026-11-27', 'gasto', 3099], ['2026-11-25', 'ingreso', 171416]], 52088, '2026-11-30']],
    ['Extracto: clave sin concepto', () => claveDescripcion('Bizum de Jose Luis · Pipsas'), 'Bizum de Jose Luis'],
  ['Extracto: días entre fechas', () => [diasEntre('2026-12-01', '2026-11-28'), diasEntre('2026-01-01', '2025-12-31')], [3, 1]],
  ['Extracto: transferencia a mí mismo', () => [
    esTransferenciaPropia({ tipo: 'gasto', descripcion: 'Transferencia a Álvaro Villacastín Rodríguez' }, 'VILLACASTIN RODRIGUEZ ALVARO'),
    esTransferenciaPropia({ tipo: 'gasto', descripcion: 'Transferencia a Juan Perez' }, 'VILLACASTIN RODRIGUEZ ALVARO')
  ], [true, false]],
  ['Extracto: duplicados ±3 días', () => {
    const lista = [
      { tipo: 'gasto', importe: 3099, fecha: '2026-11-28' },
      { tipo: 'gasto', importe: 3099, fecha: '2026-11-28' },
      { tipo: 'gasto', importe: 2500, fecha: '2026-12-08' }
    ];
    marcarDuplicadosExtracto(lista, [
      { tipo: 'gasto', importe: 3099, fecha: '2026-11-27' },
      { tipo: 'ingreso', importe: 2500, fecha: '2026-12-08' }
    ]);
    return lista.map((m) => m.duplicado);
  }, [true, false, false]],
    ['No aplica: se añade también a categorías guardadas', () => {
    const copia = { gasto: [...categorias.gasto], ingreso: [...categorias.ingreso] };
    aplicarCategoriasGuardadas({ gasto: ['A', 'Otros gastos'], ingreso: ['Otros ingresos'] });
    const resultado = [categorias.gasto, categorias.ingreso];
    aplicarCategoriasGuardadas(copia); // dejamos tus categorías como estaban
    return resultado;
  }, [['A', 'Otros gastos', 'No aplica'], ['Otros ingresos', 'No aplica']]]
];


// ----- Ejecutar todas las pruebas -----
let superadas = 0;

for (const [nombre, prueba, esperado] of pruebas) {
  let obtenido;
  try {
    obtenido = prueba();
  } catch (error) {
    obtenido = 'ERROR: ' + error.message;
  }

  // Comparamos convirtiendo ambos a texto (sirve también para listas y objetos)
  if (JSON.stringify(obtenido) === JSON.stringify(esperado)) {
    superadas++;
    console.log('✅ ' + nombre);
  } else {
    console.log('❌ ' + nombre, '\n   esperado:', esperado, '\n   obtenido:', obtenido);
  }
}

console.log(`\nResultado: ${superadas} de ${pruebas.length} pruebas superadas ${superadas === pruebas.length ? '🎉' : '⚠️'}`);