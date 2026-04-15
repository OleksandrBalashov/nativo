import { useState, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';

// --- Types ---

export interface Provider {
  id: string;
  name: string;
  title: string;
  city: string;
  rating: number;
  reviews_count: number;
  price_from: number | null;
}

export interface ChatAction {
  type: 'category_chip' | 'create_request' | 'step_button' | 'link';
  label: string;
  payload?: {
    categoryId?: number;
    categoryName?: string;
    step?: RequestCreationStep;
    url?: string;
  };
}

export interface ConciergeMessage {
  role: 'user' | 'assistant';
  content: string;
  providers?: Provider[];
  actions?: ChatAction[];
  requestFormStep?: RequestCreationStep;
  requestFormData?: Partial<RequestDraft>;
}

export interface RequestDraft {
  title: string;
  description: string;
  city: string;
  category_id: number | null;
  category_name: string | null;
  budget_from: number | null;
  budget_to: number | null;
}

export type RequestCreationStep =
  | 'idle'
  | 'title'
  | 'category'
  | 'city'
  | 'budget'
  | 'description'
  | 'confirm'
  | 'publishing'
  | 'done';

export interface CategoryOption {
  id: number;
  name: string;
  slug: string;
  icon?: string;
}

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nativo.de';

async function getAuthHeader(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    return { Authorization: `Bearer ${session.access_token}` };
  }
  return {};
}

// --- Hook ---

export function useAIConcierge() {
  const { language, t } = useTranslation();
  const [messages, setMessages] = useState<ConciergeMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [wizardStep, setWizardStep] = useState<RequestCreationStep>('idle');
  const [draft, setDraft] = useState<Partial<RequestDraft>>({});
  const [categories, setCategories] = useState<CategoryOption[]>([]);

  const messagesRef = useRef<ConciergeMessage[]>([]);
  const draftRef = useRef<Partial<RequestDraft>>({});
  const lastIntentRef = useRef<any>(null);

  messagesRef.current = messages;
  draftRef.current = draft;

  // --- Category fetching ---
  const fetchCategories = useCallback(async () => {
    if (categories.length > 0) return categories;
    try {
      const { data } = await supabase
        .from('categories')
        .select('id, slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, icon, parent_id, is_active')
        .eq('is_active', true);
      const cats: CategoryOption[] = ((data || []) as any[])
        .filter((c: any) => c.parent_id !== null)
        .map((c: any) => ({
          id: c.id,
          name: (c[`name_${language}`] || c.name_en || c.name_uk) as string,
          slug: c.slug,
          icon: c.icon,
        }));
      setCategories(cats);
      return cats;
    } catch {
      return [];
    }
  }, [language, categories.length]);

  // --- Add assistant message ---
  const addAssistant = useCallback((msg: Partial<ConciergeMessage>) => {
    setMessages(prev => [...prev, { role: 'assistant', content: '', ...msg }]);
  }, []);

  // --- Wizard step handlers ---
  const startWizard = useCallback(() => {
    const intent = lastIntentRef.current;
    const prefillTitle = intent?.summary || '';
    const prefillCity = intent?.city || '';
    const prefillCategoryId = intent?.category_id || null;

    const preWizardDesc = messagesRef.current
      .filter(m => m.role === 'user' && m.content.trim().length > 8)
      .map(m => m.content.trim())
      .slice(0, 3)
      .join('. ');

    setDraft({
      title: prefillTitle,
      city: prefillCity,
      category_id: prefillCategoryId,
      category_name: null,
      description: preWizardDesc,
      budget_from: null,
      budget_to: null,
    });
    setWizardStep('title');

    const titleMsg = prefillTitle
      ? `${t('concierge.wizard.titleStep')}\n\n"${prefillTitle}"\n\n${t('concierge.wizard.titlePrefilled')}`
      : t('concierge.wizard.titleStep');
    addAssistant({ content: titleMsg, requestFormStep: 'title' });
  }, [t, addAssistant]);

  const handleStepInput = useCallback(async (text: string) => {
    setMessages(prev => [...prev, { role: 'user', content: text }]);
    const currentDraft = { ...draftRef.current };

    switch (wizardStep) {
      case 'title': {
        const title = text.trim() || currentDraft.title || '';
        if (!title) {
          addAssistant({ content: t('concierge.wizard.titleStep'), requestFormStep: 'title' });
          return;
        }
        currentDraft.title = title;
        setDraft(currentDraft);
        setWizardStep('category');
        const cats = await fetchCategories();
        const suggestedIds = new Set(
          (lastIntentRef.current?.suggested_categories || []).map((c: any) => c.id)
        );
        const sortedCats = [
          ...cats.filter(c => suggestedIds.has(c.id)),
          ...cats.filter(c => !suggestedIds.has(c.id)),
        ];
        addAssistant({
          content: t('concierge.wizard.categoryStep'),
          requestFormStep: 'category',
          actions: sortedCats.slice(0, 12).map(c => ({
            type: 'category_chip' as const,
            label: c.icon ? `${c.icon} ${c.name}` : c.name,
            payload: { categoryId: c.id, categoryName: c.name },
          })),
        });
        break;
      }

      case 'category': {
        const cats = categories.length > 0 ? categories : await fetchCategories();
        const lower = text.toLowerCase();
        const match = cats.find(c => c.name.toLowerCase().includes(lower));
        if (match) {
          currentDraft.category_id = match.id;
          currentDraft.category_name = match.name;
        } else {
          currentDraft.category_id = null;
          currentDraft.category_name = text.trim();
        }
        setDraft(currentDraft);
        setWizardStep('city');
        const cityMsg = currentDraft.city
          ? `${t('concierge.wizard.cityStep')}\n\n"${currentDraft.city}"`
          : t('concierge.wizard.cityStep');
        addAssistant({ content: cityMsg, requestFormStep: 'city' });
        break;
      }

      case 'city': {
        const city = text.trim() || currentDraft.city || '';
        if (!city) {
          addAssistant({ content: t('concierge.wizard.cityStep'), requestFormStep: 'city' });
          return;
        }
        currentDraft.city = city;
        setDraft(currentDraft);
        setWizardStep('budget');
        addAssistant({
          content: `${t('concierge.wizard.budgetStep')}\n${t('concierge.wizard.budgetHint')}`,
          requestFormStep: 'budget',
          actions: [
            { type: 'step_button', label: t('concierge.wizard.skip'), payload: { step: 'description' as RequestCreationStep } },
          ],
        });
        break;
      }

      case 'budget': {
        const rangeMatch = text.match(/(\d+)\s*[-–—]\s*(\d+)/);
        if (rangeMatch) {
          currentDraft.budget_from = parseInt(rangeMatch[1]);
          currentDraft.budget_to = parseInt(rangeMatch[2]);
        } else {
          const num = parseInt(text);
          if (!isNaN(num)) currentDraft.budget_to = num;
        }
        setDraft(currentDraft);
        setWizardStep('description');
        const prefillDesc = currentDraft.description || '';
        const descMsg = prefillDesc
          ? `${t('concierge.wizard.descriptionStep')}\n\n"${prefillDesc.slice(0, 200)}${prefillDesc.length > 200 ? '...' : ''}"\n\n${t('concierge.wizard.descriptionPrefilled')}`
          : t('concierge.wizard.descriptionStep');
        addAssistant({ content: descMsg, requestFormStep: 'description' });
        break;
      }

      case 'description': {
        const desc = text.trim() || currentDraft.description || '';
        if (!desc) {
          addAssistant({ content: t('concierge.wizard.descriptionStep'), requestFormStep: 'description' });
          return;
        }
        currentDraft.description = desc;
        setDraft(currentDraft);
        setWizardStep('confirm');
        addAssistant({
          content: t('concierge.wizard.confirmStep'),
          requestFormStep: 'confirm',
          requestFormData: currentDraft,
          actions: [
            { type: 'step_button', label: t('concierge.wizard.publish'), payload: { step: 'done' as RequestCreationStep } },
            { type: 'step_button', label: t('concierge.wizard.cancel'), payload: { step: 'idle' as RequestCreationStep } },
          ],
        });
        break;
      }

      default:
        break;
    }
  }, [wizardStep, t, addAssistant, fetchCategories, categories]);

  // --- Action handler ---
  const handleAction = useCallback(async (action: ChatAction) => {
    switch (action.type) {
      case 'create_request':
        startWizard();
        break;

      case 'category_chip':
        if (wizardStep === 'category') {
          const currentDraft = { ...draftRef.current };
          currentDraft.category_id = action.payload?.categoryId || null;
          currentDraft.category_name = action.payload?.categoryName || null;
          setDraft(currentDraft);
          setMessages(prev => [...prev, { role: 'user', content: action.payload?.categoryName || '' }]);
          setWizardStep('city');
          const cityMsg = currentDraft.city
            ? `${t('concierge.wizard.cityStep')}\n\n"${currentDraft.city}"`
            : t('concierge.wizard.cityStep');
          addAssistant({ content: cityMsg, requestFormStep: 'city' });
        } else {
          const catName = action.payload?.categoryName || action.label;
          setMessages(prev => [...prev, { role: 'user', content: catName }]);
          setLoading(true);
          try {
            const history = messagesRef.current.map(m => ({ role: m.role, content: m.content }));
            const authHeaders = await getAuthHeader();
            const res = await fetch(`${API_URL}/api/ai/concierge`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...authHeaders },
              body: JSON.stringify({ message: catName, history, language }),
            });
            if (res.ok) {
              const data = await res.json();
              const actions = buildActions(data);
              setMessages(prev => [...prev, { role: 'assistant', content: data.message, providers: data.providers, actions }]);
              if (data.intent) lastIntentRef.current = data.intent;
            }
          } catch {} finally {
            setLoading(false);
          }
        }
        break;

      case 'step_button': {
        const step = action.payload?.step;
        if (step === 'idle') {
          setWizardStep('idle');
          setDraft({});
          addAssistant({ content: t('concierge.wizard.cancelled') });
        } else if (step === 'done') {
          await publishRequest();
        } else if (step === 'city') {
          setMessages(prev => [...prev, { role: 'user', content: t('concierge.wizard.skip') }]);
          setWizardStep('city');
          const currentDraft = draftRef.current;
          const cityMsg = currentDraft.city
            ? `${t('concierge.wizard.cityStep')}\n\n"${currentDraft.city}"`
            : t('concierge.wizard.cityStep');
          addAssistant({ content: cityMsg, requestFormStep: 'city' });
        } else if (step === 'description') {
          setWizardStep('description');
          const currentDraft = draftRef.current;
          const prefillDesc = currentDraft.description || '';
          const descMsg = prefillDesc
            ? `${t('concierge.wizard.descriptionStep')}\n\n"${prefillDesc.slice(0, 200)}"\n\n${t('concierge.wizard.descriptionPrefilled')}`
            : t('concierge.wizard.descriptionStep');
          addAssistant({ content: descMsg, requestFormStep: 'description' });
        }
        break;
      }

      case 'link':
        // Handled in the UI component via router.push
        break;
    }
  }, [wizardStep, t, language, addAssistant, startWizard]);

  // --- Publish request ---
  const publishRequest = useCallback(async () => {
    setWizardStep('publishing');
    setLoading(true);
    try {
      const d = draftRef.current;
      const authHeaders = await getAuthHeader();
      const res = await fetch(`${API_URL}/api/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          title: d.title,
          description: d.description,
          city: d.city,
          category_id: d.category_id || null,
          budget_from: d.budget_from || null,
          budget_to: d.budget_to || null,
        }),
      });
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      const requestId = data.id || data.data?.id;
      setWizardStep('done');
      setDraft({});
      addAssistant({
        content: `${t('concierge.wizard.successTitle')}\n\n${t('concierge.wizard.successMessage')}`,
        actions: [
          { type: 'link', label: t('concierge.wizard.viewRequest'), payload: { url: requestId } },
        ],
      });
      setTimeout(() => setWizardStep('idle'), 100);
    } catch {
      setWizardStep('confirm');
      addAssistant({ content: t('concierge.wizard.publishError') });
    } finally {
      setLoading(false);
    }
  }, [t, addAssistant]);

  // --- Build actions ---
  const buildActions = useCallback((data: any): ChatAction[] => {
    const actions: ChatAction[] = [];
    if (data.suggestedCategories?.length) {
      for (const cat of data.suggestedCategories) {
        actions.push({ type: 'category_chip', label: cat.name, payload: { categoryId: cat.id, categoryName: cat.name } });
      }
    }
    if (data.intent?.should_suggest_request || data.intent?.summary) {
      actions.push({ type: 'create_request', label: t('concierge.createRequest') });
    }
    return actions;
  }, [t]);

  // --- Main send message ---
  const sendMessage = useCallback(async (text: string) => {
    if (wizardStep !== 'idle') {
      await handleStepInput(text);
      return;
    }

    setMessages(prev => [...prev, { role: 'user', content: text }]);
    setLoading(true);

    try {
      const history = messagesRef.current.map(m => ({ role: m.role, content: m.content }));
      const authHeaders = await getAuthHeader();

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);

      const res = await fetch(`${API_URL}/api/ai/concierge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ message: text, history, language }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed');
      }

      const data = await res.json();
      if (data.intent) lastIntentRef.current = data.intent;
      const actions = buildActions(data);

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: data.message,
        providers: data.providers,
        actions: actions.length > 0 ? actions : undefined,
      }]);
    } catch (err: any) {
      const errorMessage = err?.name === 'AbortError'
        ? t('concierge.timeout')
        : t('concierge.error');
      setMessages(prev => [...prev, { role: 'assistant', content: errorMessage }]);
    } finally {
      setLoading(false);
    }
  }, [language, t, wizardStep, handleStepInput, buildActions]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setWizardStep('idle');
    setDraft({});
    lastIntentRef.current = null;
  }, []);

  return { messages, loading, wizardStep, draft, categories, sendMessage, handleAction, clearMessages };
}
