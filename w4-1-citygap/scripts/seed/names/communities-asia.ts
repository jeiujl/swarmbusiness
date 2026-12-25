import type { Community } from "./types";

/* All names are invented. See the note on accents in communities-europe.ts. */

export const CHINESE: Community = {
  surnames: [
    "Au-Yeung", "Chan", "Cheung", "Chiu", "Chow", "Fung", "Ho", "Hui", "Kwan", "Kwok", "Lam", "Lau", "Leung",
    "Lin", "Liu", "Lui", "Mak", "Poon", "Shum", "Siu", "Szeto", "Tam", "Tang", "Tong", "Tse", "Wong", "Xu",
    "Yeung", "Yip", "Yuen", "Zhang", "Zhao", "Zhou",
  ],
  given: ["Mei", "Winnie", "Raymond", "Vivian", "Kenny", "Fiona", "Jenny", "Ah Fai"],
  names: {
    restaurant: [
      "Golden Carp Restaurant", "Jade Terrace Dim Sum", "Lucky Crane Noodle House", "Red Lantern Dumplings",
      "Spring Moon Congee", "Nine Dragons Barbecue", "Pepper Street Hot Pot", "Lanzhou Morning Noodles",
      "Plum Blossom Kitchen", "Lotus Pond Vegetarian", "Crispy Duck House", "Clay Pot Corner",
      "Beijing Hutong Kitchen", "Yunnan Crossing Rice Noodle", "Harbour Junk Seafood", "Double Steamer Dim Sum",
      "Garlic Chive Dumpling House", "Snow Pea Garden", "Old Canton Congee", "Chiu Chow Garden",
      "Szechuan Peppercorn House", "Silver Ladle Soup House", "Red Bean Pavilion", "Bamboo Raft Noodles",
      "West Lake Banquet House", "Mountain Ear Hot Pot", "Shanghai Longtang", "Taiwan Night Table",
      "Hakka Wok House", "Tianjin Bun House",
    ],
    takeout: ["Lucky Bao", "Bun & Dumpling Window", "Barbecue Pork & Rice", "Wok Hei Takeaway", "Scallion Pancake Cart", "Hakka Express"],
    cafe: [
      "Cloud Tea House", "Mango Moon Desserts", "Tea Leaf Pavilion", "Pearl & Taro Tea Bar", "Black Sugar Tea Room",
      "Almond Tofu Dessert House", "Grass Jelly Lane", "Silk Stocking Milk Tea", "Osmanthus Tea Room",
      "Sago & Pomelo", "Winter Melon Tea Bar", "Wonton & Milk Tea Café",
    ],
    "bakery-cafe": [
      "Golden Bun Bakery", "Pineapple Bun Café", "Egg Tart House", "Sweet Osmanthus Bakery", "Lucky Moon Bakery",
      "Milk Bread Bakery", "Cocktail Bun Corner", "Swiss Roll House",
    ],
    bar: ["Plum Wine Room", "Double Six Bar"],
    supermarket: [
      "Jade Garden Supermarket", "Grand Fortune Supermarket", "Everspring Supermarket", "Red Carp Foodmart",
      "Silver Bamboo Supermarket", "Nine Treasures Supermarket", "Good Harvest Supermarket", "Lucky Lion Foodmart",
      "Peony Fresh Supermarket", "Pearl River Fresh Foods", "Orchid Food Mart", "Three Rivers Supermarket",
    ],
    "small-grocer": ["Wing Lok Trading", "Tai Yick Grocers", "Kam Hing Foods", "Bok Choy & Co.", "Hoi Tin Trading", "Five Willows Grocer", "Sun Kee Provisions"],
    greengrocer: ["Green Jade Produce", "Longan Fruit Market", "Fook Lee Fruit & Vegetables", "Lychee Lane Fruit Market"],
    "specialty-food": ["Wah Hing Herbs and Dried Seafood", "Tung Shing Herbal Hall", "Master Lau's Roast Meats", "Tofu & Soy House", "Lantern Tea Merchants"],
    salon: ["Star Cut Hair Salon", "Silk Road Hair House", "Vivian's Hair & Perm", "Mirror Mirror Hair Design"],
    spa: ["Jade Foot Reflexology", "Bamboo Grove Foot Spa", "White Crane Wellness Spa"],
    "martial-arts": ["White Lotus Kung Fu", "Red Boat Wing Chun", "Northern Crane Kung Fu", "Yellow River Tai Chi"],
    recreation: ["Golden Feather Badminton", "Red Paddle Table Tennis", "Jade Shuttle Badminton"],
    "after-school": ["Abacus House Mandarin and Math", "Bright Moon Learning Centre", "Ink & Brush Chinese School", "Little Panda Saturday School"],
    repair: ["Lucky Star Phone Repair"],
    tailor: ["Silk Button Tailors"],
    daycare: ["Little Lantern Child Care"],
  },
};

export const KOREAN: Community = {
  surnames: [
    "Ahn", "Bae", "Baek", "Cho", "Choi", "Chung", "Han", "Hong", "Hwang", "Jang", "Jeon", "Jung", "Kang", "Ko",
    "Kwon", "Lim", "Moon", "Nam", "Noh", "Park", "Rhee", "Ryu", "Seo", "Shin", "Yoo", "Yoon",
  ],
  given: ["Min-ji", "Sora", "Hana", "Jin", "Soo", "Yuna"],
  names: {
    restaurant: [
      "Hanok Table", "Ondol Stew House", "Soban House", "Halmoni's Kitchen", "Mapo Charcoal Grill",
      "Busan Fish Cake House", "Tofu Pot Village", "Doenjang House", "Kimchi Jar", "Onggi Kitchen",
      "Cold Noodle House Naeng", "Jeju Stone Table", "Pork Bone Soup Corner", "Banga Grill", "Dolsot & Barley",
    ],
    takeout: ["Dosirak Box", "Rice Cake Cart", "Gimbap on Yonge", "Double Fried Chicken"],
    cafe: ["Café Maru", "Haru Café", "Bingsu House", "Dabang 88", "Café Bom", "Misugaru Coffee"],
    "bakery-cafe": ["Honey Chestnut Bakery", "Soboro Bakery", "Red Bean Bakery", "Salt Bread House"],
    bar: ["Soju Social", "Makgeolli Room", "Pojangmacha Night Kitchen"],
    supermarket: ["Hanmaeum Food Mart", "Persimmon Tree Supermarket"],
    "small-grocer": ["Hansang Grocers", "Mugunghwa Foods", "Banchan Counter"],
    greengrocer: ["Nashi Fruit Market"],
    "specialty-food": ["Bibimbap Butchers", "Gochujang Pantry"],
    salon: ["Min Hair Studio", "Sora Hair & Colour", "Hana Perm House"],
    spa: ["Jjimjil Stone Spa"],
    "martial-arts": ["Black Tiger Taekwondo", "Hwarang Taekwondo", "Baekdu Hapkido"],
    studio: ["Eight Count K-Dance"],
    recreation: ["Coin Song Karaoke and Table Tennis"],
    "after-school": ["Dream Tree Academy", "Sejong Saturday School", "Paper Crane Math and Reading"],
    preschool: ["Little Persimmon Preschool"],
    optical: ["Seoul Vision Eyewear"],
  },
};

export const JAPANESE: Community = {
  surnames: [
    "Endo", "Fujita", "Hayashi", "Ishikawa", "Kato", "Kimura", "Kobayashi", "Matsuda", "Mori", "Nakamura", "Ogawa",
    "Okada", "Saito", "Sasaki", "Shimizu", "Takahashi", "Ueda", "Yamada",
  ],
  given: ["Emi", "Kenji", "Yuki", "Naoko"],
  names: {
    restaurant: [
      "Izakaya Hotaru", "Sushi Hibari", "Ramen Kurogane", "Donburi House Mako", "Tempura Aoi", "Udon Hiro",
      "Yakitori Kaze", "Soba Kiri", "Katsu Corner", "Hibachi Kiku", "Sakana Table", "Okonomiyaki Momo",
      "Ramen Usagi", "Sushi Tsubame", "Tonkotsu Alley",
    ],
    takeout: ["Omusubi Stand", "Karaage Counter", "Onigiri Post"],
    cafe: ["Kissaten Moka", "Matcha Window", "Café Tsuki"],
    "bakery-cafe": ["Shokupan House", "Melonpan Bakery", "Kinako Bakery"],
    bar: ["Sake Bar Fukuro", "Highball Room"],
    supermarket: ["Umi Fresh Market"],
    "small-grocer": ["Konbini Corner", "Yaoya Grocer"],
    "specialty-food": ["Koji Foods", "Tsukiji Lane Fishmonger"],
    salon: ["Naoko Hair Atelier"],
    "martial-arts": ["Budokan Judo Hall", "Enso Aikido", "Kiyomizu Karate-do"],
  },
};

export const VIETNAMESE: Community = {
  surnames: [
    "Bui", "Dang", "Dinh", "Duong", "Hoang", "Huynh", "Le", "Luong", "Mai", "Ngo", "Nguyen", "Pham", "Phan",
    "Phung", "Tran", "Trinh", "Truong", "Vo", "Vu",
  ],
  given: ["Lan", "Huong", "Thanh", "Tuyet", "Kim", "Bao"],
  names: {
    restaurant: [
      "Pho Sao Mai", "Pho Thanh Xuan", "Bun Bo Co Lan", "Com Tam Tre Xanh", "Bep Nha Huong", "Pho Nam Sao",
      "Lemongrass Pond", "Quan Bon Mua", "Pho Hai Dang", "Banh Xeo House", "Mi Quang Corner",
    ],
    takeout: ["Banh Mi Tre Vang", "Spring Roll Stand", "Banh Mi Co Tuyet", "Banh Mi & Tea"],
    cafe: ["Ca Phe Phin House", "Ca Phe Song Huong", "Condensed Milk Coffee", "Café Da Lat Pines"],
    "bakery-cafe": ["Pandan Bakery", "Banh Bong Lan Bakery"],
    supermarket: ["Hoa Mai Supermarket", "Cuu Long Food Mart"],
    "small-grocer": ["Tan Loc Grocers", "Rau Muong Market"],
    greengrocer: ["Rambutan Fruit Market"],
    "specialty-food": ["Nuoc Mam Foods"],
    tailor: ["Ao Dai Lan Tailoring"],
    repair: ["Bao's Watch and Jewellery Repair"],
    "martial-arts": ["Vovinam Hall"],
  },
};

export const FILIPINO: Community = {
  surnames: [
    "Aquino", "Bautista", "Buenaventura", "Castillo", "Cruz", "De Guzman", "Dela Cruz", "Del Rosario", "Dizon",
    "Domingo", "Evangelista", "Ignacio", "Manalo", "Mendoza", "Mercado", "Ocampo", "Pangilinan", "Reyes", "Salazar",
    "Soriano", "Tolentino", "Valdez", "Villanueva",
  ],
  given: ["Tess", "Nena", "Lito", "Marites", "Boyet", "Cora", "Rosalinda", "Jun"],
  names: {
    restaurant: [
      "Kusina ni Tess", "Sizzling Sisig House", "Kamayan Table", "Isla Grill", "Kanto Grill", "Palayok Kitchen",
      "Adobo & Rice", "Lola Cora's Kitchen", "Banana Leaf Bangus", "Sinigang House", "Barrio Table",
    ],
    takeout: ["Turo-Turo Corner", "Inihaw Stand", "Silog Stop", "Lumpia & Pancit"],
    cafe: ["Kapeng Barako Café", "Halo-Halo House", "Tambayan Café", "Calamansi Coffee"],
    "bakery-cafe": ["Pandesal House", "Ensaymada Bakery", "Kakanin Corner", "Hopia House"],
    bar: ["Videoke & Pulutan"],
    supermarket: ["Palengke Food Mart", "Luzviminda Foods", "Bahay Kubo Supermarket"],
    "small-grocer": ["Tindahan ni Aling Nena", "Bayanihan Food Mart", "Sari-Sari Corner", "Suman & Suka Grocer"],
    greengrocer: ["Sampaguita Fruit Market"],
    "specialty-food": ["Longganisa & Tocino Meats"],
    salon: ["Salon Dalisay", "Rosalinda Hair and Nails", "Marites Beauty Parlour"],
    barber: ["Boyet's Barbershop"],
    tailor: ["Barong & Terno Tailoring"],
    studio: ["Tinikling & Zumba Studio"],
    recreation: ["Hardcourt Basketball Loft"],
    daycare: ["Tita Cora's Child Care", "Munting Bituin Child Care"],
  },
};

export const THAI: Community = {
  surnames: ["Srisai", "Wongsakul", "Chaiyasit", "Boonmee", "Suwan"],
  given: ["Nid", "Malee"],
  names: {
    restaurant: [
      "Siam Lantern", "Basil & Chili Thai", "Khao Hom Thai", "Som Tum Corner", "Isan Table", "Krua Malee",
      "Lemongrass Row", "Floating Market Thai", "Tamarind Tree Thai", "Holy Basil Rice House",
    ],
    takeout: ["Pad Thai Post", "Sticky Rice Grill"],
    cafe: ["Butterfly Pea Tea Room"],
  },
};

export const TIBETAN: Community = {
  surnames: ["Dolma", "Dorjee", "Gurung", "Lama", "Lhamo", "Norbu", "Rai", "Sherpa", "Tamang", "Thapa", "Tsering", "Wangchuk"],
  given: ["Pema", "Tashi", "Kunga", "Dawa", "Yangchen"],
  names: {
    restaurant: ["Barley Field Kitchen", "Thukpa House", "Snow Lotus Kitchen", "Tashi's Momo Table", "Kathmandu Courtyard", "Shapaley Corner"],
    takeout: ["Momo on King", "Twelve Momo"],
    cafe: ["Butter Tea House", "Prayer Flag Café"],
    "small-grocer": ["Roof of the World Grocers", "Himal Food Store", "Tsampa Food Shop"],
    supermarket: ["Kailash Foods"],
    tailor: ["Pema's Chuba and Alterations"],
    salon: ["Dawa Hair Studio"],
  },
};

export const TAMIL: Community = {
  surnames: [
    "Arumugam", "Balasingam", "Chelliah", "Ganeshan", "Jeyaratnam", "Kandasamy", "Kanagaratnam", "Kumarasamy",
    "Mahendran", "Manoharan", "Murugesu", "Nadarajah", "Navaratnam", "Pathmanathan", "Ponnampalam", "Rajasingham",
    "Ramanathan", "Selvarajah", "Shanmugam", "Sivakumar", "Sivapalan", "Suntharalingam", "Thambirajah",
    "Tharmalingam", "Vigneswaran", "Yogarajah",
  ],
  given: ["Selvi", "Kumar", "Ranjini", "Siva", "Vasantha", "Mala", "Raj", "Anandi"],
  names: {
    restaurant: [
      "Palmyra Leaf Kitchen", "Nallur Vegetarian", "Vaazhai Ilai", "Murunga Kitchen", "Kothu Street",
      "Ceylon Spice Table", "Point Pedro Seafood", "Batticaloa Crab House", "Madurai Mess", "Chettinad Corner",
      "Curry Leaf Corner", "Idli & Sambar House", "Trinco Bay Kitchen", "Karaveddi Kitchen", "Rasam Room",
      "Banana Flower Vegetarian", "Midnight Kothu",
    ],
    takeout: ["Kothu Roti Stop", "Short Eats Corner", "Mutton Rolls & More", "String Hopper Kitchen", "Dosa Window", "Vadai Cart"],
    cafe: ["Ceylon Tea Room", "Kaapi Corner", "Plain Tea & Short Eats", "Filter Coffee House"],
    "bakery-cafe": ["Mullai Bakery", "Thinnai Bake House", "Butter Cake Corner", "Fish Bun Bakery"],
    bar: ["Arrack & Ginger"],
    supermarket: [
      "Vaigai Supermarket", "Kaveri Food Mart", "Palmyrah Supermarket", "Pongal Fresh Foods", "Neithal Supermarket",
      "Kurinji Fresh Market",
    ],
    "small-grocer": ["Vanni Grocers", "Nila Spice Mart", "Thamarai Grocers", "Mullaitivu Foods", "Red Rice Grocers"],
    greengrocer: ["Thottam Fresh Produce", "Green Chili Vegetables", "Jackfruit Corner"],
    "specialty-food": ["Nellai Sweets & Savouries", "Nethili Fish Market", "Seeni Sambol Foods"],
    salon: ["Malligai Beauty Salon", "Kumkum Bridal & Beauty", "Selvi's Threading"],
    tailor: ["Nila Silks & Tailoring", "Pattu Saree Alterations"],
    studio: ["Salangai Dance Studio", "Natyam Dance Studio"],
    "after-school": ["Kalai Arts Academy", "Aruvi Tamil School", "Veena Music and Math"],
    optical: ["Kann Optical"],
    repair: ["Raj Electronics Repair"],
    daycare: ["Poongavanam Child Care"],
  },
};

export const INDIAN: Community = {
  surnames: [
    "Amin", "Bhatt", "Chopra", "Desai", "Iyer", "Joshi", "Kapoor", "Malhotra", "Mehta", "Menon", "Nair", "Pandya",
    "Parikh", "Patel", "Rao", "Reddy", "Shah", "Sharma", "Trivedi", "Verma",
  ],
  given: ["Hema", "Bharti", "Jignesh", "Anil", "Kokila", "Sunita"],
  names: {
    restaurant: [
      "Tiffin & Thali", "Kathiawadi Thali House", "Rasoi Vegetarian", "Mangalore Leaf", "Malabar Coast Kitchen",
      "Cardamom Route", "Jaggery House", "Hyderabadi Dum House", "Brass Pot Kitchen", "Mustard Seed Kitchen",
      "Copper Handi", "Konkan Table", "Marigold Courtyard",
    ],
    takeout: ["Vada Pav Corner", "Chaat Cart", "Frankie Roll Stand", "Pani Puri Post", "Dabeli Stand"],
    cafe: ["Irani Chai Room", "Cutting Chai", "Café Neem Tree"],
    "bakery-cafe": ["Nankhatai Bakery", "Khari & Chai"],
    bar: ["Old Monsoon Lounge"],
    supermarket: ["Rangoli Food Mart", "Desi Harvest Supermarket", "Annapoorna Fresh Foods"],
    "small-grocer": ["Masala Tin Grocers", "Seven Dals Bazaar", "Tulsi Foods", "Bharti Grocers"],
    greengrocer: ["Bitter Melon Produce"],
    "specialty-food": ["Farsan House", "Surti Snacks", "Mukhwas Corner"],
    salon: ["Rang Mehndi & Beauty", "Hema's Threading Studio"],
    tailor: ["Zari Thread Tailoring", "Chaniya Choli House"],
    studio: ["Garba & Bollywood Dance Loft"],
    "after-school": ["Vedic Math Corner"],
  },
};

export const PUNJABI: Community = {
  surnames: [
    "Aujla", "Bains", "Bajwa", "Brar", "Cheema", "Dhaliwal", "Dhillon", "Gill", "Grewal", "Johal", "Khaira", "Mann",
    "Pannu", "Parmar", "Randhawa", "Sandhu", "Sekhon", "Sidhu", "Sohal", "Toor", "Virk",
  ],
  given: ["Jaswinder", "Harpreet", "Balbir", "Simran", "Manjit", "Gurdev"],
  names: {
    restaurant: ["Tawa Tandoor", "Doaba Dhaba", "Five Rivers Tandoori", "Chulha Kitchen", "Dal Makhani House", "Sarson Kitchen", "Malwa Grill", "Charcoal Tandoor"],
    takeout: ["Kulcha Corner", "Paratha Junction", "Pakora Stand", "Roti by the Dozen"],
    cafe: ["Chai Adda", "Karak Corner", "Elaichi Tea House"],
    "bakery-cafe": ["Jalebi Junction", "Barfi House", "Mithai Mahal", "Desi Ghee Sweets"],
    bar: ["Tumbi Lounge"],
    supermarket: ["Panj Aab Supermarket", "Sutlej Food Mart", "Haveli Fresh Foods"],
    "small-grocer": ["Atta Chakki Grocers", "Phulkari Foods", "Mandi Bazaar"],
    greengrocer: ["Sabzi Mandi Fresh"],
    "specialty-food": ["Dahi Dairy"],
    salon: ["Noor Threading & Beauty", "Simran's Bridal Studio"],
    barber: ["Sharp Turn Barbers"],
    tailor: ["Patiala Suits & Tailoring", "Phulkari Boutique and Alterations"],
    "martial-arts": ["Akhara Wrestling Club"],
    studio: ["Bhangra Beat Studio"],
    repair: ["Highway Star Truck Radio and Phone Repair"],
  },
};

export const PAKISTANI: Community = {
  surnames: [
    "Akhtar", "Anwar", "Baig", "Chaudhry", "Farooqi", "Iqbal", "Khan", "Malik", "Mirza", "Qureshi", "Rana", "Rashid",
    "Raza", "Saeed", "Sheikh", "Siddiqui", "Zaidi",
  ],
  given: ["Bilal", "Nasreen", "Shabana", "Imran", "Farida"],
  names: {
    restaurant: ["Karahi Nights", "Anarkali Grill", "Handi House", "Burns Road Barbecue", "Clifton Beach Grill", "Haleem House", "Peshawari Charcoal Grill", "Seekh Street"],
    takeout: ["Bun Kebab Stand", "Paratha Roll Counter", "Chapli Kebab Window"],
    cafe: ["Doodh Patti House", "Kashmiri Pink Tea Room"],
    "bakery-cafe": ["Cake Rusk Bakery", "Nimko & Sweets"],
    supermarket: ["Mehran Supermarket", "Ravi Halal Supermarket"],
    "small-grocer": ["Chaman Halal Grocers", "Basmati Bazaar"],
    greengrocer: ["Anwar Ratol Mango Market"],
    "specialty-food": ["Halal Block Butchers", "Sindh Halal Meats"],
    salon: ["Shabana's Beauty Parlour"],
    tailor: ["Shalwar Kameez Tailoring", "Lahori Gate Tailors"],
    recreation: ["Indoor Wicket Cricket Centre"],
  },
};

export const AFGHAN: Community = {
  surnames: ["Ahmadzai", "Amiri", "Barakzai", "Durrani", "Ghafari", "Haidari", "Hakimi", "Karimi", "Noorzai", "Popal", "Qaderi", "Sarwari", "Wardak", "Yousufzai"],
  given: ["Zahra", "Wali", "Nadia", "Farid"],
  names: {
    restaurant: ["Herat Kebab House", "Qabuli Kitchen", "Band-e-Amir Grill", "Panjshir Grill", "Mantu House", "Chainaki House"],
    takeout: ["Bolani Stand", "Shor Bazaar Kebab"],
    cafe: ["Green Tea & Noql"],
    "bakery-cafe": ["Khasa Naan Bakery", "Bolani Bake House"],
    supermarket: ["Ariana Halal Foods", "Shamali Supermarket"],
    "small-grocer": ["Kishmish Grocers", "Kabul River Foods"],
    "specialty-food": ["Laghman Halal Meats"],
    tailor: ["Nadia's Embroidery and Alterations"],
    barber: ["Farid's Barber Shop"],
  },
};

export const BENGALI: Community = {
  surnames: ["Alam", "Biswas", "Chowdhury", "Das", "Haque", "Hossain", "Karim", "Miah", "Mollah", "Rahman", "Sarker", "Sikder", "Talukder", "Uddin"],
  given: ["Shirin", "Kamal", "Nasima", "Rafiq", "Mitali"],
  names: {
    restaurant: ["Padma Kitchen", "Hilsa House", "Kacchi Biryani Ghar", "Meghna Grill", "Bhorta Bari", "Shapla Table", "Sundarban Grill", "Panta Kitchen"],
    takeout: ["Fuchka Stand", "Jhalmuri Corner", "Mughlai Paratha Counter"],
    cafe: ["Cha Adda", "Malai Tea House"],
    "bakery-cafe": ["Mishti Bari", "Rosh Malai Sweets", "Bakarkhani Bakery"],
    supermarket: ["Surma Supermarket", "Shonar Fresh Foods"],
    "small-grocer": ["Ilish Grocers", "Boishakhi Foods", "Noakhali Halal Grocers"],
    greengrocer: ["Lau & Kumro Vegetables"],
    "specialty-food": ["Karnaphuli Fish Bazaar"],
    salon: ["Mitali Beauty Parlour"],
    tailor: ["Jamdani Tailors", "Nakshi Alterations"],
    "after-school": ["Nazrul Music and Reading Circle"],
    daycare: ["Shishu Bari Child Care"],
  },
};

export const PERSIAN: Community = {
  surnames: [
    "Ahmadi", "Akbari", "Amini", "Azizi", "Bahrami", "Ebrahimi", "Farahani", "Ghasemi", "Golestani", "Hosseini",
    "Jafari", "Kazemi", "Khosravi", "Mehrabi", "Moradi", "Naderi", "Nazari", "Parsa", "Rahimi", "Rostami", "Sadeghi",
    "Safavi", "Shahbazi", "Vaziri", "Yazdani", "Zamani",
  ],
  given: ["Shirin", "Dariush", "Mahtab", "Kamran", "Laleh", "Nasrin", "Arash"],
  names: {
    restaurant: [
      "Zereshk Kitchen", "Sofreh Grill", "Alborz Grill", "Saffron Steam", "Kandoo Charcoal Grill", "Naqsh Table",
      "Tahdig House", "Dizi & Sangak", "Caspian Fish Kitchen", "Bademjan Table", "Kashk Kitchen", "Koobideh Corner",
    ],
    takeout: ["Kuku Sandwich Bar", "Sosis Bandari Stand", "Koobideh by the Skewer"],
    cafe: ["Café Yalda", "Saffron Samovar", "Chai & Noghl", "Café Laleh", "Café Kooche"],
    "bakery-cafe": ["Barbari Bread House", "Sangak Oven", "Taftoon Bakery", "Rosewater Pastry", "Noon Khamei Pastry"],
    bar: ["Shahrzad Lounge"],
    supermarket: ["Damavand Supermarket", "Parsian Fresh Market", "Zayandeh Foods"],
    "small-grocer": ["Bahar Fine Foods", "Anar Fresh Market", "Lavashak & Nuts"],
    greengrocer: ["Bagh Fruit Market", "Golab Fruit & Nuts"],
    "specialty-food": ["Pesteh Saffron House", "Zeytoon Olive and Pickle"],
    salon: ["Salon Shirin", "Mahtab Beauty Lounge", "Nasrin Hair Design"],
    barber: ["Arash Barbershop", "Barber Dariush"],
    studio: ["Pars Pilates"],
    "after-school": ["Rumi Learning Centre", "Setar Music School"],
    preschool: ["Shokoofeh Montessori"],
    optical: ["Didar Optical"],
  },
};

export const ARABIC: Community = {
  surnames: [
    "Abboud", "Boutros", "Dagher", "El-Masri", "Farhat", "Ghanem", "Haddad", "Hanna", "Khalil", "Khoury", "Mansour",
    "Mikhail", "Najjar", "Rizk", "Saab", "Sabbagh", "Salameh", "Shaheen", "Tannous", "Tawfik", "Younan", "Zaher",
  ],
  given: ["Samir", "Hala", "Rima", "Nabil", "Salwa", "Yousef"],
  names: {
    restaurant: [
      "Beit Zaytoun", "Halab Grill House", "Levant Table", "Sidon Grill", "Mezze Courtyard", "Baalbek Grill",
      "Koshary Corner", "Jasmine Courtyard", "Mosul Kebab House", "Nile Delta Kitchen", "Kibbeh House", "Aleppo Pepper Kitchen",
    ],
    takeout: ["Shawarma Yard", "Saj Oven", "Falafel Basket", "Manakish Oven", "Ful & Falafel", "Garlic Sauce Shawarma"],
    cafe: ["Dallah Coffee House", "Mocha Port Coffee", "Café Yasmine", "Cardamom Coffee House"],
    "bakery-cafe": ["Zaatar Oven", "Knafeh House", "Baklawa Tray", "Kaak Oven", "Maamoul Bakery"],
    bar: ["Oud Lounge"],
    supermarket: ["Barada Supermarket", "Al Rafidain Supermarket", "Olive Mountain Foods"],
    "small-grocer": ["Dukan Al Hara", "Sham Grocery", "Tigris Foods", "Freekeh Foods"],
    greengrocer: ["Jaffa Orange Fruit Market"],
    "specialty-food": ["Akkawi Cheese Shop", "Roastery Bzouri Nuts", "Bekaa Halal Meats"],
    salon: ["Salon Rima"],
    barber: ["Samir's Barbershop", "Abu Yousef Barbers"],
    pharmacy: ["Lotus Nile Pharmacy"],
    optical: ["Noor Optical"],
  },
};
