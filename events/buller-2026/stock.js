// Mt Buller SkyRun 2026: the stocktake lists, from the Pack List v1.0 (what each aid station is sent). Each item is
// counted as Plenty, Half, Low or Out, with a count where it helps. There's no yard: stocktakes and requests go to
// Event HQ. The event is cupless.
window.ST_STOCK = {
  everyMin: 120,
  items: [
    { id: 'water', name: 'Water', unit: '20L container' },
    { id: 'electrolyte', name: 'Electrolyte powder', unit: 'kg' },
    { id: 'gels', name: 'Gels', unit: 'gel' },
    { id: 'coke', name: 'Coke', unit: '375ml can' },
    { id: 'ginger-beer', name: 'Ginger beer', unit: '200ml bottle' },
    { id: 'chips', name: 'Chips', unit: '6 pack' },
    { id: 'mars-snickers', name: 'Mars and Snickers', unit: '20 pack' },
    { id: 'lollies', name: 'Lollies', unit: '1kg bag' },
    { id: 'bananas', name: 'Bananas', unit: 'banana' },
    { id: 'oranges', name: 'Oranges', unit: 'orange' },
    { id: 'watermelon', name: 'Watermelon', unit: 'melon' },
    { id: 'ice', name: 'Ice', unit: '5kg bag' }
  ],
  stations: {
    'Mt Stirling aid station': { water: 6, electrolyte: 3, gels: 160, coke: 48, 'ginger-beer': 40, chips: 6, 'mars-snickers': 4, lollies: 2, bananas: 18, oranges: 9, watermelon: 2 },
    'Mirimbah Park aid station': { water: 4, electrolyte: 2, gels: 90, coke: 30, 'ginger-beer': 24, chips: 3, 'mars-snickers': 2, lollies: 1, bananas: 10, oranges: 5, watermelon: 1, ice: 2 }
  }
};
