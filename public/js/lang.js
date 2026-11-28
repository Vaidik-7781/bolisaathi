// Everything BoliSaathi says back, in 13 Indian languages.
// Short words (W) build the read-back the same way in every language; full sentences (T) carry grammar.
// `en` doubles as the on-screen gloss under non-English text.
import { CROPS } from './data.js';
import { formatINR } from './parser.js';
import { t } from './ui-text.js';

export const LANGS = {
  hi: { name: 'हिंदी', label: 'Hindi', stt: 'hi-IN', tts: 'hi-IN' },
  en: { name: 'English', label: 'English', stt: 'en-IN', tts: 'en-IN' },
  bn: { name: 'বাংলা', label: 'Bengali', stt: 'bn-IN', tts: 'bn-IN' },
  mr: { name: 'मराठी', label: 'Marathi', stt: 'mr-IN', tts: 'mr-IN' },
  te: { name: 'తెలుగు', label: 'Telugu', stt: 'te-IN', tts: 'te-IN' },
  ta: { name: 'தமிழ்', label: 'Tamil', stt: 'ta-IN', tts: 'ta-IN' },
  gu: { name: 'ગુજરાતી', label: 'Gujarati', stt: 'gu-IN', tts: 'gu-IN' },
  kn: { name: 'ಕನ್ನಡ', label: 'Kannada', stt: 'kn-IN', tts: 'kn-IN' },
  ml: { name: 'മലയാളം', label: 'Malayalam', stt: 'ml-IN', tts: 'ml-IN' },
  pa: { name: 'ਪੰਜਾਬੀ', label: 'Punjabi', stt: 'pa-IN', tts: 'pa-IN' },
  or: { name: 'ଓଡ଼ିଆ', label: 'Odia', stt: 'or-IN', tts: 'or-IN' },
  ur: { name: 'اردو', label: 'Urdu', stt: 'ur-IN', tts: 'ur-IN', dir: 'rtl' },
  as: { name: 'অসমীয়া', label: 'Assamese', stt: 'as-IN', tts: 'as-IN' },
};

const W = {
  hi: { belowMsp: 'यह बोली MSP से कम है', best: 'सबसे अच्छा', inHand: 'भाड़ा और खर्च काटकर हाथ में', perQ: 'रुपये प्रति क्विंटल', moreThanHome: 'यहाँ से ज़्यादा', hereBest: 'यहीं सबसे अच्छा भाव है', trendUp: 'दो हफ्तों में भाव बढ़ा', trendDown: 'दो हफ्तों में भाव घटा', allBelowMsp: 'सभी मंडियों में भाव MSP से कम है. सरकारी खरीद केंद्र की जानकारी लें.', whereSell: 'कहाँ बेचें?',
    lot: 'ढेरी', farmer: 'किसान', crop: 'फसल', weight: 'वजन', rate: 'रेट', buyer: 'खरीदार', quintal: 'क्विंटल', rupees: 'रुपये', isRight: 'सही है?', restSame: 'बाकी सब वही. सही है?', parchi: 'किसान की पर्ची', listen: 'सुनें', stop: 'रोकें', time: 'समय', net: 'हाथ में मिलेगा', payment: 'भुगतान', paid: 'भुगतान हो गया', pending: 'बाकी', total: 'कुल', lots: 'ढेरी', nearby: 'पास की मंडी', modal: 'मॉडल भाव', complain: 'कुछ गलत है? बोलकर बताइए', disputeSaved: 'शिकायत दर्ज हो गई. आढ़तिया को दिख रही है.',
    digits: ['शून्य', 'एक', 'दो', 'तीन', 'चार', 'पांच', 'छह', 'सात', 'आठ', 'नौ'], hold: 'दबाकर बोलें', listening: 'सुन रहा हूँ', thinking: 'पढ़ रहा हूँ', yes: 'हाँ, सही', again: 'दोबारा' },
  en: { belowMsp: 'This bid is below MSP', best: 'Best', inHand: 'In hand after transport and charges', perQ: 'rupees per quintal', moreThanHome: 'More than here', hereBest: 'This mandi already pays best', trendUp: 'Price rose over two weeks', trendDown: 'Price fell over two weeks', allBelowMsp: 'Every mandi is below MSP. Check your nearest government procurement centre.', whereSell: 'Where to sell?',
    lot: 'Lot', farmer: 'Farmer', crop: 'Crop', weight: 'Weight', rate: 'Rate', buyer: 'Buyer', quintal: 'quintal', rupees: 'rupees', isRight: 'Is that right?', restSame: 'Everything else is the same. Is that right?', parchi: "Farmer's parchi", listen: 'Listen', stop: 'Stop', time: 'Time', net: 'Net to farmer', payment: 'Payment', paid: 'Payment done', pending: 'pending', total: 'Total', lots: 'lots', nearby: 'Nearby mandi', modal: 'modal price', complain: 'Something wrong? Tell us by voice', disputeSaved: 'Complaint recorded. The commission agent can see it.',
    digits: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], hold: 'Hold to speak', listening: 'Listening', thinking: 'Reading', yes: 'Yes, correct', again: 'Start over' },
  bn: { belowMsp: 'এই দর MSP-র চেয়ে কম', best: 'সবচেয়ে ভালো', inHand: 'ভাড়া ও খরচ বাদে হাতে', perQ: 'টাকা প্রতি কুইন্টাল', moreThanHome: 'এখানের চেয়ে বেশি', hereBest: 'এখানেই সবচেয়ে ভালো দর', trendUp: 'দুই সপ্তাহে দর বেড়েছে', trendDown: 'দুই সপ্তাহে দর কমেছে', allBelowMsp: 'সব মান্ডিতে দর MSP-র চেয়ে কম। সরকারি ক্রয়কেন্দ্রের খোঁজ নিন।', whereSell: 'কোথায় বিক্রি করবেন?',
    lot: 'লট', farmer: 'কৃষক', crop: 'ফসল', weight: 'ওজন', rate: 'দর', buyer: 'ক্রেতা', quintal: 'কুইন্টাল', rupees: 'টাকা', isRight: 'ঠিক আছে?', restSame: 'বাকি সব একই। ঠিক আছে?', parchi: 'কৃষকের রসিদ', listen: 'শুনুন', stop: 'থামান', time: 'সময়', net: 'হাতে পাবেন', payment: 'পেমেন্ট', paid: 'পেমেন্ট হয়ে গেছে', pending: 'বাকি', total: 'মোট', lots: 'লট', nearby: 'কাছের মান্ডি', modal: 'মডেল দর', complain: 'কিছু ভুল? বলে জানান', disputeSaved: 'অভিযোগ নথিভুক্ত হয়েছে।',
    digits: ['শূন্য', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়'], hold: 'চেপে বলুন', listening: 'শুনছি', thinking: 'পড়ছি', yes: 'হ্যাঁ, ঠিক', again: 'আবার' },
  mr: { belowMsp: 'ही बोली MSP पेक्षा कमी आहे', best: 'सर्वात चांगला', inHand: 'भाडे व खर्च वजा करून हातात', perQ: 'रुपये प्रति क्विंटल', moreThanHome: 'इथल्यापेक्षा जास्त', hereBest: 'इथेच सर्वात चांगला भाव आहे', trendUp: 'दोन आठवड्यांत भाव वाढला', trendDown: 'दोन आठवड्यांत भाव घटला', allBelowMsp: 'सर्व बाजारांत भाव MSP पेक्षा कमी आहे. सरकारी खरेदी केंद्राची माहिती घ्या.', whereSell: 'कुठे विकायचे?',
    lot: 'ढीग', farmer: 'शेतकरी', crop: 'पीक', weight: 'वजन', rate: 'दर', buyer: 'खरेदीदार', quintal: 'क्विंटल', rupees: 'रुपये', isRight: 'बरोबर आहे का?', restSame: 'बाकी सगळे तसेच. बरोबर आहे का?', parchi: 'शेतकऱ्याची पावती', listen: 'ऐका', stop: 'थांबवा', time: 'वेळ', net: 'हातात मिळणार', payment: 'पेमेंट', paid: 'पेमेंट झाले', pending: 'बाकी', total: 'एकूण', lots: 'ढीग', nearby: 'जवळचा बाजार', modal: 'मॉडल भाव', complain: 'काही चुकलंय? बोलून सांगा', disputeSaved: 'तक्रार नोंदवली.',
    digits: ['शून्य', 'एक', 'दोन', 'तीन', 'चार', 'पाच', 'सहा', 'सात', 'आठ', 'नऊ'], hold: 'दाबून बोला', listening: 'ऐकत आहे', thinking: 'वाचत आहे', yes: 'हो, बरोबर', again: 'पुन्हा' },
  te: { belowMsp: 'ఈ ధర MSP కంటే తక్కువ', best: 'ఉత్తమం', inHand: 'రవాణా, ఖర్చులు పోగా చేతికి', perQ: 'రూపాయలు క్వింటాల్\u200cకు', moreThanHome: 'ఇక్కడికంటే ఎక్కువ', hereBest: 'ఇక్కడే మంచి ధర ఉంది', trendUp: 'రెండు వారాల్లో ధర పెరిగింది', trendDown: 'రెండు వారాల్లో ధర తగ్గింది', allBelowMsp: 'అన్ని మండీల్లో ధర MSP కంటే తక్కువ. ప్రభుత్వ కొనుగోలు కేంద్రం వివరాలు తెలుసుకోండి.', whereSell: 'ఎక్కడ అమ్మాలి?',
    lot: 'లాట్', farmer: 'రైతు', crop: 'పంట', weight: 'బరువు', rate: 'ధర', buyer: 'కొనుగోలుదారు', quintal: 'క్వింటాల్', rupees: 'రూపాయలు', isRight: 'సరేనా?', restSame: 'మిగతావన్నీ అలాగే. సరేనా?', parchi: 'రైతు రసీదు', listen: 'వినండి', stop: 'ఆపండి', time: 'సమయం', net: 'చేతికి వచ్చేది', payment: 'చెల్లింపు', paid: 'చెల్లింపు అయింది', pending: 'బాకీ', total: 'మొత్తం', lots: 'లాట్లు', nearby: 'దగ్గరి మండీ', modal: 'మోడల్ ధర', complain: 'ఏదైనా తప్పా? మాట్లాడి చెప్పండి', disputeSaved: 'ఫిర్యాదు నమోదైంది.',
    digits: ['సున్నా', 'ఒకటి', 'రెండు', 'మూడు', 'నాలుగు', 'ఐదు', 'ఆరు', 'ఏడు', 'ఎనిమిది', 'తొమ్మిది'], hold: 'నొక్కి చెప్పండి', listening: 'వింటున్నాను', thinking: 'చదువుతున్నాను', yes: 'అవును, సరి', again: 'మళ్ళీ' },
  ta: { belowMsp: 'இந்த விலை MSP-ஐ விட குறைவு', best: 'சிறந்தது', inHand: 'போக்குவரத்து, செலவு கழித்து கையில்', perQ: 'ரூபாய் குவிண்டாலுக்கு', moreThanHome: 'இங்கை விட அதிகம்', hereBest: 'இங்கேயே சிறந்த விலை', trendUp: 'இரண்டு வாரங்களில் விலை உயர்ந்தது', trendDown: 'இரண்டு வாரங்களில் விலை குறைந்தது', allBelowMsp: 'எல்லா சந்தைகளிலும் விலை MSP-ஐ விட குறைவு. அரசு கொள்முதல் நிலையத்தை விசாரியுங்கள்.', whereSell: 'எங்கே விற்கலாம்?',
    lot: 'லாட்', farmer: 'விவசாயி', crop: 'பயிர்', weight: 'எடை', rate: 'விலை', buyer: 'வாங்குபவர்', quintal: 'குவிண்டால்', rupees: 'ரூபாய்', isRight: 'சரியா?', restSame: 'மற்றவை அப்படியே. சரியா?', parchi: 'விவசாயி ரசீது', listen: 'கேளுங்கள்', stop: 'நிறுத்து', time: 'நேரம்', net: 'கையில் கிடைப்பது', payment: 'பணம்', paid: 'பணம் செலுத்தப்பட்டது', pending: 'நிலுவை', total: 'மொத்தம்', lots: 'லாட்கள்', nearby: 'அருகிலுள்ள சந்தை', modal: 'மாடல் விலை', complain: 'ஏதாவது தவறா? பேசிச் சொல்லுங்கள்', disputeSaved: 'புகார் பதிவு செய்யப்பட்டது.',
    digits: ['பூஜ்ஜியம்', 'ஒன்று', 'இரண்டு', 'மூன்று', 'நான்கு', 'ஐந்து', 'ஆறு', 'ஏழு', 'எட்டு', 'ஒன்பது'], hold: 'அழுத்திப் பேசுங்கள்', listening: 'கேட்கிறேன்', thinking: 'படிக்கிறேன்', yes: 'ஆம், சரி', again: 'மீண்டும்' },
  gu: { belowMsp: 'આ બોલી MSP કરતાં ઓછી છે', best: 'સૌથી સારું', inHand: 'ભાડું અને ખર્ચ કાપીને હાથમાં', perQ: 'રૂપિયા પ્રતિ ક્વિન્ટલ', moreThanHome: 'અહીં કરતાં વધારે', hereBest: 'અહીં જ સૌથી સારો ભાવ છે', trendUp: 'બે અઠવાડિયામાં ભાવ વધ્યો', trendDown: 'બે અઠવાડિયામાં ભાવ ઘટ્યો', allBelowMsp: 'બધાં બજારોમાં ભાવ MSP કરતાં ઓછો છે. સરકારી ખરીદ કેન્દ્રની માહિતી લો.', whereSell: 'ક્યાં વેચવું?',
    lot: 'ઢગલો', farmer: 'ખેડૂત', crop: 'પાક', weight: 'વજન', rate: 'ભાવ', buyer: 'ખરીદનાર', quintal: 'ક્વિન્ટલ', rupees: 'રૂપિયા', isRight: 'બરાબર છે?', restSame: 'બાકી બધું એ જ. બરાબર છે?', parchi: 'ખેડૂતની પહોંચ', listen: 'સાંભળો', stop: 'રોકો', time: 'સમય', net: 'હાથમાં મળશે', payment: 'ચુકવણી', paid: 'ચુકવણી થઈ ગઈ', pending: 'બાકી', total: 'કુલ', lots: 'ઢગલા', nearby: 'નજીકનું બજાર', modal: 'મોડલ ભાવ', complain: 'કંઈ ખોટું છે? બોલીને કહો', disputeSaved: 'ફરિયાદ નોંધાઈ ગઈ.',
    digits: ['શૂન્ય', 'એક', 'બે', 'ત્રણ', 'ચાર', 'પાંચ', 'છ', 'સાત', 'આઠ', 'નવ'], hold: 'દબાવીને બોલો', listening: 'સાંભળું છું', thinking: 'વાંચું છું', yes: 'હા, બરાબર', again: 'ફરીથી' },
  kn: { belowMsp: 'ಈ ದರ MSP ಗಿಂತ ಕಡಿಮೆ', best: 'ಉತ್ತಮ', inHand: 'ಸಾಗಣೆ, ಖರ್ಚು ಕಳೆದು ಕೈಗೆ', perQ: 'ರೂಪಾಯಿ ಕ್ವಿಂಟಾಲ್\u200cಗೆ', moreThanHome: 'ಇಲ್ಲಿಗಿಂತ ಹೆಚ್ಚು', hereBest: 'ಇಲ್ಲೇ ಉತ್ತಮ ದರ ಇದೆ', trendUp: 'ಎರಡು ವಾರಗಳಲ್ಲಿ ದರ ಏರಿದೆ', trendDown: 'ಎರಡು ವಾರಗಳಲ್ಲಿ ದರ ಇಳಿದಿದೆ', allBelowMsp: 'ಎಲ್ಲ ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿ ದರ MSP ಗಿಂತ ಕಡಿಮೆ. ಸರ್ಕಾರಿ ಖರೀದಿ ಕೇಂದ್ರದ ಮಾಹಿತಿ ಪಡೆಯಿರಿ.', whereSell: 'ಎಲ್ಲಿ ಮಾರಾಟ ಮಾಡಬೇಕು?',
    lot: 'ಲಾಟ್', farmer: 'ರೈತ', crop: 'ಬೆಳೆ', weight: 'ತೂಕ', rate: 'ದರ', buyer: 'ಖರೀದಿದಾರ', quintal: 'ಕ್ವಿಂಟಾಲ್', rupees: 'ರೂಪಾಯಿ', isRight: 'ಸರಿಯೇ?', restSame: 'ಉಳಿದದ್ದೆಲ್ಲ ಹಾಗೆಯೇ. ಸರಿಯೇ?', parchi: 'ರೈತರ ರಸೀದಿ', listen: 'ಕೇಳಿ', stop: 'ನಿಲ್ಲಿಸಿ', time: 'ಸಮಯ', net: 'ಕೈಗೆ ಸಿಗುವುದು', payment: 'ಪಾವತಿ', paid: 'ಪಾವತಿ ಆಗಿದೆ', pending: 'ಬಾಕಿ', total: 'ಒಟ್ಟು', lots: 'ಲಾಟ್‌ಗಳು', nearby: 'ಹತ್ತಿರದ ಮಾರುಕಟ್ಟೆ', modal: 'ಮಾದರಿ ದರ', complain: 'ಏನಾದರೂ ತಪ್ಪಿದೆಯೇ? ಮಾತನಾಡಿ ತಿಳಿಸಿ', disputeSaved: 'ದೂರು ದಾಖಲಾಗಿದೆ.',
    digits: ['ಸೊನ್ನೆ', 'ಒಂದು', 'ಎರಡು', 'ಮೂರು', 'ನಾಲ್ಕು', 'ಐದು', 'ಆರು', 'ಏಳು', 'ಎಂಟು', 'ಒಂಬತ್ತು'], hold: 'ಒತ್ತಿ ಹೇಳಿ', listening: 'ಕೇಳುತ್ತಿದ್ದೇನೆ', thinking: 'ಓದುತ್ತಿದ್ದೇನೆ', yes: 'ಹೌದು, ಸರಿ', again: 'ಮತ್ತೆ' },
  ml: { belowMsp: 'ഈ വില MSP-യേക്കാൾ കുറവാണ്', best: 'ഏറ്റവും നല്ലത്', inHand: 'യാത്രാ ചെലവും കിഴിവും കഴിഞ്ഞ് കയ്യിൽ', perQ: 'രൂപ ക്വിന്റലിന്', moreThanHome: 'ഇവിടത്തേക്കാൾ കൂടുതൽ', hereBest: 'ഇവിടെത്തന്നെയാണ് നല്ല വില', trendUp: 'രണ്ടാഴ്ചയിൽ വില കൂടി', trendDown: 'രണ്ടാഴ്ചയിൽ വില കുറഞ്ഞു', allBelowMsp: 'എല്ലാ ചന്തകളിലും വില MSP-യേക്കാൾ കുറവാണ്. സർക്കാർ സംഭരണ കേന്ദ്രത്തിൽ അന്വേഷിക്കൂ.', whereSell: 'എവിടെ വിൽക്കണം?',
    lot: 'ലോട്ട്', farmer: 'കർഷകൻ', crop: 'വിള', weight: 'തൂക്കം', rate: 'വില', buyer: 'വാങ്ങുന്നയാൾ', quintal: 'ക്വിന്റൽ', rupees: 'രൂപ', isRight: 'ശരിയാണോ?', restSame: 'ബാക്കിയെല്ലാം അതുപോലെ. ശരിയാണോ?', parchi: 'കർഷകന്റെ രസീത്', listen: 'കേൾക്കൂ', stop: 'നിർത്തൂ', time: 'സമയം', net: 'കയ്യിൽ കിട്ടുന്നത്', payment: 'പണം', paid: 'പണം നൽകി', pending: 'ബാക്കി', total: 'ആകെ', lots: 'ലോട്ടുകൾ', nearby: 'അടുത്തുള്ള ചന്ത', modal: 'മോഡൽ വില', complain: 'എന്തെങ്കിലും തെറ്റുണ്ടോ? പറഞ്ഞറിയിക്കൂ', disputeSaved: 'പരാതി രേഖപ്പെടുത്തി.',
    digits: ['പൂജ്യം', 'ഒന്ന്', 'രണ്ട്', 'മൂന്ന്', 'നാല്', 'അഞ്ച്', 'ആറ്', 'ഏഴ്', 'എട്ട്', 'ഒമ്പത്'], hold: 'അമർത്തി പറയൂ', listening: 'കേൾക്കുന്നു', thinking: 'വായിക്കുന്നു', yes: 'അതെ, ശരി', again: 'വീണ്ടും' },
  pa: { belowMsp: 'ਇਹ ਬੋਲੀ MSP ਤੋਂ ਘੱਟ ਹੈ', best: 'ਸਭ ਤੋਂ ਵਧੀਆ', inHand: 'ਭਾੜਾ ਤੇ ਖਰਚਾ ਕੱਟ ਕੇ ਹੱਥ ਵਿੱਚ', perQ: 'ਰੁਪਏ ਪ੍ਰਤੀ ਕੁਇੰਟਲ', moreThanHome: 'ਇੱਥੋਂ ਨਾਲੋਂ ਵੱਧ', hereBest: 'ਇੱਥੇ ਹੀ ਸਭ ਤੋਂ ਵਧੀਆ ਭਾਅ ਹੈ', trendUp: 'ਦੋ ਹਫ਼ਤਿਆਂ ਵਿੱਚ ਭਾਅ ਵਧਿਆ', trendDown: 'ਦੋ ਹਫ਼ਤਿਆਂ ਵਿੱਚ ਭਾਅ ਘਟਿਆ', allBelowMsp: 'ਸਾਰੀਆਂ ਮੰਡੀਆਂ ਵਿੱਚ ਭਾਅ MSP ਤੋਂ ਘੱਟ ਹੈ. ਸਰਕਾਰੀ ਖਰੀਦ ਕੇਂਦਰ ਦੀ ਜਾਣਕਾਰੀ ਲਓ.', whereSell: 'ਕਿੱਥੇ ਵੇਚੀਏ?',
    lot: 'ਢੇਰੀ', farmer: 'ਕਿਸਾਨ', crop: 'ਫ਼ਸਲ', weight: 'ਵਜ਼ਨ', rate: 'ਰੇਟ', buyer: 'ਖਰੀਦਦਾਰ', quintal: 'ਕੁਇੰਟਲ', rupees: 'ਰੁਪਏ', isRight: 'ਸਹੀ ਹੈ?', restSame: 'ਬਾਕੀ ਸਭ ਉਹੀ. ਸਹੀ ਹੈ?', parchi: 'ਕਿਸਾਨ ਦੀ ਪਰਚੀ', listen: 'ਸੁਣੋ', stop: 'ਰੋਕੋ', time: 'ਸਮਾਂ', net: 'ਹੱਥ ਵਿੱਚ ਮਿਲੇਗਾ', payment: 'ਭੁਗਤਾਨ', paid: 'ਭੁਗਤਾਨ ਹੋ ਗਿਆ', pending: 'ਬਾਕੀ', total: 'ਕੁੱਲ', lots: 'ਢੇਰੀਆਂ', nearby: 'ਨੇੜੇ ਦੀ ਮੰਡੀ', modal: 'ਮਾਡਲ ਭਾਅ', complain: 'ਕੁਝ ਗਲਤ ਹੈ? ਬੋਲ ਕੇ ਦੱਸੋ', disputeSaved: 'ਸ਼ਿਕਾਇਤ ਦਰਜ ਹੋ ਗਈ.',
    digits: ['ਸਿਫ਼ਰ', 'ਇੱਕ', 'ਦੋ', 'ਤਿੰਨ', 'ਚਾਰ', 'ਪੰਜ', 'ਛੇ', 'ਸੱਤ', 'ਅੱਠ', 'ਨੌਂ'], hold: 'ਦਬਾ ਕੇ ਬੋਲੋ', listening: 'ਸੁਣ ਰਿਹਾ ਹਾਂ', thinking: 'ਪੜ੍ਹ ਰਿਹਾ ਹਾਂ', yes: 'ਹਾਂ, ਸਹੀ', again: 'ਦੁਬਾਰਾ' },
  or: { belowMsp: 'ଏହି ଦର MSP ଠାରୁ କମ୍', best: 'ସବୁଠୁ ଭଲ', inHand: 'ଭଡ଼ା ଓ ଖର୍ଚ୍ଚ କାଟି ହାତକୁ', perQ: 'ଟଙ୍କା କ୍ୱିଣ୍ଟାଲ ପିଛା', moreThanHome: 'ଏଠାଠାରୁ ଅଧିକ', hereBest: 'ଏଠାରେ ହିଁ ସବୁଠୁ ଭଲ ଦର', trendUp: 'ଦୁଇ ସପ୍ତାହରେ ଦର ବଢ଼ିଛି', trendDown: 'ଦୁଇ ସପ୍ତାହରେ ଦର କମିଛି', allBelowMsp: 'ସବୁ ମଣ୍ଡିରେ ଦର MSP ଠାରୁ କମ୍। ସରକାରୀ କ୍ରୟ କେନ୍ଦ୍ରର ଖବର ନିଅନ୍ତୁ।', whereSell: 'କେଉଁଠି ବିକିବେ?',
    lot: 'ଲଟ୍', farmer: 'ଚାଷୀ', crop: 'ଫସଲ', weight: 'ଓଜନ', rate: 'ଦର', buyer: 'କ୍ରେତା', quintal: 'କ୍ୱିଣ୍ଟାଲ', rupees: 'ଟଙ୍କା', isRight: 'ଠିକ୍ ଅଛି କି?', restSame: 'ବାକି ସବୁ ସେହିପରି। ଠିକ୍ ଅଛି କି?', parchi: 'ଚାଷୀଙ୍କ ରସିଦ', listen: 'ଶୁଣନ୍ତୁ', stop: 'ବନ୍ଦ କରନ୍ତୁ', time: 'ସମୟ', net: 'ହାତକୁ ମିଳିବ', payment: 'ପେମେଣ୍ଟ', paid: 'ପେମେଣ୍ଟ ହୋଇଗଲା', pending: 'ବାକି', total: 'ମୋଟ', lots: 'ଲଟ୍', nearby: 'ପାଖ ମଣ୍ଡି', modal: 'ମଡେଲ ଦର', complain: 'କିଛି ଭୁଲ୍ ଅଛି? କହି ଜଣାନ୍ତୁ', disputeSaved: 'ଅଭିଯୋଗ ଦର୍ଜ ହେଲା।',
    digits: ['ଶୂନ', 'ଏକ', 'ଦୁଇ', 'ତିନି', 'ଚାରି', 'ପାଞ୍ଚ', 'ଛଅ', 'ସାତ', 'ଆଠ', 'ନଅ'], hold: 'ଦବାଇ କୁହନ୍ତୁ', listening: 'ଶୁଣୁଛି', thinking: 'ପଢୁଛି', yes: 'ହଁ, ଠିକ୍', again: 'ପୁଣି' },
  ur: { belowMsp: 'یہ بولی MSP سے کم ہے', best: 'سب سے اچھا', inHand: 'کرایہ اور خرچ کاٹ کر ہاتھ میں', perQ: 'روپے فی کوئنٹل', moreThanHome: 'یہاں سے زیادہ', hereBest: 'یہیں سب سے اچھا بھاؤ ہے', trendUp: 'دو ہفتوں میں بھاؤ بڑھا', trendDown: 'دو ہفتوں میں بھاؤ گھٹا', allBelowMsp: 'سب منڈیوں میں بھاؤ MSP سے کم ہے۔ سرکاری خرید مرکز کی معلومات لیں۔', whereSell: 'کہاں بیچیں؟',
    lot: 'ڈھیری', farmer: 'کسان', crop: 'فصل', weight: 'وزن', rate: 'ریٹ', buyer: 'خریدار', quintal: 'کوئنٹل', rupees: 'روپے', isRight: 'صحیح ہے؟', restSame: 'باقی سب وہی۔ صحیح ہے؟', parchi: 'کسان کی پرچی', listen: 'سنیں', stop: 'روکیں', time: 'وقت', net: 'ہاتھ میں ملے گا', payment: 'ادائیگی', paid: 'ادائیگی ہو گئی', pending: 'باقی', total: 'کل', lots: 'ڈھیریاں', nearby: 'قریبی منڈی', modal: 'ماڈل بھاؤ', complain: 'کچھ غلط ہے؟ بول کر بتائیں', disputeSaved: 'شکایت درج ہو گئی۔',
    digits: ['صفر', 'ایک', 'دو', 'تین', 'چار', 'پانچ', 'چھ', 'سات', 'آٹھ', 'نو'], hold: 'دبا کر بولیں', listening: 'سن رہا ہوں', thinking: 'پڑھ رہا ہوں', yes: 'ہاں، صحیح', again: 'دوبارہ' },
  as: { belowMsp: 'এই দৰ MSPতকৈ কম', best: 'আটাইতকৈ ভাল', inHand: 'ভাড়া আৰু খৰচ কাটি হাতত', perQ: 'টকা প্ৰতি কুইণ্টল', moreThanHome: 'ইয়াতকৈ বেছি', hereBest: 'ইয়াতেই আটাইতকৈ ভাল দৰ', trendUp: 'দুই সপ্তাহত দৰ বাঢ়িছে', trendDown: 'দুই সপ্তাহত দৰ কমিছে', allBelowMsp: 'সকলো বজাৰত দৰ MSPতকৈ কম। চৰকাৰী ক্ৰয় কেন্দ্ৰৰ খবৰ লওক।', whereSell: "ক'ত বিক্ৰী কৰিব?",
    lot: 'লট', farmer: 'খেতিয়ক', crop: 'শস্য', weight: 'ওজন', rate: 'দৰ', buyer: 'ক্ৰেতা', quintal: 'কুইণ্টল', rupees: 'টকা', isRight: 'ঠিক আছে নে?', restSame: 'বাকী সকলো একে। ঠিক আছে নে?', parchi: 'খেতিয়কৰ ৰচিদ', listen: 'শুনক', stop: 'ৰখাওক', time: 'সময়', net: 'হাতত পাব', payment: 'পৰিশোধ', paid: 'পৰিশোধ হ\'ল', pending: 'বাকী', total: 'মুঠ', lots: 'লট', nearby: 'ওচৰৰ বজাৰ', modal: 'মডেল দৰ', complain: 'কিবা ভুল হৈছে নেকি? কৈ জনাওক', disputeSaved: 'অভিযোগ দাখিল হ\'ল।',
    digits: ['শূন্য', 'এক', 'দুই', 'তিনি', 'চাৰি', 'পাঁচ', 'ছয়', 'সাত', 'আঠ', 'ন'], hold: 'টিপি কওক', listening: 'শুনি আছোঁ', thinking: 'পঢ়ি আছোঁ', yes: 'হয়, ঠিক', again: 'আকৌ' },
};

// Full sentences per language.
const T = {
  hi: {
    ready: () => 'बोली खत्म होते ही बटन दबाकर बोलें.',
    warn: (m, p) => `ध्यान दें: आज का मॉडल भाव ${n(m)} है. यह बोली ${p} प्रतिशत कम है.`,
    saved: () => 'पर्ची भेज दी.',
    ask: { farmer_name: 'किसान का नाम बताइए.', crop: 'फसल बताइए.', quantity_qtl: 'कितने क्विंटल? वजन बताइए.', rate_per_quintal: 'रेट बताइए.', buyer_name: 'खरीदार का नाम बताइए.' },
    choice: (l, a, b) => `${l} ${a} या ${b}? पहला या दूसरा बोलें.`,
    suggest: (h, s) => `रेट ${n(h)} सुना. क्या मतलब ${n(s)} है?`,
    rateAgain: () => 'यह रेट सही नहीं लग रहा. रेट दोबारा बताइए.',
    noise: () => 'आवाज़ साफ़ नहीं आई. फ़ोन मुँह के पास रखकर दोबारा बोलें.',
    numpad: () => 'नंबर पैड खोल दिया है. रेट और वजन यहाँ लिखें.',
    what: () => 'क्या बदलना है? रेट, वजन, किसान या खरीदार?',
    unclear: () => 'समझ नहीं आया. हाँ बोलें, या गलती बताइए.',
    restart: () => 'ठीक है, दोबारा बोलें.',
    autoLot: (x) => `ढेरी नंबर नहीं मिला, ${x} रख दिया.`,
    bags: (x) => `${x} बोरी. एक बोरी कितने किलो की है? या कुल क्विंटल बताइए.`,
    farmer: (f) => `${f.farmer_name} जी, आपका ${n(f.quantity_qtl)} क्विंटल ${cropName(f.crop, 'hi')} ${n(f.rate_per_quintal)} रुपये क्विंटल पर ${f.buyer_name} को बिका. कुल रकम ${n(f.total)} रुपये.`,
  },
  en: {
    ready: () => 'When the boli closes, hold the button and speak.',
    warn: (m, p) => `Note: today's modal price is ${n(m)}. This bid is ${p} percent lower.`,
    saved: () => 'Parchi sent.',
    ask: { farmer_name: "Tell me the farmer's name.", crop: 'Which crop?', quantity_qtl: 'How many quintals?', rate_per_quintal: 'What is the rate?', buyer_name: "Tell me the buyer's name." },
    choice: (l, a, b) => `${l} ${a} or ${b}? Say first or second.`,
    suggest: (h, s) => `I heard rate ${n(h)}. Did you mean ${n(s)}?`,
    rateAgain: () => "That rate doesn't look right. Say the rate again.",
    noise: () => "I couldn't hear clearly. Hold the phone near your mouth and speak again.",
    numpad: () => 'Number pad is open. Enter rate and weight here.',
    what: () => 'What should change? Rate, weight, farmer or buyer?',
    unclear: () => "I didn't get that. Say yes, or tell me what's wrong.",
    restart: () => 'Okay, say the boli again.',
    autoLot: (x) => `No lot number heard, using ${x}.`,
    bags: (x) => `${x} bags. How many kilos in one bag? Or say the total quintals.`,
    farmer: (f) => `${f.farmer_name} ji, your ${n(f.quantity_qtl)} quintal ${cropName(f.crop, 'en')} was sold to ${f.buyer_name} at ${n(f.rate_per_quintal)} rupees per quintal. Total ${n(f.total)} rupees.`,
  },
  bn: {
    ready: () => 'নিলাম শেষ হলেই বোতাম চেপে বলুন।',
    warn: (m, p) => `খেয়াল করুন: আজকের মডেল দর ${n(m)}। এই দর ${p} শতাংশ কম।`,
    saved: () => 'রসিদ পাঠানো হয়েছে।',
    ask: { farmer_name: 'কৃষকের নাম বলুন।', crop: 'ফসলের নাম বলুন।', quantity_qtl: 'কত কুইন্টাল? ওজন বলুন।', rate_per_quintal: 'দর বলুন।', buyer_name: 'ক্রেতার নাম বলুন।' },
    choice: (l, a, b) => `${l} ${a} না ${b}? প্রথম না দ্বিতীয় বলুন।`,
    suggest: (h, s) => `দর ${n(h)} শুনলাম। আপনি কি ${n(s)} বলতে চেয়েছেন?`,
    rateAgain: () => 'এই দর ঠিক মনে হচ্ছে না। আবার দর বলুন।',
    noise: () => 'আওয়াজ পরিষ্কার আসেনি। ফোন মুখের কাছে ধরে আবার বলুন।',
    numpad: () => 'নম্বর প্যাড খোলা হয়েছে। দর আর ওজন এখানে লিখুন।',
    what: () => 'কী বদলাতে হবে? দর, ওজন, কৃষক না ক্রেতা?',
    unclear: () => 'বুঝতে পারিনি। হ্যাঁ বলুন, বা ভুলটা বলুন।',
    restart: () => 'ঠিক আছে, আবার বলুন।',
    autoLot: (x) => `লট নম্বর পাওয়া যায়নি, ${x} রাখা হল।`,
    bags: (x) => `${x} বস্তা। এক বস্তায় কত কেজি? অথবা মোট কুইন্টাল বলুন।`,
    farmer: (f) => `${f.farmer_name}, আপনার ${n(f.quantity_qtl)} কুইন্টাল ${cropName(f.crop, 'bn')} ${n(f.rate_per_quintal)} টাকা প্রতি কুইন্টাল দরে ${f.buyer_name}-এর কাছে বিক্রি হয়েছে। মোট ${n(f.total)} টাকা।`,
  },
  mr: {
    ready: () => 'बोली संपताच बटण दाबून बोला.',
    warn: (m, p) => `लक्ष द्या: आजचा मॉडल भाव ${n(m)} आहे. ही बोली ${p} टक्के कमी आहे.`,
    saved: () => 'पावती पाठवली.',
    ask: { farmer_name: 'शेतकऱ्याचे नाव सांगा.', crop: 'पीक सांगा.', quantity_qtl: 'किती क्विंटल? वजन सांगा.', rate_per_quintal: 'दर सांगा.', buyer_name: 'खरेदीदाराचे नाव सांगा.' },
    choice: (l, a, b) => `${l} ${a} की ${b}? पहिला की दुसरा सांगा.`,
    suggest: (h, s) => `दर ${n(h)} ऐकला. ${n(s)} म्हणायचे आहे का?`,
    rateAgain: () => 'हा दर बरोबर वाटत नाही. दर पुन्हा सांगा.',
    noise: () => 'आवाज स्पष्ट आला नाही. फोन तोंडाजवळ धरून पुन्हा बोला.',
    numpad: () => 'नंबर पॅड उघडला आहे. दर आणि वजन इथे लिहा.',
    what: () => 'काय बदलायचे? दर, वजन, शेतकरी की खरेदीदार?',
    unclear: () => 'समजले नाही. हो म्हणा, किंवा चूक सांगा.',
    restart: () => 'ठीक आहे, पुन्हा बोला.',
    autoLot: (x) => `ढीग नंबर मिळाला नाही, ${x} ठेवला.`,
    bags: (x) => `${x} पोती. एका पोत्यात किती किलो? किंवा एकूण क्विंटल सांगा.`,
    farmer: (f) => `${f.farmer_name}, तुमचा ${n(f.quantity_qtl)} क्विंटल ${cropName(f.crop, 'mr')} ${n(f.rate_per_quintal)} रुपये क्विंटल दराने ${f.buyer_name} यांना विकला. एकूण रक्कम ${n(f.total)} रुपये.`,
  },
  te: {
    ready: () => 'వేలం ముగియగానే బటన్ నొక్కి చెప్పండి.',
    warn: (m, p) => `గమనించండి: ఈరోజు మోడల్ ధర ${n(m)}. ఈ ధర ${p} శాతం తక్కువ.`,
    saved: () => 'రసీదు పంపించాం.',
    ask: { farmer_name: 'రైతు పేరు చెప్పండి.', crop: 'పంట పేరు చెప్పండి.', quantity_qtl: 'ఎన్ని క్వింటాళ్లు? బరువు చెప్పండి.', rate_per_quintal: 'ధర చెప్పండి.', buyer_name: 'కొనుగోలుదారు పేరు చెప్పండి.' },
    choice: (l, a, b) => `${l} ${a} లేదా ${b}? మొదటిది లేదా రెండోది చెప్పండి.`,
    suggest: (h, s) => `ధర ${n(h)} అని విన్నాను. మీ ఉద్దేశం ${n(s)} నా?`,
    rateAgain: () => 'ఈ ధర సరిగా అనిపించడం లేదు. ధర మళ్ళీ చెప్పండి.',
    noise: () => 'మాట స్పష్టంగా వినిపించలేదు. ఫోన్ నోటి దగ్గర పెట్టి మళ్ళీ చెప్పండి.',
    numpad: () => 'నంబర్ ప్యాడ్ తెరిచాం. ధర, బరువు ఇక్కడ రాయండి.',
    what: () => 'ఏమి మార్చాలి? ధర, బరువు, రైతు లేదా కొనుగోలుదారు?',
    unclear: () => 'అర్థం కాలేదు. అవును అనండి, లేదా తప్పు చెప్పండి.',
    restart: () => 'సరే, మళ్ళీ చెప్పండి.',
    autoLot: (x) => `లాట్ నంబర్ దొరకలేదు, ${x} పెట్టాం.`,
    bags: (x) => `${x} బస్తాలు. ఒక బస్తాలో ఎన్ని కిలోలు? లేదా మొత్తం క్వింటాళ్లు చెప్పండి.`,
    farmer: (f) => `${f.farmer_name} గారు, మీ ${n(f.quantity_qtl)} క్వింటాళ్ల ${cropName(f.crop, 'te')} క్వింటాల్‌కు ${n(f.rate_per_quintal)} రూపాయల ధరకు ${f.buyer_name} కు అమ్ముడైంది. మొత్తం ${n(f.total)} రూపాయలు.`,
  },
  ta: {
    ready: () => 'ஏலம் முடிந்ததும் பொத்தானை அழுத்திப் பேசுங்கள்.',
    warn: (m, p) => `கவனிக்கவும்: இன்றைய மாடல் விலை ${n(m)}. இந்த ஏலம் ${p} சதவீதம் குறைவு.`,
    saved: () => 'ரசீது அனுப்பப்பட்டது.',
    ask: { farmer_name: 'விவசாயியின் பெயரைச் சொல்லுங்கள்.', crop: 'பயிரின் பெயரைச் சொல்லுங்கள்.', quantity_qtl: 'எத்தனை குவிண்டால்? எடையைச் சொல்லுங்கள்.', rate_per_quintal: 'விலையைச் சொல்லுங்கள்.', buyer_name: 'வாங்குபவரின் பெயரைச் சொல்லுங்கள்.' },
    choice: (l, a, b) => `${l} ${a} அல்லது ${b}? முதலாவது அல்லது இரண்டாவது என்று சொல்லுங்கள்.`,
    suggest: (h, s) => `விலை ${n(h)} என்று கேட்டேன். நீங்கள் சொன்னது ${n(s)} ஆ?`,
    rateAgain: () => 'இந்த விலை சரியாகத் தெரியவில்லை. விலையை மீண்டும் சொல்லுங்கள்.',
    noise: () => 'குரல் தெளிவாகக் கேட்கவில்லை. போனை வாயருகே வைத்து மீண்டும் பேசுங்கள்.',
    numpad: () => 'எண் பலகை திறக்கப்பட்டது. விலையும் எடையும் இங்கே எழுதுங்கள்.',
    what: () => 'எதை மாற்ற வேண்டும்? விலை, எடை, விவசாயி அல்லது வாங்குபவர்?',
    unclear: () => 'புரியவில்லை. ஆம் என்று சொல்லுங்கள், அல்லது தவறைச் சொல்லுங்கள்.',
    restart: () => 'சரி, மீண்டும் சொல்லுங்கள்.',
    autoLot: (x) => `லாட் எண் கிடைக்கவில்லை, ${x} வைக்கப்பட்டது.`,
    bags: (x) => `${x} மூட்டைகள். ஒரு மூட்டையில் எத்தனை கிலோ? அல்லது மொத்த குவிண்டால் சொல்லுங்கள்.`,
    farmer: (f) => `${f.farmer_name} அவர்களே, உங்கள் ${n(f.quantity_qtl)} குவிண்டால் ${cropName(f.crop, 'ta')} குவிண்டாலுக்கு ${n(f.rate_per_quintal)} ரூபாய் விலையில் ${f.buyer_name} அவர்களுக்கு விற்கப்பட்டது. மொத்தம் ${n(f.total)} ரூபாய்.`,
  },
  gu: {
    ready: () => 'હરાજી પૂરી થતાં જ બટન દબાવીને બોલો.',
    warn: (m, p) => `ધ્યાન આપો: આજનો મોડલ ભાવ ${n(m)} છે. આ બોલી ${p} ટકા ઓછી છે.`,
    saved: () => 'પહોંચ મોકલી દીધી.',
    ask: { farmer_name: 'ખેડૂતનું નામ કહો.', crop: 'પાકનું નામ કહો.', quantity_qtl: 'કેટલા ક્વિન્ટલ? વજન કહો.', rate_per_quintal: 'ભાવ કહો.', buyer_name: 'ખરીદનારનું નામ કહો.' },
    choice: (l, a, b) => `${l} ${a} કે ${b}? પહેલું કે બીજું બોલો.`,
    suggest: (h, s) => `ભાવ ${n(h)} સાંભળ્યો. શું તમારો મતલબ ${n(s)} છે?`,
    rateAgain: () => 'આ ભાવ બરાબર લાગતો નથી. ભાવ ફરીથી કહો.',
    noise: () => 'અવાજ સ્પષ્ટ આવ્યો નહીં. ફોન મોં પાસે રાખીને ફરી બોલો.',
    numpad: () => 'નંબર પેડ ખોલ્યું છે. ભાવ અને વજન અહીં લખો.',
    what: () => 'શું બદલવું છે? ભાવ, વજન, ખેડૂત કે ખરીદનાર?',
    unclear: () => 'સમજાયું નહીં. હા બોલો, અથવા ભૂલ કહો.',
    restart: () => 'સારું, ફરીથી બોલો.',
    autoLot: (x) => `ઢગલા નંબર મળ્યો નહીં, ${x} રાખ્યો.`,
    bags: (x) => `${x} ગુણી. એક ગુણીમાં કેટલા કિલો? અથવા કુલ ક્વિન્ટલ કહો.`,
    farmer: (f) => `${f.farmer_name}, તમારો ${n(f.quantity_qtl)} ક્વિન્ટલ ${cropName(f.crop, 'gu')} ક્વિન્ટલ દીઠ ${n(f.rate_per_quintal)} રૂપિયાના ભાવે ${f.buyer_name}ને વેચાયો. કુલ ${n(f.total)} રૂપિયા.`,
  },
  kn: {
    ready: () => 'ಹರಾಜು ಮುಗಿದ ತಕ್ಷಣ ಬಟನ್ ಒತ್ತಿ ಹೇಳಿ.',
    warn: (m, p) => `ಗಮನಿಸಿ: ಇಂದಿನ ಮಾದರಿ ದರ ${n(m)}. ಈ ಬಿಡ್ ${p} ಶೇಕಡಾ ಕಡಿಮೆ.`,
    saved: () => 'ರಸೀದಿ ಕಳುಹಿಸಲಾಗಿದೆ.',
    ask: { farmer_name: 'ರೈತರ ಹೆಸರು ಹೇಳಿ.', crop: 'ಬೆಳೆಯ ಹೆಸರು ಹೇಳಿ.', quantity_qtl: 'ಎಷ್ಟು ಕ್ವಿಂಟಾಲ್? ತೂಕ ಹೇಳಿ.', rate_per_quintal: 'ದರ ಹೇಳಿ.', buyer_name: 'ಖರೀದಿದಾರರ ಹೆಸರು ಹೇಳಿ.' },
    choice: (l, a, b) => `${l} ${a} ಅಥವಾ ${b}? ಮೊದಲನೆಯದು ಅಥವಾ ಎರಡನೆಯದು ಹೇಳಿ.`,
    suggest: (h, s) => `ದರ ${n(h)} ಎಂದು ಕೇಳಿಸಿತು. ನಿಮ್ಮ ಅರ್ಥ ${n(s)} ಆ?`,
    rateAgain: () => 'ಈ ದರ ಸರಿಯಾಗಿ ಕಾಣುತ್ತಿಲ್ಲ. ದರವನ್ನು ಮತ್ತೆ ಹೇಳಿ.',
    noise: () => 'ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ಫೋನ್ ಬಾಯಿಯ ಹತ್ತಿರ ಹಿಡಿದು ಮತ್ತೆ ಹೇಳಿ.',
    numpad: () => 'ಸಂಖ್ಯೆ ಪ್ಯಾಡ್ ತೆರೆಯಲಾಗಿದೆ. ದರ ಮತ್ತು ತೂಕ ಇಲ್ಲಿ ಬರೆಯಿರಿ.',
    what: () => 'ಏನು ಬದಲಾಯಿಸಬೇಕು? ದರ, ತೂಕ, ರೈತ ಅಥವಾ ಖರೀದಿದಾರ?',
    unclear: () => 'ಅರ್ಥವಾಗಲಿಲ್ಲ. ಹೌದು ಎನ್ನಿ, ಅಥವಾ ತಪ್ಪು ಹೇಳಿ.',
    restart: () => 'ಸರಿ, ಮತ್ತೆ ಹೇಳಿ.',
    autoLot: (x) => `ಲಾಟ್ ಸಂಖ್ಯೆ ಸಿಗಲಿಲ್ಲ, ${x} ಇಡಲಾಗಿದೆ.`,
    bags: (x) => `${x} ಚೀಲ. ಒಂದು ಚೀಲದಲ್ಲಿ ಎಷ್ಟು ಕಿಲೋ? ಅಥವಾ ಒಟ್ಟು ಕ್ವಿಂಟಾಲ್ ಹೇಳಿ.`,
    farmer: (f) => `${f.farmer_name} ಅವರೇ, ನಿಮ್ಮ ${n(f.quantity_qtl)} ಕ್ವಿಂಟಾಲ್ ${cropName(f.crop, 'kn')} ಕ್ವಿಂಟಾಲ್‌ಗೆ ${n(f.rate_per_quintal)} ರೂಪಾಯಿ ದರದಲ್ಲಿ ${f.buyer_name} ಅವರಿಗೆ ಮಾರಾಟವಾಗಿದೆ. ಒಟ್ಟು ${n(f.total)} ರೂಪಾಯಿ.`,
  },
  ml: {
    ready: () => 'ലേലം കഴിഞ്ഞാലുടൻ ബട്ടൺ അമർത്തി പറയൂ.',
    warn: (m, p) => `ശ്രദ്ധിക്കുക: ഇന്നത്തെ മോഡൽ വില ${n(m)}. ഈ ലേലം ${p} ശതമാനം കുറവാണ്.`,
    saved: () => 'രസീത് അയച്ചു.',
    ask: { farmer_name: 'കർഷകന്റെ പേര് പറയൂ.', crop: 'വിളയുടെ പേര് പറയൂ.', quantity_qtl: 'എത്ര ക്വിന്റൽ? തൂക്കം പറയൂ.', rate_per_quintal: 'വില പറയൂ.', buyer_name: 'വാങ്ങുന്നയാളുടെ പേര് പറയൂ.' },
    choice: (l, a, b) => `${l} ${a} ആണോ ${b} ആണോ? ഒന്നാമത്തേത് അല്ലെങ്കിൽ രണ്ടാമത്തേത് എന്ന് പറയൂ.`,
    suggest: (h, s) => `വില ${n(h)} എന്ന് കേട്ടു. ${n(s)} ആണോ ഉദ്ദേശിച്ചത്?`,
    rateAgain: () => 'ഈ വില ശരിയായി തോന്നുന്നില്ല. വില വീണ്ടും പറയൂ.',
    noise: () => 'ശബ്ദം വ്യക്തമായില്ല. ഫോൺ വായുടെ അടുത്ത് പിടിച്ച് വീണ്ടും പറയൂ.',
    numpad: () => 'നമ്പർ പാഡ് തുറന്നു. വിലയും തൂക്കവും ഇവിടെ എഴുതൂ.',
    what: () => 'എന്താണ് മാറ്റേണ്ടത്? വില, തൂക്കം, കർഷകൻ അല്ലെങ്കിൽ വാങ്ങുന്നയാൾ?',
    unclear: () => 'മനസ്സിലായില്ല. അതെ എന്ന് പറയൂ, അല്ലെങ്കിൽ തെറ്റ് പറയൂ.',
    restart: () => 'ശരി, വീണ്ടും പറയൂ.',
    autoLot: (x) => `ലോട്ട് നമ്പർ കിട്ടിയില്ല, ${x} ഇട്ടു.`,
    bags: (x) => `${x} ചാക്ക്. ഒരു ചാക്കിൽ എത്ര കിലോ? അല്ലെങ്കിൽ ആകെ ക്വിന്റൽ പറയൂ.`,
    farmer: (f) => `${f.farmer_name}, നിങ്ങളുടെ ${n(f.quantity_qtl)} ക്വിന്റൽ ${cropName(f.crop, 'ml')} ക്വിന്റലിന് ${n(f.rate_per_quintal)} രൂപ നിരക്കിൽ ${f.buyer_name}ക്ക് വിറ്റു. ആകെ ${n(f.total)} രൂപ.`,
  },
  pa: {
    ready: () => 'ਬੋਲੀ ਖ਼ਤਮ ਹੁੰਦੇ ਹੀ ਬਟਨ ਦਬਾ ਕੇ ਬੋਲੋ.',
    warn: (m, p) => `ਧਿਆਨ ਦਿਓ: ਅੱਜ ਦਾ ਮਾਡਲ ਭਾਅ ${n(m)} ਹੈ. ਇਹ ਬੋਲੀ ${p} ਪ੍ਰਤੀਸ਼ਤ ਘੱਟ ਹੈ.`,
    saved: () => 'ਪਰਚੀ ਭੇਜ ਦਿੱਤੀ.',
    ask: { farmer_name: 'ਕਿਸਾਨ ਦਾ ਨਾਮ ਦੱਸੋ.', crop: 'ਫ਼ਸਲ ਦੱਸੋ.', quantity_qtl: 'ਕਿੰਨੇ ਕੁਇੰਟਲ? ਵਜ਼ਨ ਦੱਸੋ.', rate_per_quintal: 'ਰੇਟ ਦੱਸੋ.', buyer_name: 'ਖਰੀਦਦਾਰ ਦਾ ਨਾਮ ਦੱਸੋ.' },
    choice: (l, a, b) => `${l} ${a} ਜਾਂ ${b}? ਪਹਿਲਾ ਜਾਂ ਦੂਜਾ ਬੋਲੋ.`,
    suggest: (h, s) => `ਰੇਟ ${n(h)} ਸੁਣਿਆ. ਕੀ ਮਤਲਬ ${n(s)} ਹੈ?`,
    rateAgain: () => 'ਇਹ ਰੇਟ ਠੀਕ ਨਹੀਂ ਲੱਗਦਾ. ਰੇਟ ਦੁਬਾਰਾ ਦੱਸੋ.',
    noise: () => 'ਆਵਾਜ਼ ਸਾਫ਼ ਨਹੀਂ ਆਈ. ਫ਼ੋਨ ਮੂੰਹ ਦੇ ਕੋਲ ਰੱਖ ਕੇ ਦੁਬਾਰਾ ਬੋਲੋ.',
    numpad: () => 'ਨੰਬਰ ਪੈਡ ਖੁੱਲ੍ਹ ਗਿਆ ਹੈ. ਰੇਟ ਅਤੇ ਵਜ਼ਨ ਇੱਥੇ ਲਿਖੋ.',
    what: () => 'ਕੀ ਬਦਲਣਾ ਹੈ? ਰੇਟ, ਵਜ਼ਨ, ਕਿਸਾਨ ਜਾਂ ਖਰੀਦਦਾਰ?',
    unclear: () => 'ਸਮਝ ਨਹੀਂ ਆਇਆ. ਹਾਂ ਬੋਲੋ, ਜਾਂ ਗਲਤੀ ਦੱਸੋ.',
    restart: () => 'ਠੀਕ ਹੈ, ਦੁਬਾਰਾ ਬੋਲੋ.',
    autoLot: (x) => `ਢੇਰੀ ਨੰਬਰ ਨਹੀਂ ਮਿਲਿਆ, ${x} ਰੱਖ ਦਿੱਤਾ.`,
    bags: (x) => `${x} ਬੋਰੀਆਂ. ਇੱਕ ਬੋਰੀ ਵਿੱਚ ਕਿੰਨੇ ਕਿਲੋ? ਜਾਂ ਕੁੱਲ ਕੁਇੰਟਲ ਦੱਸੋ.`,
    farmer: (f) => `${f.farmer_name} ਜੀ, ਤੁਹਾਡੀ ${n(f.quantity_qtl)} ਕੁਇੰਟਲ ${cropName(f.crop, 'pa')} ${n(f.rate_per_quintal)} ਰੁਪਏ ਕੁਇੰਟਲ ਦੇ ਭਾਅ ${f.buyer_name} ਨੂੰ ਵਿਕੀ. ਕੁੱਲ ਰਕਮ ${n(f.total)} ਰੁਪਏ.`,
  },
  or: {
    ready: () => 'ନିଲାମ ଶେଷ ହେବା ମାତ୍ରେ ବଟନ୍ ଦବାଇ କୁହନ୍ତୁ।',
    warn: (m, p) => `ଧ୍ୟାନ ଦିଅନ୍ତୁ: ଆଜିର ମଡେଲ ଦର ${n(m)}। ଏହି ଦର ${p} ପ୍ରତିଶତ କମ୍।`,
    saved: () => 'ରସିଦ ପଠାଗଲା।',
    ask: { farmer_name: 'ଚାଷୀଙ୍କ ନାମ କୁହନ୍ତୁ।', crop: 'ଫସଲର ନାମ କୁହନ୍ତୁ।', quantity_qtl: 'କେତେ କ୍ୱିଣ୍ଟାଲ? ଓଜନ କୁହନ୍ତୁ।', rate_per_quintal: 'ଦର କୁହନ୍ତୁ।', buyer_name: 'କ୍ରେତାଙ୍କ ନାମ କୁହନ୍ତୁ।' },
    choice: (l, a, b) => `${l} ${a} ନା ${b}? ପ୍ରଥମ ନା ଦ୍ୱିତୀୟ କୁହନ୍ତୁ।`,
    suggest: (h, s) => `ଦର ${n(h)} ଶୁଣିଲି। ଆପଣ କ'ଣ ${n(s)} କହିବାକୁ ଚାହୁଁଥିଲେ?`,
    rateAgain: () => 'ଏହି ଦର ଠିକ୍ ଲାଗୁନାହିଁ। ଦର ପୁଣି କୁହନ୍ତୁ।',
    noise: () => 'ସ୍ୱର ସ୍ପଷ୍ଟ ଶୁଭିଲା ନାହିଁ। ଫୋନ୍ ପାଟି ପାଖରେ ରଖି ପୁଣି କୁହନ୍ତୁ।',
    numpad: () => 'ନମ୍ବର ପ୍ୟାଡ୍ ଖୋଲାଗଲା। ଦର ଓ ଓଜନ ଏଠାରେ ଲେଖନ୍ତୁ।',
    what: () => "କ'ଣ ବଦଳାଇବାକୁ ହେବ? ଦର, ଓଜନ, ଚାଷୀ ନା କ୍ରେତା?",
    unclear: () => 'ବୁଝିପାରିଲି ନାହିଁ। ହଁ କୁହନ୍ତୁ, କିମ୍ବା ଭୁଲ୍ କୁହନ୍ତୁ।',
    restart: () => 'ଠିକ୍ ଅଛି, ପୁଣି କୁହନ୍ତୁ।',
    autoLot: (x) => `ଲଟ୍ ନମ୍ବର ମିଳିଲା ନାହିଁ, ${x} ରଖାଗଲା।`,
    bags: (x) => `${x} ବସ୍ତା। ଗୋଟିଏ ବସ୍ତାରେ କେତେ କିଲୋ? କିମ୍ବା ମୋଟ କ୍ୱିଣ୍ଟାଲ କୁହନ୍ତୁ।`,
    farmer: (f) => `${f.farmer_name}, ଆପଣଙ୍କ ${n(f.quantity_qtl)} କ୍ୱିଣ୍ଟାଲ ${cropName(f.crop, 'or')} କ୍ୱିଣ୍ଟାଲ ପିଛା ${n(f.rate_per_quintal)} ଟଙ୍କା ଦରରେ ${f.buyer_name}ଙ୍କୁ ବିକ୍ରି ହେଲା। ମୋଟ ${n(f.total)} ଟଙ୍କା।`,
  },
  ur: {
    ready: () => 'بولی ختم ہوتے ہی بٹن دبا کر بولیں۔',
    warn: (m, p) => `دھیان دیں: آج کا ماڈل بھاؤ ${n(m)} ہے۔ یہ بولی ${p} فیصد کم ہے۔`,
    saved: () => 'پرچی بھیج دی۔',
    ask: { farmer_name: 'کسان کا نام بتائیے۔', crop: 'فصل بتائیے۔', quantity_qtl: 'کتنے کوئنٹل؟ وزن بتائیے۔', rate_per_quintal: 'ریٹ بتائیے۔', buyer_name: 'خریدار کا نام بتائیے۔' },
    choice: (l, a, b) => `${l} ${a} یا ${b}؟ پہلا یا دوسرا بولیں۔`,
    suggest: (h, s) => `ریٹ ${n(h)} سنا۔ کیا مطلب ${n(s)} ہے؟`,
    rateAgain: () => 'یہ ریٹ صحیح نہیں لگ رہا۔ ریٹ دوبارہ بتائیے۔',
    noise: () => 'آواز صاف نہیں آئی۔ فون منہ کے پاس رکھ کر دوبارہ بولیں۔',
    numpad: () => 'نمبر پیڈ کھول دیا ہے۔ ریٹ اور وزن یہاں لکھیں۔',
    what: () => 'کیا بدلنا ہے؟ ریٹ، وزن، کسان یا خریدار؟',
    unclear: () => 'سمجھ نہیں آیا۔ ہاں بولیں، یا غلطی بتائیے۔',
    restart: () => 'ٹھیک ہے، دوبارہ بولیں۔',
    autoLot: (x) => `ڈھیری نمبر نہیں ملا، ${x} رکھ دیا۔`,
    bags: (x) => `${x} بوریاں۔ ایک بوری میں کتنے کلو؟ یا کل کوئنٹل بتائیے۔`,
    farmer: (f) => `${f.farmer_name} جی، آپ کا ${n(f.quantity_qtl)} کوئنٹل ${cropName(f.crop, 'ur')} ${n(f.rate_per_quintal)} روپے فی کوئنٹل پر ${f.buyer_name} کو بکا۔ کل رقم ${n(f.total)} روپے۔`,
  },
  as: {
    ready: () => 'নিলাম শেষ হোৱাৰ লগে লগে বুটাম টিপি কওক।',
    warn: (m, p) => `মন কৰক: আজিৰ মডেল দৰ ${n(m)}। এই দৰ ${p} শতাংশ কম।`,
    saved: () => 'ৰচিদ পঠোৱা হ\'ল।',
    ask: { farmer_name: 'খেতিয়কৰ নাম কওক।', crop: 'শস্যৰ নাম কওক।', quantity_qtl: 'কিমান কুইণ্টল? ওজন কওক।', rate_per_quintal: 'দৰ কওক।', buyer_name: 'ক্ৰেতাৰ নাম কওক।' },
    choice: (l, a, b) => `${l} ${a} নে ${b}? প্ৰথম নে দ্বিতীয় কওক।`,
    suggest: (h, s) => `দৰ ${n(h)} শুনিলোঁ। আপুনি ${n(s)} বুজাইছে নেকি?`,
    rateAgain: () => 'এই দৰ ঠিক যেন লগা নাই। দৰ আকৌ কওক।',
    noise: () => 'মাত স্পষ্ট নাহিল। ফোনটো মুখৰ ওচৰত ৰাখি আকৌ কওক।',
    numpad: () => 'নম্বৰ পেড খোলা হ\'ল। দৰ আৰু ওজন ইয়াত লিখক।',
    what: () => 'কি সলনি কৰিব লাগে? দৰ, ওজন, খেতিয়ক নে ক্ৰেতা?',
    unclear: () => 'বুজি নাপালোঁ। হয় বুলি কওক, বা ভুলটো কওক।',
    restart: () => 'বাৰু, আকৌ কওক।',
    autoLot: (x) => `লট নম্বৰ পোৱা নগ'ল, ${x} ৰখা হ'ল।`,
    bags: (x) => `${x} বস্তা। এটা বস্তাত কিমান কিলো? নাইবা মুঠ কুইণ্টল কওক।`,
    farmer: (f) => `${f.farmer_name}, আপোনাৰ ${n(f.quantity_qtl)} কুইণ্টল ${cropName(f.crop, 'as')} প্ৰতি কুইণ্টল ${n(f.rate_per_quintal)} টকা দৰত ${f.buyer_name}ক বিক্ৰী কৰা হ'ল। মুঠ ${n(f.total)} টকা।`,
  },
};

const n = (x) => formatINR(x);
const dot = (lang) => (lang === 'ur' ? '۔ ' : '. ');

export function digitsOf(num, lang) {
  return String(Math.round(num)).split('').map((d) => W[lang].digits[+d]).join(lang === 'ur' ? '، ' : ', ');
}

export function cropName(crop, lang) {
  if (!crop) return '';
  return CROPS[crop]?.names[lang] || CROPS[crop]?.names.en || crop;
}

const FIELD_WORD = { lot_no: 'lot', farmer_name: 'farmer', crop: 'crop', quantity_qtl: 'weight', rate_per_quintal: 'rate', buyer_name: 'buyer' };
export const fieldLabel = (f, lang) => W[lang][FIELD_WORD[f]];
export const word = (lang, key) => (W[lang] || W.en)[key];

function valueFor(field, v, lang) {
  if (field === 'crop') return cropName(v, lang);
  if (field === 'quantity_qtl') return `${n(v)} ${W[lang].quintal}`;
  if (field === 'rate_per_quintal') return `${n(v)} ${W[lang].rupees}`;
  return String(v);
}

// Phrases built from words, the same shape in every language.
const COMPOSED = {
  // Any line from the screen-text table, so spoken answers and screen text stay one source.
  ui: (l, key, vars) => t(l, key, vars),
  raw: (l, text) => String(text),
  readback: (l, f) => {
    const w = W[l], d = dot(l);
    return [`${w.lot} ${f.lot_no}`, f.farmer_name, `${n(f.quantity_qtl)} ${w.quintal} ${cropName(f.crop, l)}`,
      `${w.rate} ${n(f.rate_per_quintal)} ${w.rupees}: ${digitsOf(f.rate_per_quintal, l)}`, `${w.buyer} ${f.buyer_name}`].join(d) + d + w.isRight;
  },
  changed: (l, field, v) => `${fieldLabel(field, l)} ${valueFor(field, v, l)}${dot(l)}${W[l].restSame}`,
  choice: (l, field, a, b) => T[l].choice(fieldLabel(field, l), valueFor(field, a, l), valueFor(field, b, l)),
  farmerFull: (l, f) => {
    const w = W[l], d = dot(l);
    let s = T[l].farmer(f);
    if (f.deductions?.net != null) s += ` ${w.net}: ${n(f.deductions.net)} ${w.rupees}${d.trim()}`;
    if (f.payment) s += ` ${w.payment}: ${f.payment.status === 'paid' ? w.paid : w.pending}${d.trim()}`;
    return s;
  },
  price: (l, mandi, crop, modal, near) => {
    const w = W[l], d = dot(l);
    let s = `${mandi}, ${cropName(crop, l)}: ${w.modal} ${n(modal)} ${w.rupees}${d.trim()}`;
    if (near) s += ` ${w.nearby} ${near.name}: ${n(near.modal)} ${w.rupees}, ${near.km} km${d.trim()}`;
    return s;
  },
  paid: (l, farmer, amount) => `${farmer}: ${W[l].paid}, ${n(amount)} ${W[l].rupees}${dot(l).trim()}`,
  summary: (l, count, qtl, value) => `${W[l].total}: ${count} ${W[l].lots}, ${n(qtl)} ${W[l].quintal}, ${n(value)} ${W[l].rupees}${dot(l).trim()}`,
  dues: (l, count, amount) => `${W[l].pending}: ${count} ${W[l].lots}, ${n(amount)} ${W[l].rupees}${dot(l).trim()}`,
  disputeSaved: (l) => W[l].disputeSaved,
  mspWarn: (l, msp) => `MSP ${n(msp)} ${W[l].rupees}${dot(l)}${W[l].belowMsp}${dot(l).trim()}`,
  advice: (l, a) => {
    const w = W[l], d = dot(l), end = d.trim();
    if (!a || !a.best) return T[l].unclear();
    const b = a.best;
    const out = [`${cropName(a.crop, l)}, ${n(a.qty)} ${w.quintal}`];
    out.push(b.home ? w.hereBest : `${w.best}: ${b.market}, ${b.km} km`);
    out.push(`${w.inHand}: ${n(b.net_per_qtl)} ${w.perQ}`);
    if (!b.home && a.gain_vs_home > 0) out.push(`${w.moreThanHome}: ${n(a.gain_vs_home)} ${w.rupees}`);
    if (b.trend && Math.abs(b.trend.pct) >= 2 && Math.abs(b.trend.pct) <= 40) out.push(`${b.trend.pct > 0 ? w.trendUp : w.trendDown} ${Math.abs(b.trend.pct)}%`);
    if (a.msp) out.push(`MSP ${n(a.msp.msp)} ${w.rupees}`);
    let s = out.join(d) + end;
    if (a.all_below_msp) s += ` ${w.allBelowMsp}`;
    return s;
  },
};

// say(lang, key, ...args) -> text. key can be 'ask.rate_per_quintal'.
export function say(lang, key, ...args) {
  const l = T[lang] ? lang : 'hi';
  if (COMPOSED[key]) return COMPOSED[key](l, ...args);
  const [a, b] = key.split('.');
  const entry = b ? T[l][a][b] : T[l][a];
  return typeof entry === 'function' ? entry(...args) : entry;
}

export const UI = Object.fromEntries(['hold', 'listening', 'thinking', 'yes', 'again'].map((k) => [k, Object.fromEntries(Object.keys(W).map((l) => [l, W[l][k]]))]));

// Dates in the reader's language with everyday digits: '26 नवंबर', '26 নভেম্বর', '26 November'.
export const dateLocale = (l) => `${l || 'en'}-IN-u-nu-latn`;
