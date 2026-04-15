-- Add name columns for Turkish, Polish, Arabic, Romanian to categories table
ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS name_tr text,
  ADD COLUMN IF NOT EXISTS name_pl text,
  ADD COLUMN IF NOT EXISTS name_ar text,
  ADD COLUMN IF NOT EXISTS name_ro text;

-- Populate translations for all existing categories
UPDATE categories SET
  name_tr = CASE slug
    WHEN 'cleaning'      THEN 'Temizlik'
    WHEN 'repair'        THEN 'Tamirat'
    WHEN 'plumber'       THEN 'Sıhhi Tesisat'
    WHEN 'electrician'   THEN 'Elektrik'
    WHEN 'moving'        THEN 'Taşımacılık'
    WHEN 'plumbing'      THEN 'Sıhhi Tesisat Işleri'
    WHEN 'painter'       THEN 'Boyacılık'
    WHEN 'electrical'    THEN 'Elektrik Tesisatı'
    WHEN 'painting'      THEN 'Boya Işleri'
    WHEN 'translation'   THEN 'Çeviri'
    WHEN 'beauty'        THEN 'Güzellik'
    WHEN 'it'            THEN 'BT Hizmetleri'
    WHEN 'tutoring'      THEN 'Özel Ders'
    WHEN 'childcare'     THEN 'Çocuk Bakımı'
    WHEN 'legal'         THEN 'Hukuki Hizmetler'
    WHEN 'auto'          THEN 'Otomotiv Hizmetleri'
    WHEN 'other'         THEN 'Diğer'
    ELSE name_en
  END,
  name_pl = CASE slug
    WHEN 'cleaning'      THEN 'Sprzątanie'
    WHEN 'repair'        THEN 'Naprawa'
    WHEN 'plumber'       THEN 'Hydraulika'
    WHEN 'electrician'   THEN 'Elektryka'
    WHEN 'moving'        THEN 'Przeprowadzka'
    WHEN 'plumbing'      THEN 'Instalacje Wod-Kan'
    WHEN 'painter'       THEN 'Malowanie'
    WHEN 'electrical'    THEN 'Instalacje Elektryczne'
    WHEN 'painting'      THEN 'Prace Malarskie'
    WHEN 'translation'   THEN 'Tłumaczenie'
    WHEN 'beauty'        THEN 'Uroda'
    WHEN 'it'            THEN 'Usługi IT'
    WHEN 'tutoring'      THEN 'Korepetycje'
    WHEN 'childcare'     THEN 'Opieka nad Dziećmi'
    WHEN 'legal'         THEN 'Usługi Prawne'
    WHEN 'auto'          THEN 'Usługi Motoryzacyjne'
    WHEN 'other'         THEN 'Inne'
    ELSE name_en
  END,
  name_ar = CASE slug
    WHEN 'cleaning'      THEN 'تنظيف'
    WHEN 'repair'        THEN 'إصلاح'
    WHEN 'plumber'       THEN 'سباكة'
    WHEN 'electrician'   THEN 'كهرباء'
    WHEN 'moving'        THEN 'نقل'
    WHEN 'plumbing'      THEN 'أعمال السباكة'
    WHEN 'painter'       THEN 'طلاء'
    WHEN 'electrical'    THEN 'أعمال كهربائية'
    WHEN 'painting'      THEN 'أعمال الدهان'
    WHEN 'translation'   THEN 'ترجمة'
    WHEN 'beauty'        THEN 'جمال وعناية'
    WHEN 'it'            THEN 'خدمات تقنية المعلومات'
    WHEN 'tutoring'      THEN 'دروس خصوصية'
    WHEN 'childcare'     THEN 'رعاية الأطفال'
    WHEN 'legal'         THEN 'خدمات قانونية'
    WHEN 'auto'          THEN 'خدمات السيارات'
    WHEN 'other'         THEN 'أخرى'
    ELSE name_en
  END,
  name_ro = CASE slug
    WHEN 'cleaning'      THEN 'Curățenie'
    WHEN 'repair'        THEN 'Reparații'
    WHEN 'plumber'       THEN 'Instalații Sanitare'
    WHEN 'electrician'   THEN 'Electrician'
    WHEN 'moving'        THEN 'Mutare'
    WHEN 'plumbing'      THEN 'Lucrări Sanitare'
    WHEN 'painter'       THEN 'Vopsitorie'
    WHEN 'electrical'    THEN 'Instalații Electrice'
    WHEN 'painting'      THEN 'Lucrări de Vopsit'
    WHEN 'translation'   THEN 'Traduceri'
    WHEN 'beauty'        THEN 'Frumusețe'
    WHEN 'it'            THEN 'Servicii IT'
    WHEN 'tutoring'      THEN 'Meditații'
    WHEN 'childcare'     THEN 'Îngrijire Copii'
    WHEN 'legal'         THEN 'Servicii Juridice'
    WHEN 'auto'          THEN 'Servicii Auto'
    WHEN 'other'         THEN 'Altele'
    ELSE name_en
  END;
