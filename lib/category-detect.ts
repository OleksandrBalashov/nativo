/**
 * Auto-detect category from request text using keyword matching.
 * Supports Ukrainian, Russian, German, and English keywords.
 * Returns the best-matching category slug or null.
 */

// Keyword → category slug mapping (multilingual)
const CATEGORY_KEYWORDS: Record<string, string[]> = {
  // Home & Repair
  'plumber': [
    'сантехник', 'сантехнік', 'труба', 'труби', 'кран', 'унітаз', 'унитаз',
    'каналізація', 'канализация', 'водопровід', 'водопровод', 'змішувач', 'смеситель',
    'plumber', 'plumbing', 'pipe', 'faucet', 'toilet', 'drain',
    'klempner', 'sanitär', 'rohr', 'wasserhahn', 'toilette', 'abfluss',
  ],
  'electrician': [
    'електрик', 'электрик', 'проводка', 'розетка', 'вимикач', 'выключатель',
    'щиток', 'освітлення', 'освещение', 'електрика', 'электрика', 'електро', 'электро',
    'electrician', 'wiring', 'socket', 'outlet', 'switch', 'electrical',
    'elektriker', 'steckdose', 'schalter', 'elektrik', 'beleuchtung',
  ],
  'painter': [
    'маляр', 'фарбування', 'покраска', 'фарба', 'краска', 'шпаклювання',
    'шпаклевка', 'побілка', 'побелка', 'шпалери', 'обои', 'стіни', 'стены',
    'painter', 'painting', 'wallpaper', 'wall',
    'maler', 'streichen', 'tapete', 'anstrich', 'wand',
  ],
  'repair': [
    'ремонт', 'квартира', 'будинок', 'дом', 'оздоблення', 'отделка',
    'renovation', 'apartment', 'house', 'flat',
    'renovierung', 'wohnung', 'haus', 'sanierung',
  ],
  'tiler': [
    'плитка', 'кахель', 'кафель', 'плиточник', 'укладка плитки',
    'tile', 'tiler', 'tiling',
    'fliese', 'fliesenleger', 'fliesen',
  ],
  'carpenter': [
    'столяр', 'дерево', 'двері', 'дверь', 'вікно', 'окно', 'шафа', 'шкаф', 'меблі', 'мебель',
    'carpenter', 'wood', 'door', 'window', 'furniture', 'cabinet',
    'tischler', 'schreiner', 'holz', 'tür', 'fenster', 'möbel', 'schrank',
  ],
  'flooring': [
    'підлога', 'пол', 'ламінат', 'ламинат', 'паркет', 'лінолеум', 'линолеум',
    'floor', 'flooring', 'laminate', 'parquet',
    'boden', 'parkett', 'laminat',
  ],
  'heating-hvac': [
    'опалення', 'отопление', 'кондиціонер', 'кондиционер', 'батарея', 'радіатор', 'радиатор',
    'heating', 'air conditioning', 'hvac', 'radiator', 'boiler',
    'heizung', 'klimaanlage', 'heizkörper', 'therme',
  ],
  'roofer': [
    'дах', 'крыша', 'покрівля', 'кровля', 'черепиця', 'черепица',
    'roof', 'roofing', 'roofer',
    'dach', 'dachdecker',
  ],
  'landscaping': [
    'ландшафт', 'сад', 'газон', 'озеленення', 'озеленение', 'дерева', 'деревья',
    'landscape', 'garden', 'lawn', 'tree',
    'garten', 'landschaft', 'rasen', 'baum',
  ],

  // Auto
  'auto': [
    'авто', 'машина', 'автомобіль', 'автомобиль',
    'car', 'auto', 'vehicle',
    'fahrzeug', 'kfz', 'wagen',
  ],
  'auto-mechanic': [
    'автомеханік', 'автомеханик', 'двигун', 'двигатель', 'мотор', 'тормоза', 'гальма',
    'коробка передач', 'діагностика авто', 'диагностика авто', 'техогляд', 'техосмотр',
    'mechanic', 'engine', 'brake', 'gearbox', 'transmission',
    'mechaniker', 'motor', 'bremse', 'getriebe', 'tüv', 'inspektion',
  ],
  'tire-service': [
    'шина', 'колесо', 'покришка', 'покрышка', 'шиномонтаж', 'гума', 'резина',
    'tire', 'tyre', 'wheel',
    'reifen', 'reifenwechsel',
  ],
  'tow-service': [
    'евакуатор', 'эвакуатор', 'буксир', 'буксирування', 'буксировка',
    'tow', 'towing', 'breakdown',
    'abschlepp', 'pannenhilfe',
  ],

  // Beauty & Health
  'beauty': [
    'краса', 'красота',
    'beauty',
    'schönheit', 'kosmetik',
  ],
  'hairdresser': [
    'перукар', 'парикмахер', 'стрижка', 'волосся', 'волосы', 'зачіска', 'причёска', 'фарбування волосся',
    'hairdresser', 'haircut', 'hair', 'stylist',
    'friseur', 'frisör', 'haarschnitt', 'haare',
  ],
  'cosmetologist': [
    'косметолог', 'чистка обличчя', 'чистка лица', 'пілінг', 'пилинг',
    'cosmetologist', 'facial', 'skincare',
    'kosmetik', 'gesichtsbehandlung',
  ],
  'manicure': [
    'манікюр', 'маникюр', 'педикюр', 'нігті', 'ногти', 'гель-лак',
    'manicure', 'pedicure', 'nails', 'gel',
    'maniküre', 'pediküre', 'nägel',
  ],
  'massage': [
    'масаж', 'массаж',
    'massage',
    'massage',
  ],
  'dentist': [
    'стоматолог', 'зуб', 'зуби', 'зубы', 'пломба', 'коронка', 'зубний', 'зубной',
    'dentist', 'dental', 'tooth', 'teeth',
    'zahnarzt', 'zahn', 'zähne',
  ],
  'psychologist': [
    'психолог', 'психотерапевт', 'терапія', 'терапия', 'тривога', 'тривожність', 'депресія', 'депрессия',
    'psychologist', 'therapy', 'therapist', 'anxiety', 'depression',
    'psychologe', 'psychotherapeut', 'therapie',
  ],

  // Education
  'tutoring': [
    'репетитор', 'навчання', 'обучение', 'урок', 'уроки',
    'tutor', 'lesson', 'teach',
    'nachhilfe', 'unterricht',
  ],
  'language-tutor': [
    'мова', 'язык', 'англійська', 'английский', 'німецька', 'немецкий', 'deutsch', 'english',
    'language', 'german', 'english', 'french',
    'sprache', 'englisch', 'deutsch', 'französisch',
  ],
  'driving-school': [
    'автошкола', 'водіння', 'вождение', 'права', 'führerschein',
    'driving school', 'driving license', 'driving lesson',
    'fahrschule', 'führerschein', 'fahrstunde',
  ],

  // Legal & Finance
  'legal': [
    'юрист', 'адвокат', 'правовий', 'правовой', 'суд', 'позов', 'иск',
    'lawyer', 'attorney', 'legal', 'court',
    'anwalt', 'rechtsanwalt', 'jurist', 'gericht',
  ],
  'tax-advisor': [
    'податки', 'налоги', 'декларація', 'декларация', 'steuererklärung',
    'tax', 'taxes', 'tax return',
    'steuer', 'steuererklärung', 'steuerberater', 'finanzamt',
  ],
  'immigration': [
    'віза', 'виза', 'імміграція', 'иммиграция', 'дозвіл на проживання', 'вид на жительство',
    'aufenthaltstitel', 'niederlassungserlaubnis', 'einbürgerung',
    'visa', 'immigration', 'residence permit', 'citizenship',
    'visum', 'aufenthalt', 'einwanderung',
  ],

  // IT & Digital
  'it': [
    'програміст', 'программист', 'розробник', 'разработчик', 'софт', 'програма', 'программа',
    'programmer', 'developer', 'software', 'app', 'website',
    'entwickler', 'programmierer', 'software',
  ],
  'computer-repair': [
    'комп\'ютер', 'компьютер', 'ноутбук', 'ПК', 'принтер', 'вірус', 'вирус',
    'computer', 'laptop', 'PC', 'printer', 'virus',
    'computer', 'rechner', 'laptop', 'drucker',
  ],
  'photographer': [
    'фотограф', 'фотосесія', 'фотосессия', 'фото',
    'photographer', 'photoshoot', 'photo',
    'fotograf', 'fotoshooting',
  ],
  'videographer': [
    'відеограф', 'видеограф', 'відео', 'видео', 'зйомка', 'съёмка',
    'videographer', 'video', 'filming',
    'videograf', 'videodreh',
  ],

  // Moving & Logistics
  'moving': [
    'переїзд', 'переезд', 'перевезення', 'перевозка',
    'moving', 'move', 'relocation',
    'umzug', 'umziehen',
  ],
  'cargo': [
    'вантаж', 'груз', 'вантажоперевезення', 'грузоперевозки', 'фура',
    'cargo', 'freight', 'transport', 'truck',
    'güter', 'transport', 'lkw', 'fracht',
  ],
  'courier': [
    'кур\'єр', 'курьер', 'доставка', 'посилка', 'посылка',
    'courier', 'delivery', 'parcel',
    'kurier', 'lieferung', 'paket', 'zustellung',
  ],

  // Cleaning
  'cleaning': [
    'прибирання', 'уборка', 'чистка', 'мити', 'мыть', 'клінінг', 'клининг',
    'cleaning', 'clean', 'housekeeping',
    'reinigung', 'putzen', 'sauber',
  ],
  'window-cleaning': [
    'вікна', 'окна', 'миття вікон', 'мытье окон',
    'window cleaning', 'windows',
    'fensterreinigung', 'fenster putzen',
  ],

  // Care
  'childcare': [
    'няня', 'дитина', 'ребёнок', 'дитячий', 'детский', 'бебісітер', 'бебиситтер',
    'babysitter', 'nanny', 'childcare', 'child', 'kids',
    'babysitter', 'kinderbetreuung', 'kinder', 'tagesmutter',
  ],
  'elderly-care': [
    'сиділка', 'сиделка', 'похилий', 'пожилой', 'бабуся', 'бабушка', 'дідусь', 'дедушка', 'доглядальниця',
    'elderly', 'senior', 'caregiver',
    'altenpflege', 'seniorenbetreuung', 'pflegekraft',
  ],
  'pet-care': [
    'тварина', 'животное', 'собака', 'кіт', 'кот', 'кішка', 'кошка', 'вигул', 'выгул',
    'pet', 'dog', 'cat', 'dog walking', 'pet sitting',
    'haustier', 'hund', 'katze', 'hundesitter', 'gassi',
  ],

  // Translation & Documents
  'translation': [
    'переклад', 'перевод', 'перекладач', 'переводчик',
    'translation', 'translator', 'translate',
    'übersetzung', 'übersetzer', 'dolmetscher',
  ],
  'document-help': [
    'документ', 'довідка', 'справка', 'анкета', 'заява', 'заявление', 'бюрократія',
    'document', 'paperwork', 'application', 'form',
    'dokument', 'antrag', 'formular', 'behörde', 'amt',
  ],

  // Events
  'toastmaster': [
    'тамада', 'ведучий', 'ведущий',
    'toastmaster', 'MC', 'host', 'emcee',
    'moderator',
  ],
  'dj': [
    'діджей', 'диджей', 'музика на свято',
    'dj', 'music party',
    'dj', 'musik feier',
  ],
  'catering': [
    'кейтерінг', 'кейтеринг', 'банкет', 'фуршет', 'їжа на свято',
    'catering', 'banquet', 'buffet',
    'catering', 'bankett', 'buffet',
  ],

  // Other
  'tailor': [
    'пошив', 'кравець', 'портной', 'одяг', 'одежда', 'ремонт одягу', 'ремонт одежды',
    'tailor', 'sewing', 'alteration', 'clothing',
    'schneiderei', 'schneider', 'nähen', 'kleidung',
  ],
  'appliance-repair': [
    'техніка', 'техника', 'пральна машина', 'стиральная машина', 'холодильник',
    'посудомийка', 'посудомоечная', 'мікрохвильовка', 'микроволновка',
    'appliance', 'washing machine', 'fridge', 'dishwasher', 'microwave',
    'haushaltsgerät', 'waschmaschine', 'kühlschrank', 'spülmaschine',
  ],
  'locksmith': [
    'замок', 'ключ', 'двері', 'дверь', 'замочник', 'зачинив',
    'lock', 'key', 'locksmith', 'locked out',
    'schlüssel', 'schloss', 'schlüsseldienst', 'ausgesperrt',
  ],
}

/**
 * Detect the most likely category slug from a text description.
 * Returns the slug of the best-matching category, or null if no match found.
 */
export function detectCategoryFromText(text: string): string | null {
  if (!text || text.length < 3) return null;

  const normalizedText = text.toLowerCase().trim();
  const scores: Record<string, number> = {};

  for (const [slug, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    let score = 0;
    for (const keyword of keywords) {
      if (normalizedText.includes(keyword.toLowerCase())) {
        // Longer keywords get higher scores (more specific)
        score += keyword.length;
      }
    }
    if (score > 0) {
      scores[slug] = score;
    }
  }

  // Find the category with the highest score
  let bestSlug: string | null = null;
  let bestScore = 0;

  for (const [slug, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      bestSlug = slug;
    }
  }

  return bestSlug;
}

/**
 * Get multiple category suggestions ranked by relevance score.
 */
export function detectCategoriesFromText(text: string, limit: number = 3): { slug: string; score: number }[] {
  if (!text || text.length < 3) return [];

  const normalizedText = text.toLowerCase().trim();
  const scores: Record<string, number> = {};

  for (const [slug, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    let score = 0;
    for (const keyword of keywords) {
      if (normalizedText.includes(keyword.toLowerCase())) {
        score += keyword.length;
      }
    }
    if (score > 0) {
      scores[slug] = score;
    }
  }

  return Object.entries(scores)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([slug, score]) => ({ slug, score }));
}
