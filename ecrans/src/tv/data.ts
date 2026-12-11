/* Cartes des écrans de prix du Comptoir.
   Les prix ci-dessous sont ceux affichés au Comptoir de Torcy (relevés sur les écrans en place, décembre 2026).
   Un autre point de vente avec d'autres prix = une autre entrée dans PRIX, puis un nouveau rendu des vidéos (?pv=<clé>). */

export type Tailles = { s?: number; m?: number; l?: number }
export type Carte = {
  bubble: number
  classiques: Tailles           // chocolat, latte, cappuccino
  gourmands: Tailles
  smoothies: Tailles
  glaces: Tailles
  formule: number
  viennoiseries: [string, number][]
  cafes: [string, number][]
  jusPresse: number
  boissons: [string, number][]
}

const TORCY: Carte = {
  bubble: 5.5,
  classiques: { s: 3, m: 3.5, l: 4 },
  gourmands: { s: 4, m: 4.5, l: 5 },
  smoothies: { m: 5, l: 5.5 },   // à confirmer : peu lisible sur la photo de l'écran
  glaces: { m: 5, l: 5.5 },      // à confirmer : peu lisible sur la photo de l'écran
  formule: 4.5,
  viennoiseries: [['Croissant', 1.5], ['Pain au chocolat', 1.5], ['Pain aux raisins', 1.8], ['Chausson aux pommes', 1.8]],
  cafes: [['Expresso / Ristretto', 1.5], ['Double', 3], ['Noisette', 2], ['Café au lait', 3], ['Americano', 3], ['Thé', 3]],
  jusPresse: 2.5,
  boissons: [['Eau', 1.5], ['Eau aromatisée', 2.5], ['Canette 33 cl', 2], ['Bouteille 50 cl', 2.5], ['Eau 1,5 L', 2.5], ['Jus', 2], ['Red Bull 250 ml', 2.5], ['Red Bull 355 ml', 3.5], ['Red Bull 473 ml', 4.5], ['Monster 50 cl', 4.5]],
}
export const PRIX: Record<string, Carte> = { torcy: TORCY }

export const eur = (n: number) => n.toFixed(2).replace('.', ',') + ' €'

/* couleurs des boissons dessinées (remplacées par les photos quand on les aura) */
export const BASES = ['Thé vert', 'Thé vert latté', 'Café', 'Café latté']
export const PARFUMS: [string, string][] = [['Passion', '#f3a712'], ['Pomme', '#8cc63f'], ['Litchi', '#f4b6c2'], ['Pêche', '#ff9e6d'], ['Fraise', '#e8384f'], ['Taro', '#a78bda'], ['Mangue', '#ffb627']]
export const POPPING: [string, string][] = [['Tapioca', '#3b2416'], ['Fraise', '#e8384f'], ['Mangue', '#ffb627'], ['Framboise', '#c2185b'], ['Litchi', '#f4b6c2'], ['Myrtille', '#4b4fa8'], ['Passion', '#f3a712'], ['Ananas', '#f6d34a']]

export type Boisson = { nom: string; liquide: string; mousse?: string; chantilly?: boolean; coulis?: string }
export const CLASSIQUES: Boisson[] = [
  { nom: 'Chocolat', liquide: '#6b3a22', mousse: '#b98a6b' },
  { nom: 'Latte', liquide: '#b9845a', mousse: '#f3e6d6' },
  { nom: 'Cappuccino', liquide: '#9a6a44', mousse: '#fbf3e8' },
]
export const GOURMANDS: Boisson[] = [
  { nom: 'Chocolat viennois', liquide: '#4a2716', chantilly: true, coulis: '#3a1d10' },
  { nom: 'Café viennois', liquide: '#a9774f', chantilly: true },
  { nom: 'Cappuccino Daim', liquide: '#b98a63', chantilly: true, coulis: '#b0502e' },
  { nom: 'Mocha viennois', liquide: '#7a4a30', chantilly: true, coulis: '#3a1d10' },
  { nom: 'Latte noisette grillée', liquide: '#b88a5e', mousse: '#f3e6d6' },
  { nom: 'Latte caramel', liquide: '#c99564', chantilly: true, coulis: '#c8742a' },
  { nom: 'Latte vanille', liquide: '#d1a57c', mousse: '#fbf3e8' },
  { nom: 'Matcha latte', liquide: '#9cc04a', chantilly: true },
  { nom: 'Matcha cookie latte', liquide: '#8fb43f', chantilly: true, coulis: '#7a4a30' },
]
export const SMOOTHIES: Boisson[] = [{ nom: 'Mangue', liquide: '#ffb627' }, { nom: 'Fraise', liquide: '#e8384f' }, { nom: 'Banane', liquide: '#f6cf5a' }]
export const GLACES: Boisson[] = [
  { nom: 'Frappé chocolat', liquide: '#8a5a44', chantilly: true, coulis: '#3a1d10' },
  { nom: 'Frappé cookie', liquide: '#d9c2a3', chantilly: true, coulis: '#7a4a30' },
  { nom: 'Frappé matcha ou matcha cookie', liquide: '#6fa23a', chantilly: true },
  { nom: 'Frappé caramel', liquide: '#b9845a', chantilly: true, coulis: '#c8742a' },
]
