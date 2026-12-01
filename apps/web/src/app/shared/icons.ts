// Conjunto único de ícones (24x24, traço 1.75, extremos redondos), desenhados para este projeto e embutidos no código:
// sem pedidos externos, sem dependência. Cada ícone é uma lista de caminhos SVG ("d").
export const ICONS = {
  dashboard: ['M4 4h7v7H4z', 'M13 4h7v4h-7z', 'M13 11h7v9h-7z', 'M4 14h7v6H4z'],
  history: ['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5', 'M12 7v5l3 2'],
  monitor: ['M3 4h18v12H3z', 'M8 20h8', 'M12 16v4'],
  printer: ['M7 9V3h10v6', 'M7 17H4v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6h-3', 'M7 14h10v7H7z'],
  chart: ['M3 21h18', 'M6 21V11', 'M11 21V4', 'M16 21v-7', 'M20 21V8'],
  file: ['M6 3h8l5 5v13H6z', 'M14 3v5h5', 'M9 13h6', 'M9 17h6'],
  activity: ['M3 12h4l3-8 4 16 3-8h4'],
  users: ['M16 20v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1', 'M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M20 20v-1a4 4 0 0 0-3-3.9', 'M16 4.1a3.5 3.5 0 0 1 0 6.8'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1'],
  shield: ['M12 3l8 3v6c0 4.5-3.3 7.8-8 9-4.7-1.2-8-4.5-8-9V6z', 'M9 12l2 2 4-4'],
  logout: ['M9 4H5v16h4', 'M16 8l4 4-4 4', 'M20 12H9'],
  filter: ['M4 5h16l-6 7v6l-4 2v-8z'],
  search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M20 20l-4-4'],
  download: ['M12 4v11', 'M7 11l5 5 5-5', 'M5 20h14'],
  eye: ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  'eye-off': ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', 'M3 3l18 18'],
  alert: ['M12 4l9 16H3z', 'M12 10v4', 'M12 17.5v.01'],
  info: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 11v5', 'M12 7.5v.01'],
  'check-circle': ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M8 12l3 3 5-6'],
  'x-circle': ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M9 9l6 6', 'M15 9l-6 6'],
  'minus-circle': ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M8 12h8'],
  'help-circle': ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7', 'M12 17v.01'],
  flask: ['M9 3h6', 'M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3', 'M7.5 15h9'],
  'chevron-down': ['M6 9l6 6 6-6'],
  'chevron-up': ['M6 15l6-6 6 6'],
  'chevrons-left': ['M11 6l-6 6 6 6', 'M18 6l-6 6 6 6'],
  'chevrons-right': ['M13 6l6 6-6 6', 'M6 6l6 6-6 6'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4'],
  layers: ['M12 3l9 5-9 5-9-5z', 'M3 13l9 5 9-5'],
  key: ['M15.5 4a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z', 'M12.4 12.6L4 21', 'M7 18l3 3'],
  plus: ['M12 5v14', 'M5 12h14'],
  lock: ['M6 11h12v9H6z', 'M8 11V8a4 4 0 0 1 8 0v3'],
  mail: ['M3 6h18v12H3z', 'M3 7l9 7 9-7'],
  inbox: ['M3 13l3-8h12l3 8', 'M3 13v6h18v-6', 'M3 13h5l1 3h6l1-3h5'],
  refresh: ['M20 12a8 8 0 1 1-2.3-5.7', 'M20 4v5h-5'],
  power: ['M12 3v9', 'M6.3 6.8a8 8 0 1 0 11.4 0'],
} as const;

export type IconName = keyof typeof ICONS;

/** Caminhos SVG de um ícone. Função: os componentes não leem a constante ICONS diretamente. */
export function iconPaths(name: IconName): readonly string[] {
  return ICONS[name];
}
