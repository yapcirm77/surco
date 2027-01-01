export const APP_NAME = 'Surco';
export const APP_VERSION = '1.16.0';
export const APP_TAGLINE = 'Planificador de cultivos';

export const START_TYPES = ['direct', 'self', 'bought'];

export const START_TYPE_LABELS = {
  direct: 'Siembra directa',
  self: 'Plántula hecha en casa',
  bought: 'Plántula comprada',
};

export const HARVEST_UNITS = [
  { id: 'kg', label: 'kg', toKg: 1 },
  { id: 'g', label: 'g', toKg: 0.001 },
  { id: 'unidades', label: 'unidades', toKg: null },
  { id: 'manojos', label: 'manojos', toKg: null },
  { id: 'litros', label: 'litros', toKg: null },
];

export const HARVEST_QUALITIES = ['Excelente', 'Buena', 'Regular', 'Baja'];

export const COST_CATEGORIES = [
  { id: 'seeds', label: 'Semillas' },
  { id: 'plants', label: 'Plantones' },
  { id: 'soil', label: 'Abonos y sustratos' },
  { id: 'irrigation', label: 'Riego' },
  { id: 'tools', label: 'Herramientas' },
  { id: 'machinery', label: 'Maquinaria' },
  { id: 'services', label: 'Servicios' },
  { id: 'other', label: 'Otros' },
];

export const COST_CATEGORY_LABELS = Object.fromEntries(
  COST_CATEGORIES.map((category) => [category.id, category.label]),
);

export const DEFAULT_LABOR_RATE = 12;

// Estimaciones orientativas en minutos para la carga semanal. Son editables
// en Tareas → Carga semanal y se aplican a las tareas sin horas propias.
export const DEFAULT_TASK_MINUTES = {
  sow: 30,
  transplant: 45,
  planting: 45,
  harvest: 60,
  'harvest-end': 30,
  itinerary: 45,
  tarea: 30,
};

export const SUPPLY_CATEGORIES = ['fertilizer', 'amendment', 'phytosanitary', 'substrate', 'otherMaterial'];
export const SUPPLY_UNITS = ['kg', 'g', 'L', 'mL', 'units'];
export const IRRIGATION_METHODS = ['drip', 'sprinkler', 'hose', 'flood', 'otherMethod'];
export const SOIL_TEXTURES = [
  { id: 'sandy', awcMmPerCm: 0.7 },
  { id: 'sandy-loam', awcMmPerCm: 1.2 },
  { id: 'loam', awcMmPerCm: 1.7 },
  { id: 'clay-loam', awcMmPerCm: 1.5 },
  { id: 'clay', awcMmPerCm: 1.2 },
];
export const DEFAULT_SOIL_TEXTURE = 'loam';
export const DEFAULT_DEPLETION_PCT = 50;
export const DEFAULT_ROOT_DEPTH_CM = 30;
export const SCOUTING_TYPES = ['pest', 'disease', 'weed', 'beneficial', 'otherObservation'];
export const SCOUTING_SEVERITIES = ['low', 'medium', 'high', 'unsure'];
export const SCOUTING_STATUSES = ['open', 'observing', 'treated', 'resolved'];
export const SCOUTING_SYMPTOMS = [
  'chewed_leaves',
  'spots',
  'white_powder',
  'insects',
  'honeydew',
  'wilting',
  'damaged_fruit',
  'yellow_leaves',
  'unknown',
];
export const SCOUTING_PLANT_PARTS = ['leaf_top', 'underside', 'shoots', 'stem', 'flower_fruit', 'root', 'unknown'];
export const PURCHASE_CATEGORIES = ['seeds', 'plants', 'fertilizer', 'amendment', 'phytosanitary', 'substrate', 'tools', 'otherPurchase'];
export const PURCHASE_PRIORITIES = ['low', 'normal', 'high'];
export const PURCHASE_STATUSES = ['pending', 'ordered', 'received', 'cancelled'];

export const TASK_RECURRENCES = [
  { id: 'none', label: 'No repetir' },
  { id: 'daily', label: 'Cada día' },
  { id: 'weekly', label: 'Cada semana' },
  { id: 'biweekly', label: 'Cada 2 semanas' },
  { id: 'monthly', label: 'Cada mes' },
];

export const TASK_RECURRENCE_LABELS = Object.fromEntries(
  TASK_RECURRENCES.map((recurrence) => [recurrence.id, recurrence.label]),
);

export const SEED_STOCK_UNITS = [
  { id: 'g', label: 'gramos' },
  { id: 'seeds', label: 'semillas' },
];

export const SEED_STOCK_UNIT_LABELS = Object.fromEntries(
  SEED_STOCK_UNITS.map((unit) => [unit.id, unit.label]),
);

export const SUN_EXPOSURES = [
  { id: 'full', label: 'Pleno sol' },
  { id: 'partial', label: 'Semisombra' },
  { id: 'shade', label: 'Sombra' },
];

export const SUN_EXPOSURE_LABELS = Object.fromEntries(
  SUN_EXPOSURES.map((item) => [item.id, item.label]),
);

export const BED_COVER_KINDS = [
  { id: 'green-manure', label: 'Abono verde' },
  { id: 'rest', label: 'Descanso' },
];

export const BED_COVER_KIND_LABELS = Object.fromEntries(
  BED_COVER_KINDS.map((item) => [item.id, item.label]),
);

export const GREEN_MANURE_SPECIES = [
  'Veza', 'Veza + avena', 'Mostaza', 'Mostaza blanca', 'Rábano forrajero', 'Facelia',
  'Trigo sarraceno', 'Caupí', 'Tagetes', 'Centeno', 'Avena', 'Trébol', 'Cereal', 'Otro',
];

export const ASSOCIATION_TYPES = [
  { id: 'good', label: 'Buena asociación' },
  { id: 'bad', label: 'Asociación desfavorable' },
];

export const ASSOCIATION_TYPE_LABELS = Object.fromEntries(
  ASSOCIATION_TYPES.map((item) => [item.id, item.label]),
);

export const ITINERARY_ANCHORS = [
  { id: 'nursery', label: 'Siembra en semillero' },
  { id: 'planting', label: 'Paso al bancal' },
  { id: 'harvest-start', label: 'Inicio de cosecha' },
  { id: 'harvest-end', label: 'Fin de cosecha' },
];

export const NOTE_PHOTO_MAX_CHARS = 400000;
export const NOTE_PHOTO_MAX_SIDE = 900;

export const MAP_BOARD_WIDTH = 1280;
export const MAP_BOARD_MIN_HEIGHT = 760;
export const MAP_CARD_WIDTH = 360;
export const MAP_GRID_MARGIN = 60;
export const MAP_GRID_GAP = 40;
export const MAP_GRID_COLUMNS = 3;
export const MAP_ROW_HEIGHT = 560;

export const FAMILY_COLORS = {
  'Solanáceas': '#c85a4a',
  'Asteráceas': '#c9a227',
  'Apiáceas': '#d98a3d',
  'Brassicáceas': '#4f8a5b',
  'Fabáceas': '#6a8f3c',
  'Alliáceas': '#9a7aa0',
  'Cucurbitáceas': '#3f8f8a',
  'Quenopodiáceas': '#b04f7a',
  'Poáceas': '#b99b3f',
  'Rosáceas': '#b85c6b',
  'Lamiáceas': '#6b7fa8',
  'Convolvuláceas': '#b5653f',
  'Valerianáceas': '#4f8f5a',
  'Zingiberáceas': '#b58a4a',
  'Malváceas': '#5a9e4f',
  'Poligonáceas': '#a64d5a',
  'Euforbiáceas': '#b58a4a',
  'Bromeliáceas': '#c9a227',
  'Otras': '#8a8f86',
};

export const FAMILY_LIST = Object.keys(FAMILY_COLORS);

export function familyColor(name) {
  return FAMILY_COLORS[name] || FAMILY_COLORS['Otras'];
}

export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const MONTHS_LONG = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export const WEEKDAYS_SHORT = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

export const DEFAULT_ROTATION_YEARS = 3;
export const DEFAULT_BED_WIDTH_M = 1.2;
