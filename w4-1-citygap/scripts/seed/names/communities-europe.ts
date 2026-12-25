import type { Community } from "./types";

/*
 * All names are invented. Accents stay within Latin-1, because the fonts in exported reports carry
 * nothing else, so languages that need more are written the way their Toronto storefronts write them.
 */

export const PORTUGUESE: Community = {
  surnames: [
    "Almeida", "Amaral", "Andrade", "Arruda", "Barros", "Botelho", "Cabral", "Cardoso", "Carreiro",
    "Coelho", "Correia", "Couto", "Cunha", "Figueiredo", "Furtado", "Lourenço", "Machado", "Medeiros",
    "Moniz", "Moura", "Neves", "Pacheco", "Pimentel", "Raposo", "Resendes", "Rocha", "Serpa",
    "Silveira", "Soares", "Tavares", "Teixeira", "Vasconcelos", "Viveiros",
  ],
  given: ["Lurdes", "Fernanda", "Zelia", "Adelino", "Teresa", "Joaquim", "Natalia", "Idalina", "Amélia", "Gilberto"],
  names: {
    restaurant: [
      "Churrasqueira Sete Cidades", "Churrasqueira Dom Dinis", "Marisqueira Porto Santo", "O Cantinho da Avó",
      "Adega Santa Luzia", "Restaurante Monte Alto", "Sabores de Viseu", "Tasca do Cais", "A Grelha Dourada",
      "Cozinha da Lurdes", "Mar e Brasa", "Nazaré Grill House", "Pico Grill", "Quinta do Norte",
      "Bacalhau & Batata", "Taberna Rua Direita", "Marisqueira Ria Formosa", "Restaurante Vila Franca",
      "O Forno do Bairro", "Alfama Table", "Churrasqueira Lagoa Azul", "Cataplana Kitchen",
    ],
    takeout: ["Frango & Brasa", "Bifana Stand", "Churrasco do Bairro", "Frango no Ponto", "Piri Piri Counter", "Bifanas do Zé"],
    cafe: [
      "Café Miradouro", "Café Sete Colinas", "Café Saudade", "Café Porto Covo", "Café Angra",
      "Galão Espresso Bar", "Café Rossio Novo", "Café Ribeira Grande", "Bica & Broa",
    ],
    "bakery-cafe": [
      "Padaria Trigo Dourado", "Padaria Ilha Verde", "Pastelaria Canela e Natas", "Padaria Boa Fornada",
      "Pastelaria Santa Clara", "Pastelaria Sol Nascente", "Padaria Moinho Velho", "Massa Sovada Bakery",
    ],
    bar: ["Bar Marinheiro", "Adega do Tio Zé", "Cervejaria Atlântico", "Fado & Vinho Verde", "Taberna do Norte"],
    supermarket: ["Mercado Sete Ilhas", "Praça Nova Supermarket", "Supermercado Beira Mar", "Mercado Atlântida"],
    "small-grocer": ["Mercearia Beira Alta", "Mercearia do Canto", "Loja da Esquina", "Mercearia Santo Cristo", "Casa do Açor Foods"],
    greengrocer: ["Frutaria Primavera", "Quintal Fruit Market", "Horta Nova Produce", "Frutaria da Praça"],
    "specialty-food": [
      "Talho Serra da Estrela", "Peixaria Mar Alto", "Queijaria São Jorge", "Talho do Adelino",
      "Salsicharia Lamego", "Peixaria Boa Viagem",
    ],
    salon: ["Salão Elegante", "Cabeleireira Idalina", "Salão Flor de Lis"],
    barber: ["Barbearia Moderna", "Barbearia do Joaquim"],
    daycare: ["Casa dos Amiguinhos Child Care", "Girassol Child Care Centre"],
    "after-school": ["Escola Magalhães Saturday School"],
  },
};

export const ITALIAN: Community = {
  surnames: [
    "Agostino", "Barone", "Battaglia", "Bruno", "Calabrese", "Caruso", "Colangelo", "Conte", "D'Amico",
    "D'Angelo", "De Luca", "Di Pietro", "Esposito", "Fusco", "Galati", "Gentile", "Iannuzzi", "Lombardi",
    "Mancini", "Marchetti", "Marinucci", "Pellegrino", "Petrucci", "Ricci", "Rossetti", "Sabatini",
    "Santoro", "Spadafora", "Tedesco", "Vitale", "Zito",
  ],
  given: ["Franca", "Tonino", "Concetta", "Pina", "Rocco", "Nino", "Ines", "Carmela", "Dino", "Silvana"],
  names: {
    restaurant: [
      "Trattoria San Vito", "Osteria Nove Tavoli", "Trattoria Nonna Pina", "Ristorante Molise",
      "Osteria Acquaviva", "La Forchetta Storta", "Cucina di Concetta", "Trattoria Tre Fontane",
      "Tavola Rossa", "Rosticceria Pescara", "Osteria Lume", "Il Cortile Grill", "Locanda Sant'Anna",
      "Taverna del Faro", "Trattoria Quattro Vie", "Ristorante Campobasso", "Pane e Pomodoro",
      "Osteria della Lampara", "Trattoria Vecchio Mulino", "Da Silvana", "La Cucina di Rocco",
      "Polenta Bianca", "Ristorante Il Pozzo", "Gnocchi Giovedì",
    ],
    takeout: [
      "Pizzeria Due Forni", "Rustica Pizza al Taglio", "Panini da Peppe", "Pizzeria San Rocco",
      "Veal & Rapini Panini", "Calzone Corner", "Pizzeria Mezzaluna Rossa", "Arancini Stand",
    ],
    cafe: [
      "Caffè Piazza Nuova", "Bar Centrale Lucania", "Caffè Due Mondi", "Espresso Bar Tirreno",
      "Caffè Lungomare", "Caffè Mezzogiorno", "Bar dello Sport San Donato", "Caffè Quattro Amici",
      "Caffè Gran Sasso", "Bar Stazione Espresso",
    ],
    "bakery-cafe": [
      "Panificio San Donato", "Pasticceria Amarena", "Forno Vecchio Bakery", "Pasticceria Zagara",
      "Panificio Lucano", "Biscotteria Nonna Ines", "Pasticceria Chiostro", "Forno Tre Archi",
    ],
    bar: ["Enoteca Civico Nove", "Bar Amaro", "Vineria Rosso Rubino", "Enoteca del Ponte", "Bar Bocce"],
    supermarket: ["Mercato San Marzano", "Campagna Foods", "Mercato Fratelli Conte", "Mercato Adriatico"],
    "small-grocer": ["Alimentari Da Franca", "Bottega Molisana", "Alimentari Tre Sorelle", "Alimentari Ciociaria", "Bottega Silana"],
    greengrocer: ["Frutta e Verdura Da Nino", "Orto Verde Produce", "Fichi d'India Fruit Market", "Il Giardino Fruit Market"],
    "specialty-food": [
      "Salumeria Norcia", "Macelleria San Michele", "Pastificio Grano Duro", "Caseificio Bianco Latte",
      "Salumeria Peperoncino", "Pescheria Molfetta", "Macelleria Sila",
    ],
    salon: ["Salone Rosa Antica", "Parrucchiera Carmela"],
    barber: ["Barbiere Da Tonino", "Figaro's Chair Barbershop", "Barbiere Al Corso"],
    tailor: ["Sartoria Ago d'Oro", "Sartoria San Gennaro"],
    preschool: ["Casa dei Fiori Montessori", "Casa del Sole Montessori"],
  },
};

export const GREEK: Community = {
  surnames: [
    "Alexiou", "Anagnostou", "Angelopoulos", "Christakis", "Dimitriou", "Economou", "Fotopoulos", "Georgiou",
    "Giannakis", "Karagiannis", "Katsaros", "Konstantinou", "Lambropoulos", "Markou", "Mavros", "Nikolaou",
    "Papadakis", "Petrakis", "Samaras", "Skordas", "Stavrou", "Theodorou", "Tsoukalas", "Vlahos", "Zervas",
  ],
  given: ["Voula", "Stavroula", "Takis", "Eleni", "Spiros", "Katina", "Yiannis", "Despina"],
  names: {
    restaurant: [
      "Taverna Meltemi", "Psistaria Olympos", "Ouzeri Kyma", "Kalamata Grill House", "Taverna Kalymnos",
      "Kouzina Levanda", "Aegean Table", "Taverna Nisi", "Souvla House", "Thalassa Fish Taverna",
      "Avlaki Grill", "Taverna Elia", "Karpouzi Grill", "Yiayia Eleni's Kitchen", "Taverna Votsalo",
    ],
    takeout: ["Souvlaki Stop", "Pita Paros", "Two Skewers Souvlaki", "Gyro on the Corner"],
    cafe: ["Kafeneio Platia", "Frappé Corner Café", "Café Halkidiki", "Kafeneio Lefkada", "Café Peristeri"],
    "bakery-cafe": ["Phyllo House Bakery", "Koulouri Corner", "Loukoumi Bakery Café", "Melissa Pastry Shop", "Bougatsa Corner"],
    bar: ["Bar Kefi", "Ouzo & Backgammon", "Mavrodaphne Wine Bar"],
    supermarket: ["Ilios Food Market", "Demeter Foods"],
    "small-grocer": ["Oregano Hill Grocers", "Pantopoleio Greek Grocery", "Laconia Foods"],
    greengrocer: ["Laiki Fruit Market", "Kipos Produce"],
    "specialty-food": ["Feta Barrel Deli", "Thessaly Meats", "Psaropoula Fish Market", "Laurel Tree Butchers"],
    salon: ["Voula's House of Hair", "Aphrodite's Mirror Hair Salon"],
    barber: ["Takis Barber Shop"],
    "after-school": ["Alpha Vita Greek School"],
  },
};

export const POLISH: Community = {
  surnames: [
    "Borkowski", "Czarnecki", "Dabrowski", "Gorski", "Jablonski", "Jankowski", "Kaminski", "Kowalczyk",
    "Krawczyk", "Majewski", "Mazur", "Nowak", "Ostrowski", "Pawlak", "Sikora", "Szymanski", "Walczak",
    "Wojcik", "Zielinski",
  ],
  given: ["Halina", "Bozena", "Zosia", "Janek", "Krystyna", "Marek"],
  names: {
    restaurant: [
      "Bar Mleczny Wanda", "Pierogi & Poppyseed", "Chata Kitchen", "Smacznego Kitchen", "Zurek House",
      "Babcia Halina's Table", "Placki House", "Red Barszcz Kitchen",
    ],
    takeout: ["Pierogi Window", "Zapiekanka Stand"],
    cafe: ["Café Planty", "Café Syrenka", "Kawa & Szarlotka"],
    "bakery-cafe": ["Paczki Window Bakery", "Makowiec Bakery", "Piekarnia Klosy"],
    bar: ["Piwnica Tap Room"],
    supermarket: ["Delikatesy Mazovia"],
    "small-grocer": ["Vistula Foods", "Delikatesy Bozena", "Podlasie Food Shop"],
    greengrocer: ["Ogrodek Fruit Market"],
    "specialty-food": ["Kielbasa Counter Delicatessen", "Amber Coast Smokehouse", "Zakopane Smoked Meats"],
    salon: ["Salon Krystyna"],
    repair: ["Marek's Watch and Clock Repair"],
  },
};

export const UKRAINIAN: Community = {
  surnames: [
    "Bilyk", "Boyko", "Danylchuk", "Hrynkiw", "Kovalenko", "Kravchuk", "Lysenko", "Maksymiuk", "Melnyk",
    "Oleksiuk", "Pankiw", "Romaniuk", "Shevchuk", "Stefaniuk", "Tkachuk", "Wasylyk", "Yaremko",
  ],
  given: ["Oksana", "Daria", "Taras", "Halyna", "Bohdan", "Slava"],
  names: {
    restaurant: ["Varenyky House", "Kalyna Kitchen", "Borscht Bowl", "Dill & Buckwheat", "Holubtsi Table"],
    takeout: ["Varenyky to Go"],
    cafe: ["Café Lypa", "Lviv Courtyard Coffee", "Café Kobzar"],
    "bakery-cafe": ["Kolach Bakery", "Sunflower Field Bakery", "Medivnyk Bakery"],
    bar: ["Kozak Cellar"],
    supermarket: ["Karpaty Food Market"],
    "small-grocer": ["Vesna Foods", "Mriya Delicatessen", "Dnipro Foods"],
    "specialty-food": ["Poltava Meats", "Horseradish Deli"],
    salon: ["Salon Oksana"],
    tailor: ["Vyshyvanka Tailoring"],
    preschool: ["Sonechko Nursery School"],
    studio: ["Kalynka Dance Studio"],
  },
};

export const RUSSIAN: Community = {
  surnames: [
    "Abramov", "Belkin", "Gurevich", "Kagan", "Kogan", "Kuznetsov", "Levin", "Lifshitz", "Morozov", "Orlov",
    "Petrenko", "Rabinovich", "Reznik", "Shapiro", "Sokolov", "Tkachenko", "Volkov", "Zaitsev",
  ],
  given: ["Larisa", "Galina", "Boris", "Raisa", "Lev", "Zhanna", "Marina"],
  names: {
    restaurant: [
      "Samovar House", "Pelmeni Room", "Dacha Table", "Chaikhana Samarkand", "Plov House",
      "Khinkali Corner", "Khachapuri Boat", "Shashlik Yard", "Zakuski Table",
    ],
    takeout: ["Pirozhki Window", "Shashlik & Lavash"],
    cafe: ["Café Karavan", "Café Zhivago Lane", "Two Glasses Tea Room"],
    "bakery-cafe": ["Medovik Bakery", "Black Rye Bakery", "Ptichka Pastry Shop"],
    bar: ["Troika Lounge"],
    supermarket: ["Skazka Supermarket", "Gastronom Zarya"],
    "small-grocer": ["Dacha Garden Foods", "Odesa Food Shop", "Yolochka Delicatessen"],
    "specialty-food": ["Smoked Sturgeon Deli", "Buckwheat Honey Foods"],
    salon: ["Salon Larisa", "Marina's Hair and Nails"],
    spa: ["Birch Branch Banya", "Linden Steam Banya"],
    "after-school": ["Knight's Tour Chess School", "Kvadrat Math Circle"],
    studio: ["Grand Battement Ballet School", "Snowflake Rhythmic Gymnastics"],
    tailor: ["Zhanna's Alterations and Furs"],
  },
};

export const JEWISH: Community = {
  surnames: [
    "Abrams", "Bernstein", "Feldman", "Fishman", "Friedman", "Gelman", "Goldfarb", "Greenspan", "Grossman",
    "Kirsh", "Lebovic", "Perlmutter", "Rosenthal", "Rotman", "Silver", "Steinberg", "Weisz", "Zuckerman",
  ],
  given: ["Golda", "Mendel", "Rivka", "Saul", "Miriam", "Hershel"],
  names: {
    restaurant: ["Rivka's Kitchen", "Shakshuka House", "Galil Grill", "Carmel Table", "Kasha & Bowties", "Saul's Dairy Kitchen"],
    takeout: ["Sabich Stand", "Laffa Oven", "Knish Counter"],
    cafe: ["Café Tamar", "Café Rimon", "Miriam's Dairy Café"],
    "bakery-cafe": ["Rugelach & Rye", "Braided Challah Bakery", "Poppy Seed Bagels", "Babka Room"],
    bar: ["Seltzer Bar"],
    supermarket: ["Pomegranate Kosher Foods", "Seven Species Food Market"],
    "small-grocer": ["Hershel's Kosher Grocery", "Shuk Corner Foods"],
    "specialty-food": ["Brisket & Rye Delicatessen", "Smoked Fish & Schmear", "Mendel's Kosher Butcher"],
    preschool: ["Gan Tapuach Nursery School", "Alef Bet Preschool"],
    "after-school": ["Aleph Club After School"],
  },
};

export const BALKAN: Community = {
  surnames: [
    "Babic", "Horvat", "Ilievski", "Jovanovic", "Kovacevic", "Marinkovic", "Markovic", "Nikolic", "Novak",
    "Pavlovic", "Petrovic", "Popovski", "Stojanovic", "Trajkovski", "Vukovic",
  ],
  given: ["Vesna", "Goran", "Zorica", "Dragan", "Snezana", "Blagoja"],
  names: {
    restaurant: ["Cevapi House", "Ajvar Grill", "Ohrid Lake Kitchen", "Kafana Zora", "Skara Grill", "Lipa Grill House"],
    takeout: ["Burek Oven", "Pljeskavica Stand"],
    cafe: ["Café Bitola", "Café Kalemegdan Park"],
    "bakery-cafe": ["Skadarlija Burek Bakery", "Zito Pekara Bakery"],
    bar: ["Rakija Room"],
    supermarket: ["Vardar Food Market"],
    "small-grocer": ["Jadran Deli", "Ajvar Pantry", "Pirin Foods"],
    "specialty-food": ["Kajmak Delicatessen", "Dalmatia Meats"],
    barber: ["Goran's Barbershop"],
  },
};

export const MALTESE: Community = {
  surnames: ["Azzopardi", "Borg", "Camilleri", "Cassar", "Farrugia", "Galea", "Grech", "Micallef", "Spiteri", "Vella", "Zammit"],
  given: ["Carmena", "Ganni", "Doris", "Censu"],
  names: {
    restaurant: ["Mdina Kitchen"],
    "bakery-cafe": ["Valletta Pastry Shop"],
    cafe: ["Café Gozo"],
    "specialty-food": ["Three Cities Fine Foods"],
    bar: ["Marsaxlokk Bar"],
  },
};

/** Irish, Scottish and English names that have been on these streets since the streetcar suburbs. */
export const HERITAGE: Community = {
  surnames: [
    "Ainsworth", "Armstrong", "Atkinson", "Baxter", "Caldwell", "Carmichael", "Crawford", "Dunlop", "Fairbairn",
    "Ferguson", "Fraser", "Gallagher", "Graham", "Hargreaves", "Hutchison", "Kerr", "Lockhart", "MacDougall",
    "Maitland", "McAllister", "McCaffrey", "McLeod", "Mulligan", "Nesbitt", "O'Rourke", "Pickering", "Quigley",
    "Rutherford", "Sinclair", "Sutherland", "Thornton", "Wainwright", "Whitfield",
  ],
  given: ["Maeve", "Agnes", "Duncan", "Hazel", "Alistair", "Nora", "Winnie", "Angus"],
  names: {
    restaurant: [
      "Newspaper Fish & Chips", "The Chip Basket", "Halibut Shore Fish & Chips", "Lorna's Diner",
      "The Yorkshire Pudding", "Bubble & Squeak", "Cod & Vinegar", "Sunday Roast Kitchen",
      "Thornton's Carvery", "Bay of Quinte Grill",
    ],
    takeout: ["Mushy Peas Chip Shop", "The Pasty Tin", "Haddock on the Hill"],
    cafe: ["Winnie's Tea Room", "The Crumpet Room", "The Wool & Teapot", "Miss Agnes Tea Room"],
    "bakery-cafe": ["The Butter Tart Tin", "Bramble Lane Bakery", "The Eccles Cake Shop", "Shortbread House"],
    bar: [
      "The Quiet Piper", "The Thatched Cap", "McCaffrey's Snug", "The Ploughman's Rest", "The Cooper's Arms",
      "The Black Kettle Pub", "The Lamplighter Arms", "Mulligan's Back Room", "The Hare & Halfpenny",
    ],
    "small-grocer": ["Maitland's Provisions", "The Marmalade Shelf"],
    "specialty-food": ["Pickering Pork Butchers", "The Cheddar Cellar", "Fairbairn Fish and Game"],
    salon: ["Nora's Wash and Set"],
    repair: ["Kerr & Sons Vacuum and Sewing"],
  },
};
