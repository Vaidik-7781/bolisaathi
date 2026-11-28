// Shared reference data for BoliSaathi. Imported by the browser and by the Node server.
//
// MANDIS: real APMC grain yards and sabzi (vegetable) mandis across 14 states.
// Coordinates are town-level (approximate), used only to estimate distance between mandis.
// `agmark` lists the exact market names these yards use in Agmarknet / data.gov.in data
// (checked against the 26 Nov 2026 extract); `districts` lists district spellings used there.

export const MANDIS = [
  // Madhya Pradesh
  { id: 'indore', name: 'Indore', local: 'इंदौर', district: 'Indore', state: 'Madhya Pradesh', lat: 22.7196, lon: 75.8577, lang: 'hi', type: 'grain', crops: ['Wheat', 'Soybean', 'Chana', 'Onion', 'Potato', 'Maize', 'Garlic'], agmark: ['Indore APMC', 'Indore(F&V) APMC'] },
  { id: 'ujjain', name: 'Ujjain', local: 'उज्जैन', district: 'Ujjain', state: 'Madhya Pradesh', lat: 23.1765, lon: 75.7885, lang: 'hi', type: 'grain', crops: ['Wheat', 'Soybean', 'Chana', 'Mustard', 'Garlic'], agmark: ['Ujjain APMC', 'Ujjain(F&V) APMC'] },
  { id: 'dewas', name: 'Dewas', local: 'देवास', district: 'Dewas', state: 'Madhya Pradesh', lat: 22.9676, lon: 76.0534, lang: 'hi', type: 'grain', crops: ['Wheat', 'Soybean', 'Chana', 'Garlic'], agmark: ['Dewas APMC', 'Dewas(F&V) APMC'] },
  { id: 'neemuch', name: 'Neemuch', local: 'नीमच', district: 'Neemuch', state: 'Madhya Pradesh', lat: 24.4764, lon: 74.8624, lang: 'hi', type: 'grain', crops: ['Wheat', 'Soybean', 'Mustard', 'Chana'], agmark: ['Neemuch APMC', 'Neemuch(F&V) APMC'] },
  { id: 'mandsaur', name: 'Mandsaur', local: 'मंदसौर', district: 'Mandsaur', state: 'Madhya Pradesh', lat: 24.0734, lon: 75.0679, lang: 'hi', type: 'grain', crops: ['Wheat', 'Soybean', 'Mustard'], agmark: ['Mandsaur APMC', 'Mandsaur(F&V) APMC'] },
  { id: 'harda', name: 'Harda', local: 'हरदा', district: 'Harda', state: 'Madhya Pradesh', lat: 22.3442, lon: 77.0953, lang: 'hi', type: 'grain', crops: ['Wheat', 'Chana', 'Soybean', 'Maize'], agmark: ['Harda APMC', 'Harda(F&V) APMC'] },
  { id: 'vidisha', name: 'Vidisha', local: 'विदिशा', district: 'Vidisha', state: 'Madhya Pradesh', lat: 23.5251, lon: 77.8081, lang: 'hi', type: 'grain', crops: ['Wheat', 'Chana', 'Soybean'], agmark: ['Vidisha APMC'] },
  // Maharashtra
  { id: 'lasalgaon', name: 'Lasalgaon', local: 'लासलगाव', district: 'Nashik', state: 'Maharashtra', lat: 20.15, lon: 74.2333, lang: 'mr', type: 'sabzi', crops: ['Onion', 'Soybean', 'Maize', 'Wheat'], agmark: ['Lasalgaon(Vinchur)', 'Lasalgaon'] },
  { id: 'pimpalgaon', name: 'Pimpalgaon Baswant', local: 'पिंपळगाव बसवंत', district: 'Nashik', state: 'Maharashtra', lat: 20.1667, lon: 73.9833, lang: 'mr', type: 'sabzi', crops: ['Onion', 'Tomato', 'Soybean'], agmark: ['APMC Pimpalgaon Baswant', 'Pimpalgaon Baswant(Saykheda)'] },
  { id: 'nashik', name: 'Nashik', local: 'नाशिक', district: 'Nashik', state: 'Maharashtra', lat: 19.9975, lon: 73.7898, lang: 'mr', type: 'sabzi', crops: ['Onion', 'Tomato', 'Potato'], agmark: ['APMC Nashik'] },
  { id: 'vashi', name: 'Vashi (Navi Mumbai)', local: 'वाशी', district: 'Thane', state: 'Maharashtra', lat: 19.0771, lon: 72.9986, lang: 'mr', type: 'sabzi', crops: ['Onion', 'Potato', 'Tomato', 'Wheat', 'Bajra'], agmark: ['APMC Mumbai', 'Mumbai-Onion & Potato Market'] },
  { id: 'pune', name: 'Pune (Gultekdi)', local: 'पुणे', district: 'Pune', state: 'Maharashtra', lat: 18.493, lon: 73.865, lang: 'mr', type: 'sabzi', crops: ['Onion', 'Potato', 'Tomato', 'Bajra', 'Moong', 'Garlic'], agmark: ['APMC Pune', 'Pune(Moshi)', 'Pune(Khadiki)', 'Pune(Pimpri)'] },
  { id: 'latur', name: 'Latur', local: 'लातूर', district: 'Latur', state: 'Maharashtra', lat: 18.4088, lon: 76.5604, lang: 'mr', type: 'grain', crops: ['Soybean', 'Tur', 'Chana', 'Wheat', 'Moong'], agmark: ['APMC Latur', 'Latur(Murud)'] },
  { id: 'akola', name: 'Akola', local: 'अकोला', district: 'Akola', state: 'Maharashtra', lat: 20.7002, lon: 77.0082, lang: 'mr', type: 'grain', crops: ['Soybean', 'Cotton', 'Tur', 'Chana', 'Moong', 'Garlic'], agmark: ['APMC Akola'] },
  { id: 'nagpur', name: 'Nagpur (Kalamna)', local: 'नागपूर', district: 'Nagpur', state: 'Maharashtra', lat: 21.1458, lon: 79.0882, lang: 'mr', type: 'grain', crops: ['Soybean', 'Tur', 'Onion', 'Potato', 'Wheat'], agmark: ['APMC Nagpur'] },
  { id: 'jalgaon', name: 'Jalgaon', local: 'जळगाव', district: 'Jalgaon', state: 'Maharashtra', lat: 21.0077, lon: 75.5626, lang: 'mr', type: 'grain', crops: ['Cotton', 'Maize', 'Wheat'], agmark: ['APMC Jalgaon'] },
  // Punjab
  { id: 'khanna', name: 'Khanna', local: 'ਖੰਨਾ', district: 'Ludhiana', state: 'Punjab', lat: 30.7046, lon: 76.2219, lang: 'pa', type: 'grain', crops: ['Wheat', 'Paddy', 'Maize'], agmark: ['Khanna APMC'] },
  { id: 'ludhiana', name: 'Ludhiana', local: 'ਲੁਧਿਆਣਾ', district: 'Ludhiana', state: 'Punjab', lat: 30.901, lon: 75.8573, lang: 'pa', type: 'grain', crops: ['Wheat', 'Paddy', 'Potato'], agmark: ['Ludhiana APMC'] },
  { id: 'bathinda', name: 'Bathinda', local: 'ਬਠਿੰਡਾ', district: 'Bathinda', state: 'Punjab', lat: 30.211, lon: 74.9455, lang: 'pa', type: 'grain', crops: ['Wheat', 'Paddy', 'Cotton'], agmark: ['Bathinda APMC'], districts: ['Bhatinda'] },
  { id: 'rajpura', name: 'Rajpura', local: 'ਰਾਜਪੁਰਾ', district: 'Patiala', state: 'Punjab', lat: 30.484, lon: 76.594, lang: 'pa', type: 'grain', crops: ['Wheat', 'Paddy'], agmark: ['Rajpura APMC'] },
  // Haryana
  { id: 'karnal', name: 'Karnal', local: 'करनाल', district: 'Karnal', state: 'Haryana', lat: 29.6857, lon: 76.9905, lang: 'hi', type: 'grain', crops: ['Wheat', 'Paddy'], agmark: ['Karnal APMC'] },
  { id: 'sirsa', name: 'Sirsa', local: 'सिरसा', district: 'Sirsa', state: 'Haryana', lat: 29.5349, lon: 75.0283, lang: 'hi', type: 'grain', crops: ['Wheat', 'Cotton', 'Mustard', 'Paddy'], agmark: ['Sirsa APMC'] },
  { id: 'hisar', name: 'Hisar', local: 'हिसार', district: 'Hisar', state: 'Haryana', lat: 29.1492, lon: 75.7217, lang: 'hi', type: 'grain', crops: ['Wheat', 'Mustard', 'Cotton'], agmark: ['Hisar APMC'], districts: ['Hissar'] },
  // Delhi
  { id: 'azadpur', name: 'Azadpur', local: 'आज़ादपुर', district: 'North Delhi', state: 'NCT of Delhi', lat: 28.7071, lon: 77.1757, lang: 'hi', type: 'sabzi', crops: ['Onion', 'Potato', 'Tomato'], agmark: ['APMC Azadpur'] },
  // Rajasthan
  { id: 'kota', name: 'Kota', local: 'कोटा', district: 'Kota', state: 'Rajasthan', lat: 25.2138, lon: 75.8648, lang: 'hi', type: 'grain', crops: ['Wheat', 'Soybean', 'Mustard', 'Chana', 'Maize', 'Moong', 'Garlic'], agmark: ['Kota APMC', 'Kota (F&V) APMC'] },
  { id: 'ganganagar', name: 'Sri Ganganagar', local: 'श्रीगंगानगर', district: 'Sri Ganganagar', state: 'Rajasthan', lat: 29.9038, lon: 73.8772, lang: 'hi', type: 'grain', crops: ['Wheat', 'Mustard', 'Cotton', 'Chana'], agmark: ['Sriganganagar (F&V) APMC', 'Sri Ganganagar APMC'], districts: ['Ganganagar'] },
  // Gujarat
  { id: 'gondal', name: 'Gondal', local: 'ગોંડલ', district: 'Rajkot', state: 'Gujarat', lat: 21.9619, lon: 70.7923, lang: 'gu', type: 'grain', crops: ['Groundnut', 'Cotton', 'Wheat', 'Onion'], agmark: ['Gondal(Veg.market Gondal) APMC', 'Gondal APMC'] },
  { id: 'rajkot', name: 'Rajkot', local: 'રાજકોટ', district: 'Rajkot', state: 'Gujarat', lat: 22.3039, lon: 70.8022, lang: 'gu', type: 'grain', crops: ['Groundnut', 'Cotton', 'Wheat', 'Chana', 'Bajra', 'Garlic'], agmark: ['Rajkot APMC', 'Rajkot(Veg.Sub Yard) APMC'] },
  { id: 'deesa', name: 'Deesa', local: 'ડીસા', district: 'Banaskantha', state: 'Gujarat', lat: 24.2585, lon: 72.1907, lang: 'gu', type: 'sabzi', crops: ['Potato', 'Mustard', 'Groundnut', 'Garlic'], agmark: ['Deesa(Deesa Veg Yard) APMC', 'Deesa APMC'], districts: ['Banaskanth'] },
  // Uttar Pradesh
  { id: 'agra', name: 'Agra', local: 'आगरा', district: 'Agra', state: 'Uttar Pradesh', lat: 27.1767, lon: 78.0081, lang: 'hi', type: 'sabzi', crops: ['Potato', 'Wheat', 'Mustard'], agmark: ['Agra APMC'] },
  { id: 'hapur', name: 'Hapur', local: 'हापुड़', district: 'Hapur', state: 'Uttar Pradesh', lat: 28.7306, lon: 77.7759, lang: 'hi', type: 'grain', crops: ['Wheat', 'Mustard', 'Potato'], agmark: ['Hapur APMC'], districts: ['Ghaziabad'] },
  // Bihar
  { id: 'gulabbagh', name: 'Gulabbagh (Purnea)', local: 'गुलाबबाग', district: 'Purnea', state: 'Bihar', lat: 25.7771, lon: 87.4753, lang: 'hi', type: 'grain', crops: ['Maize', 'Paddy', 'Wheat'], agmark: ['Gulabbagh APMC', 'Purnea APMC'] },
  // West Bengal
  { id: 'bardhaman', name: 'Bardhaman', local: 'বর্ধমান', district: 'Purba Bardhaman', state: 'West Bengal', lat: 23.2324, lon: 87.8615, lang: 'bn', type: 'grain', crops: ['Paddy', 'Potato', 'Mustard'], agmark: ['Burdwan APMC'] },
  { id: 'siliguri', name: 'Siliguri', local: 'শিলিগুড়ি', district: 'Darjeeling', state: 'West Bengal', lat: 26.7271, lon: 88.3953, lang: 'bn', type: 'sabzi', crops: ['Potato', 'Onion', 'Tomato'], agmark: ['Siliguri APMC'] },
  // Odisha
  { id: 'bargarh', name: 'Bargarh', local: 'ବରଗଡ଼', district: 'Bargarh', state: 'Odisha', lat: 21.3333, lon: 83.6167, lang: 'or', type: 'grain', crops: ['Paddy', 'Groundnut'], agmark: ['Bargarh APMC', 'Bargarh(Barapalli) APMC'] },
  // Assam
  { id: 'guwahati', name: 'Guwahati', local: 'গুৱাহাটী', district: 'Kamrup Metro', state: 'Assam', lat: 26.1445, lon: 91.7362, lang: 'as', type: 'sabzi', crops: ['Potato', 'Onion', 'Paddy', 'Mustard', 'Garlic'], agmark: ['Fancy Bazaar APMC', 'Pamohi(Garchuk) APMC'], districts: ['Kamrup'] },
  // Karnataka
  { id: 'yeshwanthpur', name: 'Bengaluru (Yeshwanthpur)', local: 'ಯಶವಂತಪುರ', district: 'Bengaluru Urban', state: 'Karnataka', lat: 13.0285, lon: 77.5409, lang: 'kn', type: 'sabzi', crops: ['Onion', 'Potato', 'Tomato', 'Maize'], agmark: ['Bengaluru APMC', 'Binny Mill (FF&V) Bengaluru APMC'] },
  { id: 'hubli', name: 'Hubballi', local: 'ಹುಬ್ಬಳ್ಳಿ', district: 'Dharwad', state: 'Karnataka', lat: 15.3647, lon: 75.124, lang: 'kn', type: 'grain', crops: ['Maize', 'Groundnut', 'Cotton', 'Onion'], agmark: ['APMC Hubballi'] },
  { id: 'kolar', name: 'Kolar', local: 'ಕೋಲಾರ', district: 'Kolar', state: 'Karnataka', lat: 13.1367, lon: 78.1292, lang: 'kn', type: 'sabzi', crops: ['Tomato', 'Potato'], agmark: ['Kolar APMC'] },
  { id: 'davangere', name: 'Davangere', local: 'ದಾವಣಗೆರೆ', district: 'Davangere', state: 'Karnataka', lat: 14.4644, lon: 75.9218, lang: 'kn', type: 'grain', crops: ['Maize', 'Paddy', 'Cotton'], agmark: ['Davangere APMC'] },
  // Andhra Pradesh / Telangana
  { id: 'guntur', name: 'Guntur', local: 'గుంటూరు', district: 'Guntur', state: 'Andhra Pradesh', lat: 16.3067, lon: 80.4365, lang: 'te', type: 'grain', crops: ['Cotton', 'Maize', 'Paddy'], agmark: ['Guntur APMC'] },
  { id: 'madanapalle', name: 'Madanapalle', local: 'మదనపల్లె', district: 'Annamayya', state: 'Andhra Pradesh', lat: 13.5503, lon: 78.5029, lang: 'te', type: 'sabzi', crops: ['Tomato', 'Groundnut'], agmark: ['Madanapalli APMC'] },
  { id: 'kurnool', name: 'Kurnool', local: 'కర్నూలు', district: 'Kurnool', state: 'Andhra Pradesh', lat: 15.8281, lon: 78.0373, lang: 'te', type: 'grain', crops: ['Onion', 'Groundnut', 'Cotton', 'Chana', 'Bajra'], agmark: ['Kurnool APMC'] },
  { id: 'bowenpally', name: 'Hyderabad (Bowenpally)', local: 'బోయిన్‌పల్లి', district: 'Hyderabad', state: 'Telangana', lat: 17.47, lon: 78.48, lang: 'te', type: 'sabzi', crops: ['Onion', 'Potato', 'Tomato'], agmark: ['Bowenpally APMC'] },
  { id: 'warangal', name: 'Warangal (Enumamula)', local: 'వరంగల్', district: 'Warangal', state: 'Telangana', lat: 17.9689, lon: 79.5941, lang: 'te', type: 'grain', crops: ['Cotton', 'Maize', 'Paddy', 'Tur'], agmark: ['Warangal APMC'] },
  // Tamil Nadu
  { id: 'koyambedu', name: 'Chennai (Koyambedu)', local: 'கோயம்பேடு', district: 'Chennai', state: 'Tamil Nadu', lat: 13.0694, lon: 80.1948, lang: 'ta', type: 'sabzi', crops: ['Onion', 'Tomato', 'Potato'], agmark: ['Koyambedu'] },
  { id: 'oddanchatram', name: 'Oddanchatram', local: 'ஒட்டன்சத்திரம்', district: 'Dindigul', state: 'Tamil Nadu', lat: 10.4867, lon: 77.7489, lang: 'ta', type: 'sabzi', crops: ['Tomato', 'Onion'], agmark: ['Oddanchatram'] },
  // Kerala
  { id: 'ernakulam', name: 'Ernakulam', local: 'എറണാകുളം', district: 'Ernakulam', state: 'Kerala', lat: 9.9816, lon: 76.2999, lang: 'ml', type: 'sabzi', crops: ['Onion', 'Potato', 'Tomato', 'Paddy'], agmark: ['Ernakulam Market'] },
];

// 15 crops. `names` = display name per language; `syn` = extra spoken/written forms for the parser.
// `agmark` = keywords that identify the commodity in Agmarknet / data.gov.in records.
export const CROPS = {
  Wheat: {
    names: { hi: 'गेहूं', en: 'wheat', bn: 'গম', mr: 'गहू', te: 'గోధుమ', ta: 'கோதுமை', gu: 'ઘઉં', kn: 'ಗೋಧಿ', ml: 'ഗോതമ്പ്', pa: 'ਕਣਕ', or: 'ଗହମ', ur: 'گندم', as: 'ঘেঁহু' },
    syn: ['gehu', 'gehun', 'gehoon', 'gehoo', 'genhu', 'kanak', 'gahu', 'गेहूँ', 'गेहू', 'गेंहू', 'गेंहूं', 'कनक', 'ghau', 'godhuma', 'godhi'],
    agmark: ['wheat'], base: 2760,
  },
  Paddy: {
    names: { hi: 'धान', en: 'paddy', bn: 'ধান', mr: 'भात', te: 'వరి', ta: 'நெல்', gu: 'ડાંગર', kn: 'ಭತ್ತ', ml: 'നെല്ല്', pa: 'ਝੋਨਾ', or: 'ଧାନ', ur: 'دھان', as: 'ধান' },
    syn: ['dhan', 'dhaan', 'paddy', 'jhona', 'jhona', 'rice', 'chawal', 'bhat', 'vari', 'nellu', 'चावल', 'ਧਾਨ'],
    agmark: ['paddy'], base: 2500,
  },
  Soybean: {
    names: { hi: 'सोयाबीन', en: 'soybean', bn: 'সয়াবিন', mr: 'सोयाबीन', te: 'సోయాబీన్', ta: 'சோயாபீன்', gu: 'સોયાબીન', kn: 'ಸೋಯಾಬೀನ್', ml: 'സോയാബീൻ', pa: 'ਸੋਇਆਬੀਨ', or: 'ସୋୟାବିନ୍', ur: 'سویابین', as: 'চয়াবিন' },
    syn: ['soybean', 'soyabean', 'soya', 'soy', 'soybin', 'सोया'],
    agmark: ['soyabean', 'soybean'], base: 7500,
  },
  Onion: {
    names: { hi: 'प्याज', en: 'onion', bn: 'পেঁয়াজ', mr: 'कांदा', te: 'ఉల్లిపాయ', ta: 'வெங்காயம்', gu: 'ડુંગળી', kn: 'ಈರುಳ್ಳಿ', ml: 'ഉള്ളി', pa: 'ਪਿਆਜ਼', or: 'ପିଆଜ', ur: 'پیاز', as: 'পিঁয়াজ' },
    syn: ['pyaz', 'pyaaz', 'piyaz', 'pyaj', 'kanda', 'kaanda', 'dungli', 'ulli', 'eerulli', 'vengayam', 'प्याज़', 'कान्दा', 'ਪਿਆਜ', 'পিঁয়াজ', 'ఉల్లి'],
    agmark: ['onion'], base: 5000,
  },
  Potato: {
    names: { hi: 'आलू', en: 'potato', bn: 'আলু', mr: 'बटाटा', te: 'బంగాళాదుంప', ta: 'உருளைக்கிழங்கு', gu: 'બટાકા', kn: 'ಆಲೂಗಡ್ಡೆ', ml: 'ഉരുളക്കിഴങ്ങ്', pa: 'ਆਲੂ', or: 'ଆଳୁ', ur: 'آلو', as: 'আলু' },
    syn: ['aloo', 'alu', 'aalu', 'batata', 'bataka', 'potato', 'urulai', 'ବଟାଟା'],
    agmark: ['potato'], base: 1800,
  },
  Tomato: {
    names: { hi: 'टमाटर', en: 'tomato', bn: 'টমেটো', mr: 'टोमॅटो', te: 'టమాటా', ta: 'தக்காளி', gu: 'ટામેટાં', kn: 'ಟೊಮೆಟೊ', ml: 'തക്കാളി', pa: 'ਟਮਾਟਰ', or: 'ଟମାଟୋ', ur: 'ٹماٹر', as: 'বিলাহী' },
    syn: ['tamatar', 'tamaatar', 'tomato', 'tamata', 'thakkali', 'tameta', 'टोमाटो', 'ટામેટા'],
    agmark: ['tomato'], base: 3250,
  },
  Mustard: {
    names: { hi: 'सरसों', en: 'mustard', bn: 'সরষে', mr: 'मोहरी', te: 'ఆవాలు', ta: 'கடுகு', gu: 'રાઈ', kn: 'ಸಾಸಿವೆ', ml: 'കടുക്', pa: 'ਸਰ੍ਹੋਂ', or: 'ସୋରିଷ', ur: 'سرسوں', as: 'সৰিয়হ' },
    syn: ['sarson', 'sarso', 'sarsoon', 'rai', 'mustard', 'सरसो', 'राई', 'ਸਰੋਂ', 'সরিষা'],
    agmark: ['mustard'], base: 8850,
  },
  Chana: {
    names: { hi: 'चना', en: 'chana (gram)', bn: 'ছোলা', mr: 'हरभरा', te: 'శనగలు', ta: 'கொண்டைக்கடலை', gu: 'ચણા', kn: 'ಕಡಲೆ', ml: 'കടല', pa: 'ਛੋਲੇ', or: 'ବୁଟ', ur: 'چنا', as: 'বুট' },
    syn: ['chana', 'channa', 'gram', 'chickpea', 'harbhara', 'harbara', 'चने', 'ਚਣਾ', 'sanagalu', 'kadale'],
    agmark: ['bengal gram', 'gram(whole)', 'kabuli'], base: 7100,
  },
  Maize: {
    names: { hi: 'मक्का', en: 'maize', bn: 'ভুট্টা', mr: 'मका', te: 'మొక్కజొన్న', ta: 'மக்காச்சோளம்', gu: 'મકાઈ', kn: 'ಮೆಕ್ಕೆಜೋಳ', ml: 'ചോളം', pa: 'ਮੱਕੀ', or: 'ମକା', ur: 'مکئی', as: 'মাকৈ' },
    syn: ['makka', 'makki', 'maka', 'makai', 'maize', 'corn', 'bhutta', 'मक्की', 'makkajonna', 'mekkejola'],
    agmark: ['maize'], base: 2600,
  },
  Cotton: {
    names: { hi: 'कपास', en: 'cotton', bn: 'তুলা', mr: 'कापूस', te: 'పత్తి', ta: 'பருத்தி', gu: 'કપાસ', kn: 'ಹತ್ತಿ', ml: 'പരുത്തി', pa: 'ਕਪਾਹ', or: 'କପା', ur: 'کپاس', as: 'কপাহ' },
    syn: ['kapas', 'kapaas', 'kapus', 'cotton', 'narma', 'patti', 'hatti', 'नरमा', 'ਨਰਮਾ'],
    agmark: ['cotton', 'kapas'], base: 9000,
  },
  Tur: {
    names: { hi: 'अरहर (तुअर)', en: 'tur (arhar)', bn: 'অড়হর', mr: 'तूर', te: 'కంది', ta: 'துவரை', gu: 'તુવેર', kn: 'ತೊಗರಿ', ml: 'തുവര', pa: 'ਅਰਹਰ', or: 'ହରଡ଼', ur: 'ارہر', as: 'অৰহৰ' },
    syn: ['tur', 'toor', 'tuar', 'arhar', 'arhar dal', 'tuvar', 'togari', 'kandi', 'अरहर', 'तुअर', 'तूर', 'तुवर'],
    agmark: ['arhar', 'tur'], base: 9000,
  },
  Groundnut: {
    names: { hi: 'मूंगफली', en: 'groundnut', bn: 'চিনাবাদাম', mr: 'भुईमूग', te: 'వేరుశనగ', ta: 'நிலக்கடலை', gu: 'મગફળી', kn: 'ಕಡಲೆಕಾಯಿ', ml: 'നിലക്കടല', pa: 'ਮੂੰਗਫਲੀ', or: 'ଚିନାବାଦାମ', ur: 'مونگ پھلی', as: 'বাদাম' },
    syn: ['moongfali', 'mungfali', 'moongphali', 'groundnut', 'peanut', 'magfali', 'bhuimug', 'shengdana', 'मूँगफली', 'शेंगदाणा', 'verusanaga'],
    agmark: ['groundnut'], base: 7200,
  },
  Bajra: {
    names: { hi: 'बाजरा', en: 'bajra', bn: 'বাজরা', mr: 'बाजरी', te: 'సజ్జలు', ta: 'கம்பு', gu: 'બાજરી', kn: 'ಸಜ್ಜೆ', ml: 'കമ്പം', pa: 'ਬਾਜਰਾ', or: 'ବାଜରା', ur: 'باجرہ', as: 'বাজৰা' },
    syn: ['bajra', 'bajara', 'baajra', 'bajri', 'pearlmillet', 'sajje', 'sajjalu', 'kambu', 'बाजरा', 'बाजरी', 'ਬਾਜਰਾ'],
    agmark: ['bajra'], base: 2620,
  },
  Moong: {
    names: { hi: 'मूंग', en: 'moong', bn: 'মুগ', mr: 'मूग', te: 'పెసలు', ta: 'பாசிப்பயறு', gu: 'મગ', kn: 'ಹೆಸರುಕಾಳು', ml: 'ചെറുപയർ', pa: 'ਮੂੰਗ', or: 'ମୁଗ', ur: 'مونگ', as: 'মগু' },
    syn: ['moong', 'mung', 'moog', 'greengram', 'pesalu', 'hesaru', 'मूंग', 'मूँग', 'मूग', 'ਮੂੰਗ'],
    agmark: ['green gram'], base: 7750,
  },
  Garlic: {
    names: { hi: 'लहसुन', en: 'garlic', bn: 'রসুন', mr: 'लसूण', te: 'వెల్లుల్లి', ta: 'பூண்டு', gu: 'લસણ', kn: 'ಬೆಳ್ಳುಳ್ಳಿ', ml: 'വെളുത്തുള്ളി', pa: 'ਲਸਣ', or: 'ରସୁଣ', ur: 'لہسن', as: 'নহৰু' },
    syn: ['lahsun', 'lehsun', 'lahsan', 'lasun', 'lasan', 'lasoon', 'garlic', 'poondu', 'vellulli', 'लहसन', 'लसूण', 'ਲਸਣ'],
    agmark: ['garlic'], base: 19500, volatile: true,
  },
};

// Vegetables swing widely by grade and week, so their plausible-rate band is wider.
for (const c of ['Onion', 'Potato', 'Tomato']) CROPS[c].volatile = true;

// `base` = national median modal price (₹/quintal) across all mandis in the Agmarknet extract of
// 26 Nov 2026. Used only when no price is available for a mandi.
// National reference modal prices (rupees/quintal) used only when no mandi price is available.
export const MODAL_PRICES = Object.fromEntries(Object.entries(CROPS).map(([k, v]) => [k, v.base]));

export const KNOWN_BUYERS = [
  'Balaji Traders',
  'Shree Ganesh Trading Co',
  'Agrawal & Sons',
  'Maa Annapurna Enterprises',
  'Gurdev Singh & Co',
];

export const KNOWN_FARMERS = [
  'Ramesh Yadav',
  'Sunita Patidar',
  'Harpreet Singh',
  'Mohan Lal Meena',
  'Savitri Bai Pawar',
  'Kailash Choudhary',
];

// Deductions from the FARMER's amount. Default 0: in UP, MP, Maharashtra and Punjab the state
// rules put commission and market charges on the buyer (see STATE_RULES). Mandis that do deduct
// something from the farmer can set it in settings.
export const DEFAULT_DEDUCTIONS = { commission_pct: 0, hammali_per_qtl: 0, other_per_qtl: 0 };

// What each state's mandi law says about paying the farmer and about commission.
// A reading of the texts linked below, collected 27 Nov 2026. Not legal advice; amendments may apply.
export const STATE_RULES = {
  'Madhya Pradesh': {
    payment: { due: 'same_day', text: 'Pay on the day of sale. Late payment: 1% a day for up to 5 days; the licence is treated as cancelled on day 6.', source: 'https://mpmandiboard.in/index.php/board/board-rules-regulations' },
    commission: { pct: 0, verified: true, text: 'No commission is deducted from the farmer-seller.', source: 'https://mpmandiboard.in/index.php/board/board-rules-regulations' },
  },
  Punjab: {
    payment: { due: 'same_day', text: 'The kacha arhtiya pays the seller immediately after weighment (Rule 24(11)).', source: 'https://indiankanoon.org/doc/18793870/' },
    commission: { pct: 0, verified: true, text: 'Market charges, including kacha arhtiya commission, are payable by the buyer (Rule 24A).', source: 'https://indiankanoon.org/doc/18793870/' },
  },
  Maharashtra: {
    payment: { due: 'same_day', text: 'The buyer settles promptly after weighing; a commission agent selling from his own account pays that day (Rule 20(1)).', source: 'https://indiankanoon.org/doc/153548957/' },
    commission: { pct: 0, verified: true, text: 'Commission is charged from the buyer (s.31(2)). Confirm with your market committee.', source: 'https://indiankanoon.org/doc/108065462/' },
  },
  'Uttar Pradesh': {
    payment: { due: 'hours', hours: 24, text: 'The Act requires prompt payment without fixing days. 24 hours is an app reminder, not a legal limit.', source: 'https://indiankanoon.org/doc/155098737/' },
    commission: { pct: 0, verified: true, text: 'All trade charges are payable by the purchaser (s.10(2)).', source: 'https://www.legitquest.com/act/the-uttar-pradesh-krishi-utpadan-mandi-adhiniyam-1964-amended-upto-2020/DECD' },
  },
  Haryana: {
    payment: { due: 'hours', hours: 24, text: 'A 72-hour limit after the J-form was set for 2024 rabi procurement only. 24 hours here is an app reminder.', source: 'https://www.tribuneindia.com/news/haryana/pay-farmers-within-72-hours-of-issuance-of-j-form-haryana-chief-secretary-610781' },
    commission: { pct: 0, verified: false, text: 'Not verified. Set what your mandi actually deducts from the farmer.', source: null },
  },
};
const DEFAULT_RULE = {
  payment: { due: 'hours', hours: 24, text: 'No state rule checked yet. 24 hours is an app reminder.', source: null },
  commission: { pct: 0, verified: false, text: 'Not verified for this state. Set what your mandi actually deducts from the farmer.', source: null },
};
export const ruleFor = (state) => STATE_RULES[state] || DEFAULT_RULE;

// When payment to the farmer is due, by the state's rule. "Same day" ends at midnight IST.
export function paymentDueAt(createdAt, state) {
  const r = ruleFor(state).payment;
  const t = Date.parse(createdAt);
  if (r.due === 'same_day') {
    const ist = new Date(t + 5.5 * 36e5);
    const endIst = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), 23, 59, 59);
    return new Date(endIst - 5.5 * 36e5).toISOString();
  }
  return new Date(t + (r.hours || 24) * 36e5).toISOString();
}

// Transport cost. Farmers know a vehicle's fare per km and how much it carries, not "₹ per quintal
// per km", so that is what they enter: rate = fare per km ÷ load. The starting values (₹40/km, 40
// quintal a trip) give ₹1 per quintal per km, close to the ₹1.04 a 2018-19 Ministry study of
// sugarcane transport found for tractor-trolleys and trucks. They are a starting point to change.
export const DEFAULT_VEHICLE = { fare_per_km: 40, load_qtl: 40 };
export const transportRate = (fare, load) => {
  const f = Number(fare), q = Number(load);
  return f >= 0 && q > 0 ? Math.round((f / q) * 100) / 100 : 1;
};
export const DEFAULT_TRANSPORT = transportRate(DEFAULT_VEHICLE.fare_per_km, DEFAULT_VEHICLE.load_qtl);

export function computeDeductions(total, qtl, d = DEFAULT_DEDUCTIONS) {
  const commission = Math.round((total * (d.commission_pct || 0)) / 100);
  const hammali = Math.round(qtl * (d.hammali_per_qtl || 0));
  const other = Math.round(qtl * (d.other_per_qtl || 0));
  return { commission, hammali, other, net: total - commission - hammali - other };
}

export function distanceKm(a, b) {
  const R = 6371, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

// Map any Agmarknet commodity string ("Paddy(Dhan)(Common)", "Bengal Gram(Gram)(Whole)") to our crop.
export function cropFromAgmark(commodity) {
  const c = String(commodity || '').toLowerCase();
  // Same words, different product: dal, oil, flour, green onion, sweet potato, seed, pods.
  if (/black gram|urad|\bdal\b|split|\boil\b|atta|onion green|sweet potato|cotton seed|fali|pods|shoots|wild garlic/.test(c)) return null;
  for (const [crop, info] of Object.entries(CROPS)) {
    if (info.agmark.some((k) => new RegExp(`\\b${k.replace(/[()]/g, '\\$&')}\\b`).test(c))) return crop;
  }
  return null;
}

// Five sample lots so the ledger is never empty on first start.
export function seedLots(now = Date.now()) {
  const min = 60 * 1000;
  const rows = [
    [1, 'Kailash Choudhary', 'Wheat', 22, 3640, 'Balaji Traders', 96, 'paid', 'upi', 3675],
    [2, 'Sunita Patidar', 'Soybean', 9.5, 7610, 'Agrawal & Sons', 81, 'paid', 'cash', 7660],
    [3, 'Mohan Lal Meena', 'Wheat', 14, 3190, 'Shree Ganesh Trading Co', 67, 'pending', null, 3675],
    [4, 'Savitri Bai Pawar', 'Chana', 11, 7350, 'Maa Annapurna Enterprises', 52, 'pending', null, 7380],
    [5, 'Harpreet Singh', 'Wheat', 30, 3660, 'Gurdev Singh & Co', 38, 'pending', null, 3675],
  ];
  // Modal prices are Indore APMC's from the 26 Nov 2026 Agmarknet extract.
  return rows.map(([lot, farmer, crop, qty, rate, buyer, ago, pay, mode, modal]) => {
    const total = Math.round(qty * rate);
    const created = new Date(now - ago * min).toISOString();
    return {
      id: `seed-${lot}`,
      lot_no: lot,
      farmer_name: farmer,
      crop,
      quantity_qtl: qty,
      rate_per_quintal: rate,
      buyer_name: buyer,
      total,
      modal_price: modal,
      price_source: 'snapshot',
      status: rate < modal * 0.9 ? 'flagged' : 'confirmed',
      deductions: { ...DEFAULT_DEDUCTIONS, ...computeDeductions(total, qty) },
      payment: pay === 'paid' ? { status: 'paid', mode, paid_at: new Date(now - (ago - 20) * min).toISOString() } : { status: 'pending' },
      payment_due_at: paymentDueAt(created, 'Madhya Pradesh'),
      transcript: `Dheri ${lot}, ${farmer}, ${qty} quintal ${crop.toLowerCase()}, ${rate} final, ${buyer}`,
      corrections: [],
      mandi: 'indore',
      created_at: created,
      source: 'seed',
    };
  });
}
