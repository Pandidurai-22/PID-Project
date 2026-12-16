/**
 * P&ID legend filter options (class, type, sub-type) from Legend symbols_for embeddings.
 * Used for RunResultView filter dropdowns on component summary.
 */

export const LEGEND_CLASSES = [
  'Process Equipment',
  'Process Pipelines (Connectors)',
  'Piping & Fittings',
  'Valves & Actuators',
  'Instrumentation & Controls',
  'Safety & Relief Devices',
  'Utilities & Auxiliaries',
  'Miscellaneous',
] as const

export const LEGEND_TYPES = [
  'Storage Tank',
  'Pressure Vessel',
  'Reactors',
  'Columns',
  'Heat Exchangers',
  'Evaporator',
  'Filter',
  'Dryer',
  'Mixer / Blender',
  'Solid Handling Equipment',
  'Centrifuge',
  'Pump',
  'Blowers',
  'Compressor',
  'Jet Device',
  'Packaging system',
  'Dust Collector',
  'Fired & Thermal Equipment',
  'Cooling & Refrigeration systems',
  'Pipeline Connector',
  'Pipe Fitting',
  'Nozzle',
  'Insulations',
  'Isolation Valves',
  'Check Valve (NRV)',
  'actuated valves',
  'Relief Devices',
  'Fire Protection',
  'Drain',
  'Cleaning System',
  'Heating systems',
  'Electric',
  'Inertization',
  'Sample point',
  'View Glass',
  'Drum',
  'Instrument',
  'Flow Meter',
] as const

export const LEGEND_SUB_TYPES = [
  'Horizontal Tank – without Jacket',
  'Horizontal Tank – Full Jacket',
  'Vertical Tank – without Jacket',
  'Vertical Tank – Full Jacket',
  'Buffer Tank',
  'Pressurized tank',
  'Bullet',
  'Sphere',
  'Shell & Tube Heat Exchanger',
  'Plate Heat Exchanger',
  'Centrifugal Pump',
  'Positive Displacement pump',
  'Gear Pump',
  'Gate Valve',
  'Globe Valve',
  'Ball Valve',
  'Relief valve',
  'Safety Valve',
  'Rupture Disc',
  'Pump',
  'Vessel',
  'Exchanger',
  'Control valve',
] as const

export type LegendClass = (typeof LEGEND_CLASSES)[number]
export type LegendType = (typeof LEGEND_TYPES)[number]
export type LegendSubType = (typeof LEGEND_SUB_TYPES)[number]

/** Options for dropdowns: value and label (same for simplicity). */
export const legendClassOptions: { value: string; label: string }[] = [
  { value: '', label: 'All classes' },
  ...LEGEND_CLASSES.map((c) => ({ value: c, label: c })),
]

export const legendTypeOptions: { value: string; label: string }[] = [
  { value: '', label: 'All types' },
  ...LEGEND_TYPES.map((t) => ({ value: t, label: t })),
]

export const legendSubTypeOptions: { value: string; label: string }[] = [
  { value: '', label: 'All sub-types' },
  ...LEGEND_SUB_TYPES.map((s) => ({ value: s, label: s })),
]
