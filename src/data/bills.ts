import type { Cadence } from '@/domain/types';
import type { CategoryId } from './catalog';

export type BillGroup = 'suministros' | 'casa' | 'familia' | 'transporte' | 'otros';

export const BILL_GROUPS: Record<BillGroup, string> = {
  suministros: 'Suministros',
  casa: 'Vivienda',
  familia: 'Familia y salud',
  transporte: 'Coche y transporte',
  otros: 'Otros pagos',
};

/** Recibo habitual. La periodicidad es la más común y siempre se puede cambiar al añadirlo. */
export interface Bill {
  id: string;
  name: string;
  group: BillGroup;
  category: CategoryId;
  glyph: string;
  color: string;
  cadence: Cadence;
  /** El importe cambia de un recibo a otro. */
  estimated: boolean;
  /** Otras formas de llamarlo y compañías habituales sin logotipo propio en el catálogo. */
  aliases: string[];
}

type Row = [id: string, name: string, group: BillGroup, glyph: string, color: string, cadence: Cadence, aliases?: string[], options?: { estimated?: boolean; category?: CategoryId }];

const varies = { estimated: true };
const rows: Row[] = [
  ['luz', 'Luz', 'suministros', 'luz', '#d97706', 'monthly', ['electricidad', 'factura de la luz', 'recibo de la luz', 'iberdrola', 'endesa', 'naturgy', 'repsol', 'totalenergies', 'octopus energy', 'holaluz'], varies],
  ['gas', 'Gas', 'suministros', 'gas', '#c2412d', 'bimonthly', ['gas natural', 'calefacción', 'butano'], varies],
  ['agua', 'Agua', 'suministros', 'agua', '#2272d1', 'bimonthly', ['factura del agua', 'recibo del agua', 'canal de isabel ii', 'aigües de barcelona', 'emasesa', 'aqualia'], varies],
  ['internet', 'Internet', 'suministros', 'internet', '#5b52cf', 'monthly', ['fibra', 'wifi', 'adsl']],
  ['movil', 'Móvil', 'suministros', 'movil', '#0f8f83', 'monthly', ['teléfono', 'teléfono móvil', 'línea móvil']],
  ['fibra-movil', 'Fibra y móvil', 'suministros', 'internet', '#a43fa0', 'monthly', ['internet y móvil', 'internet y teléfono', 'digi', 'yoigo', 'masmovil', 'jazztel', 'pepephone', 'lowi', 'simyo', 'finetwork']],

  ['alquiler', 'Alquiler', 'casa', 'alquiler', '#0f8f83', 'monthly', ['renta', 'alquiler del piso']],
  ['hipoteca', 'Hipoteca', 'casa', 'banco', '#2272d1', 'monthly', ['cuota hipoteca']],
  ['comunidad', 'Comunidad', 'casa', 'comunidad', '#66615b', 'monthly', ['comunidad de vecinos', 'comunidad de propietarios']],
  ['seguro-hogar', 'Seguro de hogar', 'casa', 'seguro', '#3f8f3a', 'yearly', ['seguro hogar', 'seguro de casa', 'seguro del hogar']],
  ['ibi', 'IBI', 'casa', 'impuestos', '#b08900', 'yearly', ['contribución', 'impuesto de bienes inmuebles']],
  ['basuras', 'Tasa de basuras', 'casa', 'basura', '#3f8f3a', 'yearly', ['basura', 'basuras', 'tasa de residuos']],
  ['alarma', 'Alarma', 'casa', 'alarma', '#c2412d', 'monthly', ['securitas direct', 'verisure', 'prosegur', 'movistar prosegur alarmas']],

  ['seguro-medico', 'Seguro médico', 'familia', 'salud', '#cf3d74', 'monthly', ['seguro de salud', 'sanitas', 'adeslas', 'asisa', 'dkv']],
  ['seguro-vida', 'Seguro de vida', 'familia', 'seguro', '#a43fa0', 'yearly', ['seguro vida']],
  ['colegio', 'Colegio', 'familia', 'formacion', '#2272d1', 'monthly', ['universidad', 'matrícula', 'academia']],
  ['comedor', 'Comedor escolar', 'familia', 'comida', '#d97706', 'monthly', ['comedor'], varies],
  ['guarderia', 'Guardería', 'familia', 'familia', '#cf3d74', 'monthly', ['escuela infantil']],
  ['gimnasio', 'Gimnasio', 'familia', 'gimnasio', '#c2412d', 'monthly', ['gym', 'basic-fit', 'basic fit'], { category: 'otros' }],
  ['mascota', 'Seguro de mascota', 'familia', 'mascota', '#b08900', 'yearly', ['mascota', 'veterinario']],

  ['seguro-coche', 'Seguro del coche', 'transporte', 'coche', '#3f8f3a', 'yearly', ['seguro de coche', 'seguro coche', 'seguro de la moto']],
  ['circulacion', 'Impuesto de circulación', 'transporte', 'impuestos', '#66615b', 'yearly', ['ivtm', 'numerito', 'sello del coche']],
  ['prestamo-coche', 'Préstamo del coche', 'transporte', 'coche', '#5b52cf', 'monthly', ['letra del coche', 'renting', 'coche']],
  ['garaje', 'Garaje', 'transporte', 'garaje', '#2272d1', 'monthly', ['parking', 'plaza de garaje']],
  ['transporte', 'Abono transporte', 'transporte', 'transporte', '#c2412d', 'monthly', ['abono', 'metro', 'autobús', 'tarjeta de transporte']],

  ['prestamo', 'Préstamo', 'otros', 'banco', '#b08900', 'monthly', ['préstamo personal', 'financiación', 'crédito']],
  ['autonomos', 'Cuota de autónomos', 'otros', 'trabajo', '#66615b', 'monthly', ['autónomos', 'seguridad social', 'reta']],
  ['decesos', 'Seguro de decesos', 'otros', 'seguro', '#5b52cf', 'monthly', ['decesos', 'santalucía', 'ocaso']],
  ['ong', 'Donación', 'otros', 'ong', '#cf3d74', 'monthly', ['ong', 'cruz roja', 'unicef', 'médicos sin fronteras', 'cáritas']],
];

export const BILLS: Bill[] = rows.map(([id, name, group, glyph, color, cadence, aliases = [], options = {}]) => ({
  id, name, group, glyph, color, cadence, aliases, estimated: options.estimated ?? false, category: options.category ?? 'hogar',
}));

const byId = new Map(BILLS.map((b) => [b.id, b]));
export const getBill = (id: string) => byId.get(id);
