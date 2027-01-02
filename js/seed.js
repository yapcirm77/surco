import {
  COST_CATEGORIES,
  DEFAULT_ROOT_DEPTH_CM,
  DEFAULT_LABOR_RATE,
  DEFAULT_TASK_MINUTES,
  FRUIT_SPECIES,
  HARVEST_QUALITIES,
  SUPPLY_CATEGORIES,
  SUPPLY_UNITS,
  IRRIGATION_METHODS,
  SCOUTING_TYPES,
  SCOUTING_SEVERITIES,
  SCOUTING_STATUSES,
  SCOUTING_SYMPTOMS,
  SCOUTING_PLANT_PARTS,
  PURCHASE_CATEGORIES,
  PURCHASE_PRIORITIES,
  PURCHASE_STATUSES,
  ITINERARY_ANCHORS,
  MAP_BOARD_WIDTH,
  MAP_CARD_WIDTH,
  SEED_STOCK_UNITS,
  START_TYPES,
  ASSOCIATION_TYPES,
  BED_COVER_KINDS,
  SUN_EXPOSURES,
  TASK_RECURRENCES,
} from './constants.js';
import {
  allTasks,
  computeDates,
  defaultParcelMapPosition,
  normalizeDepletionPct,
  normalizeDripEfficiency,
  normalizeEffectiveRainFactor,
  normalizeIrrigationFactor,
  normalizeKcProfile,
  normalizeRootDepth,
  normalizeSoilTexture,
  normalizeWaterProfile,
  plantingLabel,
} from './model.js';
import { normalizeSale, normalizeSaleMappings } from './sales.js';
import { normalizeClimate } from './climate.js';
import { normalizeHydrawiseConfig } from './hydrawise.js';
import { addDays, todayISO, uid } from './utils.js';
import { BUILTIN_ASSOCIATIONS } from './associations.js';

export { BUILTIN_ASSOCIATIONS };

const BASE_CROPS = [
  {
    id: 'tomate', name: 'Tomate', family: 'Solanáceas', icon: '🍅', color: '#d6543f',
    daysNursery: 45, daysToHarvest: 65, harvestDays: 90, spacingCm: 50, rowSpacingCm: 70, yieldKgM2: 3.5,
    notes: 'Tutorizar cuando la planta alcance 40 cm. Entutorar y vigilar el mildiu en épocas húmedas.',
  },
  {
    id: 'lechuga', name: 'Lechuga', family: 'Asteráceas', icon: '🍃', color: '#79a64a',
    daysNursery: 30, daysToHarvest: 35, harvestDays: 25, spacingCm: 30, rowSpacingCm: 35, yieldKgM2: 1.8,
    notes: 'Mejor en sucesiones escalonadas para cosechar durante semanas.',
  },
  {
    id: 'zanahoria', name: 'Zanahoria', family: 'Apiáceas', icon: '🥕', color: '#e08a2e',
    daysNursery: 0, daysToHarvest: 90, harvestDays: 30, spacingCm: 5, rowSpacingCm: 25, yieldKgM2: 2.5,
    notes: 'Aclarar las plántulas cuando tengan 3-4 cm. Evitar suelos pedregosos.',
  },
  {
    id: 'cebolla', name: 'Cebolla', family: 'Alliáceas', icon: '🌿', color: '#b98a4a',
    daysNursery: 60, daysToHarvest: 100, harvestDays: 30, spacingCm: 10, rowSpacingCm: 25, yieldKgM2: 2.5,
    notes: 'Dejar de regar cuando el cuello empiece a doblarse.',
  },
  {
    id: 'ajo', name: 'Ajo', family: 'Alliáceas', icon: '🌿', color: '#a3947d',
    daysNursery: 0, daysToHarvest: 180, harvestDays: 25, spacingCm: 12, rowSpacingCm: 25, yieldKgM2: 1.2,
    notes: 'Plantar los dientes con la punta hacia arriba en otoño o invierno.',
  },
  {
    id: 'pimiento', name: 'Pimiento', family: 'Solanáceas', icon: '🌶️', color: '#d9a441',
    daysNursery: 50, daysToHarvest: 75, harvestDays: 100, spacingCm: 45, rowSpacingCm: 60, yieldKgM2: 2.5,
    notes: 'Necesita calor. Recolectar con frecuencia para estimular la producción.',
  },
  {
    id: 'berenjena', name: 'Berenjena', family: 'Solanáceas', icon: '🍆', color: '#8b5a9e',
    daysNursery: 50, daysToHarvest: 70, harvestDays: 100, spacingCm: 50, rowSpacingCm: 70, yieldKgM2: 3,
    notes: 'Cosechar cuando la piel esté brillante y la pulpa ceda ligeramente al presionar.',
  },
  {
    id: 'calabacin', name: 'Calabacín', family: 'Cucurbitáceas', icon: '🥒', color: '#5a9e4f',
    daysNursery: 25, daysToHarvest: 50, harvestDays: 70, spacingCm: 80, rowSpacingCm: 100, yieldKgM2: 6,
    notes: 'Cosechar pequeños y a menudo. Acucharar el terreno para retener agua.',
  },
  {
    id: 'pepino', name: 'Pepino', family: 'Cucurbitáceas', icon: '🥒', color: '#4e9e6e',
    daysNursery: 25, daysToHarvest: 50, harvestDays: 70, spacingCm: 40, rowSpacingCm: 100, yieldKgM2: 5,
    notes: 'Tutorizar y mantener el sustrato húmedo, sin encharcar.',
  },
  {
    id: 'judia', name: 'Judía', family: 'Fabáceas', icon: '🌿', color: '#7a9a3a',
    daysNursery: 0, daysToHarvest: 60, harvestDays: 40, spacingCm: 15, rowSpacingCm: 50, yieldKgM2: 1.2,
    notes: 'Evitar el encharcamiento. Las variedades de enrame necesitan tutores.',
  },
  {
    id: 'guisante', name: 'Guisante', family: 'Fabáceas', icon: '🌱', color: '#8bb34a',
    daysNursery: 0, daysToHarvest: 80, harvestDays: 40, spacingCm: 8, rowSpacingCm: 40, yieldKgM2: 0.8,
    notes: 'Sembrar en hileras y colocar una malla o ramas para que trepe.',
  },
  {
    id: 'espinaca', name: 'Espinaca', family: 'Quenopodiáceas', icon: '🍃', color: '#3f8f5a',
    daysNursery: 0, daysToHarvest: 45, harvestDays: 30, spacingCm: 8, rowSpacingCm: 25, yieldKgM2: 1.5,
    notes: 'Cosechar las hojas exteriores para prolongar la producción.',
  },
  {
    id: 'acelga', name: 'Acelga', family: 'Quenopodiáceas', icon: '🍃', color: '#4f9e8a',
    daysNursery: 0, daysToHarvest: 55, harvestDays: 90, spacingCm: 30, rowSpacingCm: 40, yieldKgM2: 2.5,
    notes: 'Muy rústica. Cortar hojas de forma escalonada y mantener riego regular.',
  },
  {
    id: 'rabano', name: 'Rábano', family: 'Brassicáceas', icon: '🍃', color: '#c94d63',
    daysNursery: 0, daysToHarvest: 30, harvestDays: 20, spacingCm: 4, rowSpacingCm: 20, yieldKgM2: 1.2,
    notes: 'Cultivo rápido para huecos entre siembras más lentas.',
  },
  {
    id: 'remolacha', name: 'Remolacha', family: 'Quenopodiáceas', icon: '🍃', color: '#a63d6b',
    daysNursery: 0, daysToHarvest: 75, harvestDays: 30, spacingCm: 10, rowSpacingCm: 30, yieldKgM2: 2.5,
    notes: 'Aclarar las plántulas y regar de forma constante.',
  },
  {
    id: 'patata', name: 'Patata', family: 'Solanáceas', icon: '🥔', color: '#c2a35a',
    daysNursery: 0, daysToHarvest: 100, harvestDays: 30, spacingCm: 30, rowSpacingCm: 70, yieldKgM2: 4,
    notes: 'Aporcar cuando las plantas tengan unos 20 cm.',
  },
  {
    id: 'brocoli', name: 'Brócoli', family: 'Brassicáceas', icon: '🥦', color: '#4f8a3f',
    daysNursery: 35, daysToHarvest: 60, harvestDays: 30, spacingCm: 40, rowSpacingCm: 50, yieldKgM2: 1.8,
    notes: 'Cosechar el cogollo antes de que se abran las flores.',
  },
  {
    id: 'col', name: 'Col', family: 'Brassicáceas', icon: '🍃', color: '#6fa05a',
    daysNursery: 35, daysToHarvest: 75, harvestDays: 40, spacingCm: 50, rowSpacingCm: 60, yieldKgM2: 3,
    notes: 'Vigilar la oruga de la col y el pulgón.',
  },
  {
    id: 'coliflor', name: 'Coliflor', family: 'Brassicáceas', icon: '🥦', color: '#d9c59a',
    daysNursery: 35, daysToHarvest: 70, harvestDays: 30, spacingCm: 50, rowSpacingCm: 60, yieldKgM2: 2,
    notes: 'Atar las hojas exteriores sobre la panoja para protegerla del sol.',
  },
  {
    id: 'calabaza', name: 'Calabaza', family: 'Cucurbitáceas', icon: '🎃', color: '#e08a2e',
    daysNursery: 20, daysToHarvest: 90, harvestDays: 60, spacingCm: 100, rowSpacingCm: 150, yieldKgM2: 5,
    notes: 'Dejar madurar en la planta hasta que el rabillo esté seco.',
  },
  {
    id: 'maiz', name: 'Maíz', family: 'Poáceas', icon: '🌽', color: '#d9b33b',
    daysNursery: 0, daysToHarvest: 90, harvestDays: 30, spacingCm: 20, rowSpacingCm: 60, yieldKgM2: 1.2,
    notes: 'Sembrar en bloque para favorecer la polinización cruzada.',
  },
  {
    id: 'fresa', name: 'Fresa', family: 'Rosáceas', icon: '🍓', color: '#d94f6b',
    daysNursery: 0, daysToHarvest: 90, harvestDays: 60, spacingCm: 30, rowSpacingCm: 40, yieldKgM2: 1.5,
    notes: 'Usar acolchado para mantener limpio el fruto y conservar la humedad.',
  },
  {
    id: 'puerro', name: 'Puerro', family: 'Alliáceas', icon: '🌱', color: '#7aa66a',
    daysNursery: 60, daysToHarvest: 90, harvestDays: 30, spacingCm: 15, rowSpacingCm: 30, yieldKgM2: 2,
    notes: 'Aporcar para blanquear la parte inferior antes de cosechar.',
  },
  {
    id: 'apio', name: 'Apio', family: 'Apiáceas', icon: '🍃', color: '#6f9e5a',
    daysNursery: 50, daysToHarvest: 90, harvestDays: 30, spacingCm: 30, rowSpacingCm: 40, yieldKgM2: 2,
    notes: 'Necesita humedad constante y suelo rico en materia orgánica.',
  },
  {
    id: 'perejil', name: 'Perejil', family: 'Apiáceas', icon: '🌿', color: '#3f8f5a',
    daysNursery: 0, daysToHarvest: 60, harvestDays: 60, spacingCm: 15, rowSpacingCm: 30, yieldKgM2: 0.6,
    notes: 'Cosechar los tallos exteriores para mantener la planta produciendo.',
  },
  {
    id: 'cilantro', name: 'Cilantro', family: 'Apiáceas', icon: '🌿', color: '#4f9e6e',
    daysNursery: 0, daysToHarvest: 45, harvestDays: 30, spacingCm: 10, rowSpacingCm: 25, yieldKgM2: 0.5,
    notes: 'Sembrar escalonado: pasa a flor rápidamente con el calor.',
  },
  {
    id: 'albahaca', name: 'Albahaca', family: 'Lamiáceas', icon: '🌿', color: '#5a9e6a',
    daysNursery: 30, daysToHarvest: 50, harvestDays: 60, spacingCm: 25, rowSpacingCm: 35, yieldKgM2: 0.8,
    notes: 'Pinzar las puntas para ramificar y retardar la floración.',
  },
  {
    id: 'girasol', name: 'Girasol', family: 'Asteráceas', icon: '🌻', color: '#e0b33b',
    daysNursery: 0, daysToHarvest: 100, harvestDays: 30, spacingCm: 30, rowSpacingCm: 70, yieldKgM2: 0.5,
    notes: 'Atrae polinizadores. Necesita pleno sol.',
  },
  {
    id: 'alcachofa', name: 'Alcachofa', family: 'Asteráceas', icon: '🌿', color: '#6b8f5a',
    daysNursery: 45, daysToHarvest: 180, harvestDays: 60, spacingCm: 80, rowSpacingCm: 100, yieldKgM2: 1.5,
    notes: 'Planta perenne. Se propaga por hijuelos; por semilla es posible pero lenta. Renovar cada 3-4 años.',
  },
  {
    id: 'alquejenje', name: 'Alquejenje', family: 'Solanáceas', icon: '🌼', color: '#d98a3f',
    daysNursery: 40, daysToHarvest: 70, harvestDays: 60, spacingCm: 60, rowSpacingCm: 60, yieldKgM2: 1,
    notes: 'Frutal herbáceo. Tutorizar y cosechar cuando la vaina esté seca y crujiente.',
  },
  {
    id: 'apio-nabo', name: 'Apio nabo', family: 'Apiáceas', icon: '🍃', color: '#b7a06a',
    daysNursery: 50, daysToHarvest: 100, harvestDays: 30, spacingCm: 30, rowSpacingCm: 40, yieldKgM2: 2,
    notes: 'Raíz grande. Necesita suelo profundo, riego regular y trasplante temprano.',
  },
  {
    id: 'batata', name: 'Batata', family: 'Convolvuláceas', icon: '🍠', color: '#b5653f',
    daysNursery: 0, daysToHarvest: 120, harvestDays: 60, spacingCm: 30, rowSpacingCm: 80, yieldKgM2: 2.5,
    notes: 'Se planta con esquejes o brotes, no con semilla. Necesita calor y suelo suelto.',
  },
  {
    id: 'berros', name: 'Berros', family: 'Brassicáceas', icon: '🍃', color: '#3f8f6a',
    daysNursery: 0, daysToHarvest: 30, harvestDays: 40, spacingCm: 10, rowSpacingCm: 20, yieldKgM2: 1,
    notes: 'Cultivo muy húmedo, en suelo o agua. No dejar secar; cosechar joven.',
  },
  {
    id: 'caigua', name: 'Caigua', family: 'Cucurbitáceas', icon: '🥒', color: '#5a9e5a',
    daysNursery: 20, daysToHarvest: 75, harvestDays: 60, spacingCm: 80, rowSpacingCm: 100, yieldKgM2: 1.5,
    notes: 'Trepadora. Necesita tutor y bastante espacio; cosechar los frutos jóvenes.',
  },
  {
    id: 'canonigos', name: 'Canónigos', family: 'Valerianáceas', icon: '🍃', color: '#4f8f5a',
    daysNursery: 0, daysToHarvest: 45, harvestDays: 30, spacingCm: 10, rowSpacingCm: 20, yieldKgM2: 0.8,
    notes: 'Hoja de invierno. Sembrar escalonado y proteger del calor.',
  },
  {
    id: 'cebolleta', name: 'Cebolleta', family: 'Alliáceas', icon: '🌿', color: '#7aa66a',
    daysNursery: 45, daysToHarvest: 60, harvestDays: 30, spacingCm: 10, rowSpacingCm: 20, yieldKgM2: 1.5,
    notes: 'Se cosecha tierna antes de que forme bulbo; si se deja, engorda.',
  },
  {
    id: 'cebollino', name: 'Cebollino', family: 'Alliáceas', icon: '🌿', color: '#5a9e6a',
    daysNursery: 30, daysToHarvest: 60, harvestDays: 90, spacingCm: 20, rowSpacingCm: 20, yieldKgM2: 0.4,
    notes: 'Perenne. Cortar las hojas exteriores y renovar cada 2-3 años.',
  },
  {
    id: 'chayota', name: 'Chayota', family: 'Cucurbitáceas', icon: '🥒', color: '#6fa05a',
    daysNursery: 0, daysToHarvest: 120, harvestDays: 60, spacingCm: 100, rowSpacingCm: 150, yieldKgM2: 2,
    notes: 'Trepadora perenne. Se propaga con el fruto; necesita tutor y espacio.',
  },
  {
    id: 'col-bruselas', name: 'Col de Bruselas', family: 'Brassicáceas', icon: '🍃', color: '#4f8a3f',
    daysNursery: 35, daysToHarvest: 90, harvestDays: 60, spacingCm: 60, rowSpacingCm: 70, yieldKgM2: 1.2,
    notes: 'Necesita marco amplio y cosecha escalonada; retirar hojas inferiores.',
  },
  {
    id: 'col-china', name: 'Col china', family: 'Brassicáceas', icon: '🍃', color: '#7aa64a',
    daysNursery: 25, daysToHarvest: 50, harvestDays: 20, spacingCm: 30, rowSpacingCm: 40, yieldKgM2: 2.5,
    notes: 'Ciclo corto. Vigilar babosas y orugas; cosechar antes de que espigue.',
  },
  {
    id: 'colinabo', name: 'Colinabo', family: 'Brassicáceas', icon: '🍃', color: '#8fbf5a',
    daysNursery: 30, daysToHarvest: 55, harvestDays: 30, spacingCm: 25, rowSpacingCm: 30, yieldKgM2: 1.8,
    notes: 'También llamado colirrábano. Se puede sembrar más junto que coles y brócolis; cosechar con el bulbo de 6-8 cm.',
  },
  {
    id: 'habas', name: 'Habas', family: 'Fabáceas', icon: '🌿', color: '#7a9a3a',
    daysNursery: 0, daysToHarvest: 120, harvestDays: 40, spacingCm: 20, rowSpacingCm: 50, yieldKgM2: 1,
    notes: 'Fijadora de nitrógeno. Sembrar en otoño-invierno y tutorizar si hace viento.',
  },
  {
    id: 'hinojo', name: 'Hinojo', family: 'Apiáceas', icon: '🌿', color: '#6f9e5a',
    daysNursery: 30, daysToHarvest: 80, harvestDays: 30, spacingCm: 30, rowSpacingCm: 40, yieldKgM2: 1.5,
    notes: 'Bulbo aromático. No asociar con tomate o pimiento; cosechar antes de que suba a flor.',
  },
  {
    id: 'jengibre', name: 'Jengibre', family: 'Zingiberáceas', icon: '🥔', color: '#b58a4a',
    daysNursery: 0, daysToHarvest: 240, harvestDays: 30, spacingCm: 25, rowSpacingCm: 40, yieldKgM2: 1,
    notes: 'Rizoma tropical. Plantar con rizomas y mantener humedad; necesita calor.',
  },
  {
    id: 'melon', name: 'Melón', family: 'Cucurbitáceas', icon: '🍈', color: '#d9b33b',
    daysNursery: 25, daysToHarvest: 75, harvestDays: 30, spacingCm: 80, rowSpacingCm: 120, yieldKgM2: 2.5,
    notes: 'Necesita calor y espacio. Acollarar y evitar mojar el fruto.',
  },
  {
    id: 'mizuna', name: 'Mizuna', family: 'Brassicáceas', icon: '🍃', color: '#4f8f5a',
    daysNursery: 0, daysToHarvest: 30, harvestDays: 40, spacingCm: 15, rowSpacingCm: 25, yieldKgM2: 1,
    notes: 'Hoja asiática. Cortar y vuelve a brotar; tolera semisombra.',
  },
  {
    id: 'nabo', name: 'Nabo', family: 'Brassicáceas', icon: '🍃', color: '#c9a66b',
    daysNursery: 0, daysToHarvest: 50, harvestDays: 30, spacingCm: 15, rowSpacingCm: 30, yieldKgM2: 1.8,
    notes: 'Raíz rápida. Aclarar y regar de forma constante; incluye el nabo blanco-violeta.',
  },
  {
    id: 'okra', name: 'Okra', family: 'Malváceas', icon: '🥒', color: '#5a9e4f',
    daysNursery: 30, daysToHarvest: 70, harvestDays: 60, spacingCm: 40, rowSpacingCm: 70, yieldKgM2: 1.5,
    notes: 'Necesita calor. Cosechar las vainas tiernas cada pocos días.',
  },
  {
    id: 'pak-choi', name: 'Pak Choi', family: 'Brassicáceas', icon: '🍃', color: '#3f8f5a',
    daysNursery: 20, daysToHarvest: 40, harvestDays: 20, spacingCm: 25, rowSpacingCm: 30, yieldKgM2: 1.5,
    notes: 'Hoja asiática de ciclo corto. Riego regular y cosecha temprana.',
  },
  {
    id: 'pastinaca', name: 'Pastinaca', family: 'Apiáceas', icon: '🥕', color: '#d9c59a',
    daysNursery: 0, daysToHarvest: 120, harvestDays: 30, spacingCm: 15, rowSpacingCm: 30, yieldKgM2: 2,
    notes: 'Raíz de invierno. Germinación lenta; mantener el suelo húmedo.',
  },
  {
    id: 'ruibarbo', name: 'Ruibarbo', family: 'Poligonáceas', icon: '🌿', color: '#a64d5a',
    daysNursery: 0, daysToHarvest: 180, harvestDays: 60, spacingCm: 60, rowSpacingCm: 80, yieldKgM2: 1.5,
    notes: 'Perenne. Cosechar peciolos y retirar los tallos florales; tolera semisombra.',
  },
  {
    id: 'sandia', name: 'Sandía', family: 'Cucurbitáceas', icon: '🍉', color: '#4f8a4f',
    daysNursery: 25, daysToHarvest: 80, harvestDays: 30, spacingCm: 100, rowSpacingCm: 150, yieldKgM2: 4,
    notes: 'Necesita calor y espacio. Acollarar y no mojar el fruto.',
  },
  {
    id: 'tatsoi', name: 'Tatsoi', family: 'Brassicáceas', icon: '🍃', color: '#4f9e5a',
    daysNursery: 0, daysToHarvest: 30, harvestDays: 30, spacingCm: 15, rowSpacingCm: 25, yieldKgM2: 1,
    notes: 'Hoja asiática. Tolera frío; cosechar joven o a hoja cortada.',
  },
  {
    id: 'yuca', name: 'Yuca', family: 'Euforbiáceas', icon: '🥔', color: '#b58a4a',
    daysNursery: 0, daysToHarvest: 300, harvestDays: 30, spacingCm: 100, rowSpacingCm: 100, yieldKgM2: 2,
    notes: 'Raíz tropical. Se propaga por estacas; necesita mucho espacio y calor.',
  },
  {
    id: 'pina', name: 'Piña tropical', family: 'Bromeliáceas', icon: '🍍', color: '#c9a227',
    daysNursery: 0, daysToHarvest: 540, harvestDays: 60, spacingCm: 40, rowSpacingCm: 60, yieldKgM2: 3,
    notes: 'Planta tropical perenne. Se propaga por coronas o hijuelos; tarda unos 18-24 meses en dar fruto. Necesita calor y no tolera heladas.',
  },
  {
    id: 'curcuma', name: 'Cúrcuma', family: 'Zingiberáceas', icon: '🌼', color: '#d9a441',
    daysNursery: 0, daysToHarvest: 270, harvestDays: 60, spacingCm: 30, rowSpacingCm: 60, yieldKgM2: 2,
    notes: 'Rizoma tropical. Se planta con rizomas; necesita calor, humedad y semisombra. Cosechar cuando las hojas amarilleen, a los 7-9 meses.',
  },
  {
    id: 'achicoria', name: 'Achicoria', family: 'Asteráceas', icon: '🍃', color: '#6f9e5a',
    daysNursery: 30, daysToHarvest: 80, harvestDays: 30, spacingCm: 25, rowSpacingCm: 40, yieldKgM2: 1.5,
    notes: 'Hortaliza de hoja amarga. Sembrar escalonado, trasplantar a los 30 días y cosechar joven, antes de que suba a flor.',
  },
  {
    id: 'escarola', name: 'Escarola', family: 'Asteráceas', icon: '🍃', color: '#7a9a5a',
    daysNursery: 40, daysToHarvest: 70, harvestDays: 60, spacingCm: 25, rowSpacingCm: 35, yieldKgM2: 1.5,
    notes: 'Hoja rizada de invierno. Sembrar en semillero de agosto a septiembre, trasplantar en octubre y cosechar de diciembre a febrero.',
  },
  {
    id: 'borraja', name: 'Borraja', family: 'Boragináceas', icon: '🌿', color: '#5a8fa0',
    daysNursery: 0, daysToHarvest: 60, harvestDays: 60, spacingCm: 25, rowSpacingCm: 40, yieldKgM2: 0.8,
    notes: 'Aromática y melífera. Sembrar directo en primavera; tolera semisombra y se autosiembra con facilidad.',
  },
  {
    id: 'esparrago', name: 'Espárrago', family: 'Asparagáceas', icon: '🌱', color: '#6f9b4f',
    daysNursery: 30, daysToHarvest: 730, harvestDays: 60, spacingCm: 40, rowSpacingCm: 120, yieldKgM2: 0.8,
    notes: 'Planta perenne. Se propaga por semilla o, mejor, por garras; no cosechar el primer año. Cortar los turiones en primavera cuando midan 15-20 cm. Renovar cada 8-10 años.',
  },
];

// Valores por defecto orientativos para calcular semillas y semilleros.
// Todos son editables desde el catálogo.
export const CATALOG_VERSION = 9;

const CATALOG_V2_CROP_IDS = new Set([
  'alcachofa', 'alquejenje', 'apio-nabo', 'batata', 'berros', 'caigua', 'canonigos',
  'cebolleta', 'cebollino', 'chayota', 'col-bruselas', 'col-china', 'colinabo',
  'habas', 'hinojo', 'jengibre', 'melon', 'mizuna', 'nabo', 'okra', 'pak-choi',
  'pastinaca', 'ruibarbo', 'sandia', 'tatsoi', 'yuca',
]);

const CATALOG_V3_CROP_IDS = new Set(['pina']);

const CATALOG_V4_CROP_IDS = new Set(['curcuma', 'achicoria']);

const CATALOG_V5_VARIETY_IDS = new Set(['var-lechuga-lollo-rosa']);

const CATALOG_V6_CROP_IDS = new Set(['escarola', 'borraja']);

const CATALOG_V9_CROP_IDS = new Set(['esparrago']);

const LEGACY_CROP_EMOJIS = new Set(['🥬', '🧅', '🧄', '🫑', '🟠', '🫛', '🫚']);

const SEED_PROFILES = {
  tomate: { seedsPerGram: 300, trayCells: 40 },
  lechuga: { seedsPerGram: 900, trayCells: 104 },
  zanahoria: { seedsPerGram: 700, trayCells: 40 },
  cebolla: { seedsPerGram: 250, trayCells: 200 },
  ajo: { seedsPerGram: 0, trayCells: 40 },
  pimiento: { seedsPerGram: 200, trayCells: 40 },
  berenjena: { seedsPerGram: 200, trayCells: 40 },
  calabacin: { seedsPerGram: 80, trayCells: 40 },
  pepino: { seedsPerGram: 35, trayCells: 40 },
  judia: { seedsPerGram: 3.5, trayCells: 40 },
  guisante: { seedsPerGram: 3, trayCells: 40 },
  espinaca: { seedsPerGram: 90, trayCells: 40 },
  acelga: { seedsPerGram: 55, trayCells: 40 },
  rabano: { seedsPerGram: 80, trayCells: 40 },
  remolacha: { seedsPerGram: 50, trayCells: 40 },
  patata: { seedsPerGram: 0, trayCells: 40 },
  brocoli: { seedsPerGram: 300, trayCells: 40 },
  col: { seedsPerGram: 300, trayCells: 40 },
  coliflor: { seedsPerGram: 300, trayCells: 40 },
  calabaza: { seedsPerGram: 4, trayCells: 40 },
  maiz: { seedsPerGram: 4, trayCells: 40 },
  fresa: { seedsPerGram: 500, trayCells: 104 },
  puerro: { seedsPerGram: 300, trayCells: 200 },
  apio: { seedsPerGram: 2000, trayCells: 104 },
  perejil: { seedsPerGram: 400, trayCells: 40 },
  cilantro: { seedsPerGram: 100, trayCells: 40 },
  albahaca: { seedsPerGram: 500, trayCells: 104 },
  girasol: { seedsPerGram: 15, trayCells: 40 },
  alcachofa: { seedsPerGram: 25, trayCells: 40 },
  alquejenje: { seedsPerGram: 1000, trayCells: 104 },
  'apio-nabo': { seedsPerGram: 2000, trayCells: 104 },
  batata: { seedsPerGram: 0, trayCells: 40 },
  berros: { seedsPerGram: 1000, trayCells: 104 },
  caigua: { seedsPerGram: 20, trayCells: 40 },
  canonigos: { seedsPerGram: 1000, trayCells: 104 },
  cebolleta: { seedsPerGram: 250, trayCells: 200 },
  cebollino: { seedsPerGram: 300, trayCells: 104 },
  chayota: { seedsPerGram: 0, trayCells: 40 },
  'col-bruselas': { seedsPerGram: 300, trayCells: 40 },
  'col-china': { seedsPerGram: 300, trayCells: 40 },
  colinabo: { seedsPerGram: 300, trayCells: 40 },
  habas: { seedsPerGram: 1.5, trayCells: 40 },
  hinojo: { seedsPerGram: 200, trayCells: 40 },
  jengibre: { seedsPerGram: 0, trayCells: 40 },
  melon: { seedsPerGram: 30, trayCells: 40 },
  mizuna: { seedsPerGram: 400, trayCells: 104 },
  nabo: { seedsPerGram: 300, trayCells: 40 },
  okra: { seedsPerGram: 15, trayCells: 40 },
  'pak-choi': { seedsPerGram: 300, trayCells: 40 },
  pastinaca: { seedsPerGram: 200, trayCells: 40 },
  ruibarbo: { seedsPerGram: 50, trayCells: 40 },
  sandia: { seedsPerGram: 10, trayCells: 40 },
  tatsoi: { seedsPerGram: 400, trayCells: 104 },
  yuca: { seedsPerGram: 0, trayCells: 40 },
  pina: { seedsPerGram: 0, trayCells: 40 },
  curcuma: { seedsPerGram: 0, trayCells: 40 },
  achicoria: { seedsPerGram: 600, trayCells: 104 },
  escarola: { seedsPerGram: 700, trayCells: 104 },
  borraja: { seedsPerGram: 50, trayCells: 40 },
  esparrago: { seedsPerGram: 25, trayCells: 40 },
};

// Precios orientativos de venta (€/kg). Son editables en el catálogo y sirven
// para estimar ingresos cuando la cosecha no trae un precio propio.
const BASE_SALE_PRICES = {
  tomate: 2.8, lechuga: 1.6, zanahoria: 1.1, cebolla: 0.9, ajo: 4.5,
  pimiento: 2.4, berenjena: 2, calabacin: 1.3, pepino: 1.4, judia: 3.2,
  guisante: 4, espinaca: 2, acelga: 1.5, rabano: 1.2, remolacha: 1.2,
  patata: 0.8, brocoli: 2, col: 1.1, coliflor: 1.4, calabaza: 0.9,
  maiz: 1, fresa: 4.5, puerro: 1.7, apio: 1.6, perejil: 2.5,
  cilantro: 2.5, albahaca: 3, girasol: 1.5,
  alcachofa: 3.5, alquejenje: 6, 'apio-nabo': 1.8, batata: 1.2, berros: 4,
  caigua: 2.5, canonigos: 6, cebolleta: 1.2, cebollino: 6, chayota: 1.5,
  'col-bruselas': 2.5, 'col-china': 1.5, colinabo: 1.5, habas: 2.5, hinojo: 1.8,
  jengibre: 6, melon: 1.2, mizuna: 4, nabo: 1, okra: 3, 'pak-choi': 1.8,
  pastinaca: 1.8, ruibarbo: 3, sandia: 0.8, tatsoi: 4, yuca: 1,
  pina: 2,
  curcuma: 8, achicoria: 2.5, esparrago: 5,
};

const DEFAULT_SEED_PROFILE = {
  seedsPerGram: 0,
  seedsPerHole: 1,
  seedExtraPct: 10,
  trayCells: 40,
  nurseryLossPct: 10,
};

const DEFAULT_CROP_FINANCE = {
  salePrice: 0,
};

const BASE_SUN_NEEDS = {
  lechuga: 'partial',
  espinaca: 'partial',
  cilantro: 'partial',
  perejil: 'partial',
  apio: 'partial',
  berros: 'partial',
  canonigos: 'partial',
  jengibre: 'partial',
  mizuna: 'partial',
  'pak-choi': 'partial',
  ruibarbo: 'partial',
  tatsoi: 'partial',
  curcuma: 'partial',
  achicoria: 'partial',
  escarola: 'partial',
  borraja: 'partial',
};

// Valores orientativos de ETc en pleno desarrollo (mm/día), pensados para una
// demanda climática media. Son solo un punto de partida editable por el
// agricultor; no sustituyen el ajuste local ni una recomendación agronómica.
const BASE_WATER_PEAK_MM_DAY = {
  tomate: 5.2, lechuga: 4.5, zanahoria: 4.5, cebolla: 4.2, ajo: 3.6,
  pimiento: 4.5, berenjena: 4.6, calabacin: 4.8, pepino: 4.5, judia: 4.8,
  guisante: 4.5, espinaca: 4.2, acelga: 4.4, rabano: 3.6, remolacha: 4.2,
  patata: 5.0, brocoli: 4.7, col: 4.7, coliflor: 4.7, calabaza: 4.8,
  maiz: 5.4, fresa: 4.5, puerro: 4.2, apio: 4.7, perejil: 4.2,
  cilantro: 4.2, albahaca: 4.4, girasol: 5.0, alcachofa: 4.6, alquejenje: 4.4,
  'apio-nabo': 4.4, batata: 4.8, berros: 4.5, caigua: 4.4, canonigos: 4.0,
  cebolleta: 3.8, cebollino: 3.6, chayota: 4.4, 'col-bruselas': 4.7, 'col-china': 4.5,
  colinabo: 4.2, habas: 4.8, hinojo: 4.2, jengibre: 4.2, melon: 5.0,
  mizuna: 4.0, nabo: 4.0, okra: 4.5, 'pak-choi': 4.2, pastinaca: 4.2,
  ruibarbo: 4.2, sandia: 5.2, tatsoi: 4.0, yuca: 3.8, pina: 3.8,
  curcuma: 4.2, achicoria: 4.2, escarola: 4.2, borraja: 4.0, esparrago: 4.2,
};

const roundWater = (value) => Math.round(value * 10) / 10;
const BASE_WATER_PROFILES = Object.fromEntries(
  Object.entries(BASE_WATER_PEAK_MM_DAY).map(([id, peak]) => [id, {
    initial: roundWater(peak * 0.55),
    development: roundWater(peak * 0.8),
    mid: roundWater(peak),
    late: roundWater(peak * 0.8),
  }]),
);

// Profundidad efectiva orientativa de raíces (cm). Es editable por cultivo.
const BASE_ROOT_DEPTH_CM = {
  tomate: 60, lechuga: 20, zanahoria: 30, cebolla: 25, ajo: 25,
  pimiento: 45, berenjena: 50, calabacin: 45, pepino: 45, judia: 35,
  guisante: 35, espinaca: 20, acelga: 25, rabano: 15, remolacha: 30,
  patata: 35, brocoli: 35, col: 35, coliflor: 35, calabaza: 50,
  maiz: 60, fresa: 25, puerro: 25, apio: 30, perejil: 25,
  cilantro: 20, albahaca: 25, girasol: 60, alcachofa: 50, alquejenje: 45,
  'apio-nabo': 30, batata: 40, berros: 15, caigua: 40, canonigos: 15,
  cebolleta: 20, cebollino: 20, chayota: 50, 'col-bruselas': 40, 'col-china': 30,
  colinabo: 25, habas: 40, hinojo: 35, jengibre: 25, melon: 50,
  mizuna: 20, nabo: 30, okra: 50, 'pak-choi': 20, pastinaca: 35,
  ruibarbo: 40, sandia: 50, tatsoi: 20, yuca: 40, pina: 30,
  curcuma: 25, achicoria: 25, escarola: 20, borraja: 30, esparrago: 45,
};

// Agotamiento permitido orientativo por cultivo (%). Es un punto de partida
// editable: las hortalizas de hoja y raíz superficial toleran menos agotamiento
// y las de fruto o raíz profunda suelen admitir más. Si un cultivo no tiene
// valor propio se usa el agotamiento por defecto del bancal.
const BASE_DEPLETION_PCT = {
  tomate: 50, lechuga: 25, zanahoria: 40, cebolla: 40, ajo: 40,
  pimiento: 45, berenjena: 45, calabacin: 45, pepino: 45, judia: 45,
  guisante: 45, espinaca: 25, acelga: 30, rabano: 35, remolacha: 40,
  patata: 40, brocoli: 40, col: 35, coliflor: 35, calabaza: 45,
  maiz: 50, fresa: 35, puerro: 35, apio: 35, perejil: 35,
  cilantro: 30, albahaca: 30, girasol: 50, alcachofa: 45, alquejenje: 45,
  'apio-nabo': 40, batata: 45, berros: 25, caigua: 45, canonigos: 25,
  cebolleta: 30, cebollino: 35, chayota: 45, 'col-bruselas': 35, 'col-china': 30,
  colinabo: 35, habas: 45, hinojo: 35, jengibre: 40, melon: 45,
  mizuna: 25, nabo: 40, okra: 45, 'pak-choi': 25, pastinaca: 40,
  ruibarbo: 40, sandia: 45, tatsoi: 25, yuca: 45, pina: 45,
  curcuma: 40, achicoria: 30, escarola: 30, borraja: 30, esparrago: 45,
};

// Kc orientativo por fase. Se obtiene del perfil de mm/día para una ET0 de
// referencia de 5 mm/día, de modo que con esa ET0 y sin lluvia los valores
// coinciden con los de 1.12. El agricultor puede editarlos cultivo a cultivo.
const REFERENCE_ET0_MM_DAY = 5;
const roundKc = (value) => Math.round(value * 100) / 100;
const BASE_KC_PROFILES = Object.fromEntries(
  Object.entries(BASE_WATER_PEAK_MM_DAY).map(([id, peak]) => [id, {
    initial: roundKc(peak * 0.55 / REFERENCE_ET0_MM_DAY),
    development: roundKc(peak * 0.8 / REFERENCE_ET0_MM_DAY),
    mid: roundKc(peak / REFERENCE_ET0_MM_DAY),
    late: roundKc(peak * 0.8 / REFERENCE_ET0_MM_DAY),
  }]),
);

function withSeedProfile(crop) {
  return {
    ...DEFAULT_SEED_PROFILE,
    ...DEFAULT_CROP_FINANCE,
    ...(SEED_PROFILES[crop.id] || {}),
    ...(BASE_SALE_PRICES[crop.id] != null ? { salePrice: BASE_SALE_PRICES[crop.id] } : {}),
    sunNeed: BASE_SUN_NEEDS[crop.id] || 'full',
    ...crop,
    water: crop.water === undefined ? clone(BASE_WATER_PROFILES[crop.id] || null) : normalizeWaterProfile(crop.water),
    kc: crop.kc === undefined ? clone(BASE_KC_PROFILES[crop.id] || null) : normalizeKcProfile(crop.kc),
    rootDepthCm: crop.rootDepthCm === undefined
      ? (BASE_ROOT_DEPTH_CM[crop.id] ?? DEFAULT_ROOT_DEPTH_CM)
      : normalizeRootDepth(crop.rootDepthCm),
    depletionPct: crop.depletionPct === undefined
      ? (BASE_DEPLETION_PCT[crop.id] ?? null)
      : normalizeDepletionPct(crop.depletionPct, null),
  };
}

export const BUILTIN_CROPS = BASE_CROPS.map((crop) => withSeedProfile({
  ...crop,
  iconFile: `icons/crops/${crop.id}.svg`,
}));

export const BUILTIN_VARIETIES = [
  { id: 'var-tomate-cherry', cropId: 'tomate', name: 'Cherry' },
  { id: 'var-tomate-muchamiel', cropId: 'tomate', name: 'Muchamiel' },
  { id: 'var-tomate-beefsteak', cropId: 'tomate', name: 'Beefsteak' },
  { id: 'var-lechuga-batavia', cropId: 'lechuga', name: 'Batavia' },
  { id: 'var-lechuga-romana', cropId: 'lechuga', name: 'Romana' },
  { id: 'var-lechuga-roble', cropId: 'lechuga', name: 'Hoja de roble', iconFile: 'icons/crops/lechuga-roble.svg' },
  { id: 'var-lechuga-lollo-rosa', cropId: 'lechuga', name: 'Lollo rosa', iconFile: 'icons/crops/lechuga-lollo.svg' },
  { id: 'var-zanahoria-nantesa', cropId: 'zanahoria', name: 'Nantesa' },
  { id: 'var-zanahoria-chantenay', cropId: 'zanahoria', name: 'Chantenay' },
  { id: 'var-cebolla-valenciana', cropId: 'cebolla', name: 'Valenciana' },
  { id: 'var-cebolla-fuentes', cropId: 'cebolla', name: 'Dulce de Fuentes' },
  { id: 'var-pimiento-padron', cropId: 'pimiento', name: 'Padrón' },
  { id: 'var-pimiento-california', cropId: 'pimiento', name: 'California' },
  { id: 'var-judia-contender', cropId: 'judia', name: 'Contender' },
  { id: 'var-judia-rocquencourt', cropId: 'judia', name: 'Rocquencourt' },
  { id: 'var-calabacin-italia', cropId: 'calabacin', name: 'Verde de Italia' },
  { id: 'var-calabaza-butternut', cropId: 'calabaza', name: 'Butternut' },
  { id: 'var-brocoli-calabrese', cropId: 'brocoli', name: 'Calabrese' },
  { id: 'var-col-corazon', cropId: 'col', name: 'Corazón de buey' },
  { id: 'var-fresa-camarosa', cropId: 'fresa', name: 'Camarosa' },
  { id: 'var-puerro-invierno', cropId: 'puerro', name: 'Gigante de invierno' },
];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function addPlanting(state, data) {
  const crop = state.crops.find((item) => item.id === data.cropId);
  if (!crop) return null;
  const startType = START_TYPES.includes(data.startType)
    ? data.startType
    : (Number(crop.daysNursery) > 0 ? 'self' : 'direct');
  const daysNursery = startType === 'self' ? crop.daysNursery : 0;
  const planting = {
    id: data.id,
    cropId: data.cropId,
    varietyId: data.varietyId || null,
    bedId: data.bedId,
    season: Number(data.season),
    sowDate: data.sowDate,
    lengthM: Number(data.lengthM),
    rows: Number(data.rows) || 1,
    lineStart: Math.max(1, Math.round(Number(data.lineStart) || 1)),
    lineNumbers: Array.isArray(data.lineNumbers) && data.lineNumbers.length
      ? [...new Set(data.lineNumbers.map((n) => Math.round(Number(n))).filter((n) => Number.isFinite(n) && n > 0))].sort((a, b) => a - b)
      : Array.from({ length: Math.max(1, Math.round(Number(data.rows) || 1)) }, (_, index) => Math.max(1, Math.round(Number(data.lineStart) || 1)) + index),
    startType,
    daysNursery,
    daysToHarvest: crop.daysToHarvest,
    harvestDays: crop.harvestDays,
    notes: data.notes || '',
    itineraryIds: Array.isArray(data.itineraryIds) ? data.itineraryIds : [],
    ...computeDates({
      sowDate: data.sowDate,
      daysNursery,
      daysToHarvest: crop.daysToHarvest,
      harvestDays: crop.harvestDays,
    }),
  };
  state.plantings.push(planting);
  return planting;
}

function seedDemo(state) {
  const today = todayISO();
  const year = state.settings.season;
  const previous = year - 1;
  const twoYearsAgo = year - 2;

  state.parcels = [
    { id: 'parcel-casa', name: 'Huerto de casa', color: '#4f8a5b', notes: 'Bancales junto a la caseta.', mapX: 60, mapY: 60 },
    { id: 'parcel-pueblo', name: 'Parcela del pueblo', color: '#c98a4b', notes: 'Riego por goteo.', mapX: 460, mapY: 60 },
  ];

  state.beds = [
    { id: 'bed-1', parcelId: 'parcel-casa', name: 'Bancal 1', lengthM: 8, widthM: 1.2, notes: '', sunExposure: 'full' },
    { id: 'bed-2', parcelId: 'parcel-casa', name: 'Bancal 2', lengthM: 8, widthM: 1.2, notes: '', sunExposure: 'full' },
    { id: 'bed-3', parcelId: 'parcel-casa', name: 'Bancal 3', lengthM: 6, widthM: 1.2, notes: '', sunExposure: 'partial' },
    { id: 'bed-4', parcelId: 'parcel-pueblo', name: 'Bancal 4', lengthM: 10, widthM: 1.2, notes: '', sunExposure: 'full' },
  ];

  state.fruitTrees = [
    {
      id: 'fruit-aguacate-demo', parcelId: 'parcel-casa', speciesId: 'aguacate', species: 'Aguacate',
      variety: 'Hass', count: 4, spacingM: 6, rowSpacingM: 5, plantedYear: year - 6,
      name: 'Aguacates del fondo', notes: 'Riego por goteo y acolchado alrededor del tronco.',
    },
    {
      id: 'fruit-naranjo-demo', parcelId: 'parcel-casa', speciesId: 'naranjo', species: 'Naranjo',
      variety: '', count: 2, spacingM: 5, rowSpacingM: 4, plantedYear: year - 10,
      name: '', notes: '',
    },
    {
      id: 'fruit-limonero-demo', parcelId: 'parcel-pueblo', speciesId: 'limonero', species: 'Limonero',
      variety: '', count: 3, spacingM: 5, rowSpacingM: 4, plantedYear: year - 4,
      name: 'Limoneros del bancal alto', notes: '',
    },
    {
      id: 'fruit-mango-demo', parcelId: 'parcel-pueblo', speciesId: 'mango', species: 'Mango',
      variety: '', count: 2, spacingM: 6, rowSpacingM: 5, plantedYear: year - 3,
      name: '', notes: '',
    },
  ];

  state.bedCovers = [
    {
      id: 'cover-b1-rest', bedId: 'bed-1', season: year, kind: 'rest', species: '',
      fromDate: `${year}-06-01`, toDate: `${year}-08-31`,
      notes: 'Descanso de verano después de la lechuga.',
    },
    {
      id: 'cover-b4-veza', bedId: 'bed-4', season: year, kind: 'green-manure', species: 'Veza',
      fromDate: `${year}-08-15`, toDate: `${year}-10-15`,
      notes: 'Abono verde después de la judía.',
    },
  ];

  state.plantings = [];

  // Itinerarios de ejemplo: plantillas de tareas con fechas relativas a los hitos
  // de cada siembra. Se aplican a algunas siembras de la temporada activa.
  state.itineraries = [
    {
      id: 'itinerary-tomate',
      name: 'Cuidados del tomate',
      description: 'Tutorado, riego y poda para las siembras de tomate.',
      tasks: [
        {
          id: 'itinerary-tomate-preparar', title: 'Preparar tutores', anchor: 'planting', offsetDays: -7,
          notes: 'Antes de llevar las plántulas al bancal.',
        },
        {
          id: 'itinerary-tomate-riego', title: 'Revisar riego', anchor: 'planting', offsetDays: 7,
          notes: '',
        },
        {
          id: 'itinerary-tomate-tutorar', title: 'Tutorar', anchor: 'planting', offsetDays: 21,
          notes: 'Colocar tutores cuando la planta alcance 40 cm.',
        },
        {
          id: 'itinerary-tomate-chupones', title: 'Podar chupones', anchor: 'planting', offsetDays: 30,
          notes: 'Eliminar los brotes axilares.',
        },
      ],
    },
    {
      id: 'itinerary-general',
      name: 'Mantenimiento general',
      description: 'Riegos y escardas básicas para hortalizas.',
      tasks: [
        {
          id: 'itinerary-general-riego', title: 'Revisar riego', anchor: 'planting', offsetDays: 7,
          notes: '',
        },
        {
          id: 'itinerary-general-escarda', title: 'Escardar', anchor: 'planting', offsetDays: 14,
          notes: '',
        },
      ],
    },
  ];

  // Temporada actual
  addPlanting(state, {
    id: 'planting-tomate-actual', cropId: 'tomate', varietyId: 'var-tomate-cherry', bedId: 'bed-2',
    season: year, sowDate: `${year}-02-20`, lengthM: 8, rows: 2, notes: 'Entutorado y riego por goteo.',
    itineraryIds: ['itinerary-tomate'],
  });
  addPlanting(state, {
    id: 'planting-lechuga-actual', cropId: 'lechuga', varietyId: 'var-lechuga-batavia', bedId: 'bed-1',
    season: year, sowDate: `${year}-03-01`, lengthM: 8, rows: 3, notes: '',
    itineraryIds: ['itinerary-general'],
  });
  addPlanting(state, {
    id: 'planting-zanahoria-actual', cropId: 'zanahoria', varietyId: 'var-zanahoria-nantesa', bedId: 'bed-3',
    season: year, sowDate: `${year}-04-01`, lengthM: 6, rows: 3, notes: 'Aclarar a los 25 días.',
  });
  addPlanting(state, {
    id: 'planting-judia-actual', cropId: 'judia', varietyId: 'var-judia-contender', bedId: 'bed-4',
    season: year, sowDate: `${year}-05-01`, lengthM: 10, rows: 3, notes: '',
  });

  // Temporada anterior: sirve para ver la rotación y el bancal 2 avisa de familia repetida.
  addPlanting(state, {
    id: 'planting-b1-tomate-prev', cropId: 'tomate', varietyId: 'var-tomate-muchamiel', bedId: 'bed-1',
    season: previous, sowDate: `${previous}-03-15`, lengthM: 8, rows: 2, notes: '',
  });
  addPlanting(state, {
    id: 'planting-b2-pimiento-prev', cropId: 'pimiento', varietyId: 'var-pimiento-padron', bedId: 'bed-2',
    season: previous, sowDate: `${previous}-03-20`, lengthM: 8, rows: 2, notes: '',
  });
  addPlanting(state, {
    id: 'planting-b3-judia-prev', cropId: 'judia', varietyId: 'var-judia-contender', bedId: 'bed-3',
    season: previous, sowDate: `${previous}-04-10`, lengthM: 6, rows: 3, notes: '',
  });
  addPlanting(state, {
    id: 'planting-b4-calabaza-prev', cropId: 'calabaza', varietyId: 'var-calabaza-butternut', bedId: 'bed-4',
    season: previous, sowDate: `${previous}-04-15`, lengthM: 10, rows: 1, notes: '',
  });

  // Hace dos temporadas
  addPlanting(state, {
    id: 'planting-b1-judia-prev2', cropId: 'judia', varietyId: 'var-judia-contender', bedId: 'bed-1',
    season: twoYearsAgo, sowDate: `${twoYearsAgo}-04-05`, lengthM: 8, rows: 3, notes: '',
  });
  addPlanting(state, {
    id: 'planting-b2-lechuga-prev2', cropId: 'lechuga', varietyId: 'var-lechuga-romana', bedId: 'bed-2',
    season: twoYearsAgo, sowDate: `${twoYearsAgo}-03-20`, lengthM: 8, rows: 3, notes: '',
  });
  addPlanting(state, {
    id: 'planting-b3-patata-prev2', cropId: 'patata', varietyId: null, bedId: 'bed-3',
    season: twoYearsAgo, sowDate: `${twoYearsAgo}-03-10`, lengthM: 6, rows: 2, notes: '',
  });
  addPlanting(state, {
    id: 'planting-b4-tomate-prev2', cropId: 'tomate', varietyId: 'var-tomate-beefsteak', bedId: 'bed-4',
    season: twoYearsAgo, sowDate: `${twoYearsAgo}-03-25`, lengthM: 10, rows: 2, notes: '',
  });

  // Cosechas de ejemplo de temporadas anteriores. La temporada activa suele ser
  // futura, así que estas sirven para mostrar el historial y la comparación de
  // rendimientos sin inventar registros futuros.
  state.harvests = [
    {
      id: 'harvest-tomate-prev-1', plantingId: 'planting-b1-tomate-prev', date: `${previous}-07-15`,
      quantity: 8.5, unit: 'kg', quality: 'Buena', workMinutes: 90, notes: 'Primera recolección.',
    },
    {
      id: 'harvest-tomate-prev-2', plantingId: 'planting-b1-tomate-prev', date: `${previous}-08-20`,
      quantity: 11.2, unit: 'kg', quality: 'Excelente', workMinutes: 120, notes: 'Segunda recolección.',
    },
    {
      id: 'harvest-pimiento-prev-1', plantingId: 'planting-b2-pimiento-prev', date: `${previous}-08-05`,
      quantity: 5.4, unit: 'kg', quality: 'Buena', workMinutes: 75, notes: '',
    },
    {
      id: 'harvest-pimiento-prev-2', plantingId: 'planting-b2-pimiento-prev', date: `${previous}-09-10`,
      quantity: 4.1, unit: 'kg', quality: 'Buena', workMinutes: 60, notes: '',
    },
    {
      id: 'harvest-judia-prev-1', plantingId: 'planting-b3-judia-prev', date: `${previous}-06-25`,
      quantity: 3.8, unit: 'kg', quality: 'Buena', workMinutes: 45, notes: '',
    },
    {
      id: 'harvest-calabaza-prev-1', plantingId: 'planting-b4-calabaza-prev', date: `${previous}-09-05`,
      quantity: 14.5, unit: 'kg', quality: 'Excelente', workMinutes: 60, notes: '',
    },
    {
      id: 'harvest-lechuga-prev2-1', plantingId: 'planting-b2-lechuga-prev2', date: `${twoYearsAgo}-06-02`,
      quantity: 12, unit: 'unidades', price: 1.1, quality: 'Buena', workMinutes: 30, notes: '12 cogollos.',
    },
  ];

  const tomatoNotePlanting = state.plantings.find((planting) => planting.id === 'planting-b1-tomate-prev');
  const lettuceNotePlanting = state.plantings.find((planting) => planting.id === 'planting-b2-lechuga-prev2');
  state.notes = [
    {
      id: 'note-tomate-recoleccion', date: `${previous}-07-15`, title: 'Primera recolección',
      text: 'Los Muchamiel empiezan a madurar. Revisar tutores y regar al pie para evitar humedad en las hojas.',
      plantingId: tomatoNotePlanting?.id || null,
      plantingLabel: plantingLabel(state, tomatoNotePlanting),
      photo: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    },
    {
      id: 'note-tomate-mildeu', date: `${previous}-08-18`, title: 'Mildeu en hojas bajas',
      text: 'Retirar hojas afectadas y mejorar la ventilación. Anotar la zona para rotar el año que viene.',
      plantingId: tomatoNotePlanting?.id || null,
      plantingLabel: plantingLabel(state, tomatoNotePlanting),
      photo: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    },
    {
      id: 'note-lechuga-aclareo', date: `${twoYearsAgo}-04-12`, title: 'Aclareo de lechuga',
      text: 'Dejar 25 cm entre plantas. Las filas laterales quedaron más densas.',
      plantingId: lettuceNotePlanting?.id || null,
      plantingLabel: plantingLabel(state, lettuceNotePlanting),
      photo: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    },
    {
      id: 'note-compost', date: `${previous}-11-05`, title: 'Voltear la compostera',
      text: 'Añadir restos secos y airear. La pila está a unos 55 °C.',
      plantingId: null, plantingLabel: '', photo: '',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    },
  ];

  const currentLettuce = state.plantings.find((planting) => planting.id === 'planting-lechuga-actual');
  const previousTomato = state.plantings.find((planting) => planting.id === 'planting-b1-tomate-prev');
  const previousBean = state.plantings.find((planting) => planting.id === 'planting-b3-judia-prev');
  const nowIso = new Date().toISOString();
  state.labor = [
    {
      id: 'labor-lechuga-siembra', date: `${year}-03-02`, season: year,
      plantingId: currentLettuce?.id || null,
      plantingLabel: plantingLabel(state, currentLettuce),
      cropId: 'lechuga', cropName: 'Lechuga',
      description: 'Preparar el bancal y sembrar lechuga', minutes: 45,
      hourlyRate: state.settings.laborRate, notes: '', createdAt: nowIso, updatedAt: nowIso,
    },
    {
      id: 'labor-riego', date: `${year}-03-10`, season: year,
      plantingId: null, plantingLabel: '', cropId: null, cropName: '',
      description: 'Montar el riego por goteo', minutes: 60,
      hourlyRate: state.settings.laborRate, notes: '', createdAt: nowIso, updatedAt: nowIso,
    },
    {
      id: 'labor-tomate-tutorar', date: `${previous}-05-20`, season: previous,
      plantingId: previousTomato?.id || null,
      plantingLabel: plantingLabel(state, previousTomato),
      cropId: 'tomate', cropName: 'Tomate',
      description: 'Tutorar los tomates', minutes: 90,
      hourlyRate: state.settings.laborRate, notes: '', createdAt: nowIso, updatedAt: nowIso,
    },
    {
      id: 'labor-mantillo', date: `${previous}-11-02`, season: previous,
      plantingId: null, plantingLabel: '', cropId: null, cropName: '',
      description: 'Extender mantillo en los bancales', minutes: 30,
      hourlyRate: state.settings.laborRate, notes: '', createdAt: nowIso, updatedAt: nowIso,
    },
  ];
  state.costs = [
    {
      id: 'cost-lechuga-semillas', date: `${year}-03-01`, season: year,
      plantingId: currentLettuce?.id || null,
      plantingLabel: plantingLabel(state, currentLettuce),
      cropId: 'lechuga', cropName: 'Lechuga', category: 'seeds',
      description: 'Semillas de lechuga Batavia', amount: 8.5,
      notes: '', createdAt: nowIso, updatedAt: nowIso,
    },
    {
      id: 'cost-mantillo', date: `${year}-03-08`, season: year,
      plantingId: null, plantingLabel: '', cropId: null, cropName: '', category: 'soil',
      description: 'Mantillo para los bancales', amount: 18.5,
      notes: '', createdAt: nowIso, updatedAt: nowIso,
    },
    {
      id: 'cost-tomate-plantones', date: `${previous}-04-05`, season: previous,
      plantingId: previousTomato?.id || null,
      plantingLabel: plantingLabel(state, previousTomato),
      cropId: 'tomate', cropName: 'Tomate', category: 'plants',
      description: 'Plantones de tomate Muchamiel', amount: 14,
      notes: '', createdAt: nowIso, updatedAt: nowIso,
    },
    {
      id: 'cost-judia-semillas', date: `${previous}-04-12`, season: previous,
      plantingId: previousBean?.id || null,
      plantingLabel: plantingLabel(state, previousBean),
      cropId: 'judia', cropName: 'Judía', category: 'seeds',
      description: 'Semillas de judía Contender', amount: 6.5,
      notes: '', createdAt: nowIso, updatedAt: nowIso,
    },
    {
      id: 'cost-abono', date: `${previous}-10-20`, season: previous,
      plantingId: null, plantingLabel: '', cropId: null, cropName: '', category: 'soil',
      description: 'Abono orgánico', amount: 25,
      notes: '', createdAt: nowIso, updatedAt: nowIso,
    },
  ];

  // Las tareas de esta temporada que ya habrían pasado se muestran como hechas.
  for (const task of allTasks(state, year)) {
    if (task.auto && task.dueDate && task.dueDate < today) {
      state.taskProgress[task.id] = { done: true, doneAt: new Date().toISOString() };
    }
  }

  state.manualTasks = [
    {
      id: 'task-mantillo', title: 'Comprar mantillo para los bancales', dueDate: addDays(today, -1),
      done: false, doneAt: null, notes: 'Consultar precios en la cooperativa.', recurrence: 'none', repeatUntil: null,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'task-riego', title: 'Revisar el riego por goteo', dueDate: addDays(today, 2),
      done: false, doneAt: null, notes: '', recurrence: 'weekly', repeatUntil: null, createdAt: new Date().toISOString(),
    },
    {
      id: 'task-variedades', title: 'Anotar las variedades que mejor funcionaron', dueDate: addDays(today, 10),
      done: false, doneAt: null, notes: '', recurrence: 'none', repeatUntil: null, createdAt: new Date().toISOString(),
    },
    {
      id: 'task-compost', title: 'Preparar el bancal 3 con compost', dueDate: addDays(today, -5),
      done: true, doneAt: new Date().toISOString(), notes: '', recurrence: 'none', repeatUntil: null,
      createdAt: new Date().toISOString(),
    },
  ];

  state.seedStock = [
    {
      id: 'seed-tomate-cherry', cropId: 'tomate', varietyId: 'var-tomate-cherry', label: 'Sobre 2026',
      quantity: 0.3, unit: 'g', provider: 'Cooperativa local', expiresOn: `${year + 1}-12-31`,
      notes: 'Semilla de tomate Cherry para la próxima temporada.',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    },
    {
      id: 'seed-lechuga-batavia', cropId: 'lechuga', varietyId: 'var-lechuga-batavia', label: 'Sobre 2026',
      quantity: 0.04, unit: 'g', provider: 'Cooperativa local', expiresOn: `${year + 1}-12-31`,
      notes: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    },
    {
      id: 'seed-zanahoria-nantesa', cropId: 'zanahoria', varietyId: 'var-zanahoria-nantesa', label: 'Semilla propia',
      quantity: 0.3, unit: 'g', provider: 'Huerto', expiresOn: `${year + 2}-12-31`,
      notes: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    },
    {
      id: 'seed-judia-contender', cropId: 'judia', varietyId: 'var-judia-contender', label: 'Sobre 2026',
      quantity: 120, unit: 'seeds', provider: 'Cooperativa local', expiresOn: `${year + 1}-12-31`,
      notes: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    },
  ];

  state.nurseryBatches = [
    {
      id: 'nursery-lechuga-anterior', cropId: 'lechuga', varietyId: 'var-lechuga-batavia', season: previous,
      sowDate: `${previous}-09-15`, trays: 1, trayCells: 104, sownSeeds: 104, germinated: 96,
      transplanted: 90, transplantDate: `${previous}-10-15`, notes: 'Semillero de otoño para la temporada anterior.',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    },
    {
      id: 'nursery-tomate-actual', cropId: 'tomate', varietyId: 'var-tomate-cherry', season: year,
      sowDate: `${year}-02-20`, trays: 2, trayCells: 40, sownSeeds: 80, germinated: 0,
      transplanted: 0, transplantDate: '', notes: 'Semillero de tomate Cherry para la temporada actual.',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    },
  ];
}

export function createInitialState({ demo = true } = {}) {
  const now = new Date();
  const year = now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear();
  const state = {
    version: 1,
    catalogVersion: CATALOG_VERSION,
    settings: {
      farmName: demo ? 'Huerto de ejemplo' : 'Mi huerto',
      rotationYears: 3,
      laborRate: DEFAULT_LABOR_RATE,
      season: year,
      mapPlan: {
        photo: '', name: '', widthM: 0, northAngle: 0, opacity: 0.45, show: true,
        bgScale: 1, bgX: 0, bgY: 0, bgRotate: 0,
      },
      hydrawise: normalizeHydrawiseConfig(null),
    },
    climate: normalizeClimate(),
    parcels: [],
    structures: [],
    beds: [],
    fruitTrees: [],
    fruitHarvests: [],
    crops: clone(BUILTIN_CROPS),
    varieties: clone(BUILTIN_VARIETIES),
    plantings: [],
    itineraries: [],
    harvests: [],
    labor: [],
    costs: [],
    notes: [],
    manualTasks: [],
    taskProgress: {},
    seedStock: [],
    supplies: [],
    irrigations: [],
    scouting: [],
    purchases: [],
    nurseryBatches: [],
    bedCovers: [],
    associations: clone(BUILTIN_ASSOCIATIONS),
    sales: [],
    saleMappings: {},
    syncMeta: {},
    syncTombstones: {},
  };
  if (demo) seedDemo(state);
  for (const harvest of state.harvests) {
    if (!harvest.bedId) {
      const planting = state.plantings.find((item) => item.id === harvest.plantingId);
      if (planting?.bedId) harvest.bedId = planting.bedId;
    }
  }
  const successionGroups = new Map();
  for (const planting of state.plantings) {
    if (!planting.successionId) continue;
    if (!successionGroups.has(planting.successionId)) successionGroups.set(planting.successionId, []);
    successionGroups.get(planting.successionId).push(planting);
  }
  for (const group of successionGroups.values()) {
    if (group.length <= 1) {
      for (const planting of group) {
        planting.successionId = null;
        planting.successionIndex = null;
      }
    } else {
      group.sort((a, b) => (Number(a.successionIndex) || 0) - (Number(b.successionIndex) || 0));
      group.forEach((planting, index) => { planting.successionIndex = index; });
    }
  }
  return state;
}

function normalizeEntryBase(entry, state, idPrefix) {
  const raw = entry && typeof entry === 'object' ? entry : {};
  const planting = raw.plantingId
    ? state.plantings.find((item) => item.id === String(raw.plantingId))
    : null;
  const crop = (planting && state.crops.find((item) => item.id === planting.cropId))
    || (raw.cropId && state.crops.find((item) => item.id === String(raw.cropId)))
    || null;
  const now = new Date().toISOString();
  return {
    id: String(raw.id || uid(idPrefix)),
    date: raw.date || todayISO(),
    season: Number(raw.season) || state.settings.season,
    plantingId: planting ? planting.id : null,
    plantingLabel: planting ? plantingLabel(state, planting) : String(raw.plantingLabel || ''),
    cropId: planting ? planting.cropId : (raw.cropId ? String(raw.cropId) : null),
    cropName: crop?.name ? crop.name : String(raw.cropName || ''),
    notes: String(raw.notes || ''),
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || raw.createdAt || now,
  };
}

function normalizeLaborEntry(entry, state) {
  const raw = entry && typeof entry === 'object' ? entry : {};
  const rawRate = raw.hourlyRate === null || raw.hourlyRate === undefined || raw.hourlyRate === ''
    ? NaN
    : Number(raw.hourlyRate);
  return {
    ...normalizeEntryBase(raw, state, 'labor'),
    description: String(raw.description || 'Labor').trim() || 'Labor',
    minutes: Math.max(0, Math.round(Number(raw.minutes) || 0)),
    hourlyRate: Number.isFinite(rawRate) ? Math.max(0, rawRate) : state.settings.laborRate,
  };
}

function normalizeCostEntry(entry, state) {
  const raw = entry && typeof entry === 'object' ? entry : {};
  return {
    ...normalizeEntryBase(raw, state, 'cost'),
    description: String(raw.description || 'Coste').trim() || 'Coste',
    category: COST_CATEGORIES.some((category) => category.id === raw.category) ? raw.category : 'other',
    amount: Math.max(0, Number(raw.amount) || 0),
  };
}

function normalizeSeedStockEntry(entry, state) {
  const raw = entry && typeof entry === 'object' ? entry : {};
  const crop = state.crops.find((item) => item.id === raw.cropId);
  const variety = raw.varietyId
    ? state.varieties.find((item) => item.id === raw.varietyId && item.cropId === raw.cropId)
    : null;
  const unit = SEED_STOCK_UNITS.some((item) => item.id === raw.unit) ? raw.unit : 'g';
  const now = new Date().toISOString();
  return {
    id: String(raw.id || uid('seed')),
    cropId: crop?.id || String(raw.cropId || ''),
    varietyId: variety?.id || null,
    label: String(raw.label || '').trim(),
    quantity: Math.max(0, Number(raw.quantity) || 0),
    unit,
    provider: String(raw.provider || '').trim(),
    expiresOn: String(raw.expiresOn || ''),
    notes: String(raw.notes || ''),
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || raw.createdAt || now,
  };
}

function normalizeNurseryBatch(entry, state) {
  const raw = entry && typeof entry === 'object' ? entry : {};
  const crop = state.crops.find((item) => item.id === raw.cropId);
  const variety = raw.varietyId
    ? state.varieties.find((item) => item.id === raw.varietyId && item.cropId === raw.cropId)
    : null;
  const now = new Date().toISOString();
  return {
    id: String(raw.id || uid('nursery')),
    cropId: crop?.id || String(raw.cropId || ''),
    varietyId: variety?.id || null,
    season: Number(raw.season) || Number(raw.sowDate?.slice(0, 4)) || Number(state.settings.season) || new Date().getFullYear(),
    sowDate: raw.sowDate || todayISO(),
    trays: Math.max(0, Math.round(Number(raw.trays) || 0)),
    trayCells: Math.max(0, Math.round(Number(raw.trayCells) || 0)),
    sownSeeds: Math.max(0, Math.round(Number(raw.sownSeeds) || 0)),
    germinated: Math.max(0, Math.round(Number(raw.germinated) || 0)),
    transplanted: Math.max(0, Math.round(Number(raw.transplanted) || 0)),
    transplantDate: String(raw.transplantDate || ''),
    notes: String(raw.notes || ''),
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || raw.createdAt || now,
  };
}

function normalizeManualTask(entry) {
  const raw = entry && typeof entry === 'object' ? entry : {};
  const now = new Date().toISOString();
  const recurrence = TASK_RECURRENCES.some((item) => item.id === raw.recurrence) ? raw.recurrence : 'none';
  return {
    id: String(raw.id || uid('task')),
    title: String(raw.title || 'Tarea').trim() || 'Tarea',
    dueDate: raw.dueDate || todayISO(),
    notes: String(raw.notes || ''),
    done: Boolean(raw.done),
    doneAt: raw.doneAt || (raw.done ? now : null),
    recurrence,
    repeatUntil: recurrence !== 'none' && /^\d{4}-\d{2}-\d{2}$/.test(String(raw.repeatUntil || ''))
      ? String(raw.repeatUntil)
      : null,
    seriesId: raw.seriesId ? String(raw.seriesId) : null,
    previousId: raw.previousId ? String(raw.previousId) : null,
    nextTaskId: raw.nextTaskId ? String(raw.nextTaskId) : null,
    fruitId: raw.fruitId ? String(raw.fruitId) : null,
    createdAt: raw.createdAt || now,
  };
}

function normalizeHydraulicDesign(value) {
  if (!value || typeof value !== 'object' || value.type !== 'drip' || !Array.isArray(value.lines)) return null;
  const usedIds = new Set();
  const lines = value.lines.slice(0, 100).map((line) => {
    const spacingCm = Number(line?.spacingCm);
    if (!Number.isFinite(spacingCm) || spacingCm <= 0 || spacingCm > 2000) return null;
    const flowRaw = line?.flowLh;
    const flowNumber = flowRaw === null || flowRaw === undefined || flowRaw === '' ? NaN : Number(flowRaw);
    const flowLh = Number.isFinite(flowNumber) && flowNumber > 0 && flowNumber <= 1000
      ? Math.round(flowNumber * 1000) / 1000
      : null;
    const requestedId = typeof line?.id === 'string' ? line.id : '';
    const id = requestedId && !usedIds.has(requestedId) ? requestedId : uid('dripline');
    usedIds.add(id);
    return { id, spacingCm: Math.round(spacingCm * 100) / 100, flowLh };
  }).filter(Boolean);
  if (!lines.length) return null;
  return {
    type: 'drip',
    lines,
    efficiency: normalizeDripEfficiency(value.efficiency),
    localFactor: normalizeIrrigationFactor(value.localFactor),
    rainFactor: normalizeEffectiveRainFactor(value.rainFactor),
    soilTexture: normalizeSoilTexture(value.soilTexture),
    depletionPct: normalizeDepletionPct(value.depletionPct),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : '',
  };
}

function normalizeFruitTree(input) {
  if (!input || typeof input !== 'object') return null;
  const parcelId = String(input.parcelId || '').trim();
  const speciesIdRaw = String(input.speciesId || '').trim();
  const builtin = FRUIT_SPECIES.find((item) => item.id === speciesIdRaw) || null;
  const customSpecies = String(input.species || '').trim().slice(0, 60);
  if (!parcelId || (!builtin && !customSpecies)) return null;
  const measure = (value) => {
    if (value === '' || value === null || value === undefined) return null;
    const number = Number(value);
    return Number.isFinite(number) && number > 0 && number <= 100
      ? Math.round(number * 100) / 100
      : null;
  };
  const countRaw = Math.round(Number(input.count));
  const count = Number.isFinite(countRaw) ? Math.max(1, Math.min(9999, countRaw)) : 1;
  const yearRaw = Number(input.plantedYear);
  const currentYear = new Date().getFullYear();
  const plantedYear = Number.isFinite(yearRaw) && yearRaw >= 1900 && yearRaw <= currentYear + 2
    ? Math.round(yearRaw)
    : null;
  const createdAt = typeof input.createdAt === 'string' && input.createdAt
    ? input.createdAt
    : new Date().toISOString();
  return {
    id: String(input.id || uid('fruit')),
    parcelId,
    speciesId: builtin ? builtin.id : 'custom',
    species: builtin ? String(input.species || builtin.name).trim().slice(0, 60) : customSpecies,
    variety: String(input.variety || '').trim().slice(0, 80),
    count,
    spacingM: measure(input.spacingM),
    rowSpacingM: measure(input.rowSpacingM),
    plantedYear,
    name: String(input.name || '').trim().slice(0, 80),
    notes: String(input.notes || '').slice(0, 2000),
    createdAt,
    updatedAt: typeof input.updatedAt === 'string' && input.updatedAt ? input.updatedAt : createdAt,
  };
}

function normalizeFruitHarvest(input) {
  if (!input || typeof input !== 'object') return null;
  const fruitId = String(input.fruitId || '').trim();
  const date = String(input.date || '').trim();
  if (!fruitId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const kg = Math.round((Number(input.kg) || 0) * 100) / 100;
  if (!Number.isFinite(kg) || kg <= 0 || kg > 1000000) return null;
  const createdAt = typeof input.createdAt === 'string' && input.createdAt
    ? input.createdAt
    : new Date().toISOString();
  return {
    id: String(input.id || uid('fruitHarvest')),
    fruitId,
    date,
    kg,
    quality: HARVEST_QUALITIES.includes(input.quality) ? input.quality : '',
    notes: String(input.notes || '').slice(0, 1000),
    createdAt,
    updatedAt: typeof input.updatedAt === 'string' && input.updatedAt ? input.updatedAt : createdAt,
  };
}

export function normalizeState(input) {
  const base = createInitialState({ demo: false });
  if (!input || typeof input !== 'object') return base;
  const itineraries = Array.isArray(input.itineraries)
    ? input.itineraries.map((itinerary) => ({
      id: String(itinerary.id || uid('itinerary')),
      name: String(itinerary.name || 'Itinerario').trim() || 'Itinerario',
      description: String(itinerary.description || ''),
      tasks: Array.isArray(itinerary.tasks)
        ? itinerary.tasks.map((task) => ({
          id: String(task.id || uid('itinerary-task')),
          title: String(task.title || 'Tarea').trim() || 'Tarea',
          anchor: ITINERARY_ANCHORS.some((item) => item.id === task.anchor) ? task.anchor : 'planting',
          offsetDays: Math.max(-365, Math.min(365, Math.round(Number(task.offsetDays) || 0))),
          notes: String(task.notes || ''),
        }))
        : [],
    }))
    : [];
  const itineraryIds = new Set(itineraries.map((itinerary) => itinerary.id));
  const plantingIds = new Set((Array.isArray(input.plantings) ? input.plantings : []).map((planting) => String(planting.id)));
  const catalogVersion = input.catalogVersion == null ? 0 : Number(input.catalogVersion) || 0;
  const crops = Array.isArray(input.crops) ? input.crops.map(withSeedProfile) : base.crops;
  const builtinCrops = new Map(BUILTIN_CROPS.map((crop) => [crop.id, crop]));
  for (const crop of crops) {
    const builtin = builtinCrops.get(crop.id);
    if (builtin) {
      crop.iconFile = builtin.iconFile;
      if (LEGACY_CROP_EMOJIS.has(crop.icon)) crop.icon = builtin.icon;
    } else {
      crop.iconFile = crop.iconFile || '';
      if (LEGACY_CROP_EMOJIS.has(crop.icon)) crop.icon = '🌱';
    }
  }
  const catalogAdditions = new Set();
  if (catalogVersion < 2) {
    for (const id of CATALOG_V2_CROP_IDS) catalogAdditions.add(id);
  }
  if (catalogVersion < 3) {
    for (const id of CATALOG_V3_CROP_IDS) catalogAdditions.add(id);
  }
  if (catalogVersion < 4) {
    for (const id of CATALOG_V4_CROP_IDS) catalogAdditions.add(id);
  }
  if (catalogVersion < 6) {
    for (const id of CATALOG_V6_CROP_IDS) catalogAdditions.add(id);
  }
  if (catalogVersion < 9) {
    for (const id of CATALOG_V9_CROP_IDS) catalogAdditions.add(id);
  }
  if (
    Array.isArray(input.crops)
    && input.crops.length > 0
    && input.version === 1
    && catalogVersion < CATALOG_VERSION
  ) {
    const cropIds = new Set(crops.map((crop) => crop.id));
    for (const crop of BUILTIN_CROPS) {
      if (catalogAdditions.has(crop.id) && !cropIds.has(crop.id)) {
        crops.push(clone(crop));
        cropIds.add(crop.id);
      }
    }
  }
  const builtinVarieties = new Map(BUILTIN_VARIETIES.map((variety) => [variety.id, variety]));
  const varieties = (Array.isArray(input.varieties) ? input.varieties : base.varieties)
    .map((variety) => {
      const builtin = builtinVarieties.get(variety.id);
      return builtin?.iconFile ? { ...variety, iconFile: builtin.iconFile } : variety;
    });
  if (catalogVersion < 5) {
    for (const variety of BUILTIN_VARIETIES) {
      if (
        CATALOG_V5_VARIETY_IDS.has(variety.id)
        && crops.some((crop) => crop.id === variety.cropId)
        && !varieties.some((item) => item.id === variety.id)
      ) {
        varieties.push(clone(variety));
      }
    }
  }
  const state = {
    version: 1,
    catalogVersion: Math.max(catalogVersion, CATALOG_VERSION),
    settings: {
      ...base.settings,
      ...(input.settings && typeof input.settings === 'object' ? input.settings : {}),
      hydrawise: normalizeHydrawiseConfig(input.settings?.hydrawise, {
        beds: Array.isArray(input.beds) ? input.beds : [],
      }),
    },
    climate: normalizeClimate(input.climate),
    parcels: Array.isArray(input.parcels)
      ? input.parcels.map((parcel, index) => {
        const fallback = defaultParcelMapPosition(index);
        const mapX = parcel?.mapX === null || parcel?.mapX === undefined || parcel?.mapX === ''
          ? NaN
          : Number(parcel.mapX);
        const mapY = parcel?.mapY === null || parcel?.mapY === undefined || parcel?.mapY === ''
          ? NaN
          : Number(parcel.mapY);
        return {
          ...(parcel && typeof parcel === 'object' ? parcel : {}),
          mapX: Number.isFinite(mapX)
            ? Math.max(0, Math.min(MAP_BOARD_WIDTH - MAP_CARD_WIDTH, Math.round(mapX)))
            : fallback.x,
          mapY: Number.isFinite(mapY) ? Math.max(0, Math.round(mapY)) : fallback.y,
          mapPolygon: Array.isArray(parcel?.mapPolygon)
            ? parcel.mapPolygon
              .filter((point) => point && Number.isFinite(Number(point.x)) && Number.isFinite(Number(point.y)))
              .map((point) => ({
                x: Math.max(0, Math.min(MAP_BOARD_WIDTH, Math.round(Number(point.x)))),
                y: Math.max(0, Math.round(Number(point.y))),
              }))
              .slice(0, 200)
            : [],
        };
      })
      : [],
    beds: Array.isArray(input.beds)
      ? input.beds.map((bed) => ({
        ...(bed && typeof bed === 'object' ? bed : {}),
        sunExposure: SUN_EXPOSURES.some((item) => item.id === bed?.sunExposure)
          ? bed.sunExposure
          : 'full',
        mapOrientation: bed?.mapOrientation === 'vertical' ? 'vertical' : 'horizontal',
        mapMixed: Boolean(bed?.mapMixed),
        mapLines: Number.isFinite(Number(bed?.mapLines)) && Number(bed.mapLines) > 0
          ? Math.min(200, Math.round(Number(bed.mapLines)))
          : null,
        hydraulic: normalizeHydraulicDesign(bed?.hydraulic),
        locationType: ['open', 'tunnel', 'greenhouse'].includes(bed?.locationType) ? bed.locationType : 'open',
        structureName: ['tunnel', 'greenhouse'].includes(bed?.locationType) ? String(bed?.structureName || '').trim().slice(0, 60) : '',
        structureId: bed?.structureId ? String(bed.structureId) : null,
      }))
      : [],
    fruitTrees: [],
    fruitHarvests: [],
    crops,
    varieties,
    itineraries,
    plantings: Array.isArray(input.plantings)
      ? input.plantings.map((planting) => ({
        ...planting,
        startType: START_TYPES.includes(planting.startType)
          ? planting.startType
          : (Number(planting.daysNursery) > 0 ? 'self' : 'direct'),
        lineStart: Number.isFinite(Number(planting.lineStart)) && Number(planting.lineStart) > 0
          ? Math.min(200, Math.round(Number(planting.lineStart)))
          : 1,
        lineNumbers: (() => {
          const explicit = Array.isArray(planting.lineNumbers)
            ? [...new Set(planting.lineNumbers.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 200))].sort((a, b) => a - b)
            : [];
          if (explicit.length) return explicit;
          const start = Math.max(1, Math.round(Number(planting.lineStart) || 1));
          const count = Math.max(1, Math.round(Number(planting.rows) || 1));
          return Array.from({ length: count }, (_, index) => start + index).filter((n) => n <= 200);
        })(),
        planOrder: Number.isFinite(Number(planting.planOrder)) && planting.planOrder !== null
          ? Math.round(Number(planting.planOrder))
          : null,
        successionId: planting.successionId ? String(planting.successionId) : null,
        successionIndex: Number.isFinite(Number(planting.successionIndex)) && planting.successionIndex !== null
          ? Math.max(0, Math.round(Number(planting.successionIndex)))
          : null,
        itineraryIds: Array.isArray(planting.itineraryIds)
          ? [...new Set(planting.itineraryIds)].filter((id) => itineraryIds.has(id))
          : [],
      }))
      : [],
    harvests: Array.isArray(input.harvests) ? input.harvests : [],
    labor: Array.isArray(input.labor) ? input.labor : [],
    costs: Array.isArray(input.costs) ? input.costs : [],
    notes: Array.isArray(input.notes)
      ? input.notes.map((note) => ({
        id: String(note.id || uid('note')),
        date: note.date || todayISO(),
        title: String(note.title || 'Nota').trim() || 'Nota',
        text: String(note.text || ''),
        plantingId: note.plantingId && plantingIds.has(String(note.plantingId)) ? String(note.plantingId) : null,
        plantingLabel: String(note.plantingLabel || ''),
        fruitId: note.fruitId ? String(note.fruitId) : null,
        bedId: note.bedId ? String(note.bedId) : null,
        taskId: note.taskId ? String(note.taskId) : null,
        taskLabel: String(note.taskLabel || ''),
        photo: typeof note.photo === 'string' && note.photo.toLowerCase().startsWith('data:image/') ? note.photo : '',
        photoId: note.photoId ? String(note.photoId) : '',
        createdAt: note.createdAt || new Date().toISOString(),
        updatedAt: note.updatedAt || note.createdAt || new Date().toISOString(),
      }))
      : [],
    manualTasks: Array.isArray(input.manualTasks) ? input.manualTasks.map(normalizeManualTask) : [],
    taskProgress: input.taskProgress && typeof input.taskProgress === 'object' ? input.taskProgress : {},
    workers: Array.isArray(input.workers)
      ? input.workers.map((worker, index) => ({
        id: String(worker?.id || uid('worker')),
        name: String(worker?.name || `Persona ${index + 1}`).trim() || `Persona ${index + 1}`,
        color: /^#[0-9a-f]{6}$/i.test(String(worker?.color || '')) ? worker.color : ['#4f8a5b', '#c46a3a', '#3f6d8f', '#8f6a1e'][index % 4],
        weeklyHours: Number.isFinite(Number(worker?.weeklyHours))
          ? Math.max(0, Math.min(168, Number(worker.weeklyHours)))
          : 40,
      }))
      : [],
    taskWorkload: input.taskWorkload && typeof input.taskWorkload === 'object' && !Array.isArray(input.taskWorkload)
      ? Object.fromEntries(Object.entries(input.taskWorkload).map(([taskId, value]) => [taskId, {
        minutes: Math.max(0, Math.min(1440, Math.round(Number(value?.minutes) || 0))),
        personId: value?.personId ? String(value.personId) : '',
      }]).filter(([, value]) => value.minutes > 0 || value.personId))
      : {},
    taskDefaults: Object.fromEntries(Object.entries(DEFAULT_TASK_MINUTES).map(([kind, fallback]) => {
      const raw = input.taskDefaults?.[kind];
      const minutes = Number(raw);
      return [kind, raw !== undefined && raw !== null && raw !== '' && Number.isFinite(minutes)
        ? Math.max(0, Math.min(1440, Math.round(minutes)))
        : fallback];
    })),
    seedStock: [],
    supplies: [],
    irrigations: [],
    scouting: [],
    purchases: [],
    nurseryBatches: [],
    sales: [],
    saleMappings: {},
    syncMeta: input.syncMeta && typeof input.syncMeta === 'object' ? input.syncMeta : {},
    syncTombstones: input.syncTombstones && typeof input.syncTombstones === 'object' ? input.syncTombstones : {},
  };
  const fruitParcelIds = new Set(state.parcels.map((parcel) => parcel.id));
  state.fruitTrees = (Array.isArray(input.fruitTrees) ? input.fruitTrees : [])
    .map(normalizeFruitTree)
    .filter((item) => item && fruitParcelIds.has(item.parcelId));
  const fruitIds = new Set(state.fruitTrees.map((item) => item.id));
  for (const task of state.manualTasks) {
    if (task.fruitId && !fruitIds.has(task.fruitId)) task.fruitId = null;
  }
  for (const note of state.notes || []) {
    if (note.fruitId && !fruitIds.has(note.fruitId)) note.fruitId = null;
  }
  state.fruitHarvests = (Array.isArray(input.fruitHarvests) ? input.fruitHarvests : [])
    .map(normalizeFruitHarvest)
    .filter((item) => item && fruitIds.has(item.fruitId));
  const rawMapPlan = input.settings?.mapPlan && typeof input.settings.mapPlan === 'object' ? input.settings.mapPlan : {};
  const baseMapPlan = base.settings.mapPlan || {};
  const mapPlan = { ...baseMapPlan, ...rawMapPlan };
  mapPlan.photo = typeof mapPlan.photo === 'string' && /^data:image\//i.test(mapPlan.photo) ? mapPlan.photo : '';
  mapPlan.name = String(mapPlan.name || '');
  mapPlan.widthM = Number.isFinite(Number(mapPlan.widthM)) && Number(mapPlan.widthM) > 0
    ? Math.min(100000, Number(mapPlan.widthM))
    : 0;
  mapPlan.northAngle = Number.isFinite(Number(mapPlan.northAngle)) ? ((Number(mapPlan.northAngle) % 360) + 360) % 360 : 0;
  mapPlan.opacity = Number.isFinite(Number(mapPlan.opacity)) ? Math.min(1, Math.max(0.05, Number(mapPlan.opacity))) : 0.45;
  mapPlan.show = mapPlan.show !== false;
  mapPlan.bgScale = Number.isFinite(Number(mapPlan.bgScale)) ? Math.min(4, Math.max(0.25, Number(mapPlan.bgScale))) : 1;
  mapPlan.bgX = Number.isFinite(Number(mapPlan.bgX)) ? Math.min(6000, Math.max(-6000, Number(mapPlan.bgX))) : 0;
  mapPlan.bgY = Number.isFinite(Number(mapPlan.bgY)) ? Math.min(6000, Math.max(-6000, Number(mapPlan.bgY))) : 0;
  mapPlan.bgRotate = Number.isFinite(Number(mapPlan.bgRotate)) ? ((((Number(mapPlan.bgRotate) + 180) % 360) + 360) % 360) - 180 : 0;
  state.settings.mapPlan = mapPlan;
  state.seedStock = Array.isArray(input.seedStock)
    ? input.seedStock.map((entry) => normalizeSeedStockEntry(entry, state))
    : [];
  state.nurseryBatches = Array.isArray(input.nurseryBatches)
    ? input.nurseryBatches.map((entry) => normalizeNurseryBatch(entry, state))
    : [];
  state.supplies = (Array.isArray(input.supplies) ? input.supplies : [])
    .filter((entry) => entry && String(entry.name || '').trim())
    .map((entry) => ({
      id: String(entry.id || uid('supply')),
      name: String(entry.name || '').trim().slice(0, 80),
      category: SUPPLY_CATEGORIES.includes(entry.category) ? entry.category : 'otherMaterial',
      quantity: Math.max(0, Number(entry.quantity) || 0),
      unit: SUPPLY_UNITS.includes(entry.unit) ? entry.unit : 'kg',
      minStock: Math.max(0, Number(entry.minStock) || 0),
      unitCost: Math.max(0, Number(entry.unitCost) || 0),
      provider: String(entry.provider || '').trim().slice(0, 80),
      expiryDate: /^\d{4}-\d{2}-\d{2}$/.test(String(entry.expiryDate || '')) ? String(entry.expiryDate) : '',
      notes: String(entry.notes || '').slice(0, 500),
      updatedAt: entry.updatedAt || new Date().toISOString(),
    }));
  state.irrigations = (Array.isArray(input.irrigations) ? input.irrigations : [])
    .filter((entry) => entry && /^\d{4}-\d{2}-\d{2}$/.test(String(entry.date || '')))
    .map((entry) => {
      const fruitId = entry.fruitId && fruitIds.has(String(entry.fruitId)) ? String(entry.fruitId) : null;
      const fruit = fruitId ? state.fruitTrees.find((item) => item.id === fruitId) : null;
      return {
        id: String(entry.id || uid('irrigation')),
        date: String(entry.date),
        season: Number(entry.season) || Number(String(entry.date).slice(0, 4)) || Number(state.settings.season),
        parcelId: fruit ? fruit.parcelId : String(entry.parcelId || ''),
        bedId: fruit ? null : (entry.bedId ? String(entry.bedId) : null),
        fruitId,
        method: IRRIGATION_METHODS.includes(entry.method) ? entry.method : 'otherMethod',
        minutes: Math.max(0, Number(entry.minutes) || 0),
        liters: Math.max(0, Number(entry.liters) || 0),
        notes: String(entry.notes || '').slice(0, 500),
        source: entry.source === 'hydrawise' ? 'hydrawise' : 'manual',
        externalId: entry.externalId ? String(entry.externalId) : '',
        zoneId: entry.zoneId !== null && entry.zoneId !== undefined ? String(entry.zoneId) : '',
        estimated: Boolean(entry.estimated),
        createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : '',
        updatedAt: entry.updatedAt || new Date().toISOString(),
      };
    });
  state.scouting = (Array.isArray(input.scouting) ? input.scouting : [])
    .filter((entry) => entry && /^\d{4}-\d{2}-\d{2}$/.test(String(entry.date || '')))
    .map((entry) => {
      const rawName = String(entry.name || '').trim().slice(0, 100);
      const unidentified = Boolean(entry.unidentified) || !rawName;
      const fruitId = entry.fruitId && fruitIds.has(String(entry.fruitId)) ? String(entry.fruitId) : null;
      const fruit = fruitId ? state.fruitTrees.find((item) => item.id === fruitId) : null;
      return {
        id: String(entry.id || uid('scouting')),
        date: String(entry.date),
        season: Number(entry.season) || Number(String(entry.date).slice(0, 4)) || Number(state.settings.season),
        parcelId: fruit ? fruit.parcelId : String(entry.parcelId || ''),
        bedId: fruit ? null : (entry.bedId ? String(entry.bedId) : null),
        plantingId: fruit ? null : (entry.plantingId ? String(entry.plantingId) : null),
        cropId: fruit ? null : (entry.cropId ? String(entry.cropId) : null),
        varietyId: fruit ? null : (entry.varietyId ? String(entry.varietyId) : null),
        fruitId,
        type: SCOUTING_TYPES.includes(entry.type) ? entry.type : 'otherObservation',
        name: unidentified ? '' : rawName,
        unidentified,
        severity: SCOUTING_SEVERITIES.includes(entry.severity) ? entry.severity : 'low',
        status: SCOUTING_STATUSES.includes(entry.status) ? entry.status : 'open',
        symptoms: Array.isArray(entry.symptoms)
          ? [...new Set(entry.symptoms.filter((key) => SCOUTING_SYMPTOMS.includes(key)))]
          : [],
        parts: Array.isArray(entry.parts)
          ? [...new Set(entry.parts.filter((key) => SCOUTING_PLANT_PARTS.includes(key)))]
          : [],
        nextReview: /^\d{4}-\d{2}-\d{2}$/.test(String(entry.nextReview || '')) ? String(entry.nextReview) : '',
        photos: Array.isArray(entry.photos)
          ? entry.photos.filter((photo) => typeof photo === 'string' && /^data:image\//i.test(photo)).slice(0, 3)
          : [],
        photoIds: Array.isArray(entry.photoIds)
          ? entry.photoIds.map(String).filter(Boolean).slice(0, 3)
          : [],
        notes: String(entry.notes || '').slice(0, 1000),
        updatedAt: entry.updatedAt || new Date().toISOString(),
      };
    });
  state.purchases = (Array.isArray(input.purchases) ? input.purchases : [])
    .filter((entry) => entry && String(entry.name || '').trim())
    .map((entry) => ({
      id: String(entry.id || uid('purchase')),
      name: String(entry.name || '').trim().slice(0, 100),
      category: PURCHASE_CATEGORIES.includes(entry.category) ? entry.category : 'otherPurchase',
      quantity: Math.max(0, Number(entry.quantity) || 0),
      unit: String(entry.unit || 'units').slice(0, 20),
      supplier: String(entry.supplier || '').trim().slice(0, 80),
      estimatedPrice: Math.max(0, Number(entry.estimatedPrice) || 0),
      priority: PURCHASE_PRIORITIES.includes(entry.priority) ? entry.priority : 'normal',
      status: PURCHASE_STATUSES.includes(entry.status) ? entry.status : 'pending',
      neededBy: /^\d{4}-\d{2}-\d{2}$/.test(String(entry.neededBy || '')) ? String(entry.neededBy) : '',
      notes: String(entry.notes || '').slice(0, 500),
      updatedAt: entry.updatedAt || new Date().toISOString(),
    }));
  const cropIds = new Set(state.crops.map((crop) => crop.id));
  state.sales = Array.isArray(input.sales) ? input.sales.map(normalizeSale).filter(Boolean) : [];
  for (const sale of state.sales) {
    if (sale.cropId && !cropIds.has(sale.cropId)) {
      sale.cropId = null;
      sale.varietyId = null;
    }
    if (sale.varietyId && !state.varieties.some((variety) => variety.id === sale.varietyId && variety.cropId === sale.cropId)) {
      sale.varietyId = null;
    }
  }
  // Una misma línea de Huerto Mercadillo puede llegar repetida desde dos
  // dispositivos. El id interno de cada copia es distinto, pero sourceId
  // identifica la línea original. Conservamos un único registro determinista
  // y dejamos lápida para que la limpieza también viaje en la nube.
  const now = new Date().toISOString();
  const uniqueSales = [];
  const salesBySourceId = new Map();
  for (const sale of state.sales) {
    const sourceId = String(sale.sourceId || '').trim();
    if (!sourceId) {
      uniqueSales.push(sale);
      continue;
    }
    const previous = salesBySourceId.get(sourceId);
    if (!previous) {
      salesBySourceId.set(sourceId, sale);
      uniqueSales.push(sale);
      continue;
    }
    const keeper = String(sale.id) < String(previous.id) ? sale : previous;
    const duplicate = keeper === sale ? previous : sale;
    let keeperChanged = false;
    if (!keeper.cropId && duplicate.cropId) {
      keeper.cropId = duplicate.cropId;
      keeper.varietyId = duplicate.varietyId || null;
      keeperChanged = true;
    }
    if (duplicate.sourceChannel === 'bridge' && keeper.sourceChannel !== 'bridge') {
      keeper.sourceChannel = 'bridge';
      keeperChanged = true;
    }
    if (String(duplicate.importedAt || '') > String(keeper.importedAt || '')) {
      keeper.importedAt = duplicate.importedAt;
      keeperChanged = true;
    }
    salesBySourceId.set(sourceId, keeper);
    const slot = uniqueSales.indexOf(previous);
    if (keeper === sale) uniqueSales[slot] = sale;
    if (duplicate.id && duplicate.id !== keeper.id) {
      state.syncTombstones.sales = state.syncTombstones.sales && typeof state.syncTombstones.sales === 'object'
        ? state.syncTombstones.sales
        : {};
      const existingTombstone = state.syncTombstones.sales[duplicate.id];
      if (!existingTombstone || !(Date.parse(existingTombstone) > Date.parse(now))) {
        state.syncTombstones.sales[duplicate.id] = now;
      }
      if (state.syncMeta.sales && typeof state.syncMeta.sales === 'object') delete state.syncMeta.sales[duplicate.id];
    }
    if (keeperChanged && keeper.id) {
      state.syncMeta.sales = state.syncMeta.sales && typeof state.syncMeta.sales === 'object'
        ? state.syncMeta.sales
        : {};
      state.syncMeta.sales[keeper.id] = now;
    }
  }
  state.sales = uniqueSales;
  state.saleMappings = normalizeSaleMappings(input.saleMappings, state);
  const associationPairs = new Set();
  state.associations = Array.isArray(input.associations)
    ? input.associations.map((entry) => {
      const cropA = entry?.cropA && cropIds.has(String(entry.cropA)) ? String(entry.cropA) : '';
      const cropB = entry?.cropB && cropIds.has(String(entry.cropB)) ? String(entry.cropB) : '';
      if (!cropA || !cropB || cropA === cropB) return null;
      const pair = [cropA, cropB].sort().join('|');
      if (associationPairs.has(pair)) return null;
      associationPairs.add(pair);
      return {
        id: String(entry.id || uid('association')),
        cropA,
        cropB,
        type: ASSOCIATION_TYPES.some((type) => type.id === entry.type) ? entry.type : 'good',
        notes: String(entry.notes || ''),
      };
    }).filter(Boolean)
    : clone(BUILTIN_ASSOCIATIONS);
  if (catalogVersion < 8 && Array.isArray(input.associations)) {
    const kept = [];
    const keptPairs = new Set();
    for (const builtin of BUILTIN_ASSOCIATIONS) {
      const pair = [builtin.cropA, builtin.cropB].sort().join('|');
      const existing = state.associations.find((entry) => (
        [entry.cropA, entry.cropB].sort().join('|') === pair
      ));
      if (!existing && (!cropIds.has(builtin.cropA) || !cropIds.has(builtin.cropB))) continue;
      const entry = existing || { ...builtin };
      if (!entry.notes) entry.notes = builtin.notes;
      kept.push(entry);
      keptPairs.add(pair);
    }
    for (const entry of state.associations) {
      if (String(entry.id || '').startsWith('assoc-')) continue;
      const pair = [entry.cropA, entry.cropB].sort().join('|');
      if (keptPairs.has(pair)) continue;
      kept.push(entry);
      keptPairs.add(pair);
    }
    state.associations = kept;
  }
  const bedIds = new Set(state.beds.map((bed) => bed.id));
  state.bedCovers = Array.isArray(input.bedCovers)
    ? input.bedCovers.map((entry) => {
      if (!entry?.bedId || !bedIds.has(String(entry.bedId))) return null;
      const fromDate = String(entry.fromDate || '');
      const toDate = String(entry.toDate || fromDate);
      if (!fromDate || toDate < fromDate) return null;
      const season = Number(entry.season) || Number(fromDate.slice(0, 4)) || state.settings.season;
      return {
        id: String(entry.id || uid('bed-cover')),
        bedId: String(entry.bedId),
        season,
        kind: BED_COVER_KINDS.some((kind) => kind.id === entry.kind) ? entry.kind : 'rest',
        species: String(entry.species || ''),
        fromDate,
        toDate,
        notes: String(entry.notes || ''),
      };
    }).filter(Boolean)
    : [];
  state.settings.season = Number(state.settings.season) || new Date().getFullYear();
  const rotationYears = Number(state.settings.rotationYears);
  state.settings.rotationYears = Number.isFinite(rotationYears) ? Math.max(1, Math.round(rotationYears)) : 3;
  const rawLaborRate = state.settings.laborRate;
  const laborRate = rawLaborRate === null || rawLaborRate === undefined || rawLaborRate === ''
    ? NaN
    : Number(rawLaborRate);
  state.settings.laborRate = Number.isFinite(laborRate) ? Math.max(0, laborRate) : DEFAULT_LABOR_RATE;
  state.settings.accessMode = state.settings.accessMode === 'viewer' ? 'viewer' : 'editor';
  for (const note of state.notes) {
    if (!note.plantingId) continue;
    const planting = state.plantings.find((item) => item.id === note.plantingId);
    if (!planting) {
      note.plantingId = null;
    } else if (!note.plantingLabel) {
      note.plantingLabel = plantingLabel(state, planting);
    }
  }
  state.labor = state.labor.map((entry) => normalizeLaborEntry(entry, state));
  state.costs = state.costs.map((entry) => normalizeCostEntry(entry, state));
  // Las estructuras (túneles e invernaderos) son entidades de pleno derecho.
  // Migramos los campos antiguos de ubicación de cada bancal sin perder datos.
  const parcelIds = new Set(state.parcels.map((parcel) => parcel.id));
  state.structures = (Array.isArray(input.structures) ? input.structures : [])
    .filter((structure) => structure && parcelIds.has(String(structure.parcelId || '')))
    .map((structure) => ({
      id: String(structure.id || uid('structure')),
      parcelId: String(structure.parcelId),
      name: String(structure.name || '').trim().slice(0, 60) || (structure.type === 'greenhouse' ? 'Invernadero' : 'Túnel'),
      type: structure.type === 'greenhouse' ? 'greenhouse' : 'tunnel',
      notes: String(structure.notes || '').slice(0, 500),
    }));
  const structureIds = new Set(state.structures.map((structure) => structure.id));
  for (const bed of state.beds) {
    let structure = structureIds.has(bed.structureId) ? state.structures.find((item) => item.id === bed.structureId) : null;
    if (structure && structure.parcelId !== bed.parcelId) structure = null;
    if (!structure && ['tunnel', 'greenhouse'].includes(bed.locationType)) {
      const name = String(bed.structureName || '').trim().slice(0, 60) || (bed.locationType === 'greenhouse' ? 'Invernadero' : 'Túnel');
      structure = state.structures.find((item) => item.parcelId === bed.parcelId && item.type === bed.locationType && item.name.toLocaleLowerCase() === name.toLocaleLowerCase());
      if (!structure) {
        structure = { id: uid('structure'), parcelId: bed.parcelId, name, type: bed.locationType, notes: '' };
        state.structures.push(structure);
        structureIds.add(structure.id);
      }
    }
    if (structure) {
      bed.structureId = structure.id;
      bed.locationType = structure.type;
      bed.structureName = structure.name;
    } else {
      bed.structureId = null;
      bed.locationType = 'open';
      bed.structureName = '';
    }
  }
  // Repara bancales cuyo número de líneas declarado se quedó por debajo de
  // las líneas realmente ocupadas por sus siembras. Si el bancal tiene una
  // cabecera de una línea pero las fresas ocupan 1-3, debe mostrar las tres.
  for (const bed of state.beds) {
    const declared = Math.round(Number(bed.mapLines) || 0);
    if (declared <= 0) continue;
    let maxUsed = declared;
    for (const planting of state.plantings) {
      if (planting.bedId !== bed.id) continue;
      const explicit = Array.isArray(planting.lineNumbers)
        ? planting.lineNumbers.map(Number).filter((line) => Number.isInteger(line) && line >= 1 && line <= 200)
        : [];
      const lines = explicit.length
        ? explicit
        : Array.from(
          { length: Math.max(1, Math.round(Number(planting.rows) || 1)) },
          (_, index) => Math.max(1, Math.round(Number(planting.lineStart) || 1)) + index,
        );
      maxUsed = Math.max(maxUsed, ...lines);
    }
    if (maxUsed > declared) bed.mapLines = Math.min(200, maxUsed);
  }
  // Migración de la distribución automática antigua (tablero de 900 px, dos
  // columnas). Solo se toca si TODAS las parcelas siguen exactamente en sus
  // posiciones generadas; una distribución personalizada se respeta.
  const legacyParcelSlot = (index) => ({
    x: 60 + (index % 2) * (360 + 40),
    y: 60 + Math.floor(index / 2) * 440,
  });
  const isLegacyAutoLayout = state.parcels.length > 0 && state.parcels.every((parcel, index) => {
    const slot = legacyParcelSlot(index);
    return Number(parcel.mapX) === slot.x && Number(parcel.mapY) === slot.y;
  });
  if (isLegacyAutoLayout) {
    state.parcels.forEach((parcel, index) => {
      const position = defaultParcelMapPosition(index);
      parcel.mapX = position.x;
      parcel.mapY = position.y;
    });
  }
  // Las cosechas nuevas guardan el bancal donde se recogieron. Los registros
  // anteriores a este campo se sellan con el bancal actual de su siembra una
  // sola vez; a partir de ahora mover la siembra no altera ese historial.
  state.harvests = (Array.isArray(state.harvests) ? state.harvests : [])
    .filter((harvest) => harvest && typeof harvest === 'object')
    .map((harvest) => {
      if (typeof harvest.bedId === 'string' && harvest.bedId) return harvest;
      const planting = state.plantings.find((item) => item.id === harvest.plantingId);
      return { ...harvest, bedId: planting?.bedId || '' };
    });
  const successionGroups = new Map();
  for (const planting of state.plantings) {
    if (!planting.successionId) continue;
    if (!successionGroups.has(planting.successionId)) successionGroups.set(planting.successionId, []);
    successionGroups.get(planting.successionId).push(planting);
  }
  for (const group of successionGroups.values()) {
    if (group.length <= 1) {
      for (const planting of group) {
        planting.successionId = null;
        planting.successionIndex = null;
      }
    } else {
      group.sort((a, b) => (Number(a.successionIndex) || 0) - (Number(b.successionIndex) || 0));
      group.forEach((planting, index) => { planting.successionIndex = index; });
    }
  }
  return state;
}
