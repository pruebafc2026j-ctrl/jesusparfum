/**
 * AVISO DE DERECHOS © 2026 JESÚS PARFUM: consulte ../AVISO-DERECHOS.md.
 * Los materiales originales no se ofrecen con licencia abierta; recursos de terceros conservan sus licencias.
 * Office Script para Power Automate.
 * Lee las tablas del Excel maestro y devuelve el JavaScript que consume la tienda.
 * No edites los nombres de tablas ni los encabezados del libro.
 */
type ValorCelda = string | number | boolean;
type FilaTabla = { [clave: string]: ValorCelda };

function main(workbook: ExcelScript.Workbook): string {
  const catalogoExcel = leerTabla(workbook, "CatalogoWeb");
  const ajustes = leerTabla(workbook, "ConfiguracionWeb");
  const promosExcel = leerTabla(workbook, "PromocionesWeb");
  const textosExcel = leerTabla(workbook, "TextosWeb");
  const preguntasExcel = leerTabla(workbook, "PreguntasLegales");

  const generos: { [nombre: string]: string } = { "Mujer": "f", "Hombre": "m", "Unisex": "u" };
  const catalogo = catalogoExcel.map((fila) => {
    const ruta = String(fila["Ruta de imagen"] || "").trim();
    return {
      id: numero(fila["ID web"]),
      num: String(fila["Código"] || ""),
      n: String(fila["Nombre del perfume"] || "").trim(),
      g: generos[String(fila["Género"] || "Unisex")] || "u",
      insp: String(fila["Inspiración / referencia"] || ""),
      fam: String(fila["Familia olfativa"] || ""),
      notas: String(fila["Notas"] || ""),
      img: /^imagenes\/perfumes\/[a-zA-Z0-9_-]+\.jpg$/i.test(ruta) ? ruta : ""
    };
  });
  const ids = new Set<number>();
  catalogo.forEach((producto) => {
    if (!producto.n || !producto.num || !Number.isFinite(producto.id) || producto.id < 0 || ids.has(producto.id)) {
      throw new Error("CATALOGO: revisa que cada fila tenga código, nombre e ID web único y no negativo.");
    }
    ids.add(producto.id);
  });
  if (catalogo.length === 0) throw new Error("CATALOGO está vacío; no se publicó ningún cambio.");

  const config = {
    whatsapp: String(valorAjuste(ajustes, "contacto.whatsapp") || "593996428137"),
    precios: {
      "30": numeroAjuste(ajustes, "precio.30ml", 12.5, true),
      "50": numeroAjuste(ajustes, "precio.50ml", 15.5, true),
      "100": numeroAjuste(ajustes, "precio.100ml", 24, true)
    },
    envio: {
      guayaquil: numeroAjuste(ajustes, "envio.guayaquil", 5),
      provincia: numeroAjuste(ajustes, "envio.provincias", 7)
    },
    envioGratisDesde: numeroAjuste(ajustes, "envio.gratis_desde", 50),
    promoPorGrupo: true,
    minimoDesc15: 2,
    minimoDesc20: 4,
    descuentoCombo15: numeroAjuste(ajustes, "combos.descuento_2_a_3", 0.15) * 100,
    descuentoCombo20: numeroAjuste(ajustes, "combos.descuento_4_o_mas", 0.2) * 100,
    descuentoCodigo: numeroAjuste(ajustes, "codigo_referidos.descuento", 0.05) * 100,
    horario: String(valorAjuste(ajustes, "horario") || "Lunes a sábado, 09:00–19:00"),
    tiktok: String(valorAjuste(ajustes, "contacto.tiktok") || "@jesusparfumec")
  };

  const promociones: { [clave: string]: string } = {};
  promosExcel.forEach((fila) => {
    promociones[String(fila["Clave (no editar)"] || "")] = String(fila["Texto actual / valor"] || "");
  });

  const textos: { [clave: string]: string } = {};
  textosExcel.forEach((fila) => {
    textos[String(fila["Clave (no editar)"] || "")] = String(fila["Texto actual / editar aquí"] || "");
  });

  const preguntasLegales = preguntasExcel.map((fila) => ({
    clave: String(fila["Clave (no editar)"] || ""),
    tipo: String(fila["Tipo"] || ""),
    pregunta: String(fila["Pregunta / título"] || ""),
    respuesta: String(fila["Respuesta / texto para la web"] || "")
  }));

  const datos = { version: 1, catalogo, config, promociones, textos, preguntasLegales };
  // Escapar < evita que texto del Excel pueda cerrar accidentalmente una etiqueta <script>.
  const json = JSON.stringify(datos).replace(/</g, "\\u003c");
  return "/* Generado desde el Excel maestro de JESÚS PARFUM. */\nwindow.JP_WEB_DATA = " + json + ";\n";
}

function leerTabla(workbook: ExcelScript.Workbook, nombre: string): FilaTabla[] {
  const tabla = workbook.getTable(nombre);
  const encabezados = tabla.getHeaderRowRange().getTexts()[0];
  const valores = tabla.getRangeBetweenHeaderAndTotal().getValues();
  return valores
    .filter((fila) => fila.some((celda) => celda !== "" && celda !== null))
    .map((fila) => {
      const objeto: FilaTabla = {};
      encabezados.forEach((encabezado, indice) => {
        objeto[encabezado] = fila[indice] as ValorCelda;
      });
      return objeto;
    });
}

function valorAjuste(filas: FilaTabla[], clave: string): ValorCelda | "" {
  const fila = filas.find((item) => String(item["Clave (no editar)"] || "") === clave);
  return fila ? fila["Valor actual"] : "";
}

function numeroAjuste(filas: FilaTabla[], clave: string, predeterminado: number, debeSerPositivo = false): number {
  const valor = valorAjuste(filas, clave);
  if (valor === "") return predeterminado;
  const resultado = Number(valor);
  if (!Number.isFinite(resultado) || resultado < 0 || (debeSerPositivo && resultado <= 0)) return predeterminado;
  return resultado;
}

function numero(valor: ValorCelda | ""): number {
  const resultado = Number(valor);
  return Number.isFinite(resultado) ? resultado : 0;
}
