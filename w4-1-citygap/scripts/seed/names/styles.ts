import type { SegmentId } from "../../../src/lib/types";

interface Style {
  /** Weights for the ways this trade names itself. */
  bank: number;
  owner: number;
  place: number;
  number?: number;
  ownerPatterns: readonly string[];
  placeSuffixes: readonly string[];
  numberPatterns?: readonly string[];
}

/** How each trade tends to name itself: dentists after people and corners, cafés after anything. */
export const STYLES: Record<SegmentId, Style> = {
  supermarket: {
    bank: 0.74, owner: 0.1, place: 0.16,
    ownerPatterns: ["{family} Foods", "{family} Supermarket", "{family} Brothers Market", "{family} & Sons Foods"],
    placeSuffixes: ["Fresh Market", "Supermarket", "Food Mart", "Foods", "Fresh Foods"],
  },
  "small-grocer": {
    bank: 0.7, owner: 0.12, place: 0.18,
    ownerPatterns: ["{family} Grocers", "{family} Fine Foods", "{family} & Daughters Grocery", "{given}'s Pantry"],
    placeSuffixes: ["Grocery", "Provisions", "Food Market", "Pantry"],
  },
  greengrocer: {
    bank: 0.7, owner: 0.14, place: 0.16,
    ownerPatterns: ["{family} Produce", "{family} Fruit Market", "{family} Brothers Fruit"],
    placeSuffixes: ["Fruit Market", "Produce", "Fruit and Flowers"],
  },
  "specialty-food": {
    bank: 0.76, owner: 0.14, place: 0.1,
    ownerPatterns: ["{family} Fine Meats", "{family} Butcher Shop", "{family} Fish Market", "{family} & Sons Butchers"],
    placeSuffixes: ["Butchers", "Fish Market", "Cheese Shop", "Bulk Foods"],
  },
  convenience: {
    bank: 0.62, owner: 0.1, place: 0.28,
    ownerPatterns: ["{given}'s Variety", "{family} Variety", "{given}'s Corner Store"],
    placeSuffixes: ["Variety", "Convenience", "Mini Mart", "Milk"],
  },
  cafe: {
    bank: 0.78, owner: 0.03, place: 0.11, number: 0.08,
    ownerPatterns: ["{given}'s Café", "Café {given}", "{given} & Co. Coffee"],
    placeSuffixes: ["Coffee", "Espresso", "Coffee Bar", "Coffee Roasters"],
    numberPatterns: ["{words} Coffee", "Café {digits}", "{words}", "No. {digits} Espresso"],
  },
  "bakery-cafe": {
    bank: 0.8, owner: 0.1, place: 0.1,
    ownerPatterns: ["{family} Bakery", "{given}'s Cakes", "{family} Pastry Shop"],
    placeSuffixes: ["Bakery", "Bakehouse", "Bread and Coffee"],
  },
  restaurant: {
    bank: 0.86, owner: 0.05, place: 0.06, number: 0.03,
    ownerPatterns: ["{given}'s Kitchen", "{family}'s Table", "{given}'s Place"],
    placeSuffixes: ["Diner", "Grill", "Bistro", "Pizzeria", "Sushi", "Kitchen"],
    numberPatterns: ["{words}", "{words} Kitchen", "Restaurant {digits}"],
  },
  takeout: {
    bank: 0.78, owner: 0.06, place: 0.16,
    ownerPatterns: ["{given}'s Pizza", "{given}'s Burgers", "{given}'s Fish and Chips"],
    placeSuffixes: ["Pizza", "Shawarma", "Burgers", "Fish and Chips", "Sandwich Shop"],
  },
  bar: {
    bank: 0.78, owner: 0.08, place: 0.11, number: 0.03,
    ownerPatterns: ["{family}'s", "{given}'s Tavern", "{family}'s Public House"],
    placeSuffixes: ["Tavern", "Public House", "Tap Room", "Arms"],
    numberPatterns: ["Bar {digits}", "{words}"],
  },
  gym: {
    bank: 0.66, owner: 0.06, place: 0.28,
    ownerPatterns: ["{family} Strength and Conditioning", "{given}'s Gym"],
    placeSuffixes: ["Athletic Club", "Strength", "Barbell Club", "Fitness", "Gym"],
  },
  studio: {
    bank: 0.7, owner: 0.09, place: 0.19, number: 0.02,
    ownerPatterns: ["{family} School of Dance", "{family} Dance Academy", "{given} Pilates", "Yoga with {given}"],
    placeSuffixes: ["Yoga", "Pilates", "Dance Centre", "Cycle Studio", "Hot Yoga", "Barre"],
    numberPatterns: ["Studio {digits}", "{words} Yoga"],
  },
  "martial-arts": {
    bank: 0.62, owner: 0.18, place: 0.2,
    ownerPatterns: ["{family} Martial Arts", "{family} Boxing Club", "{family} Karate", "{family} Jiu-Jitsu", "{family} Taekwondo"],
    placeSuffixes: ["Jiu-Jitsu", "Boxing Club", "Martial Arts", "Karate", "Judo Club", "Muay Thai"],
  },
  recreation: {
    bank: 0.74, owner: 0.02, place: 0.24,
    ownerPatterns: ["{family} Tennis Academy", "{family} Swim School"],
    placeSuffixes: ["Badminton Centre", "Racquet Club", "Gymnastics", "Bowl", "Swim School", "Climbing"],
  },
  medical: {
    bank: 0.2, owner: 0.26, place: 0.54,
    ownerPatterns: ["{family} Family Practice", "{family} Medical Clinic", "{family} and {partner} Family Medicine", "{family} Pediatrics", "{family} Skin Clinic"],
    placeSuffixes: ["Medical Centre", "Walk-In Clinic", "Family Practice", "Women's Health", "Medical Clinic", "Family Medicine"],
  },
  dental: {
    bank: 0.24, owner: 0.4, place: 0.36,
    ownerPatterns: ["{family} Dental", "{family} Family Dentistry", "{family} and {partner} Dental", "{family} Orthodontics", "{family} Dentistry"],
    placeSuffixes: ["Dental", "Family Dentistry", "Dental Centre", "Orthodontics", "Dental Group"],
  },
  physio: {
    bank: 0.36, owner: 0.22, place: 0.42,
    ownerPatterns: ["{family} Physiotherapy", "{family} Chiropractic", "{family} Sports Rehab"],
    placeSuffixes: ["Physiotherapy", "Rehab", "Sports Medicine", "Chiropractic", "Physio"],
  },
  optical: {
    bank: 0.46, owner: 0.3, place: 0.24,
    ownerPatterns: ["{family} Optical", "{family} Optometry", "{family} Eye Care", "{family} & {partner} Opticians"],
    placeSuffixes: ["Optical", "Eye Care", "Optometry", "Vision Centre"],
  },
  salon: {
    bank: 0.62, owner: 0.24, place: 0.14,
    ownerPatterns: ["{given}'s Hair Salon", "Hair by {given}", "Salon {given}", "{given} Hair and Nails"],
    placeSuffixes: ["Hair Studio", "Nails", "Hair and Beauty", "Beauty Bar"],
  },
  barber: {
    bank: 0.58, owner: 0.3, place: 0.12,
    ownerPatterns: ["{given}'s Barbershop", "{family} & Sons Barbershop", "{family} Barbers"],
    placeSuffixes: ["Barbershop", "Barbers"],
  },
  spa: {
    bank: 0.68, owner: 0.12, place: 0.2,
    ownerPatterns: ["{family} Massage Therapy", "{given}'s Skin Care"],
    placeSuffixes: ["Massage Therapy", "Day Spa", "Wellness Spa", "Reflexology"],
  },
  laundromat: {
    bank: 0.44, owner: 0.1, place: 0.46,
    ownerPatterns: ["{family} Coin Laundry", "{given}'s Laundromat", "{family} Laundry"],
    placeSuffixes: ["Coin Laundry", "Laundromat", "Coin Wash", "Wash and Fold", "Laundry"],
  },
  "dry-cleaner": {
    bank: 0.4, owner: 0.22, place: 0.38,
    ownerPatterns: ["{family} Cleaners", "{given}'s Dry Cleaning", "{family} & Sons Cleaners"],
    placeSuffixes: ["Cleaners", "Dry Cleaning", "Valet Cleaners"],
  },
  tailor: {
    bank: 0.5, owner: 0.38, place: 0.12,
    ownerPatterns: ["{family} Tailoring", "{given}'s Alterations", "{family} Custom Tailors", "{family} & Daughter Alterations", "{given} the Tailor"],
    placeSuffixes: ["Alterations", "Tailors"],
  },
  repair: {
    bank: 0.44, owner: 0.32, place: 0.24,
    ownerPatterns: ["{family} Shoe Repair", "{family} Appliance Repair", "{given}'s Watch Repair", "{family} TV and Appliance", "{given}'s Shoe Repair"],
    placeSuffixes: ["Shoe Repair", "Appliance Repair", "Phone Repair", "Watch and Jewellery Repair", "Appliance Service"],
  },
  pharmacy: {
    bank: 0.34, owner: 0.22, place: 0.44,
    ownerPatterns: ["{family} Pharmacy", "{family} Drug Mart", "{family} Family Pharmacy", "{family} & {partner} Pharmacy"],
    placeSuffixes: ["Pharmacy", "Drug Mart", "Medical Pharmacy", "Compounding Pharmacy", "Village Pharmacy"],
  },
  daycare: {
    bank: 0.62, owner: 0.06, place: 0.32,
    ownerPatterns: ["Miss {given}'s Child Care", "{given}'s Place Child Care"],
    placeSuffixes: ["Child Care Centre", "Early Learning Centre", "Day Nursery", "Children's Centre", "Child Care"],
  },
  preschool: {
    bank: 0.62, owner: 0.05, place: 0.33,
    ownerPatterns: ["{family} Montessori"],
    placeSuffixes: ["Montessori", "Nursery School", "Cooperative Preschool", "Preschool"],
  },
  "after-school": {
    bank: 0.66, owner: 0.12, place: 0.22,
    ownerPatterns: ["{family} School of Music", "{family} Music Studio", "{given}'s Art Room"],
    placeSuffixes: ["After School Club", "Music School", "Tutoring", "Learning Centre", "Art School"],
  },
};
