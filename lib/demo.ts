// Demo shops with sample products and drawn photos (public/demo/...).
// Open them at /shop/demo-clothing, /shop/demo-bakery, ... No database needed.
// scripts/add-demo-products.mjs can copy the clothing samples into your own shop.
import type { Product, Variant } from "./types";

export type DemoShop = {
  slug: string;
  business_type: string;
  name: string;
  city: string;
  description: string;
  hours: string;
  delivery_fee: number;
  delivery_areas: string;
  shop_phone: string;
  instagram: string;
  offers: string;
  products: (Omit<Product, "shop_id"> & { created_at: string })[];
};

type Seed = {
  name: string;
  category: string;
  price: number;
  description: string;
  image: string;
  unit?: string;
  stock?: number | null;
  variants?: Variant[];
};

/** Colour x size options. Each colour has its own photo. stock(colour, size) = how many. */
function colourSizes(
  folder: string,
  colours: [string, string][],
  sizes: string[],
  stock: (c: number, s: number) => number | null,
  price?: (size: string) => number | null
): Variant[] {
  return colours.flatMap(([colour, file], ci) =>
    sizes.map((size, si) => ({
      name: sizes.length === 1 ? colour : `${colour} / ${size}`,
      stock: stock(ci, si),
      price: price ? price(size) : null,
      image_url: `/demo/${folder}/${file}.jpg`,
    }))
  );
}
const sized = (sizes: [string, number | null][], stock: number | null = null): Variant[] =>
  sizes.map(([name, price]) => ({ name, stock, price }));

function build(slug: string, folder: string, seeds: Seed[]): DemoShop["products"] {
  return seeds.map((s, i) => ({
    id: `${slug}-${i + 1}`,
    name: s.name,
    description: s.description,
    category: s.category,
    price: s.price,
    image_url: `/demo/${folder}/${s.image}.jpg`,
    in_stock: true,
    stock_qty: s.stock ?? null,
    variants: s.variants ?? [],
    unit: s.unit ?? "",
    // Newest first = order listed here.
    created_at: new Date(Date.UTC(2026, 10, 28) - i * 3600_000).toISOString(),
  }));
}

const S = ["S", "M", "L", "XL"];

export const CLOTHING_SEEDS: Seed[] = [
  {
    name: "Rayon Floral Kurti",
    category: "Kurtis",
    price: 649,
    description: "Soft rayon, straight fit, 3/4 sleeves, 44 inch length. Machine wash cold.",
    image: "kurti-mustard",
    variants: colourSizes("clothing", [["Mustard", "kurti-mustard"], ["Teal", "kurti-teal"], ["Pink", "kurti-pink"]], S, (c, s) => (c === 2 && s === 3 ? 0 : 3 + ((c + s) % 3))),
  },
  {
    name: "Anarkali Suit with Dupatta",
    category: "Suits",
    price: 1499,
    description: "Flared georgette anarkali with gold buti print, matching pants and dupatta. Dry clean.",
    image: "anarkali-maroon",
    variants: colourSizes("clothing", [["Maroon", "anarkali-maroon"], ["Navy", "anarkali-navy"], ["Bottle green", "anarkali-green"]], ["M", "L", "XL"], (c, s) => (c === 1 && s === 0 ? 1 : 2 + s)),
  },
  {
    name: "Bridal Lehenga Set",
    category: "Bridal",
    price: 12999,
    description: "Heavy zari border lehenga with blouse piece and net dupatta. Free size, stitched to measure in 7 days.",
    image: "lehenga-red",
    variants: colourSizes("clothing", [["Red", "lehenga-red"], ["Rani pink", "lehenga-pink"]], ["Free size"], (c) => (c === 0 ? 2 : 1)),
  },
  {
    name: "Cotton Kurta Pant Set",
    category: "Office wear",
    price: 1199,
    description: "Breathable cotton kurta with straight pants. Office ready, wrinkle resistant.",
    image: "kurtaset-grey",
    variants: colourSizes("clothing", [["Grey", "kurtaset-grey"], ["Powder blue", "kurtaset-blue"], ["Black", "kurtaset-black"]], [...S, "XXL"], (c, s) => (s === 4 ? 1 : 4), (size) => (size === "XXL" ? 1299 : null)),
  },
  {
    name: "Chikankari Kurti",
    category: "Kurtis",
    price: 899,
    description: "Hand embroidered Lucknowi chikankari on cotton. Comes with a slip.",
    image: "chikan-white",
    variants: colourSizes("clothing", [["White", "chikan-white"], ["Peach", "chikan-peach"]], ["M", "L"], (c, s) => (c === 1 && s === 1 ? 0 : 3)),
  },
  {
    name: "Banarasi Silk Saree",
    category: "Sarees",
    price: 3499,
    description: "Pure Banarasi silk with zari pallu and unstitched blouse piece. 6.3 m.",
    image: "saree-purple",
    variants: colourSizes("clothing", [["Purple", "saree-purple"], ["Red", "saree-red"], ["Green", "saree-green"]], ["Free size"], () => 2),
  },
  {
    name: "Palazzo Suit Set",
    category: "Suits",
    price: 1099,
    description: "Short kurti with flowy palazzo. Rayon. Easy everyday wear.",
    image: "palazzo-yellow",
    variants: colourSizes("clothing", [["Yellow", "palazzo-yellow"], ["Lavender", "palazzo-lavender"]], ["M", "L", "XL"], () => 3),
  },
  {
    name: "Printed Chiffon Dupatta",
    category: "Dupattas",
    price: 349,
    description: "2.25 m chiffon dupatta with tassels. Goes with any plain suit.",
    image: "dupatta-pink",
    variants: colourSizes("clothing", [["Pink", "dupatta-pink"], ["Orange", "dupatta-orange"], ["Sky blue", "dupatta-sky"]], ["Free size"], () => 6),
  },
  {
    name: "Straight Cotton Kurti",
    category: "Kurtis",
    price: 499,
    description: "Everyday cotton kurti with dotted print. Pocket on both sides.",
    image: "kurti-blue",
    variants: colourSizes("clothing", [["Indigo", "kurti-blue"]], S, (_c, s) => (s === 0 ? 0 : 2)),
  },
];

export const DEMO_SHOPS: DemoShop[] = [
  {
    slug: "demo-clothing",
    business_type: "clothing",
    name: "Rang Boutique",
    city: "Jaipur",
    description: "Kurtis, suits, sarees and bridal wear. Free alteration on every suit.",
    hours: "11 AM to 9 PM, closed Tuesday",
    delivery_fee: 99,
    delivery_areas: "All of Jaipur. Shipping across India in 5 to 7 days.",
    shop_phone: "9800000001",
    instagram: "@rangboutique.demo",
    offers: "Wedding season: free dupatta with every suit above ₹1,400",
    products: build("demo-clothing", "clothing", CLOTHING_SEEDS),
  },
  {
    slug: "demo-bakery",
    business_type: "bakery",
    name: "Sweet Crumbs Bakery",
    city: "Pune",
    description: "Home bakery. 100% eggless. Cakes need 24 hours notice.",
    hours: "9 AM to 10 PM",
    delivery_fee: 40,
    delivery_areas: "Kothrud, Karve Nagar, Warje. Pickup also available.",
    shop_phone: "9800000002",
    instagram: "@sweetcrumbs.demo",
    offers: "Free name on cake for birthdays. 10% off on orders above ₹1,000.",
    products: build("demo-bakery", "bakery", [
      { name: "Chocolate Truffle Cake", category: "Cakes", price: 550, image: "cake-choco", description: "Rich Belgian chocolate ganache. Eggless.", variants: sized([["500 g", 550], ["1 kg", 999], ["2 kg", 1899]]) },
      { name: "Birthday Fruit Cake", category: "Cakes", price: 650, image: "cake-birthday", description: "Vanilla sponge with fresh strawberries and cream. Candles included.", variants: sized([["500 g", 650], ["1 kg", 1199]]) },
      { name: "Red Velvet Cupcakes", category: "Cupcakes", price: 299, unit: "box of 6", image: "cupcake", description: "Cream cheese frosting. Box of 6.", variants: sized([["Box of 6", 299], ["Box of 12", 549]]) },
      { name: "Choco Chip Cookies", category: "Cookies", price: 180, unit: "250 g", image: "cookies", description: "Crunchy outside, chewy inside. Made with butter." },
      { name: "Glazed Doughnuts", category: "Pastries", price: 240, unit: "pack of 4", image: "doughnut", description: "Soft doughnuts with chocolate and strawberry glaze." },
      { name: "Butter Croissant", category: "Pastries", price: 90, unit: "per piece", image: "croissant", description: "Flaky, layered, baked fresh every morning.", stock: 12 },
      { name: "Whole Wheat Bread", category: "Breads", price: 60, unit: "400 g loaf", image: "bread", description: "No maida. Soft sandwich loaf.", stock: 8 },
      { name: "Custard Pudding", category: "Desserts", price: 120, unit: "per cup", image: "pudding", description: "Caramel custard, eggless.", stock: 0 },
    ]),
  },
  {
    slug: "demo-grocery",
    business_type: "grocery",
    name: "Sharma Kirana Store",
    city: "Indore",
    description: "Daily groceries delivered in 30 minutes. Pay by UPI or cash on delivery.",
    hours: "7 AM to 10 PM",
    delivery_fee: 20,
    delivery_areas: "Vijay Nagar, Palasia, Saket. Free delivery above ₹500.",
    shop_phone: "9800000003",
    instagram: "",
    offers: "Free delivery on orders above ₹500",
    products: build("demo-grocery", "grocery", [
      { name: "Basmati Rice", category: "Rice and atta", price: 129, unit: "per kg", image: "rice", description: "Long grain, aged basmati.", variants: sized([["1 kg", 129], ["5 kg", 599]]) },
      { name: "Whole Wheat Atta", category: "Rice and atta", price: 275, unit: "5 kg bag", image: "atta", description: "Chakki fresh atta.", variants: sized([["5 kg", 275], ["10 kg", 529]]) },
      { name: "Toor Dal", category: "Dal and pulses", price: 165, unit: "per kg", image: "dal", description: "Unpolished toor dal." },
      { name: "Kachi Ghani Mustard Oil", category: "Oil and ghee", price: 189, unit: "1 litre", image: "oil", description: "Cold pressed mustard oil.", stock: 20 },
      { name: "Desi Ghee", category: "Oil and ghee", price: 349, unit: "500 ml", image: "ghee", description: "Pure cow ghee.", stock: 0 },
      { name: "Assam Tea", category: "Tea and coffee", price: 145, unit: "250 g", image: "tea", description: "Strong CTC tea.", variants: sized([["250 g", 145], ["500 g", 279]]) },
      { name: "Raw Honey", category: "Breakfast", price: 220, unit: "500 g", image: "honey", description: "Unprocessed forest honey." },
      { name: "Roasted Peanuts", category: "Snacks", price: 60, unit: "200 g", image: "peanuts", description: "Salted and roasted." },
      { name: "Sugar", category: "Daily essentials", price: 48, unit: "per kg", image: "sugar", description: "Fine grain white sugar.", stock: 50 },
    ]),
  },
  {
    slug: "demo-restaurant",
    business_type: "restaurant",
    name: "Spice Route Kitchen",
    city: "Bengaluru",
    description: "North and South Indian home-style food. Cloud kitchen, delivery only.",
    hours: "12 PM to 3 PM, 7 PM to 11 PM",
    delivery_fee: 30,
    delivery_areas: "Koramangala, HSR Layout, BTM",
    shop_phone: "9800000004",
    instagram: "@spiceroute.demo",
    offers: "Lunch combo: any main + 2 rotis + lassi at ₹249 (12 to 3 PM)",
    products: build("demo-restaurant", "restaurant", [
      { name: "Chicken Biryani", category: "Mains", price: 199, image: "biryani", description: "Hyderabadi dum biryani with raita and salan.", variants: sized([["Half", 199], ["Full", 349]]) },
      { name: "Veg Thali", category: "Thalis", price: 180, image: "thali", description: "2 sabzi, dal, rice, 3 rotis, salad and sweet." },
      { name: "Paneer Butter Masala", category: "Mains", price: 220, image: "paneer", description: "Creamy tomato gravy. Pairs with naan.", variants: sized([["Half", 160], ["Full", 220]]) },
      { name: "Masala Dosa", category: "South Indian", price: 110, image: "dosa", description: "Crisp dosa with potato masala, sambar and chutney." },
      { name: "Idli Sambar", category: "South Indian", price: 80, unit: "4 pieces", image: "idli", description: "Soft idlis with sambar and coconut chutney." },
      { name: "Butter Naan", category: "Breads", price: 45, unit: "per piece", image: "naan", description: "Tandoor baked, brushed with butter." },
      { name: "Gulab Jamun", category: "Desserts", price: 70, unit: "2 pieces", image: "jamun", description: "Warm, soaked in cardamom syrup." },
      { name: "Sweet Lassi", category: "Drinks", price: 80, image: "lassi", description: "Thick Punjabi lassi.", variants: sized([["Regular", 80], ["Large", 120]]) },
    ]),
  },
  {
    slug: "demo-laundry",
    business_type: "laundry",
    name: "FreshFold Laundry",
    city: "Hyderabad",
    description: "Free pickup and delivery. Clothes back in 48 hours. Express in 24 hours.",
    hours: "8 AM to 8 PM",
    delivery_fee: 0,
    delivery_areas: "Gachibowli, Madhapur, Kondapur",
    shop_phone: "9800000005",
    instagram: "@freshfold.demo",
    offers: "First order: 20% off on wash and fold",
    products: build("demo-laundry", "laundry", [
      { name: "Wash and Fold", category: "Wash", price: 79, unit: "per kg", image: "wash", description: "Machine wash, dried and folded. Minimum 3 kg." },
      { name: "Wash and Iron", category: "Wash", price: 99, unit: "per kg", image: "washiron", description: "Washed, steam ironed and packed on hangers." },
      { name: "Shirt Ironing", category: "Ironing", price: 15, unit: "per piece", image: "shirt", description: "Steam press for shirts and kurtas." },
      { name: "Saree Dry Clean", category: "Dry clean", price: 250, unit: "per piece", image: "saree", description: "Silk and heavy sarees.", variants: sized([["Cotton or synthetic", 180], ["Silk", 250], ["Heavy work", 450]]) },
      { name: "Suit Dry Clean", category: "Dry clean", price: 399, unit: "per set", image: "suit", description: "Blazer and trousers.", variants: sized([["2 piece", 399], ["3 piece", 549]]) },
      { name: "Blanket Dry Clean", category: "Special care", price: 299, image: "blanket", description: "Blankets and quilts.", variants: sized([["Single", 299], ["Double", 449]]) },
      { name: "Shoe Cleaning", category: "Special care", price: 299, unit: "per pair", image: "shoes", description: "Deep clean for sports and canvas shoes." },
    ]),
  },
];

export const demoShop = (slug: string) => DEMO_SHOPS.find((s) => s.slug === slug) ?? null;
