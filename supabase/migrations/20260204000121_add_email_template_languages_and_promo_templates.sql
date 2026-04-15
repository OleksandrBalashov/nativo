-- Add missing language fields to email_templates table
ALTER TABLE email_templates
  ADD COLUMN IF NOT EXISTS subject_ru TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS subject_en TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS body_ru TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS body_en TEXT NOT NULL DEFAULT '';

-- Insert promotional email templates for discounts and special offers
INSERT INTO email_templates (name, subject_uk, subject_de, subject_ru, subject_en, body_uk, body_de, body_ru, body_en, variables) VALUES

-- Summer Discount Template
('summer_discount',
 '☀️ Літня знижка {{discount}}% на UkrHelp!',
 '☀️ {{discount}}% Sommerrabatt bei UkrHelp!',
 '☀️ Летняя скидка {{discount}}% на UkrHelp!',
 '☀️ Summer Discount {{discount}}% on UkrHelp!',

 'Привіт, {{name}}!

🌞 Літо в розпалі, і ми маємо для вас чудову пропозицію!

Отримайте {{discount}}% знижки на всі послуги від перевірених українських майстрів у Німеччині до {{end_date}}.

🔥 Що входить у пропозицію:
✓ Знижка {{discount}}% на всі категорії послуг
✓ Безкоштовна консультація з майстром
✓ Гарантія якості виконаних робіт
✓ Швидкий відгук від перевірених фахівців

💡 Як скористатися:
1. Перейдіть на сайт UkrHelp
2. Оберіть потрібну послугу
3. Використайте промокод: {{promo_code}}

Поспішайте! Пропозиція діє лише до {{end_date}}.

З повагою,
Команда UkrHelp 🇺🇦🇩🇪',

 'Hallo {{name}}!

🌞 Der Sommer ist in vollem Gange und wir haben ein tolles Angebot für Sie!

Erhalten Sie {{discount}}% Rabatt auf alle Dienstleistungen von verifizierten ukrainischen Fachkräften in Deutschland bis zum {{end_date}}.

🔥 Was ist enthalten:
✓ {{discount}}% Rabatt auf alle Dienstleistungskategorien
✓ Kostenlose Beratung mit dem Fachmann
✓ Qualitätsgarantie für alle Arbeiten
✓ Schnelle Antwort von verifizierten Experten

💡 So nutzen Sie das Angebot:
1. Besuchen Sie die UkrHelp-Website
2. Wählen Sie die gewünschte Dienstleistung
3. Verwenden Sie den Promocode: {{promo_code}}

Beeilen Sie sich! Das Angebot gilt nur bis {{end_date}}.

Mit freundlichen Grüßen,
Ihr UkrHelp-Team 🇺🇦🇩🇪',

 'Привет, {{name}}!

🌞 Лето в разгаре, и у нас для вас отличное предложение!

Получите скидку {{discount}}% на все услуги от проверенных украинских мастеров в Германии до {{end_date}}.

🔥 Что входит в предложение:
✓ Скидка {{discount}}% на все категории услуг
✓ Бесплатная консультация с мастером
✓ Гарантия качества выполненных работ
✓ Быстрый отклик от проверенных специалистов

💡 Как воспользоваться:
1. Перейдите на сайт UkrHelp
2. Выберите нужную услугу
3. Используйте промокод: {{promo_code}}

Поспешите! Предложение действует только до {{end_date}}.

С уважением,
Команда UkrHelp 🇺🇦🇩🇪',

 'Hello {{name}}!

🌞 Summer is in full swing and we have a great offer for you!

Get {{discount}}% discount on all services from verified Ukrainian professionals in Germany until {{end_date}}.

🔥 What''s included:
✓ {{discount}}% discount on all service categories
✓ Free consultation with the specialist
✓ Quality guarantee for all work
✓ Fast response from verified experts

💡 How to use:
1. Visit the UkrHelp website
2. Choose the service you need
3. Use promo code: {{promo_code}}

Hurry up! Offer valid only until {{end_date}}.

Best regards,
UkrHelp Team 🇺🇦🇩🇪',

 ARRAY['name', 'discount', 'end_date', 'promo_code']),

-- Referral Program Template
('referral_bonus',
 '🎁 Запросіть друга і отримайте {{bonus}}€!',
 '🎁 Freund einladen und {{bonus}}€ erhalten!',
 '🎁 Пригласите друга и получите {{bonus}}€!',
 '🎁 Refer a Friend and Get {{bonus}}€!',

 'Привіт, {{name}}!

🎉 Поділіться UkrHelp з друзями та заробляйте разом!

Запросіть друзів на платформу UkrHelp і отримайте {{bonus}}€ за кожного нового користувача, який скористається послугою.

💰 Як це працює:
1. Поділіться своїм реферальним посиланням: {{referral_link}}
2. Ваш друг реєструється та замовляє послугу
3. Ви обоє отримуєте бонус {{bonus}}€

🎁 Бонуси:
✓ Ви отримуєте: {{bonus}}€ на рахунок
✓ Ваш друг отримує: {{bonus}}€ знижку на першу послугу
✓ Необмежена кількість запрошень
✓ Бонуси ніколи не згорають

Почніть ділитися прямо зараз і заробляйте на кожному запрошенні!

Ваше реферальне посилання: {{referral_link}}

З повагою,
Команда UkrHelp 🇺🇦',

 'Hallo {{name}}!

🎉 Teilen Sie UkrHelp mit Freunden und verdienen Sie zusammen!

Laden Sie Freunde zur UkrHelp-Plattform ein und erhalten Sie {{bonus}}€ für jeden neuen Benutzer, der einen Service nutzt.

💰 So funktioniert es:
1. Teilen Sie Ihren Empfehlungslink: {{referral_link}}
2. Ihr Freund registriert sich und bestellt einen Service
3. Sie beide erhalten einen Bonus von {{bonus}}€

🎁 Boni:
✓ Sie erhalten: {{bonus}}€ auf Ihr Konto
✓ Ihr Freund erhält: {{bonus}}€ Rabatt auf den ersten Service
✓ Unbegrenzte Anzahl von Einladungen
✓ Boni verfallen nie

Beginnen Sie jetzt zu teilen und verdienen Sie mit jeder Einladung!

Ihr Empfehlungslink: {{referral_link}}

Mit freundlichen Grüßen,
Ihr UkrHelp-Team 🇺🇦',

 'Привет, {{name}}!

🎉 Поделитесь UkrHelp с друзьями и зарабатывайте вместе!

Пригласите друзей на платформу UkrHelp и получите {{bonus}}€ за каждого нового пользователя, который воспользуется услугой.

💰 Как это работает:
1. Поделитесь своей реферальной ссылкой: {{referral_link}}
2. Ваш друг регистрируется и заказывает услугу
3. Вы оба получаете бонус {{bonus}}€

🎁 Бонусы:
✓ Вы получаете: {{bonus}}€ на счет
✓ Ваш друг получает: {{bonus}}€ скидку на первую услугу
✓ Неограниченное количество приглашений
✓ Бонусы никогда не сгорают

Начните делиться прямо сейчас и зарабатывайте на каждом приглашении!

Ваша реферальная ссылка: {{referral_link}}

С уважением,
Команда UkrHelp 🇺🇦',

 'Hello {{name}}!

🎉 Share UkrHelp with friends and earn together!

Invite friends to the UkrHelp platform and get {{bonus}}€ for each new user who uses a service.

💰 How it works:
1. Share your referral link: {{referral_link}}
2. Your friend registers and orders a service
3. You both receive a {{bonus}}€ bonus

🎁 Bonuses:
✓ You get: {{bonus}}€ to your account
✓ Your friend gets: {{bonus}}€ discount on the first service
✓ Unlimited number of invitations
✓ Bonuses never expire

Start sharing now and earn on every invitation!

Your referral link: {{referral_link}}

Best regards,
UkrHelp Team 🇺🇦',

 ARRAY['name', 'bonus', 'referral_link']),

-- New User Welcome Discount
('new_user_discount',
 '🎊 Вітаємо! Ваша знижка {{discount}}% чекає на вас',
 '🎊 Willkommen! Ihr {{discount}}% Rabatt wartet auf Sie',
 '🎊 Добро пожаловать! Ваша скидка {{discount}}% ждет вас',
 '🎊 Welcome! Your {{discount}}% Discount Awaits',

 'Привіт, {{name}}!

🎉 Ласкаво просимо до спільноти UkrHelp!

Як подяку за реєстрацію, ми даруємо вам спеціальну знижку {{discount}}% на першу послугу!

🌟 Що ви отримуєте на UkrHelp:
✓ Доступ до 500+ перевірених українських майстрів
✓ Послуги в усіх містах Німеччини
✓ Безпечні платежі та гарантія якості
✓ Підтримка українською мовою 24/7

🎁 Ваш вітальний бонус:
• Знижка {{discount}}% на першу послугу
• Використайте код: {{promo_code}}
• Діє до {{end_date}}

👉 Почніть зараз:
1. Оберіть категорію послуг
2. Знайдіть перевіреного майстра
3. Застосуйте промокод {{promo_code}}

Не зволікайте - почніть економити вже сьогодні!

З повагою,
Команда UkrHelp 🇺🇦🇩🇪',

 'Hallo {{name}}!

🎉 Willkommen in der UkrHelp-Community!

Als Dankeschön für Ihre Registrierung schenken wir Ihnen einen speziellen Rabatt von {{discount}}% auf Ihre erste Dienstleistung!

🌟 Was Sie bei UkrHelp erhalten:
✓ Zugang zu über 500 verifizierten ukrainischen Fachkräften
✓ Dienstleistungen in allen deutschen Städten
✓ Sichere Zahlungen und Qualitätsgarantie
✓ Unterstützung auf Ukrainisch 24/7

🎁 Ihr Willkommensbonus:
• {{discount}}% Rabatt auf die erste Dienstleistung
• Verwenden Sie den Code: {{promo_code}}
• Gültig bis {{end_date}}

👉 Jetzt starten:
1. Wählen Sie eine Dienstleistungskategorie
2. Finden Sie einen verifizierten Fachmann
3. Wenden Sie den Promocode {{promo_code}} an

Zögern Sie nicht - beginnen Sie noch heute zu sparen!

Mit freundlichen Grüßen,
Ihr UkrHelp-Team 🇺🇦🇩🇪',

 'Привет, {{name}}!

🎉 Добро пожаловать в сообщество UkrHelp!

В благодарность за регистрацию мы дарим вам специальную скидку {{discount}}% на первую услугу!

🌟 Что вы получаете на UkrHelp:
✓ Доступ к 500+ проверенным украинским мастерам
✓ Услуги во всех городах Германии
✓ Безопасные платежи и гарантия качества
✓ Поддержка на украинском языке 24/7

🎁 Ваш приветственный бонус:
• Скидка {{discount}}% на первую услугу
• Используйте код: {{promo_code}}
• Действует до {{end_date}}

👉 Начните сейчас:
1. Выберите категорию услуг
2. Найдите проверенного мастера
3. Примените промокод {{promo_code}}

Не медлите - начните экономить уже сегодня!

С уважением,
Команда UkrHelp 🇺🇦🇩🇪',

 'Hello {{name}}!

🎉 Welcome to the UkrHelp community!

As a thank you for registering, we''re giving you a special {{discount}}% discount on your first service!

🌟 What you get on UkrHelp:
✓ Access to 500+ verified Ukrainian professionals
✓ Services in all German cities
✓ Secure payments and quality guarantee
✓ 24/7 support in Ukrainian

🎁 Your welcome bonus:
• {{discount}}% discount on first service
• Use code: {{promo_code}}
• Valid until {{end_date}}

👉 Get started now:
1. Choose a service category
2. Find a verified professional
3. Apply promo code {{promo_code}}

Don''t wait - start saving today!

Best regards,
UkrHelp Team 🇺🇦🇩🇪',

 ARRAY['name', 'discount', 'promo_code', 'end_date']),

-- Provider Verification Promotion
('provider_verification_promo',
 '✅ Верифікуйте профіль і отримайте {{bonus_requests}} безкоштовних заявок!',
 '✅ Verifizieren Sie Ihr Profil und erhalten Sie {{bonus_requests}} kostenlose Anfragen!',
 '✅ Верифицируйте профиль и получите {{bonus_requests}} бесплатных заявок!',
 '✅ Verify Your Profile and Get {{bonus_requests}} Free Requests!',

 'Привіт, {{name}}!

🎯 Час підвищити довіру клієнтів до вашого профілю!

Верифіковані майстри отримують у {{multiplier}}x більше замовлень. Пройдіть верифікацію до {{end_date}} і отримайте спеціальні бонуси!

🎁 Що ви отримуєте:
✓ Бейдж "Перевірений майстер" на профілі
✓ {{bonus_requests}} безкоштовних відгуків на заявки
✓ Підвищення в результатах пошуку
✓ Збільшення довіри клієнтів на {{trust_increase}}%

📋 Для верифікації потрібно:
1. Фото паспорту або ID
2. Підтвердження Gewerbe (якщо є)
3. Заповнити коротку анкету

⏰ Спеціальна пропозиція діє до {{end_date}}!

Верифікуйте свій профіль зараз: {{verification_link}}

Станьте частиною довіреної спільноти професіоналів!

З повагою,
Команда UkrHelp 🇺🇦',

 'Hallo {{name}}!

🎯 Es ist Zeit, das Vertrauen Ihrer Kunden zu erhöhen!

Verifizierte Fachkräfte erhalten {{multiplier}}x mehr Aufträge. Schließen Sie die Verifizierung bis zum {{end_date}} ab und erhalten Sie spezielle Boni!

🎁 Was Sie erhalten:
✓ "Verifizierter Fachmann" Badge auf Ihrem Profil
✓ {{bonus_requests}} kostenlose Antworten auf Anfragen
✓ Höhere Platzierung in Suchergebnissen
✓ {{trust_increase}}% mehr Kundenvertrauen

📋 Für die Verifizierung benötigt:
1. Foto des Passes oder ID
2. Gewerbe-Nachweis (falls vorhanden)
3. Kurzen Fragebogen ausfüllen

⏰ Sonderangebot gültig bis {{end_date}}!

Verifizieren Sie Ihr Profil jetzt: {{verification_link}}

Werden Sie Teil der vertrauenswürdigen Community von Profis!

Mit freundlichen Grüßen,
Ihr UkrHelp-Team 🇺🇦',

 'Привет, {{name}}!

🎯 Время повысить доверие клиентов к вашему профилю!

Верифицированные мастера получают в {{multiplier}}x больше заказов. Пройдите верификацию до {{end_date}} и получите специальные бонусы!

🎁 Что вы получаете:
✓ Значок "Проверенный мастер" на профиле
✓ {{bonus_requests}} бесплатных ответов на заявки
✓ Повышение в результатах поиска
✓ Увеличение доверия клиентов на {{trust_increase}}%

📋 Для верификации нужно:
1. Фото паспорта или ID
2. Подтверждение Gewerbe (если есть)
3. Заполнить короткую анкету

⏰ Специальное предложение действует до {{end_date}}!

Верифицируйте свой профиль сейчас: {{verification_link}}

Станьте частью доверенного сообщества профессионалов!

С уважением,
Команда UkrHelp 🇺🇦',

 'Hello {{name}}!

🎯 Time to increase your customers'' trust!

Verified professionals get {{multiplier}}x more orders. Complete verification by {{end_date}} and receive special bonuses!

🎁 What you get:
✓ "Verified Professional" badge on your profile
✓ {{bonus_requests}} free responses to requests
✓ Higher ranking in search results
✓ {{trust_increase}}% increase in customer trust

📋 Required for verification:
1. Photo of passport or ID
2. Gewerbe confirmation (if available)
3. Fill out a short questionnaire

⏰ Special offer valid until {{end_date}}!

Verify your profile now: {{verification_link}}

Become part of the trusted community of professionals!

Best regards,
UkrHelp Team 🇺🇦',

 ARRAY['name', 'bonus_requests', 'multiplier', 'trust_increase', 'end_date', 'verification_link']),

-- Holiday Special Offer
('holiday_special',
 '🎄 Святкова знижка {{discount}}% - встигніть скористатися!',
 '🎄 Feiertagsrabatt {{discount}}% - Nutzen Sie die Chance!',
 '🎄 Праздничная скидка {{discount}}% - успейте воспользоваться!',
 '🎄 Holiday Discount {{discount}}% - Don''t Miss Out!',

 'Привіт, {{name}}!

🎊 {{holiday_name}} наближається, і ми маємо чудову пропозицію!

Отримайте святкову знижку {{discount}}% на всі послуги від українських майстрів у Німеччині!

✨ Ідеальний час для:
🏠 Ремонту перед святами
🧹 Генерального прибирання
🎨 Оновлення інтер''єру
🔧 Дрібних побутових робіт
🚚 Перевезення та доставки

🎁 Спеціальні умови:
✓ Знижка {{discount}}% на всі категорії
✓ Гарантований початок робіт до свят
✓ Безкоштовна консультація
✓ Швидка відповідь майстрів (середній час: 2 години)

⚡ Використайте промокод: {{promo_code}}
📅 Пропозиція діє до {{end_date}}

Не відкладайте на останній момент - знайдіть свого майстра вже сьогодні!

👉 Переглянути майстрів: {{browse_link}}

Щасливих свят від команди UkrHelp! 🎉

З любов''ю,
Команда UkrHelp 🇺🇦🇩🇪',

 'Hallo {{name}}!

🎊 {{holiday_name}} steht vor der Tür und wir haben ein tolles Angebot!

Erhalten Sie {{discount}}% Feiertagsrabatt auf alle Dienstleistungen von ukrainischen Fachkräften in Deutschland!

✨ Perfekte Zeit für:
🏠 Renovierung vor den Feiertagen
🧹 Grundreinigung
🎨 Innenausstattung erneuern
🔧 Kleine Haushaltsarbeiten
🚚 Umzüge und Lieferungen

🎁 Sonderkonditionen:
✓ {{discount}}% Rabatt auf alle Kategorien
✓ Garantierter Arbeitsbeginn vor den Feiertagen
✓ Kostenlose Beratung
✓ Schnelle Antwort der Fachkräfte (durchschnittlich: 2 Stunden)

⚡ Verwenden Sie den Promocode: {{promo_code}}
📅 Angebot gültig bis {{end_date}}

Verschieben Sie es nicht auf den letzten Moment - finden Sie noch heute Ihren Fachmann!

👉 Fachkräfte durchsuchen: {{browse_link}}

Frohe Feiertage vom UkrHelp-Team! 🎉

Mit Liebe,
Ihr UkrHelp-Team 🇺🇦🇩🇪',

 'Привет, {{name}}!

🎊 {{holiday_name}} приближается, и у нас есть отличное предложение!

Получите праздничную скидку {{discount}}% на все услуги от украинских мастеров в Германии!

✨ Идеальное время для:
🏠 Ремонта перед праздниками
🧹 Генеральной уборки
🎨 Обновления интерьера
🔧 Мелких бытовых работ
🚚 Переезда и доставки

🎁 Специальные условия:
✓ Скидка {{discount}}% на все категории
✓ Гарантированное начало работ до праздников
✓ Бесплатная консультация
✓ Быстрый ответ мастеров (среднее время: 2 часа)

⚡ Используйте промокод: {{promo_code}}
📅 Предложение действует до {{end_date}}

Не откладывайте на последний момент - найдите своего мастера уже сегодня!

👉 Просмотреть мастеров: {{browse_link}}

С праздником от команды UkrHelp! 🎉

С любовью,
Команда UkrHelp 🇺🇦🇩🇪',

 'Hello {{name}}!

🎊 {{holiday_name}} is approaching and we have a great offer!

Get a {{discount}}% holiday discount on all services from Ukrainian professionals in Germany!

✨ Perfect time for:
🏠 Pre-holiday renovations
🧹 Deep cleaning
🎨 Interior updates
🔧 Small household tasks
🚚 Moving and delivery

🎁 Special conditions:
✓ {{discount}}% discount on all categories
✓ Guaranteed work start before the holidays
✓ Free consultation
✓ Fast professional response (average: 2 hours)

⚡ Use promo code: {{promo_code}}
📅 Offer valid until {{end_date}}

Don''t leave it to the last minute - find your professional today!

👉 Browse professionals: {{browse_link}}

Happy Holidays from the UkrHelp Team! 🎉

With love,
UkrHelp Team 🇺🇦🇩🇪',

 ARRAY['name', 'holiday_name', 'discount', 'promo_code', 'end_date', 'browse_link']),

-- Weekend Flash Sale
('weekend_flash_sale',
 '⚡ Блискавична знижка вихідного дня: {{discount}}%!',
 '⚡ Wochenend-Blitzangebot: {{discount}}%!',
 '⚡ Молниеносная скидка выходного дня: {{discount}}%!',
 '⚡ Weekend Flash Sale: {{discount}}%!',

 'Привіт, {{name}}!

⚡ ТЕРМІНОВА ПРОПОЗИЦІЯ - тільки цих вихідних!

Знижка {{discount}}% на ТОП-категорії послуг! Встигніть до кінця неділі!

🔥 Категорії зі знижкою:
{{categories}}

⏰ Таймер зворотного відліку:
Пропозиція закінчується: {{end_time}}
⏳ Залишилось мало часу!

💎 Чому варто поспішити:
✓ Максимальна знижка {{discount}}%
✓ Найкращі майстри вже чекають
✓ Обмежена кількість місць
✓ Гарантований старт робіт наступного тижня

🎯 Як отримати знижку:
1. Оберіть категорію зі списку вище
2. Знайдіть майстра
3. Вкажіть промокод: {{promo_code}}
4. Заощаджуйте {{discount}}%!

⚠️ УВАГА: Пропозиція діє тільки до {{end_time}}

👉 Обрати майстра зараз: {{browse_link}}

Не проґавте можливість заощадити!

Команда UkrHelp 🇺🇦',

 'Hallo {{name}}!

⚡ DRINGENDES ANGEBOT - nur dieses Wochenende!

{{discount}}% Rabatt auf TOP-Dienstleistungskategorien! Beeilen Sie sich bis Sonntag!

🔥 Rabatt-Kategorien:
{{categories}}

⏰ Countdown-Timer:
Angebot endet: {{end_time}}
⏳ Wenig Zeit übrig!

💎 Warum Sie sich beeilen sollten:
✓ Maximaler Rabatt {{discount}}%
✓ Die besten Fachkräfte warten bereits
✓ Begrenzte Anzahl von Plätzen
✓ Garantierter Arbeitsbeginn nächste Woche

🎯 So erhalten Sie den Rabatt:
1. Wählen Sie eine Kategorie aus der Liste oben
2. Finden Sie einen Fachmann
3. Geben Sie den Promocode an: {{promo_code}}
4. Sparen Sie {{discount}}%!

⚠️ ACHTUNG: Angebot gilt nur bis {{end_time}}

👉 Jetzt Fachmann wählen: {{browse_link}}

Verpassen Sie nicht die Gelegenheit zu sparen!

UkrHelp Team 🇺🇦',

 'Привет, {{name}}!

⚡ СРОЧНОЕ ПРЕДЛОЖЕНИЕ - только в эти выходные!

Скидка {{discount}}% на ТОП-категории услуг! Успейте до конца воскресенья!

🔥 Категории со скидкой:
{{categories}}

⏰ Таймер обратного отсчета:
Предложение заканчивается: {{end_time}}
⏳ Осталось мало времени!

💎 Почему стоит поспешить:
✓ Максимальная скидка {{discount}}%
✓ Лучшие мастера уже ждут
✓ Ограниченное количество мест
✓ Гарантированный старт работ на следующей неделе

🎯 Как получить скидку:
1. Выберите категорию из списка выше
2. Найдите мастера
3. Укажите промокод: {{promo_code}}
4. Экономьте {{discount}}%!

⚠️ ВНИМАНИЕ: Предложение действует только до {{end_time}}

👉 Выбрать мастера сейчас: {{browse_link}}

Не упустите возможность сэкономить!

Команда UkrHelp 🇺🇦',

 'Hello {{name}}!

⚡ URGENT OFFER - this weekend only!

{{discount}}% discount on TOP service categories! Hurry before Sunday ends!

🔥 Discounted categories:
{{categories}}

⏰ Countdown timer:
Offer ends: {{end_time}}
⏳ Little time left!

💎 Why you should hurry:
✓ Maximum discount {{discount}}%
✓ The best professionals are waiting
✓ Limited number of spots
✓ Guaranteed work start next week

🎯 How to get the discount:
1. Choose a category from the list above
2. Find a professional
3. Enter promo code: {{promo_code}}
4. Save {{discount}}%!

⚠️ ATTENTION: Offer valid only until {{end_time}}

👉 Choose professional now: {{browse_link}}

Don''t miss the opportunity to save!

UkrHelp Team 🇺🇦',

 ARRAY['name', 'discount', 'categories', 'end_time', 'promo_code', 'browse_link'])

ON CONFLICT (name) DO NOTHING;
