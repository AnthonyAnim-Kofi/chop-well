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

export const FOUR_WEEKS = [
  'Settle into regular meals and snacks', 'Keep meals up and begin strength training',
  'Increase portions if your weight is not rising', 'Check your weight and assess progress',
];
