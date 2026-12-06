// Each kind of shop gets its own catalogue wording, fields and bot behaviour.
// To add a new kind of business, add an entry here; the dashboard and the bot
// pick it up automatically.

export type BusinessTypeId = "bakery" | "clothing" | "grocery" | "laundry" | "restaurant" | "other";

export type BusinessType = {
  id: BusinessTypeId;
  label: string;
  /** What one catalogue entry is called. */
  itemWord: string;
  /** Show the stock quantity box? */
  tracksStock: boolean;
  stockHint: string;
  /** Show the unit field (per kg, per piece...)? */
  usesUnit: boolean;
  unitSuggestions: string[];
  /** Heading and help for the options table. */
  optionsLabel: string;
  optionsHelp: string;
  optionExamples: { name: string; stock?: string; price?: string }[];
  /** Whether options usually have their own price (e.g. 500g vs 1kg cake). */
  optionsHavePrice: boolean;
  /** Whether each option usually has its own stock (e.g. shirt colours). */
  optionsHaveStock: boolean;
  namePlaceholder: string;
  descriptionPlaceholder: string;
  categoryPlaceholder: string;
  sampleBulk: string;
  /** Extra things the bot must collect before placing an order. */
  orderQuestions: string[];
  /** Words for delivery: "delivery", "pickup and drop"... */
  deliveryWord: string;
  /** Extra selling advice for the AI. */
  botTips: string;
};

const base = {
  tracksStock: true,
  stockHint: "Leave empty for unlimited.",
  usesUnit: false,
  unitSuggestions: [] as string[],
  optionsHavePrice: false,
  optionsHaveStock: true,
  deliveryWord: "delivery",
};

export const BUSINESS_TYPES: Record<BusinessTypeId, BusinessType> = {
  bakery: {
    ...base,
    id: "bakery",
    label: "Bakery and cakes",
    itemWord: "Item",
    tracksStock: false,
    stockHint: "Most cakes are made to order, so leave this empty. Fill it for ready items like cookies.",
    optionsLabel: "Sizes / weights",
    optionsHelp: "Add each size with its own price, e.g. 500 g and 1 kg. Leave price empty to use the main price.",
    optionExamples: [
      { name: "500 g", price: "450" },
      { name: "1 kg", price: "850" },
      { name: "2 kg", price: "1600" },
    ],
    optionsHavePrice: true,
    optionsHaveStock: false,
    namePlaceholder: "Chocolate truffle cake",
    descriptionPlaceholder: "Eggless, dark chocolate ganache, serves 8 to 10 (1 kg). 24 hours notice.",
    categoryPlaceholder: "Cakes",
    sampleBulk:
      "Chocolate truffle cake 1kg, 850, Cakes, Eggless, serves 8-10\nRed velvet cake 500g, 650, Cakes, Cream cheese frosting\nBrownie box of 6, 420, Brownies, Walnut brownies",
    orderQuestions: [
      "size/weight",
      "eggless or with egg (if the shop offers both)",
      "message to write on the cake (if it's a cake)",
      "delivery date and time",
    ],
    botTips:
      "Cakes are usually made to order: always confirm the delivery date and time and check it respects any notice period in the shop's instructions.",
  },
  clothing: {
    ...base,
    id: "clothing",
    label: "Clothing and boutique",
    itemWord: "Product",
    stockHint: "Used only if the product has no colours or sizes below.",
    optionsLabel: "Colours / sizes",
    optionsHelp: "One row per colour or size, with how many you have. Leave stock empty for unlimited. Add a photo for each colour, or make them all from one photo below.",
    optionExamples: [
      { name: "Red - M", stock: "2" },
      { name: "Red - L", stock: "1" },
      { name: "Navy blue - M", stock: "3" },
    ],
    namePlaceholder: "Cotton printed kurti",
    descriptionPlaceholder: "Pure cotton, hand block print, length 44 inches. Machine wash.",
    categoryPlaceholder: "Kurtis",
    sampleBulk:
      "Cotton printed kurti, 799, Kurtis, Pure cotton block print\nSilk saree, 2499, Sarees, Banarasi silk with blouse piece\nLinen shirt, 999, Shirts, Regular fit",
    orderQuestions: ["colour", "size (offer the size chart from the description if any)"],
    botTips:
      "Customers often ask about fit, fabric and washing; answer from the description. Offer to send the photo of the exact colour. Mention exchange/return rules only if the shop's instructions state them.",
  },
  grocery: {
    ...base,
    id: "grocery",
    label: "Grocery / kirana",
    itemWord: "Item",
    usesUnit: true,
    unitSuggestions: ["per kg", "per 500 g", "per litre", "per packet", "per piece", "per dozen"],
    optionsLabel: "Pack sizes / brands",
    optionsHelp: "Optional. e.g. 1 kg and 5 kg packs with their own price.",
    optionExamples: [
      { name: "1 kg pack", price: "65" },
      { name: "5 kg pack", price: "310" },
    ],
    optionsHavePrice: true,
    optionsHaveStock: false,
    namePlaceholder: "Toor dal",
    descriptionPlaceholder: "Unpolished, Tata Sampann",
    categoryPlaceholder: "Dals and pulses",
    sampleBulk: "Toor dal 1kg, 165, Dals, Unpolished\nAmul butter 500g, 285, Dairy, Salted\nAashirvaad atta 5kg, 310, Atta and flour, Whole wheat",
    orderQuestions: ["quantity of each item", "preferred delivery time slot"],
    botTips:
      "Customers often send a long list in one message. Add every item you can find to the cart, then list anything you couldn't match and ask about it. Suggest the closest available item if something is out of stock.",
  },
  laundry: {
    ...base,
    id: "laundry",
    label: "Laundry and dry cleaning",
    itemWord: "Service",
    tracksStock: false,
    stockHint: "",
    usesUnit: true,
    unitSuggestions: ["per piece", "per kg", "per pair", "per set"],
    optionsLabel: "Service types",
    optionsHelp: "e.g. Wash and iron, Dry clean, Steam iron, each with its own price.",
    optionExamples: [
      { name: "Wash and iron", price: "30" },
      { name: "Dry clean", price: "120" },
      { name: "Steam iron only", price: "15" },
    ],
    optionsHavePrice: true,
    optionsHaveStock: false,
    namePlaceholder: "Shirt / T-shirt",
    descriptionPlaceholder: "Ready in 48 hours. Express same day at double price.",
    categoryPlaceholder: "Men's wear",
    sampleBulk:
      "Shirt wash and iron, 30, Daily wear, Per piece\nSaree dry clean, 250, Dry clean, Per piece\nBedsheet wash, 60, Household, Per piece\nWash and fold by weight, 80, Bulk, Per kg",
    orderQuestions: [
      "which garments and how many of each (the quantity is the number of pieces or kg)",
      "service type for each (wash and iron, dry clean...)",
      "pickup date and time slot",
      "pickup address (also used to drop back)",
    ],
    deliveryWord: "pickup and drop",
    botTips:
      "This is a service, not a product: the customer books a pickup. Totals are estimates if the price is per kg; say the final bill is confirmed after weighing. Never promise stain removal.",
  },
  restaurant: {
    ...base,
    id: "restaurant",
    label: "Restaurant / tiffin / cloud kitchen",
    itemWord: "Dish",
    tracksStock: false,
    stockHint: "",
    optionsLabel: "Portions / variants",
    optionsHelp: "e.g. Half and Full plate with their own price. Use the On/Paused button for today's availability.",
    optionExamples: [
      { name: "Half", price: "160" },
      { name: "Full", price: "290" },
    ],
    optionsHavePrice: true,
    optionsHaveStock: false,
    namePlaceholder: "Paneer butter masala",
    descriptionPlaceholder: "Veg. Mildly spicy, rich tomato gravy. Serves 2 (full).",
    categoryPlaceholder: "Main course",
    sampleBulk:
      "Paneer butter masala, 290, Main course, Veg, serves 2\nVeg thali, 180, Thali, 2 sabzi dal rice 3 roti\nGulab jamun (2 pcs), 60, Desserts, Veg",
    orderQuestions: ["portion size", "veg/non-veg or spice level if relevant", "delivery time (now or scheduled)"],
    botTips: "Mention veg/non-veg clearly. Suggest a drink or dessert once, not repeatedly.",
  },
  other: {
    ...base,
    id: "other",
    label: "Other",
    itemWord: "Product",
    usesUnit: true,
    unitSuggestions: ["per piece", "per kg", "per pack"],
    optionsLabel: "Options (colour, size, type...)",
    optionsHelp: "Optional. Each option can have its own stock and price.",
    optionExamples: [
      { name: "Small", stock: "", price: "" },
      { name: "Large", stock: "", price: "" },
    ],
    optionsHavePrice: true,
    namePlaceholder: "Product name",
    descriptionPlaceholder: "What it is, size, material...",
    categoryPlaceholder: "Category",
    sampleBulk: "Product one, 199, Category, Short description\nProduct two, 349, Category, Short description",
    orderQuestions: [],
    botTips: "",
  },
};

export const BUSINESS_TYPE_LIST = Object.values(BUSINESS_TYPES);

export function businessType(id: string | null | undefined): BusinessType {
  return BUSINESS_TYPES[(id as BusinessTypeId) ?? "other"] ?? BUSINESS_TYPES.other;
}
