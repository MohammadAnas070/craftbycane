import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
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

/** Public brand. The site trades as "Crafted By Cane"; designcane.com is the domain people search for. */
const BRAND = 'DesignCane';
const SITE_URL = 'https://designcane.com';

/** Keyword theme per category, used for titles. Display names on the page are unchanged. */
const CATEGORY_SEO: Record<string, { title: string; label: string }> = {
  'cane-handmade': { title: 'Handmade Cane Chairs & Benches', label: 'Handmade Cane Furniture' },
  'cane-stepler': { title: 'Cane Panel Benches, Sofas & Doors', label: 'Cane Panel Furniture' },
  'cane-stick': { title: 'Cane Webbing Cabinets, Screens & Panels', label: 'Cane Furniture' },
  'cane-wicker': { title: 'Cane Wicker Furniture: Tables & Benches', label: 'Cane Wicker Furniture' },
  'rope-work': { title: 'Rope Woven Chairs, Benches & Swings', label: 'Rope Woven Furniture' },
  lamp: { title: 'Cane Lamps & Rattan Pendant Lights', label: 'Cane Lamp' },
  'zula-furniture': { title: 'Cane Swings & Jhula: Hanging Chairs', label: 'Cane Swing & Jhula' },
};

const STATIC_SEO: Record<string, Omit<SeoConfig, 'path'>> = {
  '/': {
    title: `${BRAND} (Crafted By Cane) | Handmade Cane Furniture`,
    description: `${BRAND} by Crafted By Cane makes handmade cane furniture, chairs, lamps, swings and home decor in Ahmedabad. Browse the collection or request a custom piece.`,
  },
  '/products': {
    title: `Cane Furniture Online | Handmade Collection | ${BRAND}`,
    description: 'Browse handmade cane furniture online: cane chairs, tables, benches, lamps, swings and decor. Request a quote or a custom size on any piece.',
  },
  '/categories': {
    title: `Cane Furniture Categories: Chairs, Lamps & Swings | ${BRAND}`,
    description: 'Explore handmade cane furniture by collection: cane chairs and benches, wicker tables, rope work, rattan lamps, swings and jhula.',
  },
  '/about': {
    title: `About ${BRAND} | Handmade Cane Furniture, Ahmedabad`,
    description: 'Meet the artisans behind DesignCane (Crafted By Cane) and see how natural cane and wood become handmade furniture and decor in Ahmedabad.',
  },
  '/craftsmanship': {
    title: `How Handmade Cane Furniture Is Made | ${BRAND}`,
    description: 'Follow each step of our cane furniture process, from selecting and shaping cane to weaving, finishing and quality checks.',
  },
  '/custom-orders': {
    title: `Custom Cane Furniture Orders, Made to Size | ${BRAND}`,
    description: 'Request made-to-order cane furniture in your size and finish for homes, cafes, hotels and commercial spaces. Get a quotation from our workshop.',
  },
  '/gallery': {
    title: `Cane Furniture & Home Decor Gallery | ${BRAND}`,
    description: 'See handmade cane furniture, lamps, swings and decor in real homes and commercial spaces, made by our artisans in Ahmedabad.',
  },
  '/testimonials': {
    title: `Customer Feedback on Cane Furniture | ${BRAND}`,
    description: 'Read what customers say about handmade cane furniture, custom orders and workshop-made pieces, and share your own feedback.',
  },
  '/contact': {
    title: `Contact ${BRAND} | Cane Furniture Workshop, Ahmedabad`,
    description: 'Contact DesignCane (Crafted By Cane) for product inquiries, custom cane furniture orders and workshop visits in Paldi, Ahmedabad.',
  },
  '/faq': {
    title: `Cane Furniture FAQ: Care, Sizes & Custom Orders | ${BRAND}`,
    description: 'Answers about cane furniture care, custom sizes, finishes, delivery, bulk orders and made-to-order pieces.',
  },
  '/journal': {
    title: `Cane Furniture Journal: Care, Styling & Craft | ${BRAND}`,
    description: 'Cane craft stories, furniture styling ideas, care guides and behind-the-scenes notes from our workshop.',
  },
  '/search': {
    title: `Search | ${BRAND}`,
    description: 'Search handmade cane furniture and decor.',
    robots: 'noindex, follow',
  },
  '/wishlist': {
    title: `Saved Cane Furniture | ${BRAND}`,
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
  private initialized = false;

  private readonly siteUrl = SITE_URL;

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
    const path = url.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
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
        const label = CATEGORY_SEO[product.category]?.label ?? category;
        const long = `${product.name} | ${label} | ${BRAND}`;
        const title = long.length <= 62 ? long : `${product.name} | ${BRAND}`;
        const image = product.image.src;
        return {
          title,
          description: `${product.desc} Handmade in Ahmedabad by ${BRAND}. Request a quote or a custom size.`,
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
              '@id': `${this.absoluteUrl(url)}#product`,
              name: product.name,
              description: product.desc,
              image: product.gallery.slice(0, 4).map((g) => this.absoluteUrl(g.src)),
              // sku omitted on purpose: product codes are still marked "placeholder" on the page.
              category: category,
              brand: { '@type': 'Brand', name: SITE.name },
              manufacturer: { '@type': 'Organization', name: SITE.name },
              url: this.absoluteUrl(url),
              // Offers only for a real fixed price; availability is not tracked, so it is left out.
              ...(product.priceType === 'fixed' && product.price
                ? { offers: { '@type': 'Offer', price: product.price, priceCurrency: 'INR', url: this.absoluteUrl(url) } }
                : {}),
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
          title: `${CATEGORY_SEO[category.slug]?.title ?? category.name} | ${BRAND}`,
          description: `${category.heroCopy} Handmade in Ahmedabad by ${BRAND}. Request a quote or custom size.`,
          path: url,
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
          title: `${article.title} | ${BRAND}`.length <= 62 ? `${article.title} | ${BRAND}` : article.title,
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
              url: this.absoluteUrl(url),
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
          title: `${policy.title} | ${BRAND}`,
          description: `Read the ${policy.title.toLowerCase()} for DesignCane (Crafted By Cane), maker of handmade cane furniture and decor.`,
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
        title: `Page not found | ${BRAND}`,
        description: 'The requested page could not be found. Browse handmade cane furniture and decor from DesignCane.',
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

  /**
   * One graph for the whole site: a single business entity (so Organization and LocalBusiness
   * do not conflict) plus the WebSite. Only facts that already appear on the site are used.
   */
  private applyGlobalSchema(): void {
    const orgId = `${this.siteUrl}/#organization`;
    const graph = [
      {
        '@type': ['Organization', 'FurnitureStore'],
        '@id': orgId,
        name: SITE.name,
        alternateName: [BRAND, 'Design Cane'],
        url: `${this.siteUrl}/`,
        logo: this.absoluteUrl('/favicon.svg'),
        image: this.absoluteUrl('/assets/images/hero-swing.webp'),
        description: 'Handmade cane furniture, lamps, swings and home decor made by artisans in Ahmedabad, India.',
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
        geo: { '@type': 'GeoCoordinates', latitude: SITE.location.lat, longitude: SITE.location.lng },
        openingHoursSpecification: [
          { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '10:00', closes: '19:00' },
          { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Sunday', opens: '10:00', closes: '14:00' },
        ],
        ...(this.realSocialLinks().length ? { sameAs: this.realSocialLinks() } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': `${this.siteUrl}/#website`,
        name: SITE.name,
        alternateName: [BRAND, 'Design Cane'],
        url: `${this.siteUrl}/`,
        inLanguage: 'en-IN',
        publisher: { '@id': orgId },
      },
    ];
    this.setScriptJsonLd('seo-global', { '@context': 'https://schema.org', '@graph': graph });
  }

  private realSocialLinks(): string[] {
    return Object.values(SITE.social).filter((u) => /^https?:\/\//.test(u));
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

