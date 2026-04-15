-- Email Templates & Email Log
-- Migration for admin email template management and bulk mailing

CREATE TABLE IF NOT EXISTS email_templates (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  subject_uk TEXT NOT NULL DEFAULT '',
  subject_de TEXT NOT NULL DEFAULT '',
  body_uk TEXT NOT NULL DEFAULT '',
  body_de TEXT NOT NULL DEFAULT '',
  variables TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS email_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  template_id UUID REFERENCES email_templates(id),
  recipient_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  error TEXT,
  sent_at TIMESTAMPTZ DEFAULT now(),
  sent_by UUID REFERENCES auth.users(id)
);

-- RLS
ALTER TABLE email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage templates" ON email_templates FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM users WHERE users.id = auth.uid() AND users.is_admin = true));
CREATE POLICY "Admins view email log" ON email_log FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM users WHERE users.id = auth.uid() AND users.is_admin = true));

-- Seed default templates
INSERT INTO email_templates (name, subject_uk, subject_de, body_uk, body_de, variables) VALUES
  ('welcome', 'Ласкаво просимо до Nativo!', 'Willkommen bei Nativo!',
   'Привіт, {{name}}!\n\nДякуємо за реєстрацію на Nativo. Тепер ви можете знайти надійних українських майстрів у Німеччині.\n\nКоманда Nativo',
   'Hallo {{name}}!\n\nVielen Dank für Ihre Registrierung bei Nativo.\n\nIhr Nativo-Team',
   ARRAY['name', 'email']),
  ('verification_approved', 'Ваш профіль верифіковано!', 'Ihr Profil wurde verifiziert!',
   'Привіт, {{name}}!\n\nВаш профіль майстра на Nativo було успішно верифіковано. Тепер ваш профіль має бейдж "Перевірений".\n\nКоманда Nativo',
   'Hallo {{name}}!\n\nIhr Anbieterprofil bei Nativo wurde erfolgreich verifiziert.\n\nIhr Nativo-Team',
   ARRAY['name']),
  ('newsletter', 'Новини Nativo', 'Nativo Neuigkeiten',
   '{{content}}',
   '{{content}}',
   ARRAY['content'])
ON CONFLICT (name) DO NOTHING;
