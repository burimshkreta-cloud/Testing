// Example range and prices. The owner replaces them in the admin panel;
// until `previewMode` is switched off, the shop labels them as examples.
export const CATEGORIES = [
  { id: 'burek', name: 'Burek & Pita' },
  { id: 'brot', name: 'Brot & Gebäck' },
  { id: 'grill', name: 'Vom Grill' },
  { id: 'suess', name: 'Süßes' },
  { id: 'getraenke', name: 'Getränke' },
];

export const PRODUCTS = [
  ['burek', 'Burek mit Fleisch', 'Dünner Teig, Rinderhack, Zwiebeln. Ein Stück vom runden Blech.', 450, 'burek-fleisch', 'Gluten'],
  ['burek', 'Burek mit Käse', 'Salzkäse zwischen knusprigen Teiglagen.', 420, 'burek-kaese', 'Gluten, Milch, Ei'],
  ['burek', 'Pita mit Spinat', 'Spinat und Käse, als Schnecke gerollt.', 420, 'spirale-spinat', 'Gluten, Milch, Ei'],
  ['burek', 'Pita mit Kartoffeln', 'Kartoffeln, Zwiebeln, Pfeffer. Ohne Fleisch und Käse.', 390, 'rollen', 'Gluten'],
  ['burek', 'Ganzes Blech Burek', 'Ein rundes Blech für die Familie oder das Büro, mit Fleisch.', 2400, 'spirale', 'Gluten'],
  ['brot', 'Weißbrot', 'Großer Laib mit kräftiger Kruste.', 290, 'brot', 'Gluten'],
  ['brot', 'Fladenbrot (Somun)', 'Weich und luftig, passt zu allem vom Grill.', 130, 'somun', 'Gluten'],
  ['brot', 'Kifle', 'Weiches Hörnchen mit Sesam.', 110, 'kifle', 'Gluten, Milch, Ei, Sesam'],
  ['grill', 'Ćevapi im Fladenbrot', 'Zehn Stück mit Zwiebeln und Ajvar.', 890, 'cevapi', 'Gluten'],
  ['grill', 'Pljeskavica im Fladenbrot', 'Großes Hacksteak mit Zwiebeln, Salat und Ajvar.', 790, 'pljeskavica', 'Gluten'],
  ['suess', 'Baklava', 'Blätterteig, Walnüsse, Sirup. Pro Stück.', 220, 'baklava', 'Gluten, Milch, Schalenfrüchte'],
  ['suess', 'Krempita', 'Vanillecreme zwischen zwei Lagen Blätterteig.', 350, 'krempita', 'Gluten, Milch, Ei'],
  ['getraenke', 'Trinkjoghurt', 'Kalt, im Becher. Der Klassiker zum Burek.', 180, 'joghurt', 'Milch'],
  ['getraenke', 'Kaffee', 'Schwarz, im Becher.', 220, 'kaffee', ''],
].map(([category, name, description, priceCents, art, allergens]) => ({
  category, name, description, priceCents, art, allergens,
}));

const weekday = { open: '06:00', close: '21:00' };

export const SETTINGS = {
  previewMode: true,
  acceptingOrders: true,
  shopName: 'Balkan Bäckerei & Grill Liana',
  street: 'Berliner Str. 46',
  city: '53879 Euskirchen',
  phone: '02251 7747648',
  // Index 0 = Sunday, as in Date#getDay
  hours: [{ open: '08:00', close: '20:00' }, weekday, weekday, weekday, weekday, weekday, weekday],
  closedDates: [],
  pickupLeadMinutes: 20,
  deliveryLeadMinutes: 45,
  ordersPerSlot: 6,
  daysAhead: 7,
  zones: [
    { zip: '53879', feeCents: 250, minCents: 1500 },
    { zip: '53881', feeCents: 350, minCents: 2000 },
  ],
  legalOwner: '',
  legalEmail: '',
  legalVatId: '',
};
