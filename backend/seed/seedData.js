require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Staff = require('../models/Staff');
const Category = require('../models/Category');
const Food = require('../models/Food');
const DailyMenu = require('../models/DailyMenu');
const WeeklyMenu = require('../models/WeeklyMenu');
const Table = require('../models/Table');
const Reservation = require('../models/Reservation');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Coupon = require('../models/Coupon');
const Review = require('../models/Review');
const Notification = require('../models/Notification');
const Membership = require('../models/Membership');
const LoyaltyPoints = require('../models/LoyaltyPoints');
const RestaurantSettings = require('../models/RestaurantSettings');

const todayStr = () => new Date().toISOString().split('T')[0];

const slugify = (str) =>
  str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

// Curated high-quality Unsplash food images matched by dish type
const IMG = {
  tomatoSoup: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=800&q=80',
  cornSoup: 'https://images.unsplash.com/photo-1603105037880-880cd4edfb0d?auto=format&fit=crop&w=800&q=80',
  hotSourSoup: 'https://images.unsplash.com/photo-1583032015879-e5022cb87c3b?auto=format&fit=crop&w=800&q=80',
  chickenSoup: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=80',
  vegChowmein: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80',
  chickenChowmein: 'https://images.unsplash.com/photo-1617093727343-374698b1b08d?auto=format&fit=crop&w=800&q=80',
  eggChowmein: 'https://images.unsplash.com/photo-1552611052-33e04de081de?auto=format&fit=crop&w=800&q=80',
  vegRoll: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=800&q=80',
  chickenRoll: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=800&q=80',
  springRoll: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
  chickenCurry: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80',
  butterChicken: 'https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?auto=format&fit=crop&w=800&q=80',
  karahiChicken: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80',
  eggCurry: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80',
  muttonCurry: 'https://images.unsplash.com/photo-1545247181-516773cae754?auto=format&fit=crop&w=800&q=80',
  tandooriChicken: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=800&q=80',
  chickenTikka: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=800&q=80',
  seekhKabab: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
  paneerTikka: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=800&q=80',
  friedRice: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
  chickenFriedRice: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80',
  jeeraRice: 'https://images.unsplash.com/photo-1596560548464-f010549b84d7?auto=format&fit=crop&w=800&q=80',
  dal: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80',
  dalMakhani: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80',
  raita: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80',
  tea: 'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?auto=format&fit=crop&w=800&q=80',
  coffee: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80',
  water: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=800&q=80',
  vegBiryani: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80',
  chickenBiryani: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=800&q=80',
  paratha: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80',
  omelette: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
  boiledEgg: 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=800&q=80',
  pakoda: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?auto=format&fit=crop&w=800&q=80',
  chickenPakoda: 'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=800&q=80',
  salad: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80',
};

const seedDatabase = async () => {
  try {
    await connectDB();

    await Promise.all([
      User.deleteMany({}),
      Staff.deleteMany({}),
      Category.deleteMany({}),
      Food.deleteMany({}),
      DailyMenu.deleteMany({}),
      WeeklyMenu.deleteMany({}),
      Table.deleteMany({}),
      Reservation.deleteMany({}),
      Order.deleteMany({}),
      Payment.deleteMany({}),
      Coupon.deleteMany({}),
      Review.deleteMany({}),
      Notification.deleteMany({}),
      Membership.deleteMany({}),
      LoyaltyPoints.deleteMany({}),
      RestaurantSettings.deleteMany({}),
    ]);

    const defaultPass = process.env.SEED_USER_PASSWORD || 'Chilli@2026';

    const [adminUser, staffUser, kitchenUser, customerUser] = await User.create([
      {
        name: 'Rohit Kumar',
        email: 'admin@chilliexpress.in',
        phone: '9128666600',
        password: defaultPass,
        role: 'admin',
        isPrimaryOwner: true,
        loyaltyPoints: 5000,
        membershipTier: 'Platinum',
      },
      {
        name: 'Rohan Verma',
        email: 'staff@chilliexpress.in',
        phone: '9811122233',
        password: defaultPass,
        role: 'staff',
      },
      {
        name: 'Chef Vikram Singh',
        email: 'kitchen@chilliexpress.in',
        phone: '9822233344',
        password: defaultPass,
        role: 'kitchen',
      },
      {
        name: 'Priya Sharma',
        email: 'customer@chilliexpress.in',
        phone: '9900112233',
        password: defaultPass,
        role: 'customer',
        loyaltyPoints: 650,
        membershipTier: 'Gold',
        address: {
          street: 'New Bypass Road, NH-30A, Daniyawan',
          city: 'Patna',
          state: 'Bihar',
          pincode: '801304',
        },
      },
    ]);

    const tables = await Table.create([
      { tableNumber: 'IN-101', capacity: 2, diningArea: 'Indoor Dining', seatingSubType: '2-Seater', occupancyStatus: 'Available', cleaningStatus: 'Clean' },
      { tableNumber: 'IN-102', capacity: 4, diningArea: 'Indoor Dining', seatingSubType: '4-Seater', occupancyStatus: 'Occupied', cleaningStatus: 'Clean' },
      { tableNumber: 'IN-103', capacity: 6, diningArea: 'Indoor Dining', seatingSubType: '6-Seater', occupancyStatus: 'Available', cleaningStatus: 'Clean' },
      { tableNumber: 'IN-104', capacity: 8, diningArea: 'Indoor Dining', seatingSubType: '8-Seater', occupancyStatus: 'Available', cleaningStatus: 'Clean' },
      { tableNumber: 'OUT-201', capacity: 4, diningArea: 'Outdoor Dining', seatingSubType: 'Open-Air Seating', occupancyStatus: 'Available', cleaningStatus: 'Clean' },
      { tableNumber: 'OUT-202', capacity: 6, diningArea: 'Outdoor Dining', seatingSubType: 'Garden Seating', occupancyStatus: 'Reserved', cleaningStatus: 'Clean' },
      { tableNumber: 'CAB-301', capacity: 2, diningArea: 'Private Cabin', seatingSubType: 'Couple Cabin', occupancyStatus: 'Available', cleaningStatus: 'Clean', floorNote: 'Candlelight & Curtained Privacy' },
      { tableNumber: 'CAB-302', capacity: 6, diningArea: 'Private Cabin', seatingSubType: 'Family Cabin', occupancyStatus: 'Available', cleaningStatus: 'Clean', floorNote: 'Private AC & Dedicated Service' },
    ]);

    await Staff.create([
      { user: staffUser._id, employeeId: 'CE-STF-101', department: 'Service', shift: 'Full Day', assignedTables: [tables[0]._id, tables[1]._id] },
      { user: kitchenUser._id, employeeId: 'CE-KIT-201', department: 'Kitchen', shift: 'Full Day' },
    ]);

    const categoryDefs = [
      { name: 'SOUPS', description: 'Hot & comforting veg and chicken soups', displayOrder: 1, image: IMG.tomatoSoup },
      { name: 'CHOWMEIN', description: 'Street-style wok tossed noodles (Half & Full)', displayOrder: 2, image: IMG.vegChowmein },
      { name: 'ROLL', description: 'Freshly rolled wraps & crispy spring rolls', displayOrder: 3, image: IMG.chickenRoll },
      { name: 'NON-VEG MAIN COURSE', description: 'Rich chicken, egg & mutton curries', displayOrder: 4, image: IMG.chickenCurry },
      { name: 'KABAB / TIKKA', description: 'Charcoal-grilled tandoori & tikka platters', displayOrder: 5, image: IMG.tandooriChicken },
      { name: 'RICE', description: 'Steamed & wok-tossed fried rice (Half & Full)', displayOrder: 6, image: IMG.friedRice },
      { name: 'DAL', description: 'Homestyle & dhaba-style lentils', displayOrder: 7, image: IMG.dal },
      { name: 'DAHI-RAITA', description: 'Cool & refreshing curd accompaniments', displayOrder: 8, image: IMG.raita },
      { name: 'DRINKS HOT/COLD', description: 'Fresh tea, coffee & packaged drinking water', displayOrder: 9, image: IMG.tea },
      { name: 'BIRYANI', description: 'Aromatic dum & hyderabadi biryanis', displayOrder: 10, image: IMG.chickenBiryani },
      { name: 'PRATHA / OMLATE', description: 'Flaky parathas & hot egg preparations', displayOrder: 11, image: IMG.paratha },
      { name: 'POKODA', description: 'Crispy golden-fried Indian fritters', displayOrder: 12, image: IMG.pakoda },
      { name: 'SALAD', description: 'Freshly sliced garden salads', displayOrder: 13, image: IMG.salad },
    ];

    const categories = await Category.create(
      categoryDefs.map((c) => ({ ...c, slug: slugify(c.name) }))
    );

    const catMap = {};
    categories.forEach((c) => {
      catMap[c.name] = c._id;
    });

    // Helper to build food object
    const item = (catName, name, price, dietaryType, image, opts = {}) => {
      const halfPrice = opts.halfPrice ?? null;
      const fullPrice = opts.fullPrice ?? (halfPrice !== null ? price : null);
      return {
        name,
        slug: slugify(name),
        description: opts.description || `Freshly prepared ${name} from Chilli Express kitchen.`,
        image,
        price,
        halfPrice,
        fullPrice,
        category: catMap[catName],
        dietaryType,
        spiceLevel: opts.spiceLevel || 'Medium',
        prepTimeMinutes: opts.prepTime || 15,
        isAvailable: true,
        isOutOfStock: false,
        isFeatured: Boolean(opts.featured),
        isBestseller: Boolean(opts.bestseller),
        isTodaysSpecial: Boolean(opts.special),
        rating: opts.rating || 4.6,
        tags: [catName.toLowerCase(), dietaryType.toLowerCase()],
      };
    };

    const menuItems = [
      // 1. SOUPS
      item('SOUPS', 'Tamato Soup', 50, 'Veg', IMG.tomatoSoup, { spiceLevel: 'Mild', description: 'Classic creamy tomato soup served hot with croutons.' }),
      item('SOUPS', 'Veg Sweet Corn Soup', 100, 'Veg', IMG.cornSoup, { spiceLevel: 'Mild', description: 'Sweet corn kernels simmered in velvety vegetable broth.' }),
      item('SOUPS', 'Veg Hot & Sour Soup', 90, 'Veg', IMG.hotSourSoup, { spiceLevel: 'Hot', description: 'Tangy and spicy Indo-Chinese vegetable soup.' }),
      item('SOUPS', 'Veg Manchurian Soup', 110, 'Veg', IMG.hotSourSoup, { spiceLevel: 'Medium', description: 'Rich garlic-soy soup topped with crispy veg manchurian balls.' }),
      item('SOUPS', 'Chicken Sweet Corn Soup', 150, 'Non-Veg', IMG.chickenSoup, { spiceLevel: 'Mild', description: 'Tender shredded chicken & sweet corn in savory broth.' }),
      item('SOUPS', 'Chicken Soup', 110, 'Non-Veg', IMG.chickenSoup, { spiceLevel: 'Mild', description: 'Warm, nourishing homestyle chicken clear soup.' }),
      item('SOUPS', 'Chicken Hot & Sour Soup', 120, 'Non-Veg', IMG.hotSourSoup, { spiceLevel: 'Hot', description: 'Spicy & tangy chicken soup with fresh veggies and pepper.' }),
      item('SOUPS', 'Chicken Manchow Soup', 130, 'Non-Veg', IMG.chickenSoup, { spiceLevel: 'Hot', bestseller: true, description: 'Thick garlic-chilli chicken soup with crispy fried noodles.' }),

      // 2. CHOWMEIN
      item('CHOWMEIN', 'Veg Chowmein', 80, 'Veg', IMG.vegChowmein, { halfPrice: 50, fullPrice: 80, bestseller: true, description: 'Wok-tossed noodles with crunchy cabbage, carrots & capsicum.' }),
      item('CHOWMEIN', 'Chicken Chowmein', 120, 'Non-Veg', IMG.chickenChowmein, { halfPrice: 80, fullPrice: 120, featured: true, bestseller: true, description: 'Street-style smoky noodles tossed with juicy chicken strips.' }),
      item('CHOWMEIN', 'Paneer Chowmein', 120, 'Veg', IMG.vegChowmein, { halfPrice: 70, fullPrice: 120, description: 'Hakka noodles tossed with soft golden-fried paneer cubes.' }),
      item('CHOWMEIN', 'Single Egg Chowmein', 100, 'Non-Veg', IMG.eggChowmein, { halfPrice: 60, fullPrice: 100, description: 'Noodles stir-fried with scrambled single egg and sauces.' }),
      item('CHOWMEIN', 'Double Egg Chowmein', 110, 'Non-Veg', IMG.eggChowmein, { halfPrice: 70, fullPrice: 110, description: 'Extra-eggy wok-tossed chowmein with aromatic spices.' }),
      item('CHOWMEIN', 'Single Egg Chicken Chowmein', 170, 'Non-Veg', IMG.chickenChowmein, { halfPrice: 110, fullPrice: 170, description: 'Hearty noodles loaded with chicken & single egg.' }),
      item('CHOWMEIN', 'Double Egg Chicken Chowmein', 180, 'Non-Veg', IMG.chickenChowmein, { halfPrice: 120, fullPrice: 180, featured: true, description: 'Loaded double egg & tender chicken chowmein.' }),
      item('CHOWMEIN', 'Chilli Express Special Chowmein', 250, 'Non-Veg', IMG.chickenChowmein, { special: true, featured: true, spiceLevel: 'Hot', description: 'Chef signature loaded chowmein with chicken, egg, paneer & special sauces.' }),

      // 3. ROLL
      item('ROLL', 'Veg Roll', 30, 'Veg', IMG.vegRoll, { description: 'Crispy paratha wrapped around spiced mixed vegetables & chutneys.' }),
      item('ROLL', 'Paneer Roll', 50, 'Veg', IMG.vegRoll, { bestseller: true, description: 'Smoky spiced paneer cubes wrapped in a flaky paratha.' }),
      item('ROLL', 'Chicken Roll', 80, 'Non-Veg', IMG.chickenRoll, { featured: true, bestseller: true, description: 'Juicy tikka-style chicken rolled with onions & mint chutney.' }),
      item('ROLL', 'Spring Roll Veg', 60, 'Veg', IMG.springRoll, { description: 'Golden crispy veg spring rolls served with schezwan dip.' }),
      item('ROLL', 'Single Egg Roll', 40, 'Non-Veg', IMG.chickenRoll, { description: 'Classic Kolkata-style paratha layered with single egg.' }),
      item('ROLL', 'Double Egg Roll', 50, 'Non-Veg', IMG.chickenRoll, { description: 'Flaky roll with double egg omelette, onions & tangy sauces.' }),
      item('ROLL', 'Single Egg Chicken Roll', 100, 'Non-Veg', IMG.chickenRoll, { description: 'Egg-layered paratha stuffed with spiced chicken chunks.' }),
      item('ROLL', 'Double Egg Chicken Roll', 110, 'Non-Veg', IMG.chickenRoll, { bestseller: true, description: 'Double egg paratha generously filled with roasted chicken.' }),
      item('ROLL', 'Chicken Spring Roll', 120, 'Non-Veg', IMG.springRoll, { description: 'Crunchy golden rolls filled with minced spiced chicken.' }),

      // 4. NON-VEG MAIN COURSE
      item('NON-VEG MAIN COURSE', 'Chicken Do-Pyaza (4 Pc)', 300, 'Non-Veg', IMG.chickenCurry, { prepTime: 25, description: '4 pieces of chicken slow-cooked with double caramelized onions.' }),
      item('NON-VEG MAIN COURSE', 'Chicken Balti (2 Pc)', 200, 'Non-Veg', IMG.karahiChicken, { prepTime: 20, description: 'Rich tomato-garlic balti gravy with 2 succulent chicken pieces.' }),
      item('NON-VEG MAIN COURSE', 'Chicken Handi (2 Pc)', 200, 'Non-Veg', IMG.chickenCurry, { prepTime: 25, description: 'Traditional clay-pot style chicken curry (2 pcs).' }),
      item('NON-VEG MAIN COURSE', 'Chicken Karahi (2 Pc)', 200, 'Non-Veg', IMG.karahiChicken, { spiceLevel: 'Hot', prepTime: 20, description: 'Wok-seared chicken with capsicum, tomatoes & crushed coriander.' }),
      item('NON-VEG MAIN COURSE', 'Chicken Masala (2 Pc)', 210, 'Non-Veg', IMG.chickenCurry, { prepTime: 20, description: 'Classic thick spiced onion-tomato masala gravy (2 pcs).' }),
      item('NON-VEG MAIN COURSE', 'Chicken Dehati', 450, 'Non-Veg', IMG.karahiChicken, { spiceLevel: 'Hot', featured: true, bestseller: true, prepTime: 30, description: 'Authentic Bihar village-style slow-cooked spicy chicken curry.' }),
      item('NON-VEG MAIN COURSE', 'Chicken Butter Masala (2 Pc)', 230, 'Non-Veg', IMG.butterChicken, { spiceLevel: 'Mild', bestseller: true, prepTime: 20, description: 'Creamy velvety makhani gravy with tender chicken (2 pcs).' }),
      item('NON-VEG MAIN COURSE', 'Chicken Stew', 210, 'Non-Veg', IMG.chickenCurry, { spiceLevel: 'Mild', prepTime: 25, description: 'Mildly spiced whole-spice chicken stew with rich broth.' }),
      item('NON-VEG MAIN COURSE', 'Chicken Tikka Butter Masala (6 Pcs)', 310, 'Non-Veg', IMG.butterChicken, { featured: true, prepTime: 25, description: 'Charcoal-grilled chicken tikka simmered in rich butter masala.' }),
      item('NON-VEG MAIN COURSE', 'Chicken Murg Massalam', 650, 'Non-Veg', IMG.chickenCurry, { special: true, featured: true, prepTime: 35, description: 'Royal Mughlai whole chicken delicacy in rich saffron-nut gravy.' }),
      item('NON-VEG MAIN COURSE', 'Chicken Kassa (4 Pcs)', 320, 'Non-Veg', IMG.karahiChicken, { spiceLevel: 'Hot', prepTime: 25, description: 'Slow-braised thick & spicy kosha chicken gravy (4 pcs).' }),
      item('NON-VEG MAIN COURSE', 'Chicken Korma (2 Pcs)', 220, 'Non-Veg', IMG.butterChicken, { spiceLevel: 'Mild', prepTime: 20, description: 'Fragrant cashew & yogurt Mughlai chicken korma (2 pcs).' }),
      item('NON-VEG MAIN COURSE', 'Chicken Do Pyaza', 170, 'Non-Veg', IMG.chickenCurry, { prepTime: 20, description: 'Savory chicken cooked with crunchy onion petals & spices.' }),
      item('NON-VEG MAIN COURSE', 'Chicken Punjabi (6 Pcs)', 310, 'Non-Veg', IMG.karahiChicken, { spiceLevel: 'Hot', prepTime: 25, description: 'Bold dhaba-style Punjabi chicken curry with 6 pieces.' }),
      item('NON-VEG MAIN COURSE', 'Chicken Makani (2 Pcs)', 220, 'Non-Veg', IMG.butterChicken, { spiceLevel: 'Mild', prepTime: 20, description: 'Silky butter-tomato makhani chicken (2 pcs).' }),
      item('NON-VEG MAIN COURSE', 'Egg Curry (2 Pcs)', 100, 'Non-Veg', IMG.eggCurry, { description: '2 boiled eggs simmered in homestyle spiced onion-tomato gravy.' }),
      item('NON-VEG MAIN COURSE', 'Egg Do Pyaza (2 Pcs)', 130, 'Non-Veg', IMG.eggCurry, { description: 'Eggs cooked with sweet & savory double onions and masalas.' }),
      item('NON-VEG MAIN COURSE', 'Egg Masala (2 Pcs)', 150, 'Non-Veg', IMG.eggCurry, { description: 'Thick, rich masala gravy with 2 golden-seared eggs.' }),
      item('NON-VEG MAIN COURSE', 'Omelette Curry (2 Pcs)', 100, 'Non-Veg', IMG.eggCurry, { description: 'Fluffy masala omelette pieces simmered in flavorful curry.' }),
      item('NON-VEG MAIN COURSE', 'Mutton Curry (3 Pcs)', 150, 'Non-Veg', IMG.muttonCurry, { spiceLevel: 'Hot', bestseller: true, prepTime: 30, description: 'Tender slow-cooked mutton pieces in aromatic Bihari spice gravy.' }),

      // 5. KABAB / TIKKA
      item('KABAB / TIKKA', 'Chicken Tandoori (Full)', 450, 'Non-Veg', IMG.tandooriChicken, { featured: true, bestseller: true, prepTime: 25, description: 'Whole chicken marinated in yogurt & spices, roasted in clay tandoor.' }),
      item('KABAB / TIKKA', 'Chicken Tandoori (Half)', 300, 'Non-Veg', IMG.tandooriChicken, { prepTime: 20, description: 'Half tandoori chicken with mint chutney & onion rings.' }),
      item('KABAB / TIKKA', 'Chicken Leg Kabab (2 Pcs)', 300, 'Non-Veg', IMG.tandooriChicken, { prepTime: 20, description: '2 juicy marinated chicken drumsticks grilled over charcoal.' }),
      item('KABAB / TIKKA', 'Chicken Tikka (8 Pcs)', 290, 'Non-Veg', IMG.chickenTikka, { bestseller: true, prepTime: 20, description: '8 boneless smoky chicken tikka morsels char-grilled to perfection.' }),
      item('KABAB / TIKKA', 'Chicken Seek Kabab (8 Pcs)', 300, 'Non-Veg', IMG.seekhKabab, { prepTime: 20, description: 'Spiced minced chicken skewers roasted in tandoor (8 pcs).' }),
      item('KABAB / TIKKA', 'Chicken Malai Kabab (8 Pcs)', 320, 'Non-Veg', IMG.chickenTikka, { spiceLevel: 'Mild', prepTime: 20, description: 'Creamy, melt-in-mouth cashew & cheese marinated chicken kababs.' }),
      item('KABAB / TIKKA', 'Paneer Seek Kabab', 230, 'Veg', IMG.seekhKabab, { prepTime: 18, description: 'Spiced grated paneer & herb skewers roasted in tandoor.' }),
      item('KABAB / TIKKA', 'Paneer Reshmi Kabab', 220, 'Veg', IMG.paneerTikka, { spiceLevel: 'Mild', prepTime: 18, description: 'Silky creamy marinated paneer cubes grilled gently.' }),
      item('KABAB / TIKKA', 'Paneer Tikka (8 Pcs)', 250, 'Veg', IMG.paneerTikka, { featured: true, bestseller: true, prepTime: 18, description: '8 smoky tandoori paneer cubes with bell peppers & onions.' }),

      // 6. RICE
      item('RICE', 'Chicken Fry Rice', 160, 'Non-Veg', IMG.chickenFriedRice, { halfPrice: 100, fullPrice: 160, bestseller: true, description: 'Wok-tossed basmati rice with tender chicken & spring onions.' }),
      item('RICE', 'Chilli Express Special Fry Rice', 210, 'Non-Veg', IMG.chickenFriedRice, { halfPrice: 150, fullPrice: 210, special: true, featured: true, description: 'Signature loaded fried rice with chicken, egg, veggies & house spices.' }),
      item('RICE', 'Egg Fry Rice', 130, 'Non-Veg', IMG.friedRice, { description: 'Fluffy stir-fried rice tossed with scrambled egg & soy.' }),
      item('RICE', 'Jeera Rice', 90, 'Veg', IMG.jeeraRice, { halfPrice: 50, fullPrice: 90, spiceLevel: 'Mild', description: 'Fragrant basmati rice tempered with roasted cumin & ghee.' }),
      item('RICE', 'Paneer Fry Rice', 140, 'Veg', IMG.friedRice, { halfPrice: 80, fullPrice: 140, description: 'Aromatic fried rice tossed with golden paneer cubes & veggies.' }),
      item('RICE', 'Veg Fry Rice', 80, 'Veg', IMG.friedRice, { halfPrice: 50, fullPrice: 80, description: 'Classic Indo-Chinese vegetable fried rice.' }),
      item('RICE', 'Plane Rice', 50, 'Veg', IMG.jeeraRice, { spiceLevel: 'Mild', description: 'Steamed fluffy plain white rice.' }),

      // 7. DAL
      item('DAL', 'Plain Dal', 60, 'Veg', IMG.dal, { spiceLevel: 'Mild', description: 'Comforting homestyle yellow lentil soup.' }),
      item('DAL', 'Dal Fry', 80, 'Veg', IMG.dal, { halfPrice: 50, fullPrice: 80, description: 'Yellow dal tempered with onion, tomato, garlic & cumin.' }),
      item('DAL', 'Dal Tarka', 90, 'Veg', IMG.dal, { halfPrice: 60, fullPrice: 90, bestseller: true, description: 'Smoky dhaba-style dal finished with sizzling red chilli tadka.' }),
      item('DAL', 'Rajma', 120, 'Veg', IMG.dalMakhani, { description: 'Slow-cooked red kidney beans in rich spiced tomato gravy.' }),
      item('DAL', 'Dal Makhani', 100, 'Veg', IMG.dalMakhani, { spiceLevel: 'Mild', featured: true, description: 'Creamy overnight-simmered black lentils with butter & cream.' }),

      // 8. DAHI-RAITA
      item('DAHI-RAITA', 'Dahi', 30, 'Veg', IMG.raita, { spiceLevel: 'Mild', description: 'Fresh, thick & creamy chilled curd.' }),
      item('DAHI-RAITA', 'Bundi - Raita', 70, 'Veg', IMG.raita, { spiceLevel: 'Mild', description: 'Chilled spiced yogurt topped with crispy gram-flour boondi.' }),
      item('DAHI-RAITA', 'Raita', 20, 'Veg', IMG.raita, { spiceLevel: 'Mild', description: 'Refreshing cucumber & roasted cumin raita.' }),

      // 9. DRINKS HOT/COLD
      item('DRINKS HOT/COLD', 'Tea', 10, 'Veg', IMG.tea, { spiceLevel: 'Mild', prepTime: 5, description: 'Hot, freshly brewed Indian masala chai.' }),
      item('DRINKS HOT/COLD', 'Coffee', 20, 'Veg', IMG.coffee, { spiceLevel: 'Mild', prepTime: 5, description: 'Rich, frothy hot café-style coffee.' }),
      item('DRINKS HOT/COLD', 'Pani (500 ml)', 10, 'Veg', IMG.water, { spiceLevel: 'Mild', prepTime: 2, description: 'Chilled packaged drinking water (500 ml).' }),
      item('DRINKS HOT/COLD', 'Pani (1 Lt)', 20, 'Veg', IMG.water, { spiceLevel: 'Mild', prepTime: 2, description: 'Chilled packaged drinking water (1 Litre).' }),
      item('DRINKS HOT/COLD', 'Pani (2 Lt)', 30, 'Veg', IMG.water, { spiceLevel: 'Mild', prepTime: 2, description: 'Chilled packaged drinking water (2 Litre).' }),

      // 10. BIRYANI
      item('BIRYANI', 'Veg Biryani', 110, 'Veg', IMG.vegBiryani, { prepTime: 20, description: 'Fragrant basmati rice layered with spiced seasonal vegetables.' }),
      item('BIRYANI', 'Paneer Biryani', 130, 'Veg', IMG.vegBiryani, { bestseller: true, prepTime: 20, description: 'Aromatic biryani layered with marinated paneer & saffron.' }),
      item('BIRYANI', 'Veg Hydrabadi Biryani', 120, 'Veg', IMG.vegBiryani, { spiceLevel: 'Hot', prepTime: 22, description: 'Spicy Hyderabadi-style vegetable dum biryani with mint.' }),
      item('BIRYANI', 'Paneer Dum Biryani', 130, 'Veg', IMG.vegBiryani, { featured: true, prepTime: 22, description: 'Slow-cooked sealed-pot paneer biryani with raita.' }),
      item('BIRYANI', 'Chicken Biryani', 150, 'Non-Veg', IMG.chickenBiryani, { bestseller: true, prepTime: 22, description: 'Classic spiced chicken biryani with long-grain basmati rice.' }),
      item('BIRYANI', 'Chicken Dum Biryani', 180, 'Non-Veg', IMG.chickenBiryani, { featured: true, bestseller: true, prepTime: 25, description: 'Slow-steamed royal chicken dum biryani infused with saffron.' }),
      item('BIRYANI', 'Chicken Hydrabadi Biryani', 180, 'Non-Veg', IMG.chickenBiryani, { spiceLevel: 'Hot', prepTime: 25, description: 'Fiery Hyderabadi chicken biryani with fried onions & mint.' }),
      item('BIRYANI', 'Chicken Mughlai Biryani', 180, 'Non-Veg', IMG.chickenBiryani, { prepTime: 25, description: 'Rich Mughlai-style chicken biryani with aromatic whole spices.' }),
      item('BIRYANI', 'Chicken (Lag 2 Pcs) Biryani', 220, 'Non-Veg', IMG.chickenBiryani, { special: true, prepTime: 25, description: 'Special biryani served with 2 juicy whole chicken leg pieces.' }),
      item('BIRYANI', 'Egg Biryani', 130, 'Non-Veg', IMG.vegBiryani, { prepTime: 18, description: 'Flavorful basmati biryani layered with spiced boiled eggs.' }),

      // 11. PRATHA / OMLATE
      item('PRATHA / OMLATE', 'Laccha Pratha', 20, 'Veg', IMG.paratha, { spiceLevel: 'Mild', prepTime: 10, description: 'Flaky, multi-layered golden tandoori laccha paratha.' }),
      item('PRATHA / OMLATE', 'Single Egg Pratha', 30, 'Non-Veg', IMG.paratha, { prepTime: 10, description: 'Crisp paratha griddled with a spiced single egg layer.' }),
      item('PRATHA / OMLATE', 'Double Egg Pratha', 40, 'Non-Veg', IMG.paratha, { prepTime: 10, description: 'Hearty paratha topped with fluffy double egg layer.' }),
      item('PRATHA / OMLATE', 'Plain Om late (1 Pc)', 20, 'Non-Veg', IMG.omelette, { spiceLevel: 'Mild', prepTime: 8, description: 'Light & fluffy classic 1-egg omelette.' }),
      item('PRATHA / OMLATE', 'Bread Om late (2 Pcs)', 50, 'Non-Veg', IMG.omelette, { prepTime: 10, description: 'Toasted bread served with 2-egg masala omelette.' }),
      item('PRATHA / OMLATE', 'Masala Om late (2 Pcs)', 60, 'Non-Veg', IMG.omelette, { prepTime: 10, description: '2-egg omelette loaded with onion, green chilli & coriander.' }),
      item('PRATHA / OMLATE', 'Boiled Egg (2 Pcs)', 25, 'Non-Veg', IMG.boiledEgg, { spiceLevel: 'Mild', prepTime: 8, description: '2 farm-fresh boiled eggs sprinkled with black salt & pepper.' }),
      item('PRATHA / OMLATE', 'Boiled Fry Egg (2 Pcs)', 30, 'Non-Veg', IMG.boiledEgg, { prepTime: 10, description: '2 boiled eggs pan-tossed in butter & spices.' }),
      item('PRATHA / OMLATE', 'Egg Bhujjya (2 Pcs)', 50, 'Non-Veg', IMG.omelette, { prepTime: 10, description: 'Indian-style spiced scrambled eggs with onions & tomatoes.' }),

      // 12. POKODA
      item('POKODA', 'Veg Pokoda (8 Pcs)', 100, 'Veg', IMG.pakoda, { prepTime: 12, description: '8 crispy mixed vegetable fritters served with green chutney.' }),
      item('POKODA', 'Paneer Pokoda (8 Pcs)', 120, 'Veg', IMG.pakoda, { bestseller: true, prepTime: 12, description: '8 golden-fried stuffed paneer pakodas.' }),
      item('POKODA', 'Chicken Pokoda (8 Pcs)', 150, 'Non-Veg', IMG.chickenPakoda, { featured: true, prepTime: 15, description: '8 crunchy spiced boneless chicken pakodas.' }),
      item('POKODA', 'Onion Pakoda (8 Pcs)', 80, 'Veg', IMG.pakoda, { prepTime: 10, description: '8 crispy onion bhajiyas fried to golden perfection.' }),
      item('POKODA', 'Gobhi Pakoda (8 Pcs)', 130, 'Veg', IMG.pakoda, { prepTime: 12, description: '8 crunchy spiced cauliflower florets in gram-flour batter.' }),
      item('POKODA', 'Mushroom Pakoda', 200, 'Veg', IMG.pakoda, { prepTime: 15, description: 'Crispy golden-fried button mushrooms with tangy dip.' }),

      // 13. SALAD
      item('SALAD', 'Green Salad', 50, 'Veg', IMG.salad, { spiceLevel: 'Mild', prepTime: 5, description: 'Freshly sliced cucumber, tomato, carrot, lemon & green chilli.' }),
      item('SALAD', 'Onion Salad', 30, 'Veg', IMG.salad, { spiceLevel: 'Mild', prepTime: 5, description: 'Crisp masala onion rings with lemon & chaat masala.' }),
    ];

    const foods = await Food.create(menuItems);

    const today = todayStr();
    await DailyMenu.create({
      date: today,
      title: "Chilli Express Chef's Daily Menu",
      description: 'Freshly prepared Soups, Chowmein, Rolls, Kababs, Biryani & Curries — Daniyawan, Patna.',
      status: 'published',
      publishedAt: new Date(),
      publishedBy: adminUser._id,
      items: foods
        .filter((f) => f.isFeatured || f.isBestseller || f.isTodaysSpecial)
        .slice(0, 12)
        .map((f, idx) => ({
          food: f._id,
          mealType: 'All Day',
          isAvailable: true,
          isChefSpecial: idx < 4,
        })),
    });

    await Coupon.create([
      { code: 'CHILLI20', description: '20% off up to ₹250 on orders above ₹499', discountType: 'percentage', discountValue: 20, minOrderAmount: 499, maxDiscount: 250, validUntil: new Date(Date.now() + 90 * 86400000) },
      { code: 'WELCOME100', description: 'Flat ₹100 off on orders above ₹399', discountType: 'flat', discountValue: 100, minOrderAmount: 399, maxDiscount: 100, validUntil: new Date(Date.now() + 90 * 86400000) },
    ]);

    await Membership.create([
      { tier: 'Silver', minPoints: 0, discountPercent: 5, freeDelivery: false, priorityBooking: false, pointsMultiplier: 1, badgeColor: '#71717a', perks: ['5% member discount', '1x Loyalty Points', 'Birthday surprise'] },
      { tier: 'Gold', minPoints: 500, discountPercent: 10, freeDelivery: true, priorityBooking: true, pointsMultiplier: 1.5, badgeColor: '#eab308', perks: ['10% member discount', 'Priority table booking', '1.5x Loyalty Points'] },
      { tier: 'Platinum', minPoints: 1500, discountPercent: 15, freeDelivery: true, priorityBooking: true, pointsMultiplier: 2, badgeColor: '#dc2626', perks: ['15% VIP discount', 'Private Cabin priority', '2x Loyalty Points'] },
    ]);

    await RestaurantSettings.create({
      restaurantName: 'Chilli Express',
      tagline: 'Fire-Kissed Flavors, Crafted With Passion',
      contactPhone: '9128666600',
      contactEmail: 'chilliexpress.patna@gmail.com',
      address: 'New Bypass Road, NH-30A, Daniyawan (Patna)',
      restaurantLat: 25.4385,
      restaurantLng: 85.2916,
      googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=Daniyawan+Patna+Bihar+India',
      openingTime: '11:00',
      closingTime: '21:00',
      deliveryTimeLabel: '11 AM to 9 PM',
      minBookingDuration: 30,
      maxBookingDuration: 240,
      advanceBookingCharge: 0,
      gstPercent: 0,
      deliveryCharge: 40,
      maxDeliveryKm: 8,
      bulkDiscountThreshold: 1500,
      bulkDiscountPercent: 10,
      deliverySlabs: [
        { minKm: 0, maxKm: 2, minOrderAmount: 199, label: '00–02 KM' },
        { minKm: 2, maxKm: 4, minOrderAmount: 299, label: '02–04 KM' },
        { minKm: 4, maxKm: 5, minOrderAmount: 399, label: '04–05 KM' },
        { minKm: 5, maxKm: 6, minOrderAmount: 499, label: '05–06 KM' },
        { minKm: 6, maxKm: 8, minOrderAmount: 599, label: '07–08 KM' },
      ],
    });

    const sampleOrder = await Order.create({
      orderNumber: 'CE-ORD-1001',
      user: customerUser._id,
      customerName: customerUser.name,
      customerPhone: customerUser.phone,
      customerEmail: customerUser.email,
      items: [
        { food: foods[8]._id, name: foods[8].name, image: foods[8].image, price: 80, portion: 'Full', quantity: 2 },
        { food: foods[17]._id, name: foods[17].name, image: foods[17].image, price: 80, portion: 'Regular', quantity: 1 },
      ],
      orderType: 'Delivery',
      deliveryAddress: customerUser.address,
      subtotal: 240,
      gstAmount: 0,
      deliveryCharge: 40,
      deliveryDistanceKm: 1.5,
      minOrderRequired: 199,
      discountAmount: 0,
      totalAmount: 280,
      paymentMethod: 'COD',
      paymentStatus: 'Paid',
      status: 'Delivered',
      statusHistory: [{ status: 'Pending' }, { status: 'Confirmed' }, { status: 'Preparing' }, { status: 'Delivered' }],
    });

    await Payment.create({
      user: customerUser._id,
      order: sampleOrder._id,
      paymentFor: 'Order',
      amount: 280,
      method: 'COD',
      status: 'Verified',
    });

    await Reservation.create({
      bookingId: 'CE-RES-5001',
      user: customerUser._id,
      guestName: customerUser.name,
      guestEmail: customerUser.email,
      guestPhone: customerUser.phone,
      table: tables[5]._id,
      diningArea: 'Outdoor Dining',
      date: today,
      startTime: '19:30',
      endTime: '21:00',
      startMinutes: 19 * 60 + 30,
      endMinutes: 21 * 60,
      durationMinutes: 90,
      guests: 4,
      occasion: 'Birthday',
      specialPackage: 'Candlelight & Cake Setup',
      status: 'Confirmed',
    });

    await Review.create([
      { user: customerUser._id, food: foods[9]._id, order: sampleOrder._id, rating: 5, comment: 'Chicken Chowmein & Chicken Dum Biryani are amazing! Best in Daniyawan.' },
    ]);

    await LoyaltyPoints.create({
      user: customerUser._id,
      points: 650,
      type: 'Bonus',
      description: 'Welcome & Gold Tier Loyalty Bonus',
    });

    await Notification.create([
      { targetRole: 'all', title: 'New Chilli Express Menu Live!', message: 'Explore 100+ freshly prepared dishes with Half & Full options and 10% OFF on ₹1500+ home delivery.', type: 'menu', link: '/menu' },
      { user: customerUser._id, targetRole: 'customer', title: 'Table Confirmed', message: 'Your Outdoor Dining reservation CE-RES-5001 is confirmed for 19:30.', type: 'reservation', link: '/my-bookings' },
    ]);

    console.log(`CHILLI EXPRESS database seeded successfully with ${categories.length} categories and ${foods.length} menu items!`);
    process.exit(0);
  } catch (error) {
    console.error('Seed Error:', error);
    process.exit(1);
  }
};

seedDatabase();
