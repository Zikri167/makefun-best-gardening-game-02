// data.js — static game data: crops, seasons, weather, upgrades, achievements.
// Pure tables, no logic. The simulation in state.js/actions.js reads these.

export const DAYS_PER_SEASON = 14;
export const SEASON_COUNT = 4;
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASON_COUNT; // 56
export const COLS = 6;
export const ROWS = 4;
export const GREENHOUSE_BEDS = 4;
export const COIN_TARGET = 450;

export const SEASONS = [
  { id: 'spring', name: 'Spring', icon: '🌸', skyTop: '#7ec8f7', skyBot: '#dff6ff', ground: '#79c25f', soil: '#8a5a33', accent: '#3f9e4d', targetText: 'Earn 80 coins', targetCoins: 80 },
  { id: 'summer', name: 'Summer', icon: '☀️', skyTop: '#4db2ff', skyBot: '#cfeeff', ground: '#6db84f', soil: '#96633a', accent: '#f2a007', targetText: 'Earn 150 coins', targetCoins: 150 },
  { id: 'autumn', name: 'Autumn', icon: '🍂', skyTop: '#f7b267', skyBot: '#ffe8c9', ground: '#c98a3d', soil: '#7d4f2a', accent: '#d95d28', targetText: 'Earn 200 coins', targetCoins: 200 },
  { id: 'winter', name: 'Winter', icon: '❄️', skyTop: '#9db8d9', skyBot: '#eef6ff', ground: '#e8f1f8', soil: '#6b4a30', accent: '#3a6ea8', targetText: 'Harvest 4 greenhouse crops', targetCoins: 0 },
];

export const WEATHERS = {
  sunny:  { id: 'sunny',  name: 'Sunny',  icon: '☀️' },
  cloudy: { id: 'cloudy', name: 'Cloudy', icon: '☁️' },
  rain:   { id: 'rain',   name: 'Rain',   icon: '🌧️' },
  storm:  { id: 'storm',  name: 'Storm',  icon: '⛈️' },
  frost:  { id: 'frost',  name: 'Frost',  icon: '🥶' },
  snow:   { id: 'snow',   name: 'Snow',   icon: '🌨️' },
};

// Weather pools per season (weighted by repetition).
export const WEATHER_POOLS = [
  ['sunny', 'cloudy', 'rain', 'rain', 'sunny', 'cloudy'],
  ['sunny', 'sunny', 'sunny', 'cloudy', 'rain', 'storm'],
  ['sunny', 'cloudy', 'rain', 'cloudy', 'storm', 'frost'],
  ['snow', 'frost', 'cloudy', 'snow', 'sunny', 'frost'],
];

// 8 crops. days = days from seed to mature; fav = season index with fast growth.
export const CROPS = [
  { id: 'wheat',      name: 'Wheat',      icon: '🌾', seed: 5,  sell: 12, days: 3, fav: 0, unlockLevel: 1, color: '#e3b505', leaf: '#7fbf3f' },
  { id: 'carrot',     name: 'Carrot',     icon: '🥕', seed: 6,  sell: 16, days: 3, fav: 0, unlockLevel: 1, color: '#f2762e', leaf: '#4da33a' },
  { id: 'tomato',     name: 'Tomato',     icon: '🍅', seed: 8,  sell: 21, days: 4, fav: 1, unlockLevel: 1, color: '#e63946', leaf: '#3e8e41' },
  { id: 'potato',     name: 'Potato',     icon: '🥔', seed: 7,  sell: 18, days: 4, fav: 2, unlockLevel: 1, color: '#c8a165', leaf: '#5da24a' },
  { id: 'corn',       name: 'Corn',       icon: '🌽', seed: 10, sell: 27, days: 5, fav: 1, unlockLevel: 2, color: '#ffd23f', leaf: '#57a639' },
  { id: 'strawberry', name: 'Strawberry', icon: '🍓', seed: 14, sell: 41, days: 5, fav: 0, unlockLevel: 2, color: '#ef476f', leaf: '#3f9e4d' },
  { id: 'pumpkin',    name: 'Pumpkin',    icon: '🎃', seed: 12, sell: 35, days: 6, fav: 2, unlockLevel: 2, color: '#f4842b', leaf: '#6a994e' },
  { id: 'melon',      name: 'Melon',      icon: '🍈', seed: 16, sell: 49, days: 7, fav: 1, unlockLevel: 3, color: '#8ac926', leaf: '#386641' },
];

export const UPGRADES = [
  { id: 'bucket',     name: 'Big Bucket',   icon: '🪣', price: 40,  desc: 'Bucket holds 12 water' },
  { id: 'sprinkler',  name: 'Sprinkler',    icon: '💦', price: 80,  desc: 'Auto-waters one row daily' },
  { id: 'scarecrow',  name: 'Scarecrow',    icon: '🧑‍🌾', price: 50,  desc: 'Half as many pests' },
  { id: 'greenhouse', name: 'Greenhouse',   icon: '🏡', price: 120, desc: 'Unlock 4 frost-proof beds' },
  { id: 'hoe',        name: 'Golden Hoe',   icon: '✨', price: 90,  desc: '25% chance of +1 harvest' },
];

export const SHOP_ITEMS = [
  { id: 'fertilizer', name: 'Fertilizer', icon: '🌿', price: 8, desc: '+1 growth stage' },
  { id: 'spray',      name: 'Spray refill', icon: '🧴', price: 6, desc: '+5 organic spray' },
];

export const ACHIEVEMENTS = [
  { id: 'first-harvest', name: 'First Harvest', icon: '🧺', desc: 'Harvest your first crop' },
  { id: 'rich',          name: 'Coin Collector', icon: '🪙', desc: 'Hold 150 coins at once' },
  { id: 'three-star',    name: 'Golden Thumb', icon: '⭐', desc: 'Harvest a 3-star crop' },
  { id: 'orders',        name: 'Order Master', icon: '📋', desc: 'Complete 3 orders' },
  { id: 'full-garden',   name: 'Full Garden', icon: '🌻', desc: 'Plant 20 beds at once' },
  { id: 'pest-buster',   name: 'Pest Buster', icon: '🐞', desc: 'Spray away 5 pests' },
];

export const LEVEL_XP = [0, 60, 140, 240, 360, 520];

// One marquee day per season, marked with a star on the calendar grid.
export const FESTIVALS = [
  { day: 7, name: 'Blossom Fair', icon: '🌸' },
  { day: 24, name: 'Summer Festival', icon: '🎉' },
  { day: 38, name: 'Harvest Fair', icon: '🎃' },
  { day: 56, name: 'Year Finale', icon: '🏆' },
];

export function cropById(id) { return CROPS.find((c) => c.id === id); }
export function seasonOfDay(day) { return Math.min(SEASON_COUNT - 1, Math.floor((day - 1) / DAYS_PER_SEASON)); }
export function dayInSeason(day) { return ((day - 1) % DAYS_PER_SEASON) + 1; }
