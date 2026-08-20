// ============================================================
// Category / Subcategory / SubSubcategory sample data seeder
// ============================================================
// HOW TO RUN THIS:
// 1. In Compass, open the "seller_dashboard" database (or click
//    into any collection first, e.g. "categories").
// 2. Click "Open MongoDB shell" (top right of the collection view).
// 3. A terminal window opens, already connected to your database.
// 4. Paste this entire script in and press Enter.
// 5. It will print a summary of how many documents were created.
//
// This is NOT an API and NOT a Mongoose model — it's a one-time
// data-seeding script run directly against the database, the same
// way you'd type any other command into the Mongo shell.
//
// Safe to re-run: it clears the three collections first, so running
// it twice won't create duplicates.
// ============================================================

db.categories.deleteMany({});
db.subcategories.deleteMany({});
db.subsubcategories.deleteMany({});

const tree = {
  Fashion: {
    Men: ["T-Shirts", "Shirts", "Jeans", "Shoes", "Accessories", "Ethnic Wear"],
    Women: ["Dresses", "Tops", "Sarees", "Handbags", "Footwear", "Ethnic Wear"],
    Kids: ["Boys Wear", "Girls Wear", "Toys", "School Bags"],
    "Winter Wear": ["Jackets", "Sweaters", "Thermals", "Mufflers"],
  },
  Electronics: {
    Mobiles: ["Android Phones", "iPhones", "Chargers", "Cases", "Screen Guards"],
    Laptops: ["Gaming Laptops", "Business Laptops", "Student Laptops", "Laptop Accessories"],
    Audio: ["Earbuds", "Headphones", "Speakers", "Soundbars"],
    Cameras: ["DSLR", "Mirrorless Cameras", "Action Cameras", "Camera Lenses", "Tripods"],
  },
  Appliances: {
    "Kitchen Appliances": ["Mixer Grinders", "Microwave Ovens", "Refrigerators", "Water Purifiers", "Induction Cooktops"],
    "Home Appliances": ["Washing Machines", "Vacuum Cleaners", "Air Purifiers", "Fans", "Irons"],
    "Air Conditioning": ["Split ACs", "Window ACs", "Air Coolers", "AC Accessories"],
  },
  Accessories: {
    Watches: ["Smart Watches", "Analog Watches", "Digital Watches", "Watch Straps"],
    Bags: ["Backpacks", "Wallets", "Travel Bags", "Laptop Bags"],
    Jewellery: ["Earrings", "Necklaces", "Bracelets", "Rings"],
    Eyewear: ["Sunglasses", "Prescription Glasses", "Lens Solutions"],
  },
  "Travel Booking": {
    Flights: ["Domestic Flights", "International Flights", "Flight Offers"],
    Hotels: ["Budget Hotels", "Luxury Hotels", "Resorts", "Homestays"],
    "Holiday Packages": ["Domestic Packages", "International Packages", "Honeymoon Packages"],
    "Bus & Train": ["Bus Tickets", "Train Tickets", "Cab Booking"],
  },
  Books: {
    Fiction: ["Novels", "Mystery & Thriller", "Romance", "Sci-Fi & Fantasy"],
    "Non-Fiction": ["Biographies", "Self-Help", "History", "Business & Economics"],
    Academic: ["School Textbooks", "Competitive Exam Guides", "Reference Books"],
    "Children's Books": ["Picture Books", "Story Books", "Educational Books"],
  },
  Sports: {
    Fitness: ["Yoga Mats", "Dumbbells", "Resistance Bands", "Treadmills"],
    "Outdoor Sports": ["Cricket Gear", "Football Gear", "Badminton Rackets", "Cycling Gear"],
    Sportswear: ["Track Pants", "Sports Shoes", "Jerseys", "Sports Socks"],
    "Indoor Games": ["Table Tennis", "Chess Sets", "Carrom Boards"],
  },
  Beauty: {
    Skincare: ["Face Wash", "Moisturizers", "Sunscreen", "Serums"],
    Makeup: ["Lipsticks", "Foundation", "Eyeliners", "Mascara"],
    Haircare: ["Shampoos", "Conditioners", "Hair Oils", "Hair Serums"],
    Fragrances: ["Perfumes", "Deodorants", "Body Mists"],
  },
  "Home & Furniture": {
    "Living Room": ["Sofas", "Coffee Tables", "TV Units", "Recliners"],
    Bedroom: ["Beds", "Wardrobes", "Mattresses", "Bedside Tables"],
    Furnishings: ["Curtains", "Bedsheets", "Cushion Covers", "Carpets"],
    Decor: ["Wall Art", "Vases", "Lamps", "Clocks"],
  },
  Grocery: {
    Staples: ["Rice", "Wheat Flour", "Pulses", "Cooking Oil"],
    "Snacks & Beverages": ["Chips", "Biscuits", "Soft Drinks", "Tea & Coffee"],
    "Fruits & Vegetables": ["Fresh Fruits", "Fresh Vegetables", "Frozen Vegetables"],
    "Dairy & Bakery": ["Milk", "Cheese", "Bread", "Eggs"],
  },
};

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

let categoryCount = 0;
let subcategoryCount = 0;
let subSubcategoryCount = 0;

for (const [categoryName, subcats] of Object.entries(tree)) {
  const categoryResult = db.categories.insertOne({
    name: categoryName,
    slug: slugify(categoryName),
  });
  const categoryId = categoryResult.insertedId;
  categoryCount++;

  for (const [subcatName, subsubcats] of Object.entries(subcats)) {
    const subcategoryResult = db.subcategories.insertOne({
      name: subcatName,
      slug: slugify(categoryName + "-" + subcatName),
      category: categoryId,
    });
    const subcategoryId = subcategoryResult.insertedId;
    subcategoryCount++;

    const subSubDocs = subsubcats.map((name) => ({
      name: name,
      slug: slugify(categoryName + "-" + subcatName + "-" + name),
      category: categoryId,
      subcategory: subcategoryId,
    }));

    db.subsubcategories.insertMany(subSubDocs);
    subSubcategoryCount += subSubDocs.length;
  }
}

print("Done seeding.");
print("Categories inserted:      " + categoryCount);
print("Subcategories inserted:   " + subcategoryCount);
print("SubSubcategories inserted:" + subSubcategoryCount);
