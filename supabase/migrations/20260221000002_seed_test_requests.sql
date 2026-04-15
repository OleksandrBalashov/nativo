-- ============================================================
-- TEST REQUESTS: various preferred_languages combinations
-- Uses existing users and categories from DB
-- ============================================================

DO $$
DECLARE
  v_user_id uuid;
  v_cat_1 int;
  v_cat_2 int;
  v_cat_3 int;
BEGIN
  SELECT id INTO v_user_id FROM auth.users LIMIT 1;
  IF v_user_id IS NULL THEN
    RAISE NOTICE 'No users found, skipping';
    RETURN;
  END IF;

  SELECT id INTO v_cat_1 FROM categories WHERE is_active = true AND parent_id IS NOT NULL ORDER BY id LIMIT 1;
  SELECT id INTO v_cat_2 FROM categories WHERE is_active = true AND parent_id IS NOT NULL ORDER BY id LIMIT 1 OFFSET 2;
  SELECT id INTO v_cat_3 FROM categories WHERE is_active = true AND parent_id IS NOT NULL ORDER BY id LIMIT 1 OFFSET 4;

  IF v_cat_1 IS NULL THEN RAISE NOTICE 'No categories, skipping'; RETURN; END IF;
  IF v_cat_2 IS NULL THEN v_cat_2 := v_cat_1; END IF;
  IF v_cat_3 IS NULL THEN v_cat_3 := v_cat_1; END IF;

  INSERT INTO requests (user_id, category_id, title, description, city, country, status, preferred_languages, budget_from, budget_to) VALUES
    (v_user_id, v_cat_1, 'Генеральне прибирання квартири',  'Потрібне прибирання 3-кімнатної квартири 80м². Є всі засоби. Субота.',       'Berlin',     'DE', 'open', ARRAY['uk'],              80,  120),
    (v_user_id, v_cat_2, 'Допомога з переїздом',            'Переїзд з 2-кімнатної квартири: ліжко, диван, шафа, коробки.',               'Hamburg',    'DE', 'open', ARRAY['uk', 'ru'],         150, 250),
    (v_user_id, v_cat_3, 'Ремонт ванної кімнати',           'Заміна плитки та сантехніки у ванній. Площа 6м².',                          'München',    'DE', 'open', ARRAY['de', 'en'],         500, 1200),
    (v_user_id, v_cat_1, 'Встановити люстру та розетки',    'Нова квартира, 3 люстри та 5 розеток. Є схема.',                             'Berlin',     'DE', 'open', ARRAY['tr'],                80,  150),
    (v_user_id, v_cat_2, 'Допомога з документами',          'Оформлення дозволу на проживання. Бажано знаючий арабську.',                 'Frankfurt',  'DE', 'open', ARRAY['ar'],                50,  100),
    (v_user_id, v_cat_3, 'Переклад документів',             'Переклад 5 сторінок з польської на німецьку. Термін 3 дні.',                 'Köln',       'DE', 'open', ARRAY['pl', 'uk'],          60,  100),
    (v_user_id, v_cat_1, 'Прибирання офісу',                'Щотижневе прибирання офісу 40м², 2 рази на тиждень.',                        'Stuttgart',  'DE', 'open', ARRAY['ro'],               120,  180),
    (v_user_id, v_cat_2, 'Ремонт після затоплення',         'Сусіди затопили кухню та коридор. Оцінка збитків та ремонт.',                'Düsseldorf', 'DE', 'open', ARRAY['uk', 'de', 'en'],   300,  800);

  RAISE NOTICE 'Test requests created for user %', v_user_id;
END $$;
