import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { ARTICLES, FAQ_GROUPS, articleBySlug } from '../data/content';
import { CATEGORIES, categoryBySlug } from '../data/categories';
import { PRODUCTS, categoryNameOf, productBySlug } from '../data/products';
import { POLICIES, policyBySlug } from '../data/content';
import { SITE } from '../data/site';

interface SeoConfig {
  title: string;
  description: string;
  path: string;
  robots?: 'index, follow' | 'noindex, follow';
  type?: 'website' | 'article' | 'product';
  breadcrumbs?: { name: string; path: string }[];
  jsonLd?: Record<string, unknown>[];
  image?: string;
}

const STATIC_SEO: Record<string, Omit<SeoConfig, 'path'>> = {
  '/': {
    title: 'Handmade Cane Furniture & Decor | Crafted By Cane',
    description: 'Explore handcrafted cane furniture, chairs, lamps, swings and decor made by skilled artisans using natural cane and wood.',
  },
  '/products': {
    title: 'Handmade Cane Furniture Collection | Crafted By Cane',
    description: 'Browse handcrafted cane chairs, benches, lamps, swings, cabinets and decor in the complete Crafted By Cane collection.',
  },
  '/categories': {
    title: 'Cane Furniture Categories | Crafted By Cane',
    description: 'Explore handmade cane furniture and decor by collection, including wicker, cane panels, rope work, lamps and swings.',
  },
  '/about': {
    title: 'About Our Cane Craftsmanship | Crafted By Cane',
    description: 'Meet the artisans and learn how Crafted By Cane turns natural cane and wood into handmade furniture and decor.',
  },
  '/craftsmanship': {
    title: 'Cane Furniture Craftsmanship | Our Handmade Process',
    description: 'Discover each step of our cane furniture process, from selecting and shaping cane to weaving, finishing and quality checks.',
  },
  '/custom-orders': {
    title: 'Custom Cane Furniture Orders | Crafted By Cane',
    description: 'Request made-to-order cane furniture, custom sizes and finishes for homes, cafes, hotels and commercial spaces.',
  },
  '/gallery': {
    title: 'Cane Furniture Gallery & Projects | Crafted By Cane',
    description: 'View cane furniture, lamps, swings and handcrafted installations in real homes and commercial spaces.',
  },
  '/testimonials': {
    title: 'Customer Reviews & Testimonials | Crafted By Cane',
    description: 'Read customer feedback and feedback for handmade cane furniture, custom orders and workshop-made pieces.',
  },
  '/contact': {
    title: 'Contact Crafted By Cane | Ahmedabad Workshop',
    description: 'Contact Crafted By Cane for product inquiries, custom furniture orders and workshop visits in Ahmedabad.',
  },
  '/faq': {
    title: 'Cane Furniture FAQ | Sizes, Care & Custom Orders',
    description: 'Find answers about cane furniture, custom sizes, finishes, care, delivery, bulk orders and custom made pieces.',
  },
  '/journal': {
    title: 'Cane Craft Journal & Furniture Guides | Crafted By Cane',
    description: 'Read cane craft stories, furniture styling ideas, care guides and behind-the-scenes workshop stories.',
  },
  '/search': {
    title: 'Search Crafted By Cane',
    description: 'Search handmade cane furniture and decor.',
    robots: 'noindex, follow',
  },
  '/wishlist': {
    title: 'Saved Cane Furniture | Crafted By Cane',
    description: 'Review saved handcrafted cane furniture and decor pieces.',
    robots: 'noindex, follow',
  },
};

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private initialized = false;

  private readonly siteUrl = 'https://designcane.com';

  init(): void {
    if (this.initialized) return;
    this.initialized = true;
    this.applyGlobalSchema();
    this.applyRoute(this.router.url);
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe((event) => {
      this.applyRoute((event as NavigationEnd).urlAfterRedirects);
    });
  }

  private applyRoute(url: string): void {
    const path = url.split('?')[0].replace(/\/+$/, '') || '/';
    let config = this.resolveConfig(path);
    config = { ...config, path };

    this.title.setTitle(config.title);
    this.meta.updateTag({ name: 'description', content: config.description });
    this.meta.updateTag({ name: 'robots', content: config.robots ?? 'index, follow' });
    this.meta.updateTag({ property: 'og:type', content: config.type === 'article' ? 'article' : 'website' });
    this.meta.updateTag({ property: 'og:title', content: config.title });
    this.meta.updateTag({ property: 'og:description', content: config.description });
    this.meta.updateTag({ property: 'og:url', content: this.absoluteUrl(path) });
    this.meta.updateTag({ property: 'og:site_name', content: SITE.name });
    this.meta.updateTag({ property: 'og:locale', content: 'en_IN' });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: config.title });
    this.meta.updateTag({ name: 'twitter:description', content: config.description });

    const image = config.image ?? '/assets/images/hero-swing.webp';
    this.meta.updateTag({ property: 'og:image', content: this.absoluteUrl(image) });
    this.meta.updateTag({ name: 'twitter:image', content: this.absoluteUrl(image) });

    this.setCanonical(path);
    this.setBreadcrumbSchema(config.breadcrumbs);
    this.setJsonLd(config.jsonLd ?? []);
  }

  private resolveConfig(path: string): SeoConfig {
    if (path.startsWith('/products/') && path !== '/products') {
      const slug = path.split('/')[2];
      const product = productBySlug(slug);
      if (product) {
        const category = categoryNameOf(product);
        const url = `/products/${product.slug}`;
        const title = `${product.name} | ${category} | Crafted By Cane`;
        const image = product.image.src;
        return {
          title,
          description: `${product.desc} Handmade in Ahmedabad by Crafted By Cane. Explore finishes and request availability or a custom quotation.`,
          path: url,
          type: 'product',
          image,
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Products', path: '/products' },
            { name: category, path: `/categories/${product.category}` },
            { name: product.name, path: url },
          ],
          jsonLd: [
            {
              '@context': 'https://schema.org',
              '@type': 'Product',
              name: product.name,
              description: product.desc,
              image: [this.absoluteUrl(image)],
              sku: product.code,
              category: category,
              brand: { '@type': 'Brand', name: SITE.name },
              manufacturer: { '@type': 'Organization', name: SITE.name },
              url: this.absoluteUrl(url),
            },
          ],
        };
      }
    }

    if (path.startsWith('/categories/')) {
      const slug = path.split('/')[2];
      const category = categoryBySlug(slug);
      if (category) {
        const url = `/categories/${category.slug}`;
        const products = PRODUCTS.filter((p) => p.category === category.slug);
        return {
          title: `${category.name} - Handmade Cane Furniture | Crafted By Cane`,
          description: `${category.heroCopy} Explore handmade ${category.short.toLowerCase()} furniture and decor crafted in Ahmedabad.`,
          path: url,
          type: 'product',
          image: category.art.src,
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Products', path: '/products' },
            { name: category.name, path: url },
          ],
          jsonLd: [
            {
              '@context': 'https://schema.org',
              '@type': 'CollectionPage',
              name: category.name,
              description: category.heroCopy,
              url: this.absoluteUrl(url),
              numberOfItems: products.length,
            },
          ],
        };
      }
    }

    if (path.startsWith('/journal/') && path !== '/journal') {
      const slug = path.split('/')[2];
      const article = articleBySlug(slug);
      if (article) {
        const url = `/journal/${article.slug}`;
        const image = typeof article.art === 'string' ? article.art : article.art.src;
        return {
          title: `${article.title} | Crafted By Cane Journal`,
          description: article.excerpt,
          path: url,
          type: 'article',
          image,
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Journal', path: '/journal' },
            { name: article.title, path: url },
          ],
          jsonLd: [
            {
              '@context': 'https://schema.org',
              '@type': 'BlogPosting',
              headline: article.title,
              description: article.excerpt,
              author: { '@type': 'Organization', name: article.author },
              publisher: { '@type': 'Organization', name: SITE.name },
              mainEntityOfPage: this.absoluteUrl(url),
              image: [this.absoluteUrl(image)],
              articleSection: article.topic,
              timeRequired: `PT${article.minutes}M`,
            },
          ],
        };
      }
    }

    if (path.startsWith('/') && path !== '/') {
      const policy = policyBySlug(path.split('/')[1]);
      if (policy) {
        const url = `/${policy.slug}`;
        return {
          title: `${policy.title} | Crafted By Cane`,
          description: `Read the ${policy.title.toLowerCase()} for Crafted By Cane, handmade cane furniture and decor.`,
          path: url,
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: policy.title, path: url },
          ],
        };
      }
    }

    if (path === '/not-found' || !STATIC_SEO[path]) {
      return {
        title: 'Page not found | Crafted By Cane',
        description: 'The requested page could not be found. Browse handcrafted cane furniture and decor at Crafted By Cane.',
        path,
        robots: 'noindex, follow',
      };
    }

    const staticConfig = STATIC_SEO[path];
    const faqJsonLd = path === '/faq' ? [{
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_GROUPS.flatMap((group) => group.items.filter((item) => !item.policy).map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      }))),
    }] : [];

    return { ...staticConfig, path, jsonLd: faqJsonLd };
  }

  private setCanonical(path: string): void {
    let link = this.document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', this.absoluteUrl(path));
  }

  private setBreadcrumbSchema(items?: { name: string; path: string }[]): void {
    if (!items?.length) {
      this.document.getElementById('seo-breadcrumb')?.remove();
      return;
    }
    const existing = items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: this.absoluteUrl(item.path),
    }));
    const id = 'seo-breadcrumb';
    this.setScriptJsonLd(id, {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: existing,
    });
  }

  private applyGlobalSchema(): void {
    const organization = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE.name,
      url: this.siteUrl,
      logo: this.absoluteUrl('/favicon.svg'),
      telephone: `+91${SITE.phone}`,
      email: SITE.email,
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Anjali Char Rasta, opposite IOC petrol pump, Bhatta, Paldi',
        addressLocality: 'Ahmedabad',
        addressRegion: 'Gujarat',
        postalCode: '380007',
        addressCountry: 'IN',
      },
    };
    const website = {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE.name,
      url: this.siteUrl,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${this.siteUrl}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    };
    const localBusiness = {
      '@context': 'https://schema.org',
      '@type': 'HomeAndConstructionBusiness',
      name: SITE.name,
      url: this.siteUrl,
      telephone: `+91${SITE.phone}`,
      email: SITE.email,
      address: organization.address,
      geo: {
        '@type': 'GeoCoordinates',
        latitude: SITE.location.lat,
        longitude: SITE.location.lng,
      },
      openingHoursSpecification: [
        { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '10:00', closes: '19:00' },
        { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Sunday', opens: '10:00', closes: '14:00' },
      ],
    };
    this.setScriptJsonLd('seo-global', [organization, website, localBusiness]);
  }

  private setJsonLd(data: Record<string, unknown>[]): void {
    this.setScriptJsonLd('seo-route', data);
  }

  private setScriptJsonLd(id: string, data: unknown): void {
    let script = this.document.getElementById(id) as HTMLScriptElement | null;
    if (!script) {
      script = this.document.createElement('script');
      script.id = id;
      script.type = 'application/ld+json';
      this.document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(data);
  }

  private absoluteUrl(path: string): string {
    if (/^https?:\/\//.test(path)) return path;
    return `${this.siteUrl}${path.startsWith('/') ? path : `/${path}`}`;
  }
}

