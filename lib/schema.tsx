// JSON-LD Schema.org structured data generators

export interface OrganizationSchema {
  '@context': 'https://schema.org';
  '@type': 'Organization';
  name: string;
  url: string;
  logo: string;
  description: string;
  sameAs?: string[];
  contactPoint?: {
    '@type': 'ContactPoint';
    contactType: string;
    email?: string;
  };
}

export interface LocalBusinessSchema {
  '@context': 'https://schema.org';
  '@type': 'LocalBusiness' | 'HomeAndConstructionBusiness' | 'ProfessionalService';
  name: string;
  description: string;
  url: string;
  image?: string;
  address: {
    '@type': 'PostalAddress';
    addressLocality: string;
    addressCountry: string;
  };
  priceRange?: string;
  aggregateRating?: {
    '@type': 'AggregateRating';
    ratingValue: number;
    reviewCount: number;
    bestRating: number;
    worstRating: number;
  };
  geo?: {
    '@type': 'GeoCoordinates';
    latitude: number;
    longitude: number;
  };
}

export interface ServiceSchema {
  '@context': 'https://schema.org';
  '@type': 'Service';
  name: string;
  description: string;
  provider: {
    '@type': 'LocalBusiness';
    name: string;
    url: string;
  };
  areaServed: {
    '@type': 'City';
    name: string;
  };
  offers?: {
    '@type': 'Offer';
    priceCurrency: string;
    price?: string;
    priceSpecification?: {
      '@type': 'PriceSpecification';
      minPrice?: number;
      maxPrice?: number;
      priceCurrency: string;
    };
  };
}

export interface ReviewSchema {
  '@context': 'https://schema.org';
  '@type': 'Review';
  itemReviewed: {
    '@type': 'LocalBusiness';
    name: string;
  };
  author: {
    '@type': 'Person';
    name: string;
  };
  reviewRating: {
    '@type': 'Rating';
    ratingValue: number;
    bestRating: number;
    worstRating: number;
  };
  reviewBody: string;
  datePublished: string;
}

export interface BreadcrumbSchema {
  '@context': 'https://schema.org';
  '@type': 'BreadcrumbList';
  itemListElement: Array<{
    '@type': 'ListItem';
    position: number;
    name: string;
    item?: string;
  }>;
}

export interface FAQSchema {
  '@context': 'https://schema.org';
  '@type': 'FAQPage';
  mainEntity: Array<{
    '@type': 'Question';
    name: string;
    acceptedAnswer: {
      '@type': 'Answer';
      text: string;
    };
  }>;
}

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu';

// Generate organization schema for the site
export function generateOrganizationSchema(): OrganizationSchema {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Nativo',
    url: siteUrl,
    logo: `${siteUrl}/logo.png`,
    description: 'Маркетплейс услуг на родном языке — найди проверенного специалиста в Европе',
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      email: 'info@nativo.eu',
    },
  };
}

// Generate local business schema for a provider
export function generateProviderSchema(provider: {
  id: string;
  title: string;
  description?: string;
  city: string;
  rating?: number;
  reviews_count?: number;
  price_from?: number;
  price_to?: number;
  avatar_url?: string;
}): LocalBusinessSchema {
  const schema: LocalBusinessSchema = {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: provider.title,
    description: provider.description || `${provider.title} в ${provider.city}`,
    url: `${siteUrl}/providers/${provider.id}`,
    address: {
      '@type': 'PostalAddress',
      addressLocality: provider.city,
      addressCountry: 'DE',
    },
  };

  if (provider.avatar_url) {
    schema.image = provider.avatar_url;
  }

  if (provider.price_from || provider.price_to) {
    if (provider.price_from && provider.price_to) {
      schema.priceRange = `€${provider.price_from} - €${provider.price_to}`;
    } else if (provider.price_from) {
      schema.priceRange = `від €${provider.price_from}`;
    }
  }

  if (provider.rating && provider.reviews_count && provider.reviews_count > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: provider.rating,
      reviewCount: provider.reviews_count,
      bestRating: 5,
      worstRating: 1,
    };
  }

  return schema;
}

// Generate service schema
export function generateServiceSchema(service: {
  name: string;
  description: string;
  providerName: string;
  providerId: string;
  city: string;
  priceFrom?: number;
  priceTo?: number;
}): ServiceSchema {
  const schema: ServiceSchema = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.name,
    description: service.description,
    provider: {
      '@type': 'LocalBusiness',
      name: service.providerName,
      url: `${siteUrl}/providers/${service.providerId}`,
    },
    areaServed: {
      '@type': 'City',
      name: service.city,
    },
  };

  if (service.priceFrom || service.priceTo) {
    schema.offers = {
      '@type': 'Offer',
      priceCurrency: 'EUR',
      priceSpecification: {
        '@type': 'PriceSpecification',
        priceCurrency: 'EUR',
        minPrice: service.priceFrom,
        maxPrice: service.priceTo,
      },
    };
  }

  return schema;
}

// Generate review schema
export function generateReviewSchema(review: {
  providerName: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}): ReviewSchema {
  return {
    '@context': 'https://schema.org',
    '@type': 'Review',
    itemReviewed: {
      '@type': 'LocalBusiness',
      name: review.providerName,
    },
    author: {
      '@type': 'Person',
      name: review.authorName,
    },
    reviewRating: {
      '@type': 'Rating',
      ratingValue: review.rating,
      bestRating: 5,
      worstRating: 1,
    },
    reviewBody: review.comment,
    datePublished: review.createdAt,
  };
}

// Generate breadcrumb schema
export function generateBreadcrumbSchema(
  items: Array<{ name: string; url?: string }>
): BreadcrumbSchema {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url ? `${siteUrl}${item.url}` : undefined,
    })),
  };
}

// Generate FAQ schema
export function generateFAQSchema(
  faqs: Array<{ question: string; answer: string }>
): FAQSchema {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

// Helper component to render JSON-LD script
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
