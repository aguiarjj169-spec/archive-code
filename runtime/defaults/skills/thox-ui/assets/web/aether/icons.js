const glyphs = {
  player:'<circle cx="12" cy="7.5" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
  bolt:'<path d="M14 2 4 14h7l-1 8 10-12h-7z"/>',
  skeleton:'<circle cx="12" cy="4" r="2"/><path d="M6 11l1-3h10l1 3M12 6v8M8 21l1-6 3-1 3 1 1 6M9 11h6"/>',
  tracers:'<path d="M3 20 17 6m-7 0h7v7"/><circle cx="5" cy="6" r="1"/><path d="M14 20h7"/>',
  target: '<circle cx="12" cy="12" r="8"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/><circle cx="12" cy="12" r="1.2"/>',
  eye: '<path d="M2 12S5.4 4.8 12 4.8 22 12 22 12s-3.4 7.2-10 7.2S2 12 2 12Z"/><circle cx="12" cy="12" r="3.1"/>',
  globe: '<circle cx="12" cy="12" r="9.4"/><ellipse cx="12" cy="12" rx="4" ry="9.4"/><path d="M3 9h18M3 15h18"/>',
  folder: '<path d="M2.5 6a2 2 0 0 1 2-2H10l2.5 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2zM3 10h18"/>',
  settings: '<path d="m9.5 4 .7-2h3.6l.7 2 2.2 1.3 2.2-.4 1.9 3.2-1.5 1.8v4.2l1.5 1.8-1.9 3.2-2.2-.4-2.2 1.3-.7 2h-3.6l-.7-2-2.2-1.3-2.2.4-1.9-3.2 1.5-1.8V9.9L3.2 8.1l1.9-3.2 2.2.4Z"/><circle cx="12" cy="12" r="3.3"/>',
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  layers: '<path d="m2 7.6 10-5 10 5-10 5zM2 12l10 5 10-5M2 16.5l10 5 10-5"/>',
  scan: '<path d="M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3m0 8v3q0 2-2 2h-3M8 21H5q-2 0-2-2v-3M7 17c0-4.4 10-4.4 10 0"/><circle cx="12" cy="9" r="2.7"/>',
  sliders: '<path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="2.8"/><circle cx="15" cy="17" r="2.8"/>',
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7zm0 20V12m-9-5 9 5 9-5M7.5 4.5l9 5"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',
  collapse: '<path d="M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5"/>',
  flip: '<path d="M12 2v3m0 5v4m0 5v3M8 5l-6 13h6zM16 5l6 13h-6z"/>',
  saved: '<path d="M6.5 18a5.5 5.5 0 0 1-.7-10.9 7 7 0 0 1 13 2.7 4.3 4.3 0 0 1-1 8.3M9 17l2.3 2.3 4.7-5.1"/>',
  check: '<path d="m4.5 12 5 5 10-11"/>',
  corners: '<path d="M3 9V5h5m8 0h5v4m0 6v4h-5M8 19H3v-4"/>',
  square: '<rect x="3" y="5" width="18" height="14" rx="1"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7"/>',
  pencil: '<path d="m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4"/>',
  reset: '<path d="M3 4v6h6M4 10A8.6 8.6 0 1 1 5 17"/>',
  keyboard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M9 15h6"/>',
  moon: '<path d="M21 14A9 9 0 0 1 10 3a9.1 9.1 0 1 0 11 11Z"/>',
  palette: '<path d="M12 3C7 3 3 7 3 12s4 9 9 9c4 0-1-5 4-5 8 0 7-13-4-13Z"/><circle cx="7" cy="12" r=".8"/><circle cx="10" cy="8" r=".8"/><circle cx="15" cy="8" r=".8"/>'
};
function icon(name, size=20) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+glyphs[name]+'</svg>';
}

Object.assign(glyphs,{
  heart:'<path d="M12 21 3 12a5.5 5.5 0 0 1 8-8l1 1 1-1a5.5 5.5 0 0 1 8 8zM5 12h4l2-4 2 7 2-3h4"/>',
  range:'<path d="M2 6v12m20-12v12M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3"/>',
  rifle:'<path d="M1 10h6V8h9l1 1h5v5l-4-2h-3l2 5h-3l-2-5H7V9M9 12l-1 4H6l1-4M11 8V5h3v3"/>',
  vest:'<path d="M3 10Q6 9 5 3h4q3 6 6 0h4q-1 6 2 7l-2 10H5Z M9 12h6M9 16h6"/>'
})
