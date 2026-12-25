import type { Community } from "./types";

/* All names are invented. See the note on accents in communities-europe.ts. */

export const CARIBBEAN: Community = {
  surnames: [
    "Bailey", "Beckford", "Bennett", "Blake", "Campbell", "Clarke", "Douglas", "Edwards", "Facey", "Francis",
    "Gayle", "Gordon", "Grant", "Henry", "Lewin", "McKenzie", "Morrison", "Palmer", "Reid", "Samuels", "Spence",
    "Walters", "Whyte",
  ],
  given: ["Ivy", "Paulette", "Winston", "Dell", "Marva", "Errol", "Precious", "Desmond", "Joy"],
  names: {
    restaurant: [
      "Scotch Bonnet Kitchen", "Pimento Wood Jerk House", "Blue Mahoe Table", "Miss Ivy's Kitchen",
      "Ackee & Saltfish House", "Island Pot", "Port Antonio Grill", "Callaloo Kitchen", "Fish Tea Kitchen",
      "Doubles & Roti House", "Pelau Pot", "San Fernando Roti Kitchen", "Mannish Water Kitchen", "Georgetown Pepperpot",
      "Maracas Bay Grill",
    ],
    takeout: [
      "Patty & Coco Bread", "Doubles Stop", "Oxtail & Rice", "Jerk Pan", "Curry Goat Counter",
      "Dhalpuri Corner", "Fried Fish and Festival",
    ],
    cafe: ["Sorrel Cup Café", "Mento Coffee Room", "Cocoa Tea House"],
    "bakery-cafe": ["Hardo Bread Bakery", "Bun & Cheese Bakery", "Gizzada Bakeshop", "Coconut Drops Bakery", "Black Cake Bakery"],
    bar: ["Calypso Corner Bar", "Half Moon Bay Lounge", "Soca Room"],
    supermarket: ["Tropical Harvest Foods", "Island Basket Supermarket", "Cross Roads Tropical Foods"],
    "small-grocer": ["Mandeville Tropical Foods", "Breadfruit Tropical Foods", "Green Banana Grocers", "Demerara Foods"],
    greengrocer: ["Soursop Tree Produce", "Yard Market Produce", "Christophene Fruit Market"],
    "specialty-food": ["Saltfish Corner", "Desmond's Fish Shop"],
    salon: ["Natural Crown Hair Studio", "Twist & Loc Studio", "Braid Loft", "Miss Dell's Hair & Beauty", "Silk Press Salon", "Precious Hair Gallery"],
    barber: ["Fresh Lineup Barbershop", "Razor Line Barbershop", "Winston's Barber Lounge", "Even Steven Barbers"],
    tailor: ["Errol's Custom Tailoring", "Sunday Best Alterations"],
    studio: ["Carnival Steps Dance Studio", "Soca Sweat Fitness"],
    daycare: ["Miss Paulette's Child Care", "Aunt Marva's Child Care"],
    "after-school": ["Bright Horizon Reading Room"],
    recreation: ["Double Six Domino Hall"],
  },
};

export const LATIN: Community = {
  surnames: [
    "Acosta", "Aguilar", "Alvarado", "Cáceres", "Cárdenas", "Castañeda", "Contreras", "Espinoza", "Guerrero",
    "Gutiérrez", "Herrera", "Jaramillo", "Londoño", "Montoya", "Morales", "Orellana", "Ortega", "Paredes", "Peña",
    "Quintero", "Ramírez", "Restrepo", "Salgado", "Sandoval", "Vargas", "Vásquez", "Zamora",
  ],
  given: ["Blanca", "Ernesto", "Luz", "Gladys", "Wilmer", "Rosario", "Ximena"],
  names: {
    restaurant: [
      "Pupuseria Las Tres Hermanas", "Parrillada Don Ernesto", "Cevichería El Muelle", "Casa Ayacucho",
      "Asados La Finca", "Comedor Doña Blanca", "Taqueria Dos Lunas", "El Comal Azul", "Antojitos La Plaza",
      "La Fogata Andina", "Ajiaco House", "Cocina Quiteña", "Birria Los Compadres", "Pozole Rojo",
      "Bandeja Paisa Grill", "Mole Negro", "El Patio Guanaco",
    ],
    takeout: ["Arepa Corner", "Empanadas La Abuela", "Tamales y Más", "Tacos El Farolito Rojo", "Elote Cart", "Pupusas al Paso"],
    cafe: ["Café Cordillera", "Tinto Café", "Café Tres Volcanes", "Café Altiplano", "Yerba Mate Room"],
    "bakery-cafe": ["Panadería La Espiga", "Pan de Bono Bakery", "Churros La Ronda", "Panadería El Trigal", "Alfajor Café"],
    bar: ["Bar Cumbia", "Mezcalería Media Luna", "Pisco Room"],
    supermarket: ["Mercado La Milpa", "Mercado Latino Norte"],
    "small-grocer": ["Tienda El Quetzal", "Abarrotes Doña Luz", "La Despensa de Gladys", "Tienda Los Andes"],
    greengrocer: ["Frutas del Valle", "Guanábana Fruit Market"],
    "specialty-food": ["Carnicería El Buen Corte", "Chorizos Don Wilmer", "Maíz Azul Foods"],
    salon: ["Peluquería Ximena", "Salon Rosario"],
    barber: ["Barbería El Compa"],
    studio: ["Salsa Loft", "Tango Esquina", "Ritmo y Paso Dance Studio", "Cumbia Cardio"],
    tailor: ["Costuras Doña Gladys"],
    repair: ["Zapatería El Zapatero Remendón"],
    daycare: ["Mi Casita Child Care"],
    recreation: ["Fútbol Cinco Indoor Soccer"],
  },
};

export const SOMALI: Community = {
  surnames: ["Abdi", "Abdullahi", "Adan", "Dirie", "Duale", "Elmi", "Farah", "Guled", "Hashi", "Hersi", "Jama", "Mohamud", "Nur", "Osman", "Samatar", "Warsame"],
  given: ["Hodan", "Amina", "Abdi", "Sahra", "Yasin"],
  names: {
    restaurant: ["Hamar Kitchen", "Geeska Afrika", "Hilib & Bariis House", "Berbera Table", "Malab Restaurant", "Banaadir Grill"],
    takeout: ["Sambusa Stop", "Suqaar & Canjeero"],
    cafe: ["Shaah Corner", "Café Kismaayo", "Frankincense Coffee House"],
    "bakery-cafe": ["Halwo & Buskut Bakery"],
    supermarket: ["Hargeisa Halal Foods"],
    "small-grocer": ["Salaama Halal Foods", "Xeeb Foods", "Jubba River Grocers"],
    "specialty-food": ["Ari Halal Meats"],
    salon: ["Dahab Beauty Salon"],
    tailor: ["Hodan Fashions & Tailoring", "Dirac & Shash Tailoring"],
    barber: ["Yasin's Barbershop"],
    pharmacy: ["Daryeel Pharmacy"],
    daycare: ["Hooyo Amina Child Care"],
    "after-school": ["Dugsi Homework Club"],
  },
};

export const ETHIOPIAN: Community = {
  surnames: ["Abebe", "Alemu", "Asfaw", "Bekele", "Berhane", "Desta", "Gebremariam", "Girma", "Habte", "Haile", "Kebede", "Kidane", "Lemma", "Mulugeta", "Negash", "Tadesse", "Tekle", "Tesfaye", "Tewolde", "Zewdie"],
  given: ["Almaz", "Tigist", "Selam", "Dawit", "Hirut"],
  names: {
    restaurant: ["Mesob Table", "Gondar Kitchen", "Teff House", "Habesha Hearth", "Massawa Table", "Tsebhi House", "Shiro House", "Kitfo Corner", "Entoto Kitchen"],
    takeout: ["Injera & Wot"],
    cafe: ["Buna Corner", "Jebena House", "Abol Coffee House", "Yirga Coffee Room", "Sidama Cup", "Tigist's Coffee Ceremony"],
    "bakery-cafe": ["Himbasha Bakery", "Dabo Bread House"],
    bar: ["Tej House"],
    supermarket: ["Merkato Foods"],
    "small-grocer": ["Berbere Market", "Asmara Food Shop", "Adey Grocery"],
    "specialty-food": ["Mitmita Spice Shop"],
    salon: ["Selam Hair & Braids"],
    tailor: ["Tibeb Tailoring"],
    barber: ["Dawit's Barbershop"],
  },
};

export const WEST_AFRICAN: Community = {
  surnames: ["Acheampong", "Addo", "Adeyemi", "Agyeman", "Amoah", "Ansah", "Asante", "Balogun", "Boateng", "Danso", "Eze", "Mensah", "Nwosu", "Ofori", "Okafor", "Okonkwo", "Okoro", "Osei", "Owusu", "Quaye", "Sarpong"],
  given: ["Ama", "Kofi", "Ngozi", "Abena", "Tunde", "Folake"],
  names: {
    restaurant: ["Kumasi Kitchen", "Waakye Corner", "Mama Put Kitchen", "Egusi Pot", "Palm Nut Kitchen", "Jollof Table", "Volta River Grill", "Buka Kitchen"],
    takeout: ["Suya Fire", "Kelewele Stand", "Puff Puff Post"],
    cafe: ["Bissap Coffee Bar"],
    "bakery-cafe": ["Agege Bread Bakery", "Sugar Bread Bakery"],
    bar: ["Highlife Lounge"],
    supermarket: ["Cassava Leaf Foods", "Adom Tropical Foods"],
    "small-grocer": ["Makola Corner Foods", "Gari Grocers"],
    greengrocer: ["Garden Egg Produce"],
    "specialty-food": ["Smoked Fish & Pepper"],
    salon: ["Ama's Braids & Beauty", "Folake Hair Gallery"],
    barber: ["Kofi's Clean Cuts"],
    tailor: ["Kente & Ankara Tailoring", "Asoke Tailors"],
    daycare: ["Auntie Abena's Child Care"],
  },
};
