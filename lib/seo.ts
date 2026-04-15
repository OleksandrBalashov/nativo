import { Metadata } from 'next';

const siteConfig = {
  name: 'Nativo',
  description: 'Маркетплейс услуг на родном языке — найди проверенного специалиста в Европе',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu',
  ogImage: '/og-image.png',
  locale: 'ru_RU',
  localeAlternates: ['uk_UA', 'de_DE', 'en_US'],
};

interface GenerateMetadataParams {
  title?: string;
  description?: string;
  image?: string;
  type?: 'website' | 'article' | 'profile';
  path?: string;
  noIndex?: boolean;
}

export function generateSiteMetadata({
  title,
  description,
  image,
  type = 'website',
  path = '',
  noIndex = false,
}: GenerateMetadataParams = {}): Metadata {
  const fullTitle = title ? `${title} | ${siteConfig.name}` : siteConfig.name;
  const fullDescription = description || siteConfig.description;
  const fullUrl = `${siteConfig.url}${path}`;
  const fullImage = image || `${siteConfig.url}${siteConfig.ogImage}`;

  return {
    title: fullTitle,
    description: fullDescription,
    metadataBase: new URL(siteConfig.url),

    openGraph: {
      title: fullTitle,
      description: fullDescription,
      url: fullUrl,
      siteName: siteConfig.name,
      images: [
        {
          url: fullImage,
          width: 1200,
          height: 630,
          alt: fullTitle,
        },
      ],
      locale: siteConfig.locale,
      alternateLocale: siteConfig.localeAlternates,
      type,
    },

    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: fullDescription,
      images: [fullImage],
    },

    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },

    alternates: {
      canonical: fullUrl,
      languages: {
        'uk': fullUrl,
        'de': `${siteConfig.url}/de${path}`,
        'ru': `${siteConfig.url}/ru${path}`,
      },
    },
  };
}

// Predefined metadata for common pages
export const pageMetadata = {
  home: generateSiteMetadata({
    title: 'Главная',
    description: 'Найди мастера на своём языке в Европе. Ремонт, уборка, переезд, перевод, репетиторы и другие услуги от проверенных специалистов.',
    path: '/',
  }),

  providers: generateSiteMetadata({
    title: 'Каталог специалистов',
    description: 'Каталог проверенных специалистов, говорящих на вашем языке. Выберите мастера по рейтингу и отзывам.',
    path: '/providers',
  }),

  requests: generateSiteMetadata({
    title: 'Заявки на услуги',
    description: 'Открытые заявки на услуги. Откликнитесь и получите заказ от клиентов в Европе.',
    path: '/requests',
  }),

  categories: generateSiteMetadata({
    title: 'Категории услуг',
    description: 'Все категории услуг: уборка, ремонт, переезд, перевод, уход за детьми и многое другое.',
    path: '/categories',
  }),

  login: generateSiteMetadata({
    title: 'Вход',
    description: 'Войдите в свой аккаунт Nativo',
    path: '/login',
    noIndex: true,
  }),

  register: generateSiteMetadata({
    title: 'Регистрация',
    description: 'Создайте аккаунт на Nativo — найдите мастера на своём языке или начните получать заказы.',
    path: '/register',
  }),

  becomeProvider: generateSiteMetadata({
    title: 'Стать специалистом',
    description: 'Зарегистрируйтесь как специалист на Nativo и получайте заказы от клиентов в Европе.',
    path: '/become-provider',
  }),

  pricing: generateSiteMetadata({
    title: 'Тарифы',
    description: 'Тарифы и условия использования платформы Nativo для специалистов и клиентов.',
    path: '/pricing',
  }),

  help: generateSiteMetadata({
    title: 'Помощь',
    description: 'Часто задаваемые вопросы и ответы по использованию платформы Nativo.',
    path: '/help',
  }),

  privacy: generateSiteMetadata({
    title: 'Политика конфиденциальности',
    description: 'Политика конфиденциальности и обработки персональных данных на платформе Nativo.',
    path: '/privacy',
    noIndex: true,
  }),

  terms: generateSiteMetadata({
    title: 'Условия использования',
    description: 'Условия и правила использования платформы Nativo.',
    path: '/terms',
    noIndex: true,
  }),
};

// Dynamic metadata generators
export function generateProviderMetadata(provider: {
  id: string;
  title: string;
  city: string;
  rating: number;
  reviews_count: number;
  users?: { full_name?: string | null; avatar_url?: string | null } | null;
  categories?: { name_uk?: string } | null;
}): Metadata {
  const name = provider.users?.full_name || 'Майстер';
  const category = provider.categories?.name_uk || 'Послуги';

  return generateSiteMetadata({
    title: `${name} - ${category} в ${provider.city}`,
    description: `${provider.title}. Рейтинг: ${provider.rating.toFixed(1)} ⭐ (${provider.reviews_count} відгуків). ${category} в ${provider.city}.`,
    image: provider.users?.avatar_url || undefined,
    type: 'profile',
    path: `/providers/${provider.id}`,
  });
}

export function generateRequestMetadata(request: {
  id: string;
  title: string;
  description: string;
  city: string;
  categories?: { name_uk?: string } | null;
}): Metadata {
  const category = request.categories?.name_uk || 'Послуги';

  return generateSiteMetadata({
    title: request.title,
    description: `${request.description.slice(0, 150)}... ${category} в ${request.city}`,
    type: 'article',
    path: `/requests/${request.id}`,
  });
}

export function generateCategoryMetadata(category: {
  slug: string;
  name_uk: string;
  name_de?: string;
}): Metadata {
  return generateSiteMetadata({
    title: `${category.name_uk} - Послуги`,
    description: `Знайдіть майстрів з категорії "${category.name_uk}" в Німеччині. Перевірені спеціалісти з відгуками.`,
    path: `/categories/${category.slug}`,
  });
}
