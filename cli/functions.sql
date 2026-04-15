-- ДОПОЛНИТЕЛЬНЫЕ SQL ФУНКЦИИ
-- Выполни в Supabase Dashboard → SQL Editor

-- Функция для увеличения счетчика откликов
CREATE OR REPLACE FUNCTION increment_responses_count(req_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE requests
  SET responses_count = COALESCE(responses_count, 0) + 1
  WHERE id = req_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Функция для инкремента (общая)
CREATE OR REPLACE FUNCTION increment(x INT)
RETURNS INT AS $$
BEGIN
  RETURN x + 1;
END;
$$ LANGUAGE plpgsql;

-- Триггер для автоматического подсчета откликов
CREATE OR REPLACE FUNCTION update_responses_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE requests SET responses_count = COALESCE(responses_count, 0) + 1
    WHERE id = NEW.request_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE requests SET responses_count = GREATEST(COALESCE(responses_count, 0) - 1, 0)
    WHERE id = OLD.request_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_responses_count ON responses;
CREATE TRIGGER trigger_update_responses_count
  AFTER INSERT OR DELETE ON responses
  FOR EACH ROW EXECUTE FUNCTION update_responses_count();

-- Функция для создания уведомления
CREATE OR REPLACE FUNCTION create_notification(
  p_user_id UUID,
  p_type TEXT,
  p_title TEXT,
  p_message TEXT,
  p_link TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  notification_id UUID;
BEGIN
  INSERT INTO notifications (user_id, type, title, message, link)
  VALUES (p_user_id, p_type, p_title, p_message, p_link)
  RETURNING id INTO notification_id;

  RETURN notification_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Готово!
SELECT 'Functions created successfully!' as status;
