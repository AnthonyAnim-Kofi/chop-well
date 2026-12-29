// The plan itself. Edit meals, workouts and the kitchen list here.
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Breakfast, lunch, afternoon snack, dinner
export const MENU = {
  Monday: ['Oats, milk, banana and 2 eggs', 'Waakye with fish and egg', 'Peanut butter sandwich', 'Fufu with groundnut soup and chicken'],
  Tuesday: ['Bread, omelette and milk', 'Rice, chicken stew and avocado', 'Banana and groundnuts', 'Boiled yam with egg stew'],
  Wednesday: ['Oats and whole milk', 'Red-red with ripe plantain', 'Yoghurt and cashews', 'Banku with okro soup and fish'],
  Thursday: ['2 eggs, bread and avocado', 'Jollof rice with chicken', 'Banana smoothie', 'Yam with palava sauce and fish'],
  Friday: ['Oats, milk and banana', 'Rice with beef stew', 'Groundnuts and yoghurt', 'Fufu with soup and meat'],
  Saturday: ['Bread, eggs and milk', 'Kenkey with fish and avocado', 'Peanut butter smoothie', 'Boiled plantain with kontomire stew'],
  Sunday: ['Pancakes, milk and banana', 'Banku with tilapia and okro', 'Yoghurt and groundnuts', 'Rice with chicken and vegetables'],
};
const all = i => [...new Set(DAYS.map(d => MENU[d][i]))];
const SNACKS = ['Banana and groundnuts', 'Banana and avocado', 'Bread with peanut butter', 'Yoghurt and cashews'];

// dish: what a given weekday starts with; swaps: what the Swap button cycles through
export const SLOTS = [
  { id: 'breakfast', time: '7:00 am', name: 'Breakfast', dish: d => MENU[d][0], swaps: all(0) },
  { id: 'morning', time: '10:00 am', name: 'Morning snack', dish: () => SNACKS[0], swaps: SNACKS },
  { id: 'lunch', time: '1:00 pm', name: 'Lunch', dish: d => MENU[d][1], swaps: all(1) },
  { id: 'afternoon', time: '4:00 pm', name: 'Afternoon snack', dish: d => MENU[d][2], swaps: all(2) },
  { id: 'dinner', time: '7:00 pm', name: 'Dinner', dish: d => MENU[d][3], swaps: [...all(3), 'Boiled plantain with beans stew', 'Fufu with groundnut soup and fish'] },
  { id: 'bedtime', time: '9:00 pm', name: 'Before bed', dish: () => 'Glass of whole milk', swaps: ['Glass of whole milk', 'Yoghurt', 'Small banana'] },
  { id: 'shake', time: 'Any time', name: 'Daily shake', dish: () => 'Banana, peanut butter and oat shake', swaps: null },
];

// Move, sets, reps
export const WORKOUTS = {
  Monday: ['Legs and full body', [['Squats', 3, '12 reps'], ['Push-ups', 2, '8 reps'], ['Dumbbell rows', 3, '10 reps'], ['Glute bridges', 3, '15 reps']]],
  Wednesday: ['Upper body and legs', [['Shoulder press', 3, '10 reps'], ['Lunges', 2, '10 per leg'], ['Bicep curls', 3, '12 reps'], ['Plank', 3, '20 seconds']]],
  Friday: ['Full body', [['Step-ups', 3, '10 per leg'], ['Squats', 3, '12 reps'], ['Glute bridges', 3, '15 reps'], ['Wall push-ups', 2, '12 reps']]],
};

export const KITCHEN = [
  ['Eggs', 'Protein'], ['Chicken, fish and meat', 'Protein for muscle'], ['Whole milk and yoghurt', 'Protein and calories'],
  ['Groundnuts and cashews', 'Healthy fats and calories'], ['Peanut butter', 'For shakes and sandwiches'], ['Avocados', 'Healthy fats'],
  ['Bananas', 'Snacks and shakes'], ['Yam and plantain', 'Energy'], ['Sweet potatoes', 'Energy'], ['Rice and oats', 'Energy'], ['Beans', 'Protein and energy'],
];

// Nutrition library: food, group, kcal and grams of protein per 100 g, picture.
// Rounded from standard food composition tables. Cooked dishes are left out because recipes vary too much.
export const GROUPS = ['All', 'Protein', 'Energy', 'Healthy fats', 'Fruit and dairy'];
export const FOODS = [
  ['Eggs, boiled', 'Protein', 155, 13, 'eggs'], ['Chicken, roasted', 'Protein', 239, 27, 'meatfish'], ['Tilapia, cooked', 'Protein', 128, 26, 'banku'], ['Black-eyed beans, cooked', 'Protein', 116, 8, 'beans'],
  ['Rice, cooked', 'Energy', 130, 3, 'rice'], ['Yam, boiled', 'Energy', 116, 1, 'yam'], ['Sweet potato, boiled', 'Energy', 76, 1, 'sweetpotato'], ['Oats, dry', 'Energy', 379, 13, 'oats'],
  ['Groundnuts', 'Healthy fats', 567, 26, 'groundnuts'], ['Peanut butter', 'Healthy fats', 588, 25, 'peanutbutter'], ['Cashews', 'Healthy fats', 553, 18, 'nuts'], ['Avocado', 'Healthy fats', 160, 2, 'avocado'],
  ['Banana', 'Fruit and dairy', 89, 1, 'bananas'], ['Whole milk', 'Fruit and dairy', 61, 3, 'milk'], ['Yoghurt, plain', 'Fruit and dairy', 61, 3, 'yoghurt'],
];
export const GLASSES = 8; // of water a day

export const FOUR_WEEKS = [
  'Settle into regular meals and snacks', 'Keep meals up and begin strength training',
  'Increase portions if your weight is not rising', 'Check your weight and assess progress',
];

// Which picture goes with a dish, exercise or ingredient: the first pattern found in its name wins.
const PICTURES = [
  // exercises
  [/squat/i, 'squat'], [/wall push/i, 'wallpush'], [/push-up/i, 'pushup'], [/rows/i, 'row'], [/bridge/i, 'bridge'], [/press/i, 'press'],
  [/lunge/i, 'lunge'], [/curl/i, 'curl'], [/plank/i, 'plank'], [/step-up/i, 'stepup'],
  // kitchen, where the whole name is the ingredient
  [/^eggs$/i, 'eggs'], [/^chicken, fish and meat$/i, 'meatfish'], [/^whole milk and yoghurt$/i, 'milk'], [/^peanut butter$/i, 'peanutbutter'],
  [/^avocados$/i, 'avocado'], [/^bananas$|^small banana$/i, 'bananas'], [/^yam and plantain$/i, 'yam'], [/^sweet potatoes$/i, 'sweetpotato'],
  [/^rice and oats$/i, 'rice'], [/^beans$/i, 'beans'], [/^groundnuts and cashews$/i, 'nuts'],
  // dishes
  [/waakye/i, 'waakye'], [/jollof/i, 'jollof'], [/tilapia/i, 'banku'], [/banku/i, 'okro'], [/fufu with soup/i, 'fufumeat'], [/fufu/i, 'fufu'], [/kenkey/i, 'kenkey'],
  [/red-red|beans stew/i, 'redred'], [/kontomire/i, 'kontomire'], [/palava/i, 'palava'], [/egg stew/i, 'yamegg'], [/beef stew/i, 'beefstew'],
  [/^rice/i, 'ricestew'], [/peanut butter smoothie/i, 'pbsmoothie'], [/smoothie/i, 'bananasmoothie'], [/shake/i, 'shake'], [/^glass of whole milk$/i, 'bananamilk'], [/oats.*eggs/i, 'oatsegg'], [/oats/i, 'oats'], [/omelette/i, 'omelette'], [/eggs.*avocado/i, 'avocadotoast'], [/pancake/i, 'pancakes'],
  [/peanut butter/i, 'pbsandwich'], [/eggs/i, 'eggsbread'], [/^banana and avocado$/i, 'avocadoslices'], [/yoghurt/i, 'yoghurt'], [/groundnuts/i, 'groundnuts'], [/milk/i, 'milk'], [/avocado/i, 'avocado'],
];
export const photoFor = name => PICTURES.find(([p]) => p.test(name))?.[1];

// The meal to feature: the first one still to eat that is not more than two hours past, or else the first one missed.
const hour = s => { const m = /^(\d+):00 (am|pm)$/.exec(s.time); return m ? m[1] % 12 + (m[2] === 'pm' ? 12 : 0) : 24; };
export function nextMeal(eaten, now) {
  const left = SLOTS.filter(s => !eaten[s.id]), slot = left.find(s => hour(s) > now - 2 && hour(s) < 24) || left[0];
  return slot && { id: slot.id, late: hour(slot) <= now - 2 };
}
