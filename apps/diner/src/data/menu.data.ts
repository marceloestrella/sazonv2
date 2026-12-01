import type { Dish, ModifierGroup } from '../types'

export const MY_COLOR = '#c0341d'
export const PERSON_COLORS = ['#2d6a8a', '#3f7038', '#6e2a72', '#b07d1f', '#a8521f']

const M: Record<string, ModifierGroup> = {
  tortilla: { id: 'tortilla', label: 'Tortilla', type: 'radio', required: true,
    options: [{ label: 'Maíz', price: 0 }, { label: 'Harina', price: 0 }, { label: 'Sin tortilla', price: 0 }] },
  termino: { id: 'termino', label: 'Término de la carne', type: 'radio', required: true,
    options: [{ label: 'Término medio', price: 0 }, { label: 'Tres cuartos', price: 0 }, { label: 'Bien cocida', price: 0 }] },
  porcion: { id: 'porcion', label: 'Porción', type: 'radio', required: true,
    options: [{ label: 'Individual', price: 0 }, { label: 'Para compartir', price: 95 }] },
  extrasTaco: { id: 'extras', label: 'Agrega extras', type: 'check',
    options: [{ label: 'Queso', price: 15 }, { label: 'Guacamole', price: 22 }, { label: 'Doble carne', price: 35 }, { label: 'Piña', price: 10 }] },
  extrasPlato: { id: 'extras', label: 'Acompañamientos extra', type: 'check',
    options: [{ label: 'Arroz', price: 28 }, { label: 'Frijoles charros', price: 32 }, { label: 'Guacamole', price: 38 }, { label: 'Tortillas extra', price: 18 }] },
  salsa: { id: 'salsa', label: 'Nivel de salsa', type: 'radio',
    options: [{ label: 'Suave', price: 0 }, { label: 'Picosa', price: 0 }, { label: 'Muy picosa', price: 0 }, { label: 'Aparte', price: 0 }] },
  hielo: { id: 'hielo', label: 'Hielo', type: 'radio',
    options: [{ label: 'Normal', price: 0 }, { label: 'Poco hielo', price: 0 }, { label: 'Sin hielo', price: 0 }] },
  tamano: { id: 'tamano', label: 'Tamaño', type: 'radio', required: true,
    options: [{ label: 'Chico', price: 0 }, { label: 'Grande', price: 18 }, { label: 'Jarra (1L)', price: 55 }] },
}

export const DISHES: Dish[] = [
  { id: 'guac', name: 'Guacamole de la casa', desc: 'Aguacate molcajeteado al momento con tomate, cebolla, cilantro y totopos recién fritos.', price: 95, cat: 'entradas', tone: 'verde', tags: ['Vegetariano', 'Popular'], mods: [M.salsa], remove: ['Cebolla', 'Aguacate', 'Queso'] },
  { id: 'nachos', name: 'Nachos con todo', desc: 'Totopos gratinados con frijoles, queso fundido, pico de gallo, crema y jalapeños.', price: 125, cat: 'entradas', tone: 'ambar', tags: ['Para compartir'], mods: [M.extrasTaco, M.salsa], remove: ['Cebolla', 'Cilantro', 'Crema', 'Picante'] },
  { id: 'esquites', name: 'Esquites', desc: 'Granos de elote tierno con mayonesa, queso cotija, chile piquín y limón.', price: 68, cat: 'entradas', tone: 'dorado', tags: ['Vegetariano'], mods: [M.salsa], remove: ['Mayonesa', 'Chile', 'Queso'] },
  { id: 'sopa', name: 'Sopa de tortilla', desc: 'Caldo de jitomate asado con tiras de tortilla, aguacate, queso fresco y chicharrón.', price: 89, cat: 'entradas', tone: 'rojo', tags: [], mods: [], remove: ['Crema', 'Aguacate', 'Chicharrón'] },

  { id: 'pastor', name: 'Tacos al pastor', desc: 'Cerdo marinado en achiote y especias, cortado del trompo, con piña, cebolla y cilantro. Orden de 3.', price: 99, cat: 'tacos', tone: 'rojo', tags: ['Popular', 'Picante'], mods: [M.tortilla, M.extrasTaco, M.salsa], remove: ['Cebolla', 'Cilantro', 'Salsa'] },
  { id: 'carnitas', name: 'Tacos de carnitas', desc: 'Cerdo confitado a fuego lento hasta quedar suave por dentro y dorado por fuera. Orden de 3.', price: 105, cat: 'tacos', tone: 'cacao', tags: [], mods: [M.tortilla, M.extrasTaco, M.salsa], remove: ['Cebolla', 'Cilantro', 'Salsa'] },
  { id: 'pollo', name: 'Tacos de pollo asado', desc: 'Pechuga marinada a las brasas con guacamole y cebolla asada. Orden de 3.', price: 95, cat: 'tacos', tone: 'ambar', tags: [], mods: [M.tortilla, M.extrasTaco, M.salsa], remove: ['Cebolla', 'Cilantro', 'Salsa'] },
  { id: 'pescado', name: 'Tacos de pescado', desc: 'Filete capeado estilo Baja con col morada, pico y aderezo de chipotle. Orden de 3.', price: 119, cat: 'tacos', tone: 'crema', tags: ['Popular'], mods: [M.tortilla, M.salsa], remove: ['Col', 'Chipotle', 'Cilantro'] },
  { id: 'hongos', name: 'Tacos de hongos', desc: 'Setas y champiñones salteados al ajillo con epazote y queso oaxaca. Orden de 3.', price: 92, cat: 'tacos', tone: 'verde', tags: ['Vegetariano'], mods: [M.tortilla, M.extrasTaco, M.salsa], remove: ['Cebolla', 'Cilantro', 'Salsa'] },

  { id: 'enchiladas', name: 'Enchiladas verdes', desc: 'Tortillas rellenas de pollo bañadas en salsa verde, crema, queso y cebolla. Con arroz y frijoles.', price: 149, cat: 'fuertes', tone: 'verde', tags: ['Popular'], mods: [M.extrasPlato, M.salsa], remove: ['Cebolla', 'Cilantro', 'Crema', 'Picante'] },
  { id: 'mole', name: 'Mole poblano', desc: 'Pieza de pollo en mole de la casa con más de 20 ingredientes, ajonjolí y arroz rojo.', price: 169, cat: 'fuertes', tone: 'mole', tags: ['Especialidad'], mods: [M.extrasPlato], remove: ['Ajonjolí', 'Arroz'] },
  { id: 'chiles', name: 'Chiles rellenos', desc: 'Chile poblano relleno de queso, capeado, en caldillo de jitomate. Con arroz y frijoles.', price: 155, cat: 'fuertes', tone: 'chile', tags: ['Vegetariano'], mods: [M.extrasPlato], remove: ['Caldillo', 'Crema'] },
  { id: 'asada', name: 'Carne asada', desc: 'Arrachera a las brasas con guacamole, nopal asado, frijoles charros y tortillas hechas a mano.', price: 235, cat: 'fuertes', tone: 'cacao', tags: ['Popular'], mods: [M.termino, M.extrasPlato, M.salsa], remove: ['Nopal', 'Guacamole'] },
  { id: 'pozole', name: 'Pozole rojo', desc: 'Caldo de maíz cacahuazintle con cerdo, guajillo y guarnición de lechuga, rábano y orégano.', price: 139, cat: 'fuertes', tone: 'rojo', tags: [], mods: [M.salsa], remove: ['Cebolla', 'Rábano', 'Orégano'] },

  { id: 'molcajete', name: 'Molcajete Sazón', desc: 'Res, pollo, chorizo, nopal y queso asado servidos hirviendo en molcajete de piedra. Para 2-3.', price: 389, cat: 'compartir', tone: 'chile', tags: ['Para compartir', 'Especialidad'], mods: [M.termino, M.extrasPlato, M.salsa], remove: ['Nopal', 'Chorizo'] },
  { id: 'parrillada', name: 'Parrillada familiar', desc: 'Surtido de cortes, alambre, costillas y verduras asadas con todas las guarniciones. Para 4.', price: 595, cat: 'compartir', tone: 'cacao', tags: ['Para compartir'], mods: [M.termino, M.extrasPlato], remove: ['Verduras'] },

  { id: 'flan', name: 'Flan napolitano', desc: 'Clásico flan cremoso con caramelo casero.', price: 65, cat: 'postres', tone: 'dorado', tags: [], mods: [], remove: [] },
  { id: 'churros', name: 'Churros con cajeta', desc: 'Churros calientes espolvoreados con azúcar y canela, con cajeta y chocolate para untar.', price: 78, cat: 'postres', tone: 'cacao', tags: ['Popular'], mods: [], remove: ['Canela'] },
  { id: 'tresleches', name: 'Pastel tres leches', desc: 'Bizcocho esponjado bañado en tres leches con crema batida y durazno.', price: 72, cat: 'postres', tone: 'crema', tags: [], mods: [], remove: ['Durazno'] },

  { id: 'horchata', name: 'Agua de horchata', desc: 'Bebida de arroz con canela, dulce y refrescante.', price: 45, cat: 'bebidas', tone: 'crema', tags: [], mods: [M.tamano, M.hielo], remove: [] },
  { id: 'jamaica', name: 'Agua de jamaica', desc: 'Flor de jamaica natural, no muy dulce.', price: 45, cat: 'bebidas', tone: 'fresco', tags: [], mods: [M.tamano, M.hielo], remove: [] },
  { id: 'limonada', name: 'Limonada', desc: 'Natural o mineral, con hierbabuena.', price: 48, cat: 'bebidas', tone: 'verde', tags: [], mods: [M.tamano, { id: 'agua', label: 'Tipo de agua', type: 'radio', options: [{ label: 'Natural', price: 0 }, { label: 'Mineral', price: 6 }] }, M.hielo], remove: ['Hierbabuena'] },
  { id: 'margarita', name: 'Margarita', desc: 'Tequila, limón y controy con escarcha de sal. Solo mayores de edad.', price: 110, cat: 'bebidas', tone: 'verde', tags: ['18+'], mods: [{ id: 'sabor', label: 'Sabor', type: 'radio', required: true, options: [{ label: 'Natural', price: 0 }, { label: 'Tamarindo', price: 12 }, { label: 'Mango', price: 12 }] }, { id: 'escarcha', label: 'Escarcha', type: 'radio', options: [{ label: 'Sal', price: 0 }, { label: 'Chile', price: 0 }, { label: 'Sin escarcha', price: 0 }] }], remove: [] },
  { id: 'cerveza', name: 'Cerveza', desc: 'Clara u oscura, bien fría. Solo mayores de edad.', price: 55, cat: 'bebidas', tone: 'dorado', tags: ['18+'], mods: [{ id: 'tipo', label: 'Estilo', type: 'radio', required: true, options: [{ label: 'Clara', price: 0 }, { label: 'Oscura', price: 0 }, { label: 'Michelada', price: 25 }] }], remove: [] },
  { id: 'refresco', name: 'Refresco', desc: 'Línea completa, en botella de vidrio.', price: 38, cat: 'bebidas', tone: 'fresco', tags: [], mods: [{ id: 'sabor', label: 'Sabor', type: 'radio', required: true, options: [{ label: 'Cola', price: 0 }, { label: 'Manzana', price: 0 }, { label: 'Toronja', price: 0 }, { label: 'Naranja', price: 0 }] }], remove: [] },
]

export const CATEGORIES = [
  { id: 'entradas',  label: 'Para empezar' },
  { id: 'tacos',     label: 'Tacos' },
  { id: 'fuertes',   label: 'Platos fuertes' },
  { id: 'compartir', label: 'Para compartir' },
  { id: 'postres',   label: 'Postres' },
  { id: 'bebidas',   label: 'Bebidas' },
]

export const FEATURED = ['pastor', 'molcajete', 'enchiladas', 'churros']
