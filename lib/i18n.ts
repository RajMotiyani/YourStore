// Dashboard language: English or Hindi. The English text is the key, so any string
// without a Hindi line simply stays in English. Use {name} for values.

export type Lang = "en" | "hi";
export const LANG_COOKIE = "db_lang";
export const asLang = (v?: string | null): Lang => (v === "hi" ? "hi" : "en");

const HI: Record<string, string> = {
  // Menu
  Orders: "ऑर्डर",
  Catalogue: "सामान",
  Chats: "चैट",
  "Test bot": "बॉट आज़माएँ",
  "Test the bot": "बॉट आज़माएँ",
  Settings: "सेटिंग्स",
  "Shop page": "दुकान का पेज",
  "Shop page ↗": "दुकान का पेज ↗",
  "My plan": "मेरा प्लान",
  Help: "मदद",
  "Need help? Chat with us": "मदद चाहिए? हमसे चैट करें",
  "Log out": "लॉग आउट",
  Language: "भाषा",

  // Notices
  "WhatsApp is not connected yet.": "WhatsApp अभी जुड़ा नहीं है।",
  "Add your products, try the bot in {test}, then connect WhatsApp in {settings}.":
    "अपना सामान जोड़ें, {test} में बॉट आज़माएँ, फिर {settings} में WhatsApp जोड़ें।",
  "✓ Settings saved.": "✓ सेटिंग्स सेव हो गईं।",

  // Plan banner and page
  "Free trial: {n} days left.": "फ्री ट्रायल: {n} दिन बाकी।",
  "Free trial ends today.": "फ्री ट्रायल आज खत्म हो रहा है।",
  "Then {price} to keep your bot running.": "उसके बाद बॉट चालू रखने के लिए {price}।",
  "Your plan has ended. The bot stays on for {n} more days.": "आपका प्लान खत्म हो गया है। बॉट {n} दिन और चालू रहेगा।",
  "Your bot is paused because the plan has ended. Customers get no replies.":
    "प्लान खत्म होने से आपका बॉट रुका हुआ है। ग्राहकों को जवाब नहीं जा रहे।",
  "Your plan ends in {n} days.": "आपका प्लान {n} दिन में खत्म होगा।",
  "Pay ₹99": "₹99 भरें",
  "₹99 per month": "₹99 प्रति माह",
  "Free trial": "फ्री ट्रायल",
  Active: "चालू",
  "Payment due": "भुगतान बाकी",
  Paused: "रुका हुआ",
  "{n} days left": "{n} दिन बाकी",
  "Ends on {date}": "{date} को खत्म",
  "Ended on {date}": "{date} को खत्म हुआ",
  "Paid until {date}": "{date} तक भुगतान हो चुका",
  "DukaanBot plan": "DukaanBot प्लान",
  "per month": "प्रति माह",
  "What you get": "आपको क्या मिलता है",
  "WhatsApp bot that replies to customers 24×7, in Hindi and English": "WhatsApp बॉट जो ग्राहकों को 24×7 हिंदी और अंग्रेज़ी में जवाब देता है",
  "Your shop page with photos, prices and sizes": "फ़ोटो, दाम और साइज़ के साथ आपकी दुकान का पेज",
  "Orders, UPI payments and delivery updates in one place": "ऑर्डर, UPI पेमेंट और डिलीवरी अपडेट एक जगह",
  "No commission on your sales": "आपकी बिक्री पर कोई कमीशन नहीं",
  "How to pay": "पेमेंट कैसे करें",
  "Online payment is coming soon. For now, pay by UPI and send us the screenshot on WhatsApp. We turn on your month within a few hours.":
    "ऑनलाइन पेमेंट जल्द आ रहा है। अभी के लिए UPI से भुगतान करें और WhatsApp पर स्क्रीनशॉट भेजें। हम कुछ घंटों में आपका महीना चालू कर देंगे।",
  "Online payment is coming soon. For now, message us on WhatsApp and we will share how to pay.":
    "ऑनलाइन पेमेंट जल्द आ रहा है। अभी के लिए WhatsApp पर मैसेज करें, हम पेमेंट का तरीका बताएँगे।",
  "UPI ID": "UPI ID",
  "Send payment screenshot on WhatsApp": "WhatsApp पर पेमेंट का स्क्रीनशॉट भेजें",
  "Chat with us to pay": "पेमेंट के लिए हमसे चैट करें",
  "Cancel any time. If you stop paying, the bot pauses after {n} days. Your products and orders stay safe.":
    "कभी भी बंद करें। भुगतान रुकने पर {n} दिन बाद बॉट रुक जाता है। आपका सामान और ऑर्डर सुरक्षित रहते हैं।",

  // Orders home
  "Good morning": "सुप्रभात",
  "Good afternoon": "नमस्ते",
  "Good evening": "शुभ संध्या",
  "Sales today": "आज की बिक्री",
  "Last 7 days": "पिछले 7 दिन",
  "New orders today": "आज के नए ऑर्डर",
  "⏸ Bot paused in {n} chats": "⏸ {n} चैट में बॉट रुका है",
  "You replied or took over, so the bot is staying quiet there. It resumes by itself 2 minutes after the last reply from the shop, or tap Resume now.":
    "आपने जवाब दिया या चैट संभाली, इसलिए बॉट वहाँ चुप है। दुकान के आखिरी जवाब के 2 मिनट बाद यह खुद चालू हो जाता है, या अभी चालू करें दबाएँ।",
  "▶ Resume bot": "▶ बॉट चालू करें",
  "waiting for payment": "पेमेंट का इंतज़ार",
  "paid, to pack": "पेमेंट हुआ, पैक करना है",
  "to deliver": "डिलीवर करना है",
  "⚠️ Running low": "⚠️ स्टॉक कम है",
  "sold out": "खत्म",
  "{n} left": "{n} बचे",
  "👋 Write your welcome message": "👋 अपना स्वागत संदेश लिखें",
  "Choose from ready-made examples with your shop name. Customers see it when they say Hi.":
    "अपनी दुकान के नाम वाले तैयार उदाहरणों में से चुनें। ग्राहक Hi कहने पर इसे देखते हैं।",
  "Search by name, phone or order #": "नाम, फ़ोन या ऑर्डर # से खोजें",
  Search: "खोजें",
  All: "सभी",
  "To do": "करना है",
  "No orders yet": "अभी कोई ऑर्डर नहीं",
  "Share your shop link above, or place a practice order in {test}.": "ऊपर दिया दुकान का लिंक शेयर करें, या {test} में अभ्यास ऑर्डर दें।",
  "No orders match.": "कोई ऑर्डर नहीं मिला।",
  "Show all": "सब दिखाएँ",
  "Test order": "टेस्ट ऑर्डर",
  Delivery: "डिलीवरी",
  Total: "कुल",
  "🏪 Pickup from shop": "🏪 दुकान से पिकअप",
  More: "और",
  Change: "बदलें",
  "Tracking page ↗": "ट्रैकिंग पेज ↗",
  "Payment link ↗": "पेमेंट लिंक ↗",
  Customer: "ग्राहक",
  "✓ Mark paid and confirm": "✓ पेमेंट मिला, कन्फ़र्म करें",
  "📦 Start preparing": "📦 तैयारी शुरू करें",
  "🛵 Out for delivery": "🛵 डिलीवरी पर निकला",
  "🎉 Mark delivered": "🎉 डिलीवर हो गया",
  "🏪 Ready for pickup": "🏪 पिकअप के लिए तैयार",
  "🎉 Mark collected": "🎉 ग्राहक ले गया",
  "Awaiting payment": "पेमेंट बाकी",
  Paid: "पेमेंट हुआ",
  Preparing: "तैयार हो रहा",
  "Out for delivery": "डिलीवरी पर",
  Delivered: "डिलीवर हुआ",
  Cancelled: "रद्द",
  "Ready for pickup": "पिकअप के लिए तैयार",
  Collected: "ले गया",

  // Get started card
  "🎉 Your shop is ready!": "🎉 आपकी दुकान तैयार है!",
  "🚀 Get your shop ready": "🚀 अपनी दुकान तैयार करें",
  "Connect WhatsApp so customers can order any time.": "WhatsApp जोड़ें ताकि ग्राहक कभी भी ऑर्डर कर सकें।",
  "{done} of {total} done. Takes about 10 minutes.": "{total} में से {done} पूरे। लगभग 10 मिनट लगते हैं।",
  "(when you're ready)": "(जब आप तैयार हों)",
  Start: "शुरू करें",
  "👀 Take a quick tour of the app": "👀 ऐप का छोटा सा टूर देखें",
  "Add your shop details": "अपनी दुकान की जानकारी डालें",
  "Shop name, type of shop, city and opening hours.": "दुकान का नाम, दुकान का प्रकार, शहर और खुलने का समय।",
  "Add your UPI ID for payments": "पेमेंट के लिए अपनी UPI ID डालें",
  "Customers pay you directly by UPI. No fees.": "ग्राहक सीधे आपको UPI से भुगतान करते हैं। कोई फ़ीस नहीं।",
  "Add at least 3 products": "कम से कम 3 सामान जोड़ें",
  "With photos, prices and sizes or options. {n} of 3 added.": "फ़ोटो, दाम और साइज़ के साथ। 3 में से {n} जोड़े।",
  "Write your welcome message": "अपना स्वागत संदेश लिखें",
  "What customers see when they say Hi. Pick a ready-made one.": "ग्राहक Hi कहने पर जो देखते हैं। कोई तैयार संदेश चुनें।",
  "Try your bot like a customer": "ग्राहक बनकर अपना बॉट आज़माएँ",
  "Say Hi, ask for a product and place a test order.": "Hi कहें, कोई सामान पूछें और टेस्ट ऑर्डर दें।",
  "Connect WhatsApp": "WhatsApp जोड़ें",
  "So customers can chat with your bot on WhatsApp.": "ताकि ग्राहक WhatsApp पर आपके बॉट से बात कर सकें।",

  // Share card
  "Share your shop": "अपनी दुकान शेयर करें",
  "Post it in your WhatsApp status, groups and Instagram bio.": "इसे अपने WhatsApp स्टेटस, ग्रुप और Instagram बायो में डालें।",
  "Share on WhatsApp": "WhatsApp पर शेयर करें",
  "Copy link": "लिंक कॉपी करें",
  "✓ Copied": "✓ कॉपी हो गया",

  // Chats
  "No customer chats yet. They appear here once customers message your WhatsApp number.":
    "अभी कोई ग्राहक चैट नहीं। ग्राहक आपके WhatsApp नंबर पर मैसेज करेंगे तो यहाँ दिखेंगे।",
  "⏸ Bot paused": "⏸ बॉट रुका",
  Bot: "बॉट",
  // App tour
  "Welcome, {shop}! 👋": "स्वागत है, {shop}! 👋",
  "This is your shop's control room. Your WhatsApp assistant greets customers, shows your products, takes orders and sends the UPI QR, day and night. Here's a 1-minute tour.":
    "यह आपकी दुकान का कंट्रोल रूम है। आपका WhatsApp सहायक दिन-रात ग्राहकों का स्वागत करता है, सामान दिखाता है, ऑर्डर लेता है और UPI QR भेजता है। यह रहा 1 मिनट का टूर।",
  "📦 Orders": "📦 ऑर्डर",
  "Every order the bot takes lands here. Check the payment, then move it along with one tap: Paid → Preparing → Out for delivery → Delivered. The customer gets a WhatsApp update each time.":
    "बॉट जो भी ऑर्डर लेता है, यहाँ आता है। पेमेंट देखें, फिर एक टैप में आगे बढ़ाएँ: पेमेंट हुआ → तैयार हो रहा → डिलीवरी पर → डिलीवर हुआ। हर बार ग्राहक को WhatsApp पर अपडेट जाता है।",
  "🛍️ Catalogue": "🛍️ सामान",
  "Add products with photos, prices, sizes or colours, and stock. The bot and your shop page use this. Sold something at the counter? Tap \"Sold in shop\" so stock stays right.":
    "फ़ोटो, दाम, साइज़ या रंग और स्टॉक के साथ सामान जोड़ें। बॉट और आपका दुकान पेज यही इस्तेमाल करते हैं। काउंटर पर कुछ बिका? \"Sold in shop\" दबाएँ ताकि स्टॉक सही रहे।",
  "💬 Chats": "💬 चैट",
  "See every customer conversation. You can reply yourself any time: the bot steps back, and takes over again 2 minutes after you go quiet.":
    "हर ग्राहक की बातचीत देखें। आप कभी भी खुद जवाब दे सकते हैं: बॉट रुक जाता है, और आपके चुप होने के 2 मिनट बाद फिर संभाल लेता है।",
  "🤖 Test bot": "🤖 बॉट आज़माएँ",
  "Chat with your bot just like a customer would, before real customers do. Test orders don't count in your sales or stock.":
    "असली ग्राहकों से पहले, ग्राहक की तरह अपने बॉट से बात करें। टेस्ट ऑर्डर आपकी बिक्री या स्टॉक में नहीं गिने जाते।",
  "🏪 Shop page": "🏪 दुकान का पेज",
  "Your own online catalogue. Share the link on WhatsApp status, Instagram or with customers. They pick items and order on WhatsApp in a few taps.":
    "आपकी अपनी ऑनलाइन दुकान। लिंक WhatsApp स्टेटस, Instagram या ग्राहकों के साथ शेयर करें। वे सामान चुनकर कुछ टैप में WhatsApp पर ऑर्डर करते हैं।",
  "⚙️ Settings": "⚙️ सेटिंग्स",
  "Your UPI ID for payments, the welcome message, your brand colour, and the WhatsApp connection.":
    "पेमेंट के लिए आपकी UPI ID, स्वागत संदेश, आपकी दुकान का रंग, और WhatsApp कनेक्शन।",
  "✅ Your next steps": "✅ आपके अगले कदम",
  "Follow this checklist to get ready. Each step ticks itself off as you finish it. You can replay this tour from here any time.":
    "तैयार होने के लिए यह चेकलिस्ट पूरी करें। हर कदम पूरा होते ही अपने आप टिक हो जाता है। यह टूर आप यहाँ से कभी भी दोबारा देख सकते हैं।",
  "Skip tour": "टूर छोड़ें",
  Back: "पीछे",
  Next: "आगे",
  "Let's go! 🚀": "चलिए शुरू करें! 🚀",
  "🎨 Look and feel": "🎨 रंग-रूप",
  "Your brand colour is used on this dashboard, your shop page and the order tracking page.": "आपकी दुकान का रंग इस डैशबोर्ड, दुकान पेज और ऑर्डर ट्रैकिंग पेज पर दिखता है।",
  "Brand colour": "दुकान का रंग",
  "Dashboard mode": "डैशबोर्ड मोड",
  "Shop": "दुकान",
  "What kind of shop is it? (changes the catalogue fields and how the bot sells)": "आपकी दुकान किस तरह की है? (इससे सामान के खाने और बॉट के बेचने का तरीका बदलता है)",
  "Choose one": "एक चुनें",
  "Shop name": "दुकान का नाम",
  "City": "शहर",
  "Languages customers use": "ग्राहक कौन सी भाषा बोलते हैं",
  "Opening hours": "खुलने का समय",
  "About the shop (the bot uses this)": "दुकान के बारे में (बॉट इसका इस्तेमाल करता है)",
  "Extra instructions for the bot": "बॉट के लिए खास निर्देश",
  "👋 Welcome message": "👋 स्वागत संदेश",
  "Sent when a customer says Hi, Hello or Namaste, with the menu buttons below it.": "जब ग्राहक Hi, Hello या नमस्ते कहता है तब भेजा जाता है, नीचे मेन्यू बटन के साथ।",
  "Customer menu": "ग्राहक मेन्यू",
  "Shop phone number (for the Call button)": "दुकान का फ़ोन नंबर (कॉल बटन के लिए)",
  "Instagram page": "Instagram पेज",
  "Current offers (leave empty to hide the Offers button)": "अभी के ऑफ़र (Offers बटन छिपाने के लिए खाली छोड़ें)",
  "Delivery and payment": "डिलीवरी और पेमेंट",
  "Delivery fee (₹)": "डिलीवरी शुल्क (₹)",
  "Your UPI ID": "आपकी UPI ID",
  "Find it in GPay, PhonePe or Paytm under your profile. It always has an @, like 9876543210@ybl.": "यह GPay, PhonePe या Paytm में आपकी प्रोफ़ाइल में मिलेगी। इसमें हमेशा @ होता है, जैसे 9876543210@ybl।",
  "Your UPI QR code (optional)": "आपका UPI QR कोड (ज़रूरी नहीं)",
  "Delivery areas": "डिलीवरी के इलाके",
  "💬 WhatsApp connection": "💬 WhatsApp कनेक्शन",
  "Save settings": "सेटिंग्स सेव करें",
  "Bot is on (untick to pause it for all chats)": "बॉट चालू है (सभी चैट में रोकने के लिए टिक हटाएँ)",
  "Name": "नाम",
  "Unit": "इकाई",
  "Stock quantity": "स्टॉक की संख्या",
  "Unlimited": "असीमित",
  "Category": "श्रेणी",
  "Description": "विवरण",
  "Stock (empty = unlimited)": "स्टॉक (खाली = असीमित)",
  "Price ₹ (empty = main price)": "दाम ₹ (खाली = मुख्य दाम)",
  "Photo": "फ़ोटो",
  "Selling now": "अभी बिक रहा है",
  "Remove photo": "फ़ोटो हटाएँ",
  "Save changes": "बदलाव सेव करें",
  "Add": "जोड़ें",
  "Cancel": "रद्द करें",
  "Nothing here yet. Add a few, or paste a list below.": "अभी यहाँ कुछ नहीं है। कुछ सामान जोड़ें, या नीचे सूची पेस्ट करें।",
  "🛒 Sold in shop": "🛒 दुकान में बिका",
  "−1 Sold": "−1 बिका",
  "🟢 Selling": "🟢 बिक रहा",
  "⏸ Paused": "⏸ रुका",
  "Edit": "बदलें",
  "Delete": "हटाएँ",
  "Yes, delete": "हाँ, हटाएँ",
  "+ photo": "+ फ़ोटो",
  "left": "बचे",
  "Price (₹)": "दाम (₹)",
  ", or starting price": ", या शुरुआती दाम",
  "✏️ Edit": "✏️ बदलें",
  "➕ Add": "➕ जोड़ें",
  "Photo (choose a new one to replace)": "फ़ोटो (बदलने के लिए नई चुनें)",
  "Photo (optional, under 5 MB)": "फ़ोटो (ज़रूरी नहीं, 5 MB से कम)",
  "☀️ Light": "☀️ लाइट",
  "🌙 Dark": "🌙 डार्क",
  "📱 Same as my phone": "📱 फ़ोन जैसा",
};

/** Translate one English string, filling {vars}. */
export function tr(lang: Lang, en: string, vars?: Record<string, string | number>) {
  let s = (lang === "hi" && HI[en]) || en;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** A t() bound to one language. */
export const translator = (lang: Lang) => (en: string, vars?: Record<string, string | number>) => tr(lang, en, vars);
export type T = ReturnType<typeof translator>;
