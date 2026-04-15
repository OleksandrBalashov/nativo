-- Rebrand email_templates: UkrHelp -> Nativo
UPDATE email_templates
SET
  subject_uk = REPLACE(subject_uk, 'UkrHelp', 'Nativo'),
  subject_de = REPLACE(subject_de, 'UkrHelp', 'Nativo'),
  subject_ru = REPLACE(COALESCE(subject_ru, ''), 'UkrHelp', 'Nativo'),
  subject_en = REPLACE(COALESCE(subject_en, ''), 'UkrHelp', 'Nativo'),
  body_uk = REPLACE(body_uk, 'UkrHelp', 'Nativo'),
  body_de = REPLACE(body_de, 'UkrHelp', 'Nativo'),
  body_ru = REPLACE(COALESCE(body_ru, ''), 'UkrHelp', 'Nativo'),
  body_en = REPLACE(COALESCE(body_en, ''), 'UkrHelp', 'Nativo'),
  updated_at = now()
WHERE
  subject_uk LIKE '%UkrHelp%' OR body_uk LIKE '%UkrHelp%'
  OR subject_de LIKE '%UkrHelp%' OR body_de LIKE '%UkrHelp%'
  OR COALESCE(subject_ru, '') LIKE '%UkrHelp%' OR COALESCE(body_ru, '') LIKE '%UkrHelp%'
  OR COALESCE(subject_en, '') LIKE '%UkrHelp%' OR COALESCE(body_en, '') LIKE '%UkrHelp%';
