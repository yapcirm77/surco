import { normalizeText, todayISO, uid } from './utils.js';

export const HUERTO_MERCADILLO_SOURCE = 'huerto-mercadillo';
export const HUERTO_MERCADILLO_BRIDGE_KEY = 'hm.surco.bridge.v1';
export const HUERTO_MERCADILLO_BRIDGE_SCHEMA = 'hm-surco/v1';

export const HUERTO_MERCADILLO_PAYMENT_LABELS = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  bizum: 'Bizum',
  tarjeta: 'Tarjeta',
  domiciliado: 'Domiciliado',
  pendiente: 'Pendiente de pago',
};

const PRODUCT_ALIASES = {
  papa: 'patata',
  papas: 'patata',
  boniato: 'batata',
  boniatos: 'batata',
  escarola: 'achicoria',
  'coles de bruselas': 'col-bruselas',
  bruculi: 'brocoli',
  broculi: 'brocoli',
  pinas: 'pina',
};

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

export function saleProductKey(value) {
  return normalizeText(String(value || '').trim());
}

export function parseHuertoMercadilloBackup(input, { allowEmpty = false } = {}) {
  let data;
  try {
    data = typeof input === 'string' ? JSON.parse(input) : input;
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  if (!data || typeof data !== 'object' || !Array.isArray(data.documentos)) {
    throw new Error('El archivo no es una copia de Huerto Mercadillo. Usa Ajustes → Datos → Exportar copia.');
  }
  const products = new Map(
    (Array.isArray(data.productos) ? data.productos : []).map((product) => [String(product.id), product]),
  );
  const sales = [];
  let tickets = 0;
  let skipped = 0;
  let cancelled = 0;
  for (const doc of data.documentos) {
    if (!doc || doc.tipo !== 'factura') continue;
    if (doc.estado === 'anulada') {
      cancelled += 1;
      continue;
    }
    tickets += 1;
    const lines = Array.isArray(doc.lineas) ? doc.lineas : [];
    const date = String(doc.fecha || (doc.creado ? String(doc.creado).slice(0, 10) : '') || todayISO()).slice(0, 10);
    const season = Number(date.slice(0, 4)) || new Date().getFullYear();
    const globalDiscountPct = Math.max(0, Number(doc.descuentoGlobal) || 0);
    const paymentMethod = String(doc.metodoPago || '');
    const clientName = String(doc.cliente?.nombre || doc.clienteNombre || '');
    lines.forEach((line, index) => {
      const product = products.get(String(line?.productoId || ''));
      const productName = String(line?.descripcion || product?.nombre || '').trim();
      const quantity = Number(line?.cantidad) || 0;
      if (!productName || quantity <= 0) {
        skipped += 1;
        return;
      }
      const unitPrice = Math.max(0, Number(line.precio) || 0);
      const discountPct = Math.max(0, Number(line.descuento) || 0);
      const taxPct = Math.max(0, Number(line.impuesto) || 0);
      const gross = round2(quantity * unitPrice);
      const discount = round2(gross * discountPct / 100);
      const base = round2(gross - discount);
      const baseAfterGlobal = round2(base * (1 - globalDiscountPct / 100));
      const total = round2(baseAfterGlobal + round2(baseAfterGlobal * taxPct / 100));
      sales.push({
        source: HUERTO_MERCADILLO_SOURCE,
        sourceId: `hm:${String(doc.id || doc.numero || date)}:${String(line.id || index)}`,
        ticketId: String(doc.id || doc.numero || ''),
        ticketNumber: String(doc.numero || doc.id || ''),
        date,
        season,
        productId: String(line.productoId || ''),
        productName,
        productKey: saleProductKey(productName),
        quantity,
        unit: String(line.unidad || product?.unidad || 'ud'),
        unitPrice,
        discountPct,
        taxPct,
        total,
        paymentMethod,
        paymentLabel: HUERTO_MERCADILLO_PAYMENT_LABELS[paymentMethod] || paymentMethod,
        clientName,
        notes: '',
      });
    });
  }
  if (sales.length === 0 && !allowEmpty) {
    throw new Error('La copia no contiene facturas con líneas de producto.');
  }
  return { data, sales, tickets, skipped, cancelled };
}

export function parseHuertoMercadilloBridge(input) {
  let data;
  try {
    data = typeof input === 'string' ? JSON.parse(input) : input;
  } catch {
    throw new Error('El puente de Huerto Mercadillo no es un JSON válido.');
  }
  if (!data || data.schema !== HUERTO_MERCADILLO_BRIDGE_SCHEMA || !Array.isArray(data.documentos)) {
    throw new Error('El puente de Huerto Mercadillo no tiene el formato esperado.');
  }
  return {
    ...parseHuertoMercadilloBackup(data, { allowEmpty: true }),
    bridge: data,
  };
}

export function readHuertoMercadilloBridge() {
  try {
    const raw = localStorage.getItem(HUERTO_MERCADILLO_BRIDGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.schema !== HUERTO_MERCADILLO_BRIDGE_SCHEMA || !Array.isArray(data.documentos)) {
      return null;
    }
    return {
      raw,
      data,
      generatedAt: String(data.generatedAt || ''),
      revision: String(data.revision || ''),
      products: Array.isArray(data.productos) ? data.productos.length : 0,
      documents: data.documentos.length,
    };
  } catch {
    return null;
  }
}

export function guessSaleMapping(state, productName) {
  const key = saleProductKey(productName);
  if (!key) return { cropId: null, varietyId: null };
  const crops = Array.isArray(state?.crops) ? state.crops : [];
  const varieties = Array.isArray(state?.varieties) ? state.varieties : [];
  const aliasId = PRODUCT_ALIASES[key];
  if (aliasId) {
    const crop = crops.find((item) => item.id === aliasId);
    if (crop) return { cropId: crop.id, varietyId: null };
  }
  const varietyMatch = varieties
    .slice()
    .sort((a, b) => saleProductKey(b.name).length - saleProductKey(a.name).length)
    .find((variety) => {
      const varietyKey = saleProductKey(variety.name);
      return varietyKey && key.includes(varietyKey);
    });
  if (varietyMatch) {
    const crop = crops.find((item) => item.id === varietyMatch.cropId);
    if (crop) return { cropId: crop.id, varietyId: varietyMatch.id };
  }
  const cropMatch = crops
    .slice()
    .sort((a, b) => saleProductKey(b.name).length - saleProductKey(a.name).length)
    .find((crop) => {
      const cropKey = saleProductKey(crop.name);
      return cropKey && key.includes(cropKey);
    });
  if (cropMatch) return { cropId: cropMatch.id, varietyId: null };
  return { cropId: null, varietyId: null };
}

export function resolveSaleMapping(state, productName) {
  const key = saleProductKey(productName);
  const saved = state?.saleMappings?.[key];
  if (saved) {
    const crop = (state.crops || []).find((item) => item.id === saved.cropId);
    if (crop) {
      const variety = (state.varieties || []).find((item) => item.id === saved.varietyId && item.cropId === crop.id);
      return { cropId: crop.id, varietyId: variety?.id || null };
    }
  }
  return guessSaleMapping(state, productName);
}

export function normalizeSale(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const productName = String(raw.productName || '').trim();
  if (!productName) return null;
  const date = String(raw.date || todayISO()).slice(0, 10);
  const quantity = Math.max(0, Number(raw.quantity) || 0);
  const unitPrice = Math.max(0, Number(raw.unitPrice) || 0);
  return {
    id: String(raw.id || uid('sale')),
    source: String(raw.source || HUERTO_MERCADILLO_SOURCE),
    sourceChannel: raw.sourceChannel === 'bridge' ? 'bridge' : 'backup',
    sourceId: String(raw.sourceId || raw.id || ''),
    ticketId: String(raw.ticketId || ''),
    ticketNumber: String(raw.ticketNumber || ''),
    date,
    season: Number(raw.season) || Number(date.slice(0, 4)) || new Date().getFullYear(),
    productId: String(raw.productId || ''),
    productName,
    productKey: saleProductKey(productName),
    quantity,
    unit: String(raw.unit || 'ud'),
    unitPrice,
    total: Math.max(0, Number.isFinite(Number(raw.total)) ? Number(raw.total) : round2(quantity * unitPrice)),
    paymentMethod: String(raw.paymentMethod || ''),
    paymentLabel: String(raw.paymentLabel || HUERTO_MERCADILLO_PAYMENT_LABELS[raw.paymentMethod] || raw.paymentMethod || ''),
    clientName: String(raw.clientName || ''),
    cropId: raw.cropId ? String(raw.cropId) : null,
    varietyId: raw.varietyId ? String(raw.varietyId) : null,
    notes: String(raw.notes || ''),
    importedAt: String(raw.importedAt || new Date().toISOString()),
  };
}

export function normalizeSaleMappings(raw, state) {
  const output = {};
  if (!raw || typeof raw !== 'object') return output;
  for (const [key, value] of Object.entries(raw)) {
    const crop = (state.crops || []).find((item) => item.id === value?.cropId);
    if (!crop) continue;
    const variety = (state.varieties || []).find((item) => item.id === value?.varietyId && item.cropId === crop.id) || null;
    output[key] = { cropId: crop.id, varietyId: variety?.id || null };
  }
  return output;
}

export function salesReport(state, season = state.settings?.season) {
  const activeSeason = Number(state.settings?.season) || new Date().getFullYear();
  const allSeasons = season === null;
  const targetSeason = Number(season) || activeSeason;
  const records = (state.sales || [])
    .filter((sale) => allSeasons || Number(sale.season) === targetSeason)
    .map((sale) => ({
      ...sale,
      crop: sale.cropId ? (state.crops || []).find((item) => item.id === sale.cropId) || null : null,
      variety: sale.varietyId ? (state.varieties || []).find((item) => item.id === sale.varietyId && item.cropId === sale.cropId) || null : null,
    }))
    .sort((a, b) => String(b.date).localeCompare(String(a.date))
      || String(b.ticketNumber).localeCompare(String(a.ticketNumber))
      || String(a.productName).localeCompare(String(b.productName), 'es'));

  const ticketIds = new Set();
  const productMap = new Map();
  const cropMap = new Map();
  const monthMap = new Map();
  const paymentMap = new Map();
  let revenue = 0;
  let unassignedRevenue = 0;
  let unassignedLines = 0;

  for (const sale of records) {
    const ticketId = sale.ticketId || sale.ticketNumber || sale.id;
    ticketIds.add(ticketId);
    revenue += sale.total;
    if (!sale.cropId) {
      unassignedRevenue += sale.total;
      unassignedLines += 1;
    }
    const productKey = sale.productKey || saleProductKey(sale.productName);
    let product = productMap.get(productKey);
    if (!product) {
      product = {
        productKey,
        productName: sale.productName,
        cropId: sale.cropId || null,
        varietyId: sale.varietyId || null,
        revenue: 0,
        lines: 0,
        tickets: new Set(),
        quantity: 0,
        units: new Set(),
      };
      productMap.set(productKey, product);
    }
    product.revenue += sale.total;
    product.lines += 1;
    product.tickets.add(ticketId);
    product.units.add(sale.unit || 'ud');
    if (product.units.size === 1) product.quantity += sale.quantity;
    if (!product.cropId && sale.cropId) {
      product.cropId = sale.cropId;
      product.varietyId = sale.varietyId || null;
    }

    const cropKey = sale.cropId || '__unassigned__';
    let crop = cropMap.get(cropKey);
    if (!crop) {
      crop = {
        cropId: sale.cropId || null,
        crop: sale.crop || null,
        name: sale.crop?.name || 'Sin asignar',
        revenue: 0,
        lines: 0,
        tickets: new Set(),
      };
      cropMap.set(cropKey, crop);
    }
    crop.revenue += sale.total;
    crop.lines += 1;
    crop.tickets.add(ticketId);

    const month = String(sale.date || '').slice(0, 7) || 'sin fecha';
    let monthEntry = monthMap.get(month);
    if (!monthEntry) {
      monthEntry = { month, revenue: 0, lines: 0, tickets: new Set() };
      monthMap.set(month, monthEntry);
    }
    monthEntry.revenue += sale.total;
    monthEntry.lines += 1;
    monthEntry.tickets.add(ticketId);

    const method = sale.paymentMethod || 'sin-metodo';
    let payment = paymentMap.get(method);
    if (!payment) {
      payment = { method, label: sale.paymentLabel || method, revenue: 0, lines: 0, tickets: new Set() };
      paymentMap.set(method, payment);
    }
    payment.revenue += sale.total;
    payment.lines += 1;
    payment.tickets.add(ticketId);
  }

  const finish = (entry) => ({
    ...entry,
    tickets: entry.tickets.size,
    unit: entry.units?.size === 1 ? [...entry.units][0] : null,
    units: entry.units ? [...entry.units] : [],
  });
  const byProduct = [...productMap.values()].map(finish).sort((a, b) => b.revenue - a.revenue || a.productName.localeCompare(b.productName, 'es'));
  const byCrop = [...cropMap.values()].map(finish).sort((a, b) => b.revenue - a.revenue);
  const byMonth = [...monthMap.values()].map(finish).sort((a, b) => a.month.localeCompare(b.month));
  const byPayment = [...paymentMap.values()].map(finish).sort((a, b) => b.revenue - a.revenue);
  return {
    season: allSeasons ? null : targetSeason,
    allSeasons,
    records,
    revenue,
    lines: records.length,
    tickets: ticketIds.size,
    products: byProduct.length,
    averageTicket: ticketIds.size > 0 ? revenue / ticketIds.size : 0,
    unassignedRevenue,
    unassignedLines,
    byCrop,
    byProduct,
    byMonth,
    byPayment,
  };
}
