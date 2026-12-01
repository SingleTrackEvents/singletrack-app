// Mt Buller SkyRun 2026: a short stocktake list for both aid stations, each item as Plenty, Half, Low or Out with an
// optional count. There's no yard: stocktakes and requests go to Race HQ. Planned amounts are 0 (not set), so the app
// doesn't show a "planned" figure.
window.ST_STOCK = {
  everyMin: 120,
  items: [
    { id: 'water', name: 'Water', unit: '20L drum' },
    { id: 'ice', name: 'Ice', unit: '5kg bag' },
    { id: 'electrolyte', name: 'Electrolyte', unit: 'pack' },
    { id: 'coke', name: 'Coke', unit: 'can' },
    { id: 'gels', name: 'Gels', unit: 'gel' },
    { id: 'fruit', name: 'Fruit', unit: 'box' },
    { id: 'lollies', name: 'Lollies', unit: '1kg bag' },
    { id: 'chips', name: 'Chips', unit: 'pack' },
    { id: 'cups', name: 'Cups', unit: 'sleeve' },
    { id: 'first-aid', name: 'First aid kit', unit: 'kit' }
  ],
  stations: {
    'Mt Stirling aid station': { water: 0, ice: 0, electrolyte: 0, coke: 0, gels: 0, fruit: 0, lollies: 0, chips: 0, cups: 0, 'first-aid': 0 },
    'Mirimbah Park aid station': { water: 0, ice: 0, electrolyte: 0, coke: 0, gels: 0, fruit: 0, lollies: 0, chips: 0, cups: 0, 'first-aid': 0 }
  }
};
