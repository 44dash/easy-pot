// What to buy for a set of dinners, sorted the way a supermarket is laid out.

export const AISLES = [
  ["veg", "Fruit and veg"], ["meat", "Meat and fish"], ["bread", "Bread"], ["fridge", "Fridge"],
  ["shelf", "Tins, packets and sauces"], ["frozen", "Freezer"], ["other", "Other things"], ["home", "Check the cupboard first"],
];

// id: [name, aisle, picture, how it is sold, words that mean it]
// Sold: "g" by weight, "each" one by one, or [amount in one pack, "pack", "packs"].
const F = {
  onion: ["Onions", "veg", "onion", "each", "onion,shallot,leek"], garlic: ["Garlic", "veg", "garlic", [10, "bulb", "bulbs"], "garlic"],
  carrot: ["Carrots", "veg", "carrot", "each", "carrot"], potato: ["Potatoes", "veg", "potato", "each", "potato,kumara"],
  "small-potato": ["Small potatoes", "veg", "potato", "each", "small potato,baby potato,chat potato"],
  celery: ["Celery", "veg", "celery", [8, "bunch", "bunches"], "celery"], herbs: ["Fresh herbs", "veg", "herb", [1, "bunch", "bunches"], "basil,coriander,mint,rosemary,dill,chive,spinach,lettuce,herb"],
  parsley: ["Parsley", "veg", "herb", [1, "bunch", "bunches"], "parsley"], tomato: ["Tomatoes", "veg", "tomato", "each", "tomato"],
  capsicum: ["Capsicum", "veg", "capsicum", "each", "capsicum,red pepper,green pepper"], mushroom: ["Mushrooms", "veg", "mushroom", "g", "mushroom"],
  broccoli: ["Broccoli", "veg", "broccoli", "each", "broccoli,cauliflower"], pumpkin: ["Pumpkin", "veg", "pumpkin", "g", "pumpkin"],
  corn: ["Corn", "veg", "corn", "each", "corn"], lemon: ["Lemons", "veg", "lemon", "each", "lemon,lime,orange"],
  ginger: ["Ginger", "veg", "ginger", [1, "piece", "pieces"], "ginger"], chilli: ["Chillies", "veg", "chilli", "each", "chilli,chili"],
  coleslaw: ["Coleslaw", "veg", "slaw", [1, "bag", "bags"], "coleslaw,slaw,cabbage"],
  "chuck-beef": ["Chuck steak or gravy beef", "meat", "beef", "g", "beef,steak,brisket"], "thin-beef": ["Rump or topside beef", "meat", "beef", "g", "rump,topside"],
  chicken: ["Chicken thigh fillets", "meat", "chicken", "g", "chicken"], mince: ["Mince", "meat", "mince", "g", "mince"],
  sausage: ["Sausages", "meat", "sausage", "each", "sausage,chorizo"], fish: ["Fish", "meat", "fish", "g", "fish,salmon,barramundi,prawn"],
  lamb: ["Lamb", "meat", "chop", "g", "lamb,pork,ham,bacon,rib,chop"],
  "long-roll": ["Long bread rolls", "bread", "longroll", "each", "long bread roll,long roll,baguette,hot dog roll"], roll: ["Soft bread rolls", "bread", "bun", [6, "pack of 6", "packs of 6"], "roll,bun,bread roll"],
  bread: ["Bread", "bread", "loaf", [1, "loaf", "loaves"], "bread,toast,wrap,tortilla"],
  butter: ["Butter", "fridge", "butter", [250, "block", "blocks"], "butter,margarine"], swiss: ["Swiss cheese slices", "fridge", "cheese", [8, "pack of 8", "packs of 8"], "swiss cheese"],
  cheese: ["Cheese", "fridge", "cheese", [1, "block", "blocks"], "cheese,parmesan,cheddar,mozzarella"], milk: ["Milk", "fridge", "milk", [1000, "1 litre carton", "1 litre cartons"], "milk"],
  cream: ["Cream", "fridge", "cream", [300, "300 ml carton", "300 ml cartons"], "cream"], egg: ["Eggs", "fridge", "egg", [12, "dozen", "dozen"], "egg"],
  yoghurt: ["Yoghurt", "fridge", "yoghurt", [500, "tub", "tubs"], "yoghurt,yogurt"],
  "beef-stock": ["Beef stock", "shelf", "stock-beef", [1000, "1 litre carton", "1 litre cartons"], "beef stock"], "chicken-stock": ["Chicken stock", "shelf", "stock-chicken", [1000, "1 litre carton", "1 litre cartons"], "chicken stock"],
  "veg-stock": ["Vegetable stock", "shelf", "stock-veg", [1000, "1 litre carton", "1 litre cartons"], "stock,broth"],
  "tomato-paste": ["Tomato paste", "shelf", "paste", [140, "small tub", "small tubs"], "tomato paste"], "tin-tomato": ["Tinned tomatoes", "shelf", "tin-tomato", [400, "tin", "tins"], "tinned tomato,tin of tomato,tin tomato,can of tomato,crushed tomato,diced tomato,passata"],
  coconut: ["Coconut milk", "shelf", "coconut", [400, "tin", "tins"], "coconut milk,coconut cream,coconut"], beans: ["Beans", "shelf", "beans", [400, "bag", "bags"], "bean,butter bean,lentil,chickpea,barley"],
  rice: ["White rice", "shelf", "rice", [1000, "1 kg bag", "1 kg bags"], "rice"], pasta: ["Pasta", "shelf", "pasta", [500, "500 g bag", "500 g bags"], "pasta,spaghetti,noodle,macaroni"],
  "onion-soup": ["French onion soup mix", "shelf", "packet", [1, "packet", "packets"], "soup mix,gravy"], bbq: ["BBQ sauce", "shelf", "sauce", [500, "bottle", "bottles"], "sauce"],
  "curry-paste": ["Curry paste", "shelf", "jar", [1, "jar", "jars"], "curry paste,pesto,salsa,mustard"], peas: ["Frozen peas", "frozen", "frozen", [1, "bag", "bags"], "pea,frozen"],
  oil: ["Oil", "home", "oil", [500, "bottle", "bottles"], "oil"], worcestershire: ["Worcestershire sauce", "home", "sauce-dark", [250, "bottle", "bottles"], "worcestershire,worcestershire sauce,soy sauce,fish sauce,oyster sauce,vinegar"],
  cornflour: ["Cornflour", "home", "box", [300, "box", "boxes"], "cornflour,corn flour,cornstarch"], flour: ["Flour", "home", "flour", [1000, "bag", "bags"], "flour,sugar"],
  honey: ["Honey", "home", "honey", [1, "jar", "jars"], "honey,maple syrup,jam"], "garlic-powder": ["Garlic powder", "home", "spice-yellow", [30, "small jar", "small jars"], "garlic powder,onion powder,curry powder,turmeric,cumin"],
  thyme: ["Dried thyme", "home", "spice-green", [10, "small jar", "small jars"], "thyme,oregano,dried herb,mixed herb,bay leaf,bay leave"], paprika: ["Smoked paprika", "home", "spice-red", [30, "small jar", "small jars"], "paprika,cayenne,chilli powder,chilli flake"],
  pepper: ["Pepper", "home", "spice-dark", [30, "small jar", "small jars"], "pepper,cinnamon,nutmeg,spice,salt"],
};
export const FOODS = Object.fromEntries(Object.entries(F).map(([id, [name, aisle, pic, sold, words]]) => [id, { name, aisle, pic, sold, words }]));

// "2 carrots, chopped" typed by hand: work out what food that is. Longest match wins, so "beef stock" is not beef.
const WORDS = Object.entries(FOODS).flatMap(([id, f]) => f.words.split(",").map((w) => [w, id])).sort((a, b) => b[0].length - a[0].length);
export function guess(text) {
  const t = ` ${text.toLowerCase().replace(/[^a-z]+/g, " ")} `;
  return WORDS.find(([w]) => t.includes(` ${w} `) || t.includes(` ${w}s `) || t.includes(` ${w}es `))?.[1] ?? null;
}
export const foodOf = (g) => g.food ?? guess(g.item);
export const pictureOf = (g) => `food/${FOODS[foodOf(g)]?.pic ?? "bag"}.webp`;

export function amount({ sold }, need) {
  if (sold === "g") return need >= 1000 ? `${+(need / 1000).toFixed(2)} kg` : `${need} g`;
  if (sold === "each") return String(need);
  const n = Math.ceil(need / sold[0]);
  if (/^\d/.test(sold[1])) return n > 1 ? `${n} × ${sold[2]}` : sold[1];
  return `${n} ${sold[n > 1 ? 2 : 1]}`;
}

// recipes + things typed in -> [{ aisle, title, rows: [{ key, name, amount, pic, dinners }] }]
export function groceries(recipes, extras) {
  const rows = new Map();
  for (const r of recipes) for (const g of r.ingredients) {
    if (g.free) continue; // water
    if (g.food) {
      const f = FOODS[g.food], row = rows.get(g.food) ?? { key: g.food, name: f.name, aisle: f.aisle, pic: f.pic, need: 0, dinners: [] };
      row.need += g.need;
      row.dinners.push(r.id);
      rows.set(g.food, row);
    } else { // someone's own recipe: keep their words
      const f = FOODS[guess(g.item)], key = `own:${g.item.toLowerCase()}`;
      const row = rows.get(key) ?? { key, name: [g.qty, g.item].filter(Boolean).join(" "), aisle: f?.aisle ?? "other", pic: f?.pic ?? "bag", dinners: [] };
      row.dinners.push(r.id);
      rows.set(key, row);
    }
  }
  extras.forEach((item) => {
    const f = FOODS[guess(item)];
    rows.set(`extra:${item}`, { key: `extra:${item}`, name: item, aisle: f && f.aisle !== "home" ? f.aisle : "other", pic: f?.pic ?? "bag", dinners: [], extra: true });
  });
  for (const row of rows.values()) if (row.need) row.amount = amount(FOODS[row.key], row.need);
  return AISLES.map(([aisle, title]) => ({ aisle, title, rows: [...rows.values()].filter((x) => x.aisle === aisle) })).filter((a) => a.rows.length);
}
