-- ИСПРАВЛЕНИЕ RLS ПОЛИТИК
-- Выполни в Supabase Dashboard → SQL Editor

-- Удаляем старые политики для users
DROP POLICY IF EXISTS "Public can read basic user info" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;
DROP POLICY IF EXISTS "Users can insert own profile" ON users;

-- Новые политики для users
-- Разрешаем всем читать базовую инфу
CREATE POLICY "Anyone can read users" ON users
  FOR SELECT USING (true);

-- Разрешаем пользователю обновлять свой профиль
CREATE POLICY "Users can update own profile" ON users
  FOR UPDATE USING (auth.uid() = id);

-- ВАЖНО: Разрешаем вставку для аутентифицированных пользователей
-- или через service role (для seed)
CREATE POLICY "Authenticated users can insert own profile" ON users
  FOR INSERT WITH CHECK (
    auth.uid() = id
    OR auth.role() = 'service_role'
  );

-- Также добавим политику для service role на все операции
CREATE POLICY "Service role has full access to users" ON users
  FOR ALL USING (auth.role() = 'service_role');

-- Исправляем политики для providers
DROP POLICY IF EXISTS "Anyone can read active providers" ON providers;
DROP POLICY IF EXISTS "Providers can update own profile" ON providers;
DROP POLICY IF EXISTS "Users can create provider profile" ON providers;

CREATE POLICY "Anyone can read providers" ON providers
  FOR SELECT USING (true);

CREATE POLICY "Users can manage own provider profile" ON providers
  FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role');

-- Исправляем политики для requests
DROP POLICY IF EXISTS "Anyone can read open requests" ON requests;
DROP POLICY IF EXISTS "Users can create requests" ON requests;
DROP POLICY IF EXISTS "Users can update own requests" ON requests;

CREATE POLICY "Anyone can read requests" ON requests
  FOR SELECT USING (true);

CREATE POLICY "Users can manage own requests" ON requests
  FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role');

-- Исправляем политики для responses
DROP POLICY IF EXISTS "Anyone can read responses" ON responses;
DROP POLICY IF EXISTS "Providers can create responses" ON responses;

CREATE POLICY "Anyone can read responses" ON responses
  FOR SELECT USING (true);

CREATE POLICY "Providers can manage responses" ON responses
  FOR ALL USING (
    EXISTS (SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid())
    OR auth.role() = 'service_role'
  );

-- Исправляем политики для conversations
DROP POLICY IF EXISTS "Users can read own conversations" ON conversations;
DROP POLICY IF EXISTS "Users can create conversations" ON conversations;

CREATE POLICY "Users can access own conversations" ON conversations
  FOR ALL USING (
    participant_1 = auth.uid()
    OR participant_2 = auth.uid()
    OR auth.role() = 'service_role'
  );

-- Исправляем политики для messages
DROP POLICY IF EXISTS "Users can read own messages" ON messages;
DROP POLICY IF EXISTS "Users can send messages" ON messages;

CREATE POLICY "Users can access conversation messages" ON messages
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE id = conversation_id
      AND (participant_1 = auth.uid() OR participant_2 = auth.uid())
    )
    OR auth.role() = 'service_role'
  );

-- Исправляем политики для reviews
DROP POLICY IF EXISTS "Anyone can read reviews" ON reviews;
DROP POLICY IF EXISTS "Users can create reviews" ON reviews;

CREATE POLICY "Anyone can read reviews" ON reviews
  FOR SELECT USING (true);

CREATE POLICY "Users can manage own reviews" ON reviews
  FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role');

-- Исправляем политики для favorites
DROP POLICY IF EXISTS "Users can manage own favorites" ON favorites;

CREATE POLICY "Users can manage favorites" ON favorites
  FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role');

-- Исправляем политики для notifications
DROP POLICY IF EXISTS "Users can read own notifications" ON notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON notifications;

CREATE POLICY "Users can access own notifications" ON notifications
  FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role');

-- Исправляем политики для categories
DROP POLICY IF EXISTS "Anyone can read categories" ON categories;

CREATE POLICY "Anyone can read categories" ON categories
  FOR SELECT USING (true);

CREATE POLICY "Service role can manage categories" ON categories
  FOR ALL USING (auth.role() = 'service_role');

-- Готово!
SELECT 'RLS policies updated successfully!' as status;
