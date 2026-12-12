import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CATEGORIES } from '../../core/data/categories';
import { cut, photo } from '../../core/data/images';
import { HOME_TESTIMONIALS, PROCESS_SHORT, WHY_US } from '../../core/data/content';
import { HomeTag, PRODUCTS } from '../../core/data/products';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { ArtComponent } from '../../shared/components/art.component';
import { IconComponent } from '../../shared/components/icon.component';
import { NewsletterFormComponent } from '../../shared/components/newsletter-form.component';
import { ProductCardComponent } from '../../shared/components/product-card.component';
import { HeroComponent } from './hero.component';
import { Title, Meta } from '@angular/platform-browser';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, RevealDirective, ArtComponent, IconComponent, NewsletterFormComponent, ProductCardComponent, HeroComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements AfterViewInit, OnDestroy {
  private carouselObserver?: IntersectionObserver;
  private carouselVisible = false;
  private carouselFrame = 0;
  private carouselLastTime = 0;
  private carouselCopyWidth = 0;
  private carouselResizeObserver?: ResizeObserver;
  private carouselDragging = false;
  private carouselDragStartX = 0;
  private carouselDragStartScroll = 0;
  private carouselDragMoved = false;
  private carouselCards: HTMLElement[] = [];
  private carouselActiveCard: HTMLElement | null = null;
  private carouselActiveLastUpdate = 0;
  protected readonly activeCategory = signal(0);

  constructor() {
    inject(Title).setTitle('Crafted By Cane | Handmade cane furniture and decor');
    inject(Meta).updateTag({ name: 'description', content: 'Hand-woven cane furniture, lamps, swings and home pieces, made by skilled artisans from natural materials and finished to fit your space.' });
  }

  protected readonly categories = CATEGORIES;
  protected readonly process = PROCESS_SHORT;
  protected readonly why = WHY_US;
  protected readonly quotes = HOME_TESTIMONIALS;

  /* category carousel */
  private readonly track = viewChild<ElementRef<HTMLElement>>('track');
  private readonly loop = viewChild<ElementRef<HTMLElement>>('loop');
  protected readonly atStart = signal(false);
  protected readonly atEnd = signal(false);

  protected scrollTrack(dir: 1 | -1): void {
    const el = this.track()?.nativeElement;
    const card = el?.querySelector<HTMLElement>('.cat');
    if (!el || !card) return;
    const step = card.offsetWidth + 22;
    this.clearActiveCategory();
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
    this.normalizeScrollPosition();
    setTimeout(() => this.updateActiveCategory(true), 220);
  }

  protected onCarouselPointerDown(e: PointerEvent): void {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = this.track()?.nativeElement;
    if (!el) return;
    this.carouselDragging = true;
    this.carouselDragMoved = false;
    this.carouselDragStartX = e.clientX;
    this.carouselDragStartScroll = el.scrollLeft;
    this.clearActiveCategory();
    el.setPointerCapture(e.pointerId);
  }

  protected onCarouselPointerMove(e: PointerEvent): void {
    if (!this.carouselDragging) return;
    e.preventDefault();
    const delta = e.clientX - this.carouselDragStartX;
    if (Math.abs(delta) > 4) this.carouselDragMoved = true;
    const el = this.track()?.nativeElement;
    if (!el) return;
    el.scrollLeft = this.carouselDragStartScroll - delta;
    this.normalizeScrollPosition();
  }

  protected onCarouselPointerUp(e: PointerEvent): void {
    if (!this.carouselDragging) return;
    this.carouselDragging = false;
    const track = e.currentTarget as HTMLElement;
    if (track.hasPointerCapture(e.pointerId)) track.releasePointerCapture(e.pointerId);
    this.snapToNearestCard();
    setTimeout(() => { this.carouselDragMoved = false; }, 80);
  }

  protected onCarouselWheel(e: WheelEvent): void {
    this.clearActiveCategory();
  }

  protected onCategoryClick(e: Event): void {
    if (!this.carouselDragMoved) return;
    e.preventDefault();
    e.stopPropagation();
  }

  protected onTrackScroll(): void {
    this.normalizeScrollPosition();
    this.updateActiveCategory(false);
  }

  ngAfterViewInit(): void {
    this.carouselObserver = new IntersectionObserver((entries) => {
      this.carouselVisible = entries.some((entry) => entry.isIntersecting);
    }, { threshold: 0.35 });

    const section = this.track()?.nativeElement.closest('.cats');
    if (section) this.carouselObserver.observe(section);

    const el = this.track()?.nativeElement;
    if (el) {
      this.carouselResizeObserver = new ResizeObserver(() => this.updateCarouselLayout());
      this.carouselResizeObserver.observe(el);
      this.updateCarouselLayout();
    }

    this.carouselLastTime = performance.now();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.carouselFrame = requestAnimationFrame((time) => this.runCarousel(time));
    }
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.carouselFrame);
    this.carouselObserver?.disconnect();
    this.carouselResizeObserver?.disconnect();
  }

  private runCarousel(time: number): void {
    const el = this.track()?.nativeElement;
    if (el && this.carouselVisible && !document.hidden && !this.carouselDragging) {
      const elapsed = Math.min(32, time - this.carouselLastTime);
      el.scrollLeft += elapsed * 0.055;
      this.normalizeScrollPosition();
      this.updateActiveCategory(false);
    }
    this.carouselLastTime = time;
    this.carouselFrame = requestAnimationFrame((nextTime) => this.runCarousel(nextTime));
  }

  protected pauseCarousel(paused: boolean): void {
    this.carouselDragging = paused;
  }

  private updateCarouselLayout(): void {
    const el = this.loop()?.nativeElement;
    const viewport = this.track()?.nativeElement;
    const sets = el ? Array.from(el.querySelectorAll<HTMLElement>('.cats__set')) : [];
    if (!el || !viewport || sets.length < 2) return;
    this.carouselCards = Array.from(el.querySelectorAll<HTMLElement>('.cat'));
    this.carouselCopyWidth = sets[1].offsetLeft - sets[0].offsetLeft;
    if (!viewport.dataset['carouselInitialized']) {
      const card = sets[1].querySelector<HTMLElement>('.cat');
      if (card) {
        viewport.scrollLeft = sets[1].offsetLeft + card.offsetWidth / 2 - viewport.clientWidth / 2;
        viewport.dataset['carouselInitialized'] = 'true';
      }
    }
  }

  private clearActiveCategory(): void {
    if (this.carouselActiveCard) this.carouselActiveCard.classList.remove('is-active');
  }

  private normalizeScrollPosition(): void {
    const el = this.track()?.nativeElement;
    if (!el || !this.carouselCopyWidth) return;
    if (el.scrollLeft >= this.carouselCopyWidth * 2.25) {
      el.scrollLeft -= this.carouselCopyWidth;
    } else if (el.scrollLeft < this.carouselCopyWidth * 0.75) {
      el.scrollLeft += this.carouselCopyWidth;
    }
  }

  private snapToNearestCard(): void {
    const el = this.track()?.nativeElement;
    if (!el || !this.carouselCards.length) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let nearestIndex = -1;
    let distance = Number.POSITIVE_INFINITY;
    this.carouselCards.forEach((card, index) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const nextDistance = Math.abs(cardCenter - center);
      if (nextDistance < distance) {
        distance = nextDistance;
        nearestIndex = index;
      }
    });
    if (nearestIndex < 0) return;
    const nearest = this.carouselCards[nearestIndex];
    el.scrollTo({
      left: nearest.offsetLeft - (el.clientWidth - nearest.offsetWidth) / 2,
      behavior: 'smooth',
    });
  }

  private updateActiveCategory(force = true): void {
    const now = performance.now();
    if (!force && now - this.carouselActiveLastUpdate < 80) return;
    this.carouselActiveLastUpdate = now;
    const viewport = this.track()?.nativeElement;
    if (!viewport || !this.carouselCards.length) return;
    const viewportRect = viewport.getBoundingClientRect();
    const center = viewportRect.left + viewportRect.width / 2;
    let nearest = 0;
    let distance = Number.POSITIVE_INFINITY;
    let nearestCardIndex = -1;
    this.carouselCards.forEach((card, cardIndex) => {
      const rect = card.getBoundingClientRect();
      const cardCenter = rect.left + rect.width / 2;
      const nextDistance = Math.abs(cardCenter - center);
      if (nextDistance < distance) {
        distance = nextDistance;
        nearest = Number(card.dataset['categoryIndex'] ?? 0);
        nearestCardIndex = cardIndex;
      }
    });
    const nearestCard = nearestCardIndex >= 0 ? this.carouselCards[nearestCardIndex] : null;
    if (nearestCard && nearestCard !== this.carouselActiveCard) {
      this.carouselActiveCard?.classList.remove('is-active');
      nearestCard.classList.add('is-active');
      this.carouselActiveCard = nearestCard;
    }
    if (this.activeCategory() !== nearest) this.activeCategory.set(nearest);
  }

  /* featured products */
  protected readonly tabs: ('All' | HomeTag)[] = ['All', 'Furniture', 'Lighting', 'Decor', 'Swings'];
  protected readonly tab = signal<'All' | HomeTag>('All');
  protected readonly featured = computed(() => {
    const t = this.tab();
    const pool = t === 'All' ? PRODUCTS.filter((p) => p.featured) : PRODUCTS.filter((p) => p.tag === t);
    return [...pool].sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || a.order - b.order).slice(0, 4);
  });

  /* testimonials */
  protected readonly q = signal(0);
  protected readonly quote = computed(() => this.quotes[this.q()]);
  protected readonly dir = signal<'next' | 'prev'>('next');
  protected step(d: 1 | -1): void {
    this.dir.set(d === 1 ? 'next' : 'prev');
    this.q.update((i) => (i + d + this.quotes.length) % this.quotes.length);
  }

  protected readonly installs = [
    { art: photo('rope-work', 1), label: 'Rope swing daybed, garden', link: '/products/teak-rope-swing-daybed', cls: 'big' },
    { art: photo('cane-handmade', 6), label: 'Cane lounge seating', link: '/categories/cane-handmade', cls: '' },
    { art: photo('lamp', 12), label: 'Pendant among plants', link: '/products/cane-bell-pendant', cls: '' },
    { art: photo('zula-furniture', 6), label: 'Drum table and chairs', link: '/products/cane-drum-table-and-chairs', cls: '' },
    { art: photo('cane-stepler', 5), label: 'Cane-back bench', link: '/products/cane-back-bench-green-seat', cls: '' },
  ];

  protected readonly storyWeave = photo('cane-handmade', 16);
  protected readonly storyChair = cut('cane-handmade', 3, 'peach');
  protected readonly custChair = cut('cane-handmade', 8, 'peach');
  protected readonly custLamp = cut('lamp', 5);

  protected readonly social = [
    { art: cut('cane-handmade', 11), link: '/products/woven-ottoman-stool' },
    { art: cut('lamp', 13), link: '/products/woven-table-lamp' },
    { art: cut('rope-work', 3), link: '/products/rope-dining-armchair-sage' },
    { art: cut('zula-furniture', 1), link: '/products/hanging-cane-egg-chair' },
    { art: cut('cane-stick', 7), link: '/products/round-cane-bedside-cabinet' },
    { art: cut('cane-wicker', 1), link: '/products/cane-panel-round-coffee-table' },
  ];
  protected readonly stars = [1, 2, 3, 4, 5];
}
