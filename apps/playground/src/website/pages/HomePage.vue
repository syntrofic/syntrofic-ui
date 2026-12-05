<script setup lang="ts">
/**
 * 官网首页 —— 官方 astryx.atmeta.com 首页的 1:1 结构与文案复刻。
 *
 * 分区（与官方 DOM 顺序一致）：
 * 1. Hero：字标 + 标题 + 双 CTA + Beta 说明 + 轮播点 + 浮动商品/助手卡片
 * 2. 白色主区：Start anywhere 三列特性卡（Themes / Components / Agent / Templates）
 * 3. Astryx powers over 13,000 apps（三个价值主张）
 * 4. Stay in the know（博客）
 * 5. Discover the full design system（CTA 拼贴）
 *
 * 文案、图标语义、卡片结构与官方站点一致；按钮/标题/正文用已移植组件，
 * 站点级布局与装饰用本站样式类（website.css）。
 */
import {type Component, computed, h, onBeforeUnmount, onMounted, ref, watchEffect} from 'vue';
import {Avatar} from '@syntrofic/core/Avatar';
import {Badge} from '@syntrofic/core/Badge';
import {Card} from '@syntrofic/core/Card';
import {ChatComposer, ChatSendButton} from '@syntrofic/core/Chat';
import {ProgressBar} from '@syntrofic/core/ProgressBar';
import {RadioList, RadioListItem} from '@syntrofic/core/RadioList';
import {HStack, VStack} from '@syntrofic/core/Stack';
import {CheckboxInput} from '@syntrofic/core/CheckboxInput';
import {Grid} from '@syntrofic/core/Grid';
import {Switch} from '@syntrofic/core/Switch';
import {TextInput} from '@syntrofic/core/TextInput';
import {shellIcon} from '../../templates/shared/shellIcons';
import {Pagination} from '@syntrofic/core/Pagination';
import {Theme, useTheme} from '@syntrofic/core/theme';
import {VisuallyHidden} from '@syntrofic/core/VisuallyHidden';
import {Button} from '@syntrofic/core/Button';
import {Heading} from '@syntrofic/core/Text';
import {Text} from '@syntrofic/core/Text';
import {HOME_THEMES, HOME_THEME_INTERVAL} from '../data/homeThemes';
import '../data/themes';
// The pre-compiled upstream StyleX sheet must be present on the landing page:
// the frozen themes-store embed uses upstream x-class names, and without these
// rules every element falls back to inline/block defaults, which both breaks
// the visual composition and collapses upstream's line structure in innerText
// (flex items and blockified boxes render as separate lines upstream).
import '../upstream-static.css';
import './homeHeroCards.css';
import {navigate} from '../router';
import {BRAND_WORDMARK, DECOR_BUILT, DECOR_DESIGN, DECOR_NEXT, THEMES_SCRIPT_AA} from '../site/brandMarks';
import homeMetadata from '../data/homeMetadata.generated.json';
import themesStorePreview from '../data/landing-preview-themes-store.json';
import {BLOG_POSTS, blogAuthor, blogDate, blogImage} from '../data/blog';

// Upstream collage: lucide Sparkles (12px) in the badge, a Plus attachment
// button and an enabled send button in the composer footer.
const sparklesBadgeIcon = () => h(shellIcon('SparklesIcon') as Component, {width: 12, height: 12, 'stroke-width': 2});
const composerFooter = () => h(Button, {variant: 'secondary', size: 'md', isIconOnly: true, label: 'Add attachment',
  icon: h(shellIcon('AddIcon') as Component, {width: 16, height: 16, 'stroke-width': 2})});
const searchIcon = shellIcon('SearchIcon') as Component;
const composerSend = () => h(ChatSendButton, {isDisabled: false});

// Upstream embeds the build-rendered butter-theme store page (`FrozenPreview
// id="themes-store"`, generated/landingPreviews.ts) inside the Themes feature
// card. The replication embeds the same static HTML, so the visible showcase
// content — nav, hero copy, products, checkout, Studio AI chat — matches the
// upstream landing byte-for-byte. The embedded markup is static, not interactive.
const themesStoreHtml = (themesStorePreview as {html: string}).html;



// Official Templates collage: empty white cards, positions relative to the feature card.
const COLLAGE_SLOTS = [
  {left: -34.63, top: 223.3, w: 214, h: 154.4},
  {left: 199.37, top: 223.3, w: 214, h: 154.4},
  {left: -146.63, top: 397.7, w: 210.7, h: 152},
  {left: 83.97, top: 397.7, w: 210.7, h: 152},
  {left: 314.67, top: 397.7, w: 210.7, h: 152},
  {left: -34.63, top: 569.6, w: 214, h: 154.4},
  {left: 199.37, top: 569.6, w: 214, h: 154.4},
];

const THEME_PRODUCTS = [
  {name: 'Butter Croissant', image: '/website/themes/butter-watch.webp', price: '$8'},
  {name: 'Pancakes', image: '/website/themes/butter-headphones.webp', price: '$12'},
  {name: 'Belgian Waffle', image: '/website/themes/butter-backpack.webp', price: '$10'},
];

const coreComponentCount = homeMetadata.coreComponentCount;

const publishedPosts = computed(() => BLOG_POSTS.filter(post => !post.draft));
const showcasePosts = computed(() => publishedPosts.value.slice(0, 3).map(post => {
  const authors = post.authors.map(blogAuthor);
  return {
    slug: post.slug,
    title: post.title,
    cover: post.coverImage ? blogImage(post.coverImage, siteTheme.mode) : '',
    coverAlt: post.coverAlt ?? '',
    authors,
    authorNames: authors.map(author => author.name).join(', '),
    date: blogDate(post.date),
    read: `${post.readingTimeMinutes} min read`,
  };
}));
const featurePosts = computed(() => {
  const posts = showcasePosts.value;
  return posts.length >= 3 ? posts.slice(0, 1) : posts;
});
const compactPosts = computed(() => {
  const posts = showcasePosts.value;
  return posts.length >= 3 ? posts.slice(1, 3) : [];
});
const showcaseSurface = ref<HTMLElement | null>(null);
const discoverStage = ref<HTMLElement | null>(null);
const discoverSpread = ref(false);
let discoverObserver: IntersectionObserver | undefined;

const go = (path: string) => navigate(path);
const siteTheme = useTheme();
const current = ref(0);
const slide = computed(() => HOME_THEMES[current.value] ?? HOME_THEMES[0]!);
const heroMode = computed(() => slide.value.dark ? 'dark' : siteTheme.mode);
const aurora = computed(() => {
  const prefix = slide.value.dark ? 'border' : 'background';
  const color = (value: string) => `var(--color-${prefix}-${value})`;
  const [left, center, right] = slide.value.accent;
  return {'--hero-slide-left': color(left), '--hero-slide-center': color(center), '--hero-slide-right': color(right)};
});
const mounted = ref(false);
const cardsShown = ref(false);
const narrow = ref(false);
const reduced = ref(false);
const hidden = ref(false);
const hovered = ref(false);
const focused = ref(false);
const touching = ref(false);
let touchStart: {x: number; y: number} | undefined;
let releaseEnvironment: (() => void) | undefined;
let releaseHeroAssets: (() => void) | undefined;
let cardsFrame: number | undefined;

function prewarmHeroPhotos(): () => void {
  const warm = () => {
    const sources = new Set(HOME_THEMES.flatMap((theme, index) =>
      index === 0 ? [] : [theme.main.image, theme.feature.image, theme.mini.image],
    ));
    for (const src of sources) {
      if (!src) continue;
      const image = new Image();
      image.decoding = 'async';
      image.src = src;
    }
  };
  if (typeof window.requestIdleCallback === 'function' && typeof window.cancelIdleCallback === 'function') {
    const idle = window.requestIdleCallback(warm);
    return () => window.cancelIdleCallback(idle);
  }
  const timer = window.setTimeout(warm, 200);
  return () => window.clearTimeout(timer);
}

function goTo(index: number) {
  current.value = (index + HOME_THEMES.length) % HOME_THEMES.length;
}
function updateFocus(event: FocusEvent) {
  const next = event.relatedTarget;
  focused.value = next instanceof Node && (event.currentTarget as HTMLElement).contains(next);
}
function startSwipe(event: TouchEvent) {
  const point = event.touches.length === 1 ? event.touches[0] : undefined;
  touchStart = point ? {x: point.clientX, y: point.clientY} : undefined;
  touching.value = touchStart !== undefined;
}
function cancelSwipe() {
  touchStart = undefined;
  touching.value = false;
}
function finishSwipe(event: TouchEvent) {
  const start = touchStart;
  const point = event.changedTouches[0];
  cancelSwipe();
  if (!start || !point) return;
  const dx = point.clientX - start.x;
  const dy = point.clientY - start.y;
  if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy)) goTo(current.value + (dx < 0 ? 1 : -1));
}

onMounted(() => {
  const widthQuery = window.matchMedia('(max-width: 1023px)');
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  function syncPreferences() {
    narrow.value = widthQuery.matches;
    reduced.value = motionQuery.matches;
    hidden.value = document.hidden;
  }
  syncPreferences();
  widthQuery.addEventListener('change', syncPreferences);
  motionQuery.addEventListener('change', syncPreferences);
  document.addEventListener('visibilitychange', syncPreferences);
  releaseEnvironment = () => {
    widthQuery.removeEventListener('change', syncPreferences);
    motionQuery.removeEventListener('change', syncPreferences);
    document.removeEventListener('visibilitychange', syncPreferences);
  };
  mounted.value = true;
  releaseHeroAssets = prewarmHeroPhotos();
  const updateNavMode = () => {
    const top = showcaseSurface.value?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY;
    if (top <= 48) document.body.setAttribute('data-nav-mode', 'surface');
    else document.body.removeAttribute('data-nav-mode');
  };
  updateNavMode();
  window.addEventListener('scroll', updateNavMode, {passive: true});
  window.addEventListener('resize', updateNavMode, {passive: true});
  const releaseNavMode = () => {
    window.removeEventListener('scroll', updateNavMode);
    window.removeEventListener('resize', updateNavMode);
  };
  releaseEnvironment = ((previous) => () => {
    previous?.();
    releaseNavMode();
  })(releaseEnvironment);
  if (discoverStage.value) {
    discoverObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        discoverSpread.value = true;
        discoverObserver?.disconnect();
      }
    }, {threshold: 0.4});
    discoverObserver.observe(discoverStage.value);
  }
  if (narrow.value || reduced.value) {
    cardsShown.value = true;
  } else {
    cardsFrame = window.requestAnimationFrame(() => {
      cardsFrame = window.requestAnimationFrame(() => {
        cardsFrame = undefined;
        cardsShown.value = true;
      });
    });
  }
});
onBeforeUnmount(() => {
  discoverObserver?.disconnect();
  document.body.removeAttribute('data-hero-dark');
  releaseEnvironment?.();
  releaseHeroAssets?.();
  if (cardsFrame !== undefined) window.cancelAnimationFrame(cardsFrame);
});
watchEffect(onCleanup => {
  if (!mounted.value || narrow.value || reduced.value || hidden.value || hovered.value || focused.value || touching.value) return;
  const timer = window.setInterval(() => goTo(current.value + 1), HOME_THEME_INTERVAL);
  onCleanup(() => window.clearInterval(timer));
});

watchEffect(() => {
  if (!mounted.value) return;
  if (slide.value.dark) document.body.setAttribute('data-hero-dark', '');
  else document.body.removeAttribute('data-hero-dark');
});
</script>

<template>
  <div class="s-home">
    <!-- ============================================================= HERO -->
    <Theme :theme="slide.theme" :mode="heroMode">
    <section class="s-hero" aria-label="Astryx introduction" :data-hero-theme="slide.label" :style="aurora"
      @mouseenter="hovered = true" @mouseleave="hovered = false" @focusin="focused = true" @focusout="updateFocus"
      @touchstart.passive="startSwipe" @touchend.passive="finishSwipe" @touchcancel.passive="cancelSwipe">
      <div class="s-hero__backdrop" aria-hidden="true" />

      <!-- The decorative desktop cards stay mounted across theme swaps.
           DOM order mirrors upstream: the overlap cards come before the hero
           text (tree order is the paint order there; here z-index manages it). -->
      <div class="s-hero__floating-cards" aria-hidden="true" inert
        :data-entering="!cardsShown ? 'waiting' : undefined">
        <!-- Official: astryx-badge in a scale(0.85) wrapper, no rotation. -->
        <div class="s-hero-badge-wrap">
          <Badge variant="green" label="Limited time" :icon="sparklesBadgeIcon" />
        </div>

        <!-- Official: a compact Card + RadioList (label hidden) in a scale(0.85) wrapper. -->
        <div class="s-hero-shipping">
          <Card :padding="0" class="s-hero-shipping__card">
            <RadioList label="Free shipping" :is-label-hidden="true" value="selected" size="sm">
              <RadioListItem label="Free shipping" value="selected" />
            </RadioList>
          </Card>
        </div>

        <div class="s-hero-card s-hero-card--product-left">
          <div class="s-hero-card__heading">
            <h2 class="s-hero-card__title">{{ slide.main.name }}</h2>
            <span class="s-hero-card__subtitle">{{ slide.main.description }}</span>
          </div>
          <div class="s-hero-card__media">
            <img
              v-if="slide.main.image" class="s-hero-card__image"
              :src="slide.main.image"
              :alt="slide.main.name"
              loading="eager" />
            <div v-else class="s-hero-card__image s-hero-card__name-art" aria-hidden="true">{{ slide.main.name }}</div>
            <!-- Official overlays ChatComposer on the product image, then
                 translates it 48px on the x-axis (before the card's 0.85 scale). -->
            <div class="s-hero-chat">
              <ChatComposer value="" placeholder="How can I help?" class="s-hero-chat__composer"
                :on-submit="() => {}" :footer-actions="composerFooter" :send-button="composerSend" />
            </div>
          </div>
        </div>

        <div class="s-hero-card s-hero-card--right">
          <img
            v-if="slide.feature.image" class="s-hero-card__image"
            :src="slide.feature.image"
            :alt="slide.feature.name"
            loading="eager" />
          <div v-else class="s-hero-card__image s-hero-card__name-art">{{ slide.feature.name }}</div>
          <div class="s-hero-points">
            <div class="s-hero-points__head">
              <span>Points</span>
              <span>{{ slide.points }}/{{ slide.total }}</span>
            </div>
            <ProgressBar class="s-hero-points__bar" label="Points" is-label-hidden :has-value-label="false" :value="slide.points" :max="slide.total" />
            <div class="s-hero-points__person">
              <img src="/website/hero/avatar-ami-pena.webp" alt="" loading="lazy" />
              <span>Ami Pena</span>
            </div>
          </div>
        </div>

        <div class="s-hero-mini-card">
          <div class="s-hero-mini-card__top">
            <img v-if="slide.mini.image" :src="slide.mini.image" alt="" loading="eager" />
            <div>
              <h3>{{ slide.mini.name }}</h3>
              <p>{{ slide.mini.description }}</p>
            </div>
          </div>
          <button class="s-hero-mini-card__cta" type="button">Add to cart</button>
        </div>
      </div>

      <div class="s-hero__content site-container">
        <a
          class="s-hero__wordmark"
          href="#/"
          aria-label="Astryx"
          @click.prevent="go('/')"
          v-html="BRAND_WORDMARK" />

        <!-- Upstream keeps the headline in one inline flow (no <br>); the
             value-prop second half is an inline semibold span. -->
        <h1 class="s-hero__title">
          An open source design system that's <strong>fully customizable and agent ready</strong>
        </h1>

        <div class="s-hero__actions">
          <Button
            label="Get started"
            variant="primary"
            size="lg"
            :xstyle="{
              height: '36px',
              borderRadius: '9999px',
              paddingInline: '28px',
            }"
            @click="go('/docs/getting-started')" />
          <Button
            label="Browse components"
            variant="secondary"
            size="lg"
            :xstyle="{
              height: '36px',
              borderRadius: '9999px',
              paddingInline: '28px',
            }"
            @click="go('/components')" />
        </div>

        <!-- Upstream's astryx-link text spans are block-level inside the
             inline-flex anchors, so the rendered text breaks around the two
             links. The inner spans reproduce that line structure exactly. -->
        <p class="s-hero__meta">
          Currently in Beta · Built on
          <a class="s-hero__meta-link" href="https://react.dev" target="_blank" rel="noopener noreferrer"><span class="s-hero__meta-link-text">React 19+</span></a>
          and
          <a class="s-hero__meta-link" href="https://stylexjs.com" target="_blank" rel="noopener noreferrer"><span class="s-hero__meta-link-text">StyleX</span></a>
        </p>

      </div>

      <!-- Narrow-screen collage (upstream HeroFloatingCards layout="stack"),
           built from the library's own Card / Stack / Chat / RadioList parts. -->
      <div class="s-hero-collage-gap">
        <div class="s-hero-collage-bleed" aria-hidden="true" inert>
          <div class="s-hero-collage">
            <div class="s-hero-collage__product">
              <Card :padding="4" class="s-hero-collage__card">
                <VStack :gap="4" class="s-hero-collage__product-body">
                  <VStack :gap="1">
                    <Heading :level="2">{{ slide.main.name }}</Heading>
                    <Text type="body" color="secondary" class="s-hero-collage__clamp2">{{ slide.main.description }}</Text>
                  </VStack>
                  <div class="s-hero-collage__image-fill"><img v-if="slide.main.image" :src="slide.main.image" alt="" /></div>
                </VStack>
              </Card>
            </div>
            <div class="s-hero-collage__reward">
              <Card :padding="0" class="s-hero-collage__card s-hero-collage__reward-card">
                <div class="s-hero-collage__reward-image"><img v-if="slide.feature.image" :src="slide.feature.image" alt="" /></div>
                <div class="s-hero-collage__reward-footer">
                  <VStack :gap="2">
                    <HStack :gap="2" hAlign="between" vAlign="center">
                      <Text type="body" weight="semibold">Points</Text>
                      <Text type="supporting" color="secondary">{{ slide.points }}/{{ slide.total }}</Text>
                    </HStack>
                    <ProgressBar label="Points" :is-label-hidden="true" :value="slide.points" :max="slide.total" variant="accent" />
                    <HStack :gap="2" vAlign="center" class="s-hero-collage__profile">
                      <Avatar src="/website/hero/avatar-ami-pena.webp" :name="slide.member" size="sm" />
                      <Text type="supporting" color="secondary">{{ slide.member }}</Text>
                    </HStack>
                  </VStack>
                </div>
              </Card>
            </div>
            <div class="s-hero-collage__side">
              <Card :padding="3" class="s-hero-collage__card">
                <VStack :gap="3">
                  <HStack :gap="3" vAlign="center">
                    <div class="s-hero-collage__thumb"><img v-if="slide.mini.image" :src="slide.mini.image" alt="" /></div>
                    <VStack :gap="1" class="s-hero-collage__full">
                      <Heading :level="3">{{ slide.mini.name }}</Heading>
                      <Text type="supporting" color="secondary" class="s-hero-collage__clamp1">{{ slide.mini.description }}</Text>
                    </VStack>
                  </HStack>
                  <Button variant="secondary" size="md" label="Add to cart" class="s-hero-collage__full" />
                </VStack>
              </Card>
              <ChatComposer value="" placeholder="How can I help?" class="s-hero-collage__composer"
                :footer-actions="composerFooter" :send-button="composerSend" />
              <div class="s-hero-collage__pills">
                <Card :padding="2" class="s-hero-collage__radio-pill">
                  <RadioList label="Free shipping" :is-label-hidden="true" value="selected" size="sm">
                    <RadioListItem label="Free shipping" value="selected" />
                  </RadioList>
                </Card>
                <Badge variant="green" label="Limited time" :icon="sparklesBadgeIcon" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="s-hero__dots">
        <Pagination variant="dots" label="Preview Astryx themes"
          :page="current + 1" :total-pages="HOME_THEMES.length" :onChange="page => goTo(page - 1)" />
        <VisuallyHidden aria-live="polite">{{ slide.label }} theme</VisuallyHidden>
      </div>
    </section>
    </Theme>

    <!-- ==================================================== WHITE SURFACE -->
    <div ref="showcaseSurface" class="s-surface">
      <div class="site-container">
        <!-- Start anywhere / feature cards -->
        <section class="s-section" aria-labelledby="start-anywhere">
          <div class="s-feature-grid">
            <div class="s-feature-col">
              <div class="s-feature-intro">
                <h2 id="start-anywhere" class="s-display">Start anywhere.<br>Change anything.<br>Ship faster.</h2>
                <p class="s-lede">
                  A design system that adapts to your workflow, not the other way
                  around. Built for speed, clarity, and creative freedom.
                </p>
              </div>

              <div class="s-feature-card s-feature-card--themes">
                <h3 class="s-feature-card__title">Themes that fit your brand</h3>
                <p class="s-feature-card__desc">
                  Fully customizable themes ready for use. Make it yours without
                  starting from scratch.
                </p>
                <a class="s-text-link s-feature-card__link" href="#/themes" @click.prevent="go('/themes')">
                  Explore →
                </a>
                <div class="s-feature-card__media">
                  <!-- Upstream ThemesPreview composition: the frozen store is
                       rendered at its natural 1000px width, scaled down into a
                       cropping window (crop sits right under the product cards),
                       with a static Butter swatch rail + script "Aa" beside it. -->
                  <div class="s-themes-preview">
                    <div class="s-themes-preview__window">
                      <div class="s-themes-preview__viewport">
                        <div class="s-themes-preview__scale" inert>
                          <div class="s-theme-mini--frozen" v-html="themesStoreHtml" />
                        </div>
                      </div>
                    </div>
                    <div class="s-themes-preview__rail" data-astryx-theme="butter">
                      <div class="s-themes-preview__swatch s-themes-preview__swatch--blue" />
                      <div class="s-themes-preview__swatch s-themes-preview__swatch--yellow" />
                      <div class="s-themes-preview__swatch s-themes-preview__swatch--cream" />
                      <span class="s-themes-preview__wordmark" aria-hidden="true" v-html="THEMES_SCRIPT_AA" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="s-feature-col">
              <div class="s-feature-card">
                <h3 class="s-feature-card__title">Over {{ coreComponentCount }} components</h3>
                <p class="s-feature-card__desc">
                  Accessible and themeable React components with built-in spacing,
                  dark mode, and flexible styling.
                </p>
                <a class="s-text-link s-feature-card__link" href="#/components" @click.prevent="go('/components')">
                  Explore →
                </a>
                <div class="s-feature-card__media">
                  <!-- Upstream ComponentsPreview, rendered with the library's own controls. -->
                  <VStack :gap="4" align="stretch" class="s-components-preview" inert>
                    <HStack :gap="2" hAlign="evenly" vAlign="center" wrap="wrap" class="s-components-preview__controls">
                      <Badge variant="orange" label="Badge" />
                      <Badge variant="blue" label="Badge" />
                      <RadioList label="Sample option" :is-label-hidden="true" size="md" value="">
                        <RadioListItem label="" value="sample" />
                      </RadioList>
                      <CheckboxInput label="Sample checkbox" :is-label-hidden="true" size="md" :value="true" />
                      <Switch label="Sample switch" :is-label-hidden="true" :value="true" />
                    </HStack>
                    <Grid :columns="2" :gap="3">
                      <Button variant="secondary" label="Secondary" class="s-components-preview__fill" :xstyle="{borderRadius: '9999px'}" />
                      <Button variant="primary" label="Primary" class="s-components-preview__fill" :xstyle="{borderRadius: '9999px'}" />
                    </Grid>
                    <TextInput label="Search components" :is-label-hidden="true" placeholder="Search..." value="" :start-icon="searchIcon" :has-clear="true" />
                  </VStack>
                </div>
              </div>

              <div class="s-feature-card s-feature-card--agent">
                <h3 class="s-feature-card__title">A design system that your agent can use</h3>
                <p class="s-feature-card__desc">
                  Scaffold projects, browse templates, generate themes, and get
                  agent-ready docs from the command line or MCP.
                </p>
                <a
                  class="s-text-link s-feature-card__link"
                  href="#/docs/cli"
                  @click.prevent="go('/docs/cli')">
                  Explore →
                </a>
                <div class="s-feature-card__media">
                  <!-- Upstream CliPreview: helper line, then one pill holding the
                       message text and a circular send icon button. There is no
                       separate composer input row. -->
                  <div class="s-agent-chat">
                    <span class="s-agent-chat__help">How can i help you today?</span>
                    <span class="s-agent-chat__bubble">
                      <span class="s-agent-chat__message">Can you create me a table page</span>
                      <span class="s-agent-chat__send" aria-hidden="true">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div class="s-feature-col s-feature-col--3">
              <div class="s-feature-card s-feature-card--templates">
                <h3 class="s-feature-card__title">Ready to ship templates</h3>
                <p class="s-feature-card__desc">
                  Production-ready templates for common pages, just plug in your
                  content.
                </p>
                <a class="s-text-link s-feature-card__link" href="#/templates" @click.prevent="go('/templates')">
                  Explore →
                </a>
                <div class="s-feature-card__media">
                  <div class="s-template-collage" aria-hidden="true">
                    <div
                      v-for="(slot, index) in COLLAGE_SLOTS"
                      :key="index"
                      class="s-template-collage__card"
                      :style="{
                        '--collage-left': `${slot.left}px`,
                        '--collage-top': `${slot.top}px`,
                        width: `${slot.w}px`,
                        height: `${slot.h}px`,
                      }" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Astryx powers -->
        <section class="s-section" aria-labelledby="powers">
          <div class="s-powers">
            <div class="s-powers__intro">
              <!-- Upstream keeps the heading as one inline flow (no <br>). -->
              <h2 id="powers" class="s-display">
                Astryx powers over 13,000 apps
              </h2>
              <p class="s-lede">
                Astryx has grown inside Meta over the last eight years, shaped by
                the engineers, designers, and product teams who depend on it every
                day.
              </p>
            </div>

            <div class="s-power">
              <span class="s-power__icon" aria-hidden="true" v-html="DECOR_DESIGN" />
              <h3 class="s-power__title">Design for speed</h3>
              <p class="s-power__desc">
                Foundations you can trust, speed you can feel. The system is built
                so teams stop reinventing the basics and start shipping the ideas
                that matter.
              </p>
              <a
                class="s-text-link s-power__link"
                href="#/docs/getting-started"
                @click.prevent="go('/docs/getting-started')">
                Get started in minutes <span aria-hidden="true">→</span>
              </a>
            </div>

            <div class="s-power">
              <span class="s-power__icon" aria-hidden="true" v-html="DECOR_BUILT" />
              <h3 class="s-power__title">Built by the people who use it</h3>
              <p class="s-power__desc">
                The system gets sharper when we put it to work in the real world.
                Using it in context strengthens the whole system for everyone.
              </p>
              <a
                class="s-text-link s-power__link"
                href="#/community"
                @click.prevent="go('/community')">
                Learn how to contribute <span aria-hidden="true">→</span>
              </a>
            </div>

            <div class="s-power">
              <span class="s-power__icon" aria-hidden="true" v-html="DECOR_NEXT" />
              <h3 class="s-power__title">Ready for what's next</h3>
              <p class="s-power__desc">
                The quality bar is accelerating. Astryx pairs opinionated
                foundations with flexible patterns so your system keeps pace, no
                matter how the craft evolves.
              </p>
              <a
                class="s-text-link s-power__link"
                href="#/changelog"
                @click.prevent="go('/changelog')">
                See what's new <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </section>

        <!-- Stay in the know -->
        <section v-if="showcasePosts.length > 0" class="s-section" aria-labelledby="stay-in-the-know">
          <div class="s-section__heading-row">
            <h2 id="stay-in-the-know" class="s-display">Stay in the know</h2>
            <a
              class="s-text-link"
              href="#/blog"
              @click.prevent="go('/blog')">
              View all posts
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
            </a>
          </div>

          <div class="s-blog" :class="{'s-blog--two-up': showcasePosts.length <= 2}">
            <article
              class="s-post-card s-post-card--hero"
              v-for="post in featurePosts"
              :key="post.slug">
              <a class="s-post-card__media" :href="`#/blog/${post.slug}`">
                <img v-if="post.cover" :src="post.cover" :alt="post.coverAlt" loading="lazy" />
              </a>
              <div class="s-post-card__body">
                <h3 class="s-post-card__title">{{ post.title }}</h3>
                <div class="s-post-card__meta">
                  <span class="s-post-card__author">
                    <span class="s-post-card__avatars" aria-hidden="true">
                      <img v-for="author in post.authors" :key="author.name" :src="author.avatar" alt="" loading="lazy" />
                    </span>
                    {{ post.authorNames }}
                  </span>
                  <span aria-hidden="true" class="s-post-card__separator" />
                  <span>{{ post.date }}</span>
                  <span aria-hidden="true" class="s-post-card__separator" />
                  <span>{{ post.read }}</span>
                </div>
              </div>
              <!-- Upstream BlogFeatureCard ends with a stretched overlay link whose
                   only content is a visually hidden repeat of the post title. -->
              <a
                class="s-post-card__overlay"
                :href="`#/blog/${post.slug}`"
                :aria-label="post.title"
                @click.prevent="go(`/blog/${post.slug}`)">
                <VisuallyHidden>{{ post.title }}</VisuallyHidden>
              </a>
            </article>

            <div v-if="compactPosts.length > 0" class="s-blog__side">
              <article
                class="s-post-card"
                v-for="post in compactPosts"
                :key="post.slug">
                <a class="s-post-card__media" :href="`#/blog/${post.slug}`">
                  <img v-if="post.cover" :src="post.cover" :alt="post.coverAlt" loading="lazy" />
                </a>
                <div class="s-post-card__body">
                  <h3 class="s-post-card__title">{{ post.title }}</h3>
                  <div class="s-post-card__meta">
                    <span class="s-post-card__author">
                      <span class="s-post-card__avatars" aria-hidden="true">
                        <img v-for="author in post.authors" :key="author.name" :src="author.avatar" alt="" loading="lazy" />
                      </span>
                      {{ post.authorNames }}
                    </span>
                    <span aria-hidden="true" class="s-post-card__separator" />
                    <span>{{ post.date }}</span>
                    <span aria-hidden="true" class="s-post-card__separator" />
                    <span>{{ post.read }}</span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        <!-- Discover CTA
             Official: overflow-hidden stage clips the collage; cream card is a
             sibling of the pictures. Title+desc is a stack, actions a sibling
             of that stack (24px gap), not nested in the same column. -->
        <section class="s-section">
          <div ref="discoverStage" class="s-discover-stage" :class="{'s-discover--spread': discoverSpread}">
            <div class="s-discover__collage" aria-hidden="true">
              <img src="/website/discover/card-1.webp" alt="" aria-hidden="true" loading="lazy" />
              <img src="/website/discover/card-3.webp" alt="" aria-hidden="true" loading="lazy" />
              <img src="/website/discover/card-2.webp" alt="" aria-hidden="true" loading="lazy" />
              <img src="/website/discover/card-4.webp" alt="" aria-hidden="true" loading="lazy" />
            </div>
            <div class="s-discover">
              <div class="s-discover__content">
                <div class="s-discover__copy">
                  <!-- Upstream inlines the wordmark glyph with no whitespace text
                       nodes around it ('Discover the full<svg>design system'); the
                       visual spacing comes from the wordmark's inline margins, so
                       the rendered text reads 'Discover the fulldesign system'. -->
                  <h2 class="s-discover__title">Discover the full<span class="s-discover__wordmark" role="img" aria-label="Astryx" v-html="BRAND_WORDMARK" />design system</h2>
                  <p class="s-discover__desc">
                    Browse {{ coreComponentCount }}+ components, explore production-ready templates, and
                    tune themes to match your brand; pick a starting point and go.
                  </p>
                </div>
                <div class="s-discover__actions">
                  <Button
                    label="Get started"
                    variant="primary"
                    size="lg"
                    :xstyle="{
                      height: '36px',
                      width: '100%',
                      borderRadius: '9999px',
                      paddingInline: '12px',
                    }"
                    @click="go('/docs/getting-started')" />
                  <Button
                    label="Browse components"
                    variant="secondary"
                    size="lg"
                    :xstyle="{
                      height: '36px',
                      width: '100%',
                      borderRadius: '9999px',
                      paddingInline: '12px',
                    }"
                    @click="go('/components')" />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
