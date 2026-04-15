-- Phase 0.4: Expand categories from 13 to 50+ with hierarchical structure
-- Existing categories are preserved and reassigned to parent groups.
-- New subcategories are added under hierarchical parent groups.

-- ============================================================
-- Step 1: Create parent category groups (sort_order 1-12)
-- ============================================================

INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, sort_order, is_active)
VALUES
  ('home-repair', 'Дім і ремонт', 'Дом и ремонт', 'Haus & Reparatur', 'Home & Repair', '🏠', 1, true),
  ('auto-services', 'Авто', 'Авто', 'Auto', 'Auto Services', '🚗', 2, true),
  ('beauty-health', 'Краса і здоров''я', 'Красота и здоровье', 'Schönheit & Gesundheit', 'Beauty & Health', '💆', 3, true),
  ('education', 'Освіта', 'Образование', 'Bildung', 'Education', '🎓', 4, true),
  ('legal-finance', 'Юридичні та фінансові', 'Юридические и финансовые', 'Recht & Finanzen', 'Legal & Finance', '⚖️', 5, true),
  ('it-digital', 'IT та digital', 'IT и digital', 'IT & Digital', 'IT & Digital', '💻', 6, true),
  ('moving-logistics', 'Переїзд і логістика', 'Переезд и логистика', 'Umzug & Logistik', 'Moving & Logistics', '📦', 7, true),
  ('cleaning-services', 'Прибирання', 'Уборка', 'Reinigung', 'Cleaning', '🧹', 8, true),
  ('care-services', 'Догляд за людьми', 'Уход за людьми', 'Pflege & Betreuung', 'Care Services', '👶', 9, true),
  ('translation-docs', 'Переклад і документи', 'Перевод и документы', 'Übersetzung & Dokumente', 'Translation & Documents', '📝', 10, true),
  ('events', 'Заходи та свята', 'Мероприятия и праздники', 'Veranstaltungen & Feste', 'Events & Celebrations', '🎉', 11, true),
  ('other-services', 'Інше', 'Другое', 'Sonstiges', 'Other', '🔧', 99, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, sort_order = EXCLUDED.sort_order;

-- ============================================================
-- Step 2: Reassign existing categories as subcategories
-- ============================================================

-- Plumber → Home & Repair
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'home-repair'), sort_order = 101
WHERE slug = 'plumber';

-- Electrician → Home & Repair
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'home-repair'), sort_order = 102
WHERE slug = 'electrician';

-- Painter → Home & Repair
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'home-repair'), sort_order = 103
WHERE slug = 'painter';

-- Repair → Home & Repair
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'home-repair'), sort_order = 104
WHERE slug = 'repair';

-- Auto → Auto Services
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'auto-services'), sort_order = 201
WHERE slug = 'auto';

-- Beauty → Beauty & Health
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'beauty-health'), sort_order = 301
WHERE slug = 'beauty';

-- Tutoring → Education
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'education'), sort_order = 401
WHERE slug = 'tutoring';

-- Legal → Legal & Finance
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'legal-finance'), sort_order = 501
WHERE slug = 'legal';

-- IT → IT & Digital
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'it-digital'), sort_order = 601
WHERE slug = 'it';

-- Moving → Moving & Logistics
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'moving-logistics'), sort_order = 701
WHERE slug = 'moving';

-- Cleaning → Cleaning Services
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'cleaning-services'), sort_order = 801
WHERE slug = 'cleaning';

-- Childcare → Care Services
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'care-services'), sort_order = 901
WHERE slug = 'childcare';

-- Translation → Translation & Docs
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'translation-docs'), sort_order = 1001
WHERE slug = 'translation';

-- Other category (may or may not exist)
UPDATE categories SET parent_id = (SELECT id FROM categories WHERE slug = 'other-services'), sort_order = 9901
WHERE slug = 'other';

-- ============================================================
-- Step 3: Add new subcategories
-- ============================================================

-- Home & Repair subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('tiler', 'Плиточник', 'Плиточник', 'Fliesenleger', 'Tiler', '🔲',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 105, true),
  ('carpenter', 'Столяр', 'Столяр', 'Tischler', 'Carpenter', '🪚',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 106, true),
  ('roofer', 'Покрівельник', 'Кровельщик', 'Dachdecker', 'Roofer', '🏗️',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 107, true),
  ('glazier', 'Склярник', 'Стекольщик', 'Glaser', 'Glazier', '🪟',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 108, true),
  ('interior-design', 'Дизайн інтер''єру', 'Дизайн интерьера', 'Innenarchitektur', 'Interior Design', '🎨',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 109, true),
  ('landscaping', 'Ландшафтний дизайн', 'Ландшафтный дизайн', 'Landschaftsbau', 'Landscaping', '🌿',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 110, true),
  ('heating-hvac', 'Опалення та кондиціонування', 'Отопление и кондиционирование', 'Heizung & Klima', 'Heating & HVAC', '🌡️',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 111, true),
  ('flooring', 'Підлога та паркет', 'Полы и паркет', 'Boden & Parkett', 'Flooring', '🪵',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 112, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Auto subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('auto-mechanic', 'Автомеханік', 'Автомеханик', 'KFZ-Mechaniker', 'Auto Mechanic', '🔧',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 202, true),
  ('auto-electric', 'Автоелектрик', 'Автоэлектрик', 'KFZ-Elektriker', 'Auto Electrician', '⚡',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 203, true),
  ('tire-service', 'Шиномонтаж', 'Шиномонтаж', 'Reifenservice', 'Tire Service', '🛞',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 204, true),
  ('body-repair', 'Кузовний ремонт', 'Кузовной ремонт', 'Karosseriereparatur', 'Body Repair', '🚙',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 205, true),
  ('car-wash', 'Автомийка', 'Автомойка', 'Autowäsche', 'Car Wash', '🧽',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 206, true),
  ('tow-service', 'Евакуатор', 'Эвакуатор', 'Abschleppdienst', 'Tow Service', '🚛',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 207, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Beauty & Health subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('hairdresser', 'Перукар', 'Парикмахер', 'Friseur', 'Hairdresser', '💇',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 302, true),
  ('cosmetologist', 'Косметолог', 'Косметолог', 'Kosmetikerin', 'Cosmetologist', '✨',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 303, true),
  ('manicure', 'Манікюр / педикюр', 'Маникюр / педикюр', 'Maniküre / Pediküre', 'Manicure / Pedicure', '💅',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 304, true),
  ('massage', 'Масажист', 'Массажист', 'Masseur/in', 'Massage Therapist', '💆',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 305, true),
  ('dentist', 'Стоматолог', 'Стоматолог', 'Zahnarzt', 'Dentist', '🦷',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 306, true),
  ('psychologist', 'Психолог', 'Психолог', 'Psychologe/in', 'Psychologist', '🧠',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 307, true),
  ('speech-therapist', 'Логопед', 'Логопед', 'Logopäde/in', 'Speech Therapist', '🗣️',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 308, true),
  ('physiotherapist', 'Фізіотерапевт', 'Физиотерапевт', 'Physiotherapeut/in', 'Physiotherapist', '🏃',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 309, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Education subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('language-tutor', 'Репетитор з мов', 'Репетитор по языкам', 'Sprachlehrer/in', 'Language Tutor', '🌍',
    (SELECT id FROM categories WHERE slug = 'education'), 402, true),
  ('math-tutor', 'Репетитор з математики', 'Репетитор по математике', 'Mathe-Nachhilfe', 'Math Tutor', '📐',
    (SELECT id FROM categories WHERE slug = 'education'), 403, true),
  ('music-teacher', 'Вчитель музики', 'Учитель музыки', 'Musiklehrer/in', 'Music Teacher', '🎵',
    (SELECT id FROM categories WHERE slug = 'education'), 404, true),
  ('driving-school', 'Автошкола', 'Автошкола', 'Fahrschule', 'Driving School', '🚗',
    (SELECT id FROM categories WHERE slug = 'education'), 405, true),
  ('exam-prep', 'Підготовка до іспитів', 'Подготовка к экзаменам', 'Prüfungsvorbereitung', 'Exam Preparation', '📝',
    (SELECT id FROM categories WHERE slug = 'education'), 406, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Legal & Finance subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('tax-advisor', 'Податковий консультант', 'Налоговый консультант', 'Steuerberater/in', 'Tax Advisor', '📊',
    (SELECT id FROM categories WHERE slug = 'legal-finance'), 502, true),
  ('accountant', 'Бухгалтер', 'Бухгалтер', 'Buchhalter/in', 'Accountant', '📑',
    (SELECT id FROM categories WHERE slug = 'legal-finance'), 503, true),
  ('insurance-agent', 'Страховий агент', 'Страховой агент', 'Versicherungsberater/in', 'Insurance Agent', '🛡️',
    (SELECT id FROM categories WHERE slug = 'legal-finance'), 504, true),
  ('immigration', 'Імміграційний консультант', 'Иммиграционный консультант', 'Einwanderungsberater/in', 'Immigration Consultant', '🛂',
    (SELECT id FROM categories WHERE slug = 'legal-finance'), 505, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- IT & Digital subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('computer-repair', 'Ремонт комп''ютерів', 'Ремонт компьютеров', 'PC-Reparatur', 'Computer Repair', '🖥️',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 602, true),
  ('web-development', 'Створення сайтів', 'Создание сайтов', 'Webentwicklung', 'Web Development', '🌐',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 603, true),
  ('seo-marketing', 'SEO та маркетинг', 'SEO и маркетинг', 'SEO & Marketing', 'SEO & Marketing', '📈',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 604, true),
  ('photographer', 'Фотограф', 'Фотограф', 'Fotograf/in', 'Photographer', '📷',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 605, true),
  ('videographer', 'Відеограф', 'Видеограф', 'Videograf/in', 'Videographer', '🎬',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 606, true),
  ('smm', 'SMM / соцмережі', 'SMM / соцсети', 'Social Media Management', 'Social Media', '📱',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 607, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Moving & Logistics subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('cargo', 'Вантажоперевезення', 'Грузоперевозки', 'Gütertransport', 'Cargo Transport', '🚚',
    (SELECT id FROM categories WHERE slug = 'moving-logistics'), 702, true),
  ('courier', 'Кур''єр', 'Курьер', 'Kurier', 'Courier', '🏍️',
    (SELECT id FROM categories WHERE slug = 'moving-logistics'), 703, true),
  ('homeland-delivery', 'Доставка з батьківщини', 'Доставка с родины', 'Lieferung aus der Heimat', 'Homeland Delivery', '🌍',
    (SELECT id FROM categories WHERE slug = 'moving-logistics'), 704, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Cleaning subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('office-cleaning', 'Прибирання офісів', 'Уборка офисов', 'Büroreinigung', 'Office Cleaning', '🏢',
    (SELECT id FROM categories WHERE slug = 'cleaning-services'), 802, true),
  ('window-cleaning', 'Миття вікон', 'Мытье окон', 'Fensterreinigung', 'Window Cleaning', '🪟',
    (SELECT id FROM categories WHERE slug = 'cleaning-services'), 803, true),
  ('dry-cleaning', 'Хімчистка', 'Химчистка', 'Chemische Reinigung', 'Dry Cleaning', '👔',
    (SELECT id FROM categories WHERE slug = 'cleaning-services'), 804, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Care Services subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('elderly-care', 'Сиделка', 'Сиделка', 'Altenpflege', 'Elderly Care', '🧓',
    (SELECT id FROM categories WHERE slug = 'care-services'), 902, true),
  ('home-helper', 'Помічник по дому', 'Помощник по дому', 'Haushaltshilfe', 'Home Helper', '🏡',
    (SELECT id FROM categories WHERE slug = 'care-services'), 903, true),
  ('pet-care', 'Догляд за тваринами', 'Уход за животными', 'Tierbetreuung', 'Pet Care', '🐕',
    (SELECT id FROM categories WHERE slug = 'care-services'), 904, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Translation & Documents subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('interpretation', 'Усний переклад', 'Устный перевод', 'Dolmetschen', 'Interpretation', '🎤',
    (SELECT id FROM categories WHERE slug = 'translation-docs'), 1002, true),
  ('notarized-translation', 'Нотаріальний переклад', 'Нотариальный перевод', 'Beglaubigte Übersetzung', 'Notarized Translation', '📜',
    (SELECT id FROM categories WHERE slug = 'translation-docs'), 1003, true),
  ('document-help', 'Допомога з документами', 'Помощь с документами', 'Dokumentenhilfe', 'Document Assistance', '📋',
    (SELECT id FROM categories WHERE slug = 'translation-docs'), 1004, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Events & Celebrations subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('toastmaster', 'Тамада', 'Тамада', 'Moderator/in', 'Toastmaster / MC', '🎙️',
    (SELECT id FROM categories WHERE slug = 'events'), 1101, true),
  ('dj', 'DJ', 'DJ', 'DJ', 'DJ', '🎧',
    (SELECT id FROM categories WHERE slug = 'events'), 1102, true),
  ('event-decoration', 'Оформлення свят', 'Оформление праздников', 'Eventdekoration', 'Event Decoration', '🎈',
    (SELECT id FROM categories WHERE slug = 'events'), 1103, true),
  ('catering', 'Кейтерінг', 'Кейтеринг', 'Catering', 'Catering', '🍽️',
    (SELECT id FROM categories WHERE slug = 'events'), 1104, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Other subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('tailor', 'Пошив і ремонт одягу', 'Пошив и ремонт одежды', 'Schneiderei', 'Tailor / Alterations', '🧵',
    (SELECT id FROM categories WHERE slug = 'other-services'), 9902, true),
  ('appliance-repair', 'Ремонт побутової техніки', 'Ремонт бытовой техники', 'Haushaltsgeräte-Reparatur', 'Appliance Repair', '🔌',
    (SELECT id FROM categories WHERE slug = 'other-services'), 9903, true),
  ('shoe-repair', 'Ремонт взуття', 'Ремонт обуви', 'Schuhreparatur', 'Shoe Repair', '👞',
    (SELECT id FROM categories WHERE slug = 'other-services'), 9904, true),
  ('locksmith', 'Замочник', 'Замочник', 'Schlüsseldienst', 'Locksmith', '🔑',
    (SELECT id FROM categories WHERE slug = 'other-services'), 9905, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- ============================================================
-- Step 4: Add 'other' special category if it doesn't exist
-- ============================================================
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('other', 'Інше (запропонувати)', 'Другое (предложить)', 'Sonstiges (vorschlagen)', 'Other (suggest)', '💡',
    (SELECT id FROM categories WHERE slug = 'other-services'), 9999, true)
ON CONFLICT (slug) DO UPDATE SET
  parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- ============================================================
-- Comments
-- ============================================================
COMMENT ON COLUMN categories.parent_id IS 'Parent category ID for hierarchical grouping. NULL = top-level group.';
