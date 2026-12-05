<template>
  <div ref="shellEl" v-bind="theme" :class="rootClasses" :style="toStyle(props.xstyle)" :data-testid="dataTestId">
    <a
      :href="`#${mainContentId}`"
      :class="skipLinkClasses"
      data-testid="skip-to-content"
      @click="handleSkipLinkClick">{{ skipToContentLabel }}</a>

    <Layout :height="props.height" :padding="0" :key="layoutWidth">
      <!-- 官方 header 槽始终传入 `<>{headerContent}{autoMobileTopBar}</>`；两者都为空时
           不产出 DOM。Vue 用 headerSlotVisible 保证 Layout 的 hasHeader 语义等同。 -->
      <template v-if="headerSlotVisible" #header>
        <div v-if="headerContentVisible" ref="headerEl" role="banner" v-bind="headerTheme" :class="headerClasses">
          <LayoutHeader :padding="0" :has-divider="navHasDividers && hasTopNav">
            <div v-if="hasBanner" :class="bannerClasses">
              <slot name="banner">
                <AppShellRenderNode :node="props.banner" />
              </slot>
            </div>
            <!-- 官方：移动断点下顶栏进入 mobile-bar 模式（heading + endContent + 自动 toggle），
                 同时通过 TopNavMobileContentContext 告诉 TopNav 抽屉里还有 SideNav 内容。 -->
            <AppShellTopNavRegion
              v-if="hasTopNav"
              :mode="headerTopNavMode"
              :unread-region-class="unreadTopNavRegionClass"
              :mobile-content="headerMobileContentNode()">
              <slot name="topNav">
                <AppShellRenderNode :node="props.topNav" />
              </slot>
            </AppShellTopNavRegion>
          </LayoutHeader>
        </div>
        <!-- 仅移动布局、无 topNav 时的自动顶栏（SideNav topbar 模式 + 正式 MobileNavToggle）。
             官方：无 headerContent 时该 div 自己承担 banner 地标（含 app-shell-header 主题属性）。 -->
        <div v-if="autoMobileTopBarVisible" v-bind="headerTheme" :class="autoMobileTopBarClasses" :role="headerContentVisible ? undefined : 'banner'">
          <LayoutHeader :padding="0" :has-divider="navHasDividers">
            <div role="navigation" :aria-label="mobileNavigationLabel" :class="autoMobileTopBarInnerClasses">
              <AppShellSideNavRegion mode="topbar">
                <slot name="sideNav">
                  <AppShellRenderNode :node="props.sideNav" />
                </slot>
              </AppShellSideNavRegion>
              <!-- 官方此处渲染正式 `<MobileNavToggle />`（读 AppShellMobileContext）。 -->
              <MobileNavToggle />
            </div>
          </LayoutHeader>
        </div>
      </template>

      <template v-if="showSideNavInline && isAuto" #start>
        <div :class="sideNavStickyClasses">
          <LayoutPanel
            v-bind="sideNavTheme"
            ref="railEl"
            :class="sideNavPanelClasses"
            :padding="0"
            :has-divider="navHasDividers"
            :is-scrollable="isFill">
            <InlineSideNavMotion>
              <slot name="sideNav">
                <AppShellRenderNode :node="props.sideNav" />
              </slot>
            </InlineSideNavMotion>
          </LayoutPanel>
        </div>
      </template>
      <template v-else-if="showSideNavInline" #start>
        <LayoutPanel
          v-bind="sideNavTheme"
          ref="railEl"
          :class="sideNavPanelClasses"
          :padding="0"
          :has-divider="navHasDividers"
          :is-scrollable="isFill">
          <InlineSideNavMotion>
            <slot name="sideNav">
                <AppShellRenderNode :node="props.sideNav" />
            </slot>
          </InlineSideNavMotion>
        </LayoutPanel>
      </template>

      <template #content>
        <div :class="mainWrapperClasses">
          <div v-if="shouldElevateWithCorner" ref="backdropEl" :class="backdropClasses"></div>
          <LayoutContent
            ref="mainContentRef"
            :class="mainClasses"
            :padding="props.contentPadding ?? 0"
            role="main"
            :id="mainContentId"
            :tabindex="isMainScrollRegion ? 0 : -1"
            :is-scrollable="isFill"
            @blur="handleMainBlur">
            <slot>
              <AppShellRenderNode :node="props.children" />
            </slot>
          </LayoutContent>
        </div>
      </template>
    </Layout>

    <!-- 移动导航：ReactNode 简写（`#mobileNav` 插槽）始终渲染（官方
         `shouldRenderMobileNavReactNode`，由调用方的 MobileNav 自己读上下文开关）。 -->
    <slot v-if="hasCustomMobileNav" name="mobileNav">
      <AppShellRenderNode :node="customMobileNav" />
    </slot>
    <!-- 官方 `shouldRenderMobileNavReactNode` / `shouldRenderConfigContent` 互斥：
         自定义内容存在时不再渲染自动抽屉。 -->
    <AppShellRenderNode v-if="showConfigMobileNav" :node="mobileNavConfigContent" />

    <div
      v-if="autoMobileDrawerVisible || autoMobileSideNavDrawerVisible"
      ref="autoDrawerEl"
      class="astryx-app-shell__drawer-activity"
      :hidden="!isMobileNavOpen && !isMobileNavCloseHeld">
      <AppShellTopNavRegion
        v-if="autoMobileDrawerVisible"
        mode="drawer"
        :mobile-content="drawerMobileContentNode()">
        <slot name="topNav">
          <AppShellRenderNode :node="props.topNav" />
        </slot>
      </AppShellTopNavRegion>
      <AppShellSideNavRegion v-else mode="drawer">
        <slot name="sideNav">
          <AppShellRenderNode :node="props.sideNav" />
        </slot>
      </AppShellSideNavRegion>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, defineComponent, h, isVNode, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, useId, useSlots, useTemplateRef, watch, watchEffect, type VNodeChild} from 'vue';
import {focusOutlineStyles, themeProps, toStyle} from '../../utils';
import {isRenderableValue} from '../../utils/isRenderable';
import {useElementRef} from '../../composables/useMergedRefs';
import {attachScrollKeyboardDelegation} from '../../composables/scrollKeyboardDelegation';
import {observeMainOverflow} from './observeMainOverflow';
import {useMediaQuery} from '../../composables/useMediaQuery';
import {matchesMediaQuery} from '../../composables/mediaQuery';
import {observeMutations} from '../../composables/sharedMutationObserver';
import {DEFAULT_WIDTH_BREAKPOINTS, useThemeDefinition} from '../../theme';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '../Layout';
import {DEFAULT_LAYOUT_SLOTS, LayoutAreaContext, LayoutContainerContext, LayoutDividerContext, LayoutSlotsContext} from '../Layout';
import MobileNavToggle from '../MobileNav/MobileNavToggle.vue';
import {AppShellRenderNode, AppShellSideNavRegion, AppShellTopNavRegion} from './appShellNavProviders';
import {registerEnglishFallback, useComponentTranslator} from '../../i18n';
import english from '../../i18n/generated-english/AppShell/AppShell.generated';
import type {TopNavRenderMode} from '../TopNav/topNavContexts';
import {AppShellMobileContext, type AppShellMobileContextValue} from './AppShellMobileContext';
import {AppShellNestingContext, useAppShellMainId} from './appShellContexts';
import {SideNavShellContext} from '../../utils/sideNavShellContext';
import {useRailMotion} from './useRailMotion';
import type {AppShellBreakpoint, AppShellProps} from './AppShell.types';

registerEnglishFallback(english);

/**
 * AppShell — 应用页面骨架（顶栏 / 侧栏 / 可滚动主内容 / 移动抽屉）。
 *
 * 官方来源：`@astryxdesign/core@0.7.17 src/AppShell/AppShell.tsx`（1452 行）。
 *
 * 区域模型（与官方一致）：
 * ```
 * div.astryx-app-shell[data-variant]
 * ├─ a.skip-to-content                         ← 键盘跳转链接（聚焦可见）
 * └─ Layout(height, padding=0)                 ← 官方内部组合 Layout
 *    ├─ header:  div.astryx-app-shell-header[role=banner][data-variant]
 *    │           └─ LayoutHeader(padding=0, hasDivider)
 *    │              ├─ div(styles.banner)       ← banner 槽
 *    │              └─ topNav 槽
 *    ├─ start:   LayoutPanel(astryx-app-shell-sidenav, padding=0)   ← sideNav 槽
 *    └─ content: div(styles.elevatedContentWrapper|contentWrapper)
 *                ├─ div(styles.elevatedBackdrop)  ← elevated + topNav + inline sideNav 时
 *                └─ LayoutContent(role=main, id=app-shell-main, tabindex=-1)
 * ```
 * - `variant` 控制导航/内容背景与分隔线（wash/surface/section/elevated）；
 * - `height=fill` 时主内容是滚动容器、main 可成为键盘停靠点（溢出时 tabindex=0）；
 * - 移动布局（< breakpoint）：顶栏进入 `TopNavRenderContext='mobile-bar'` 模式；
 *   无 topNav 时 sideNav 走 topbar 模式 + 自动 `MobileNavToggle`；自动抽屉把 TopNav
 *   以 `'drawer'` 模式再渲染一次（TopNav 自己渲染 `<MobileNav>` 原生 dialog），并把
 *   SideNav 内容经 `TopNavMobileContentContext` 塞进同一个抽屉。
 * - `<a>` skip link 的 `href` 指向 main id；SSR 下最外层 shell 用固定
 *   `astryx-app-shell-main`（与官方一致）。
 *
 * 移动端渲染路径（官方 `isBelowBreakpoint` 下）：
 * 1. header 内 `topNav` → `TopNavRenderContext='mobile-bar'`（heading + endContent +
 *    `<MobileNavToggle />`），并带 `TopNavMobileContentContext`（SideNav 内容）。
 * 2. 根节点末尾 → 自动抽屉 `TopNavRenderContext='drawer'`（TopNav → `<MobileNav>`），
 *    `TopNavMobileContentContext` = SideNav 内容（`SideNavRenderContext='drawer-content'`）。
 * 3. 无 topNav 的 sideNav-only 布局 → `autoMobileTopBar`（sideNav `'topbar'` 模式 +
 *    正式 `MobileNavToggle`）；抽屉本体由 SideNav 的 `drawer` 形态渲染（2026-11-25 接线）。
 */
defineOptions({name: 'AppShell', inheritAttrs: true});

const props = withDefaults(defineProps<AppShellProps>(), {
  variant: 'elevated',
  height: 'fill',
  // Keep Vue's Boolean casting from treating omitted mobileNav as explicit false.
  mobileNav: undefined,
});

const slots = useSlots();
const shellEl = useTemplateRef<HTMLDivElement>('shellEl');
defineExpose({el: shellEl});
useElementRef(() => shellEl.value, () => props.elementRef);
const dataTestId = computed(() => (props as typeof props & {dataTestid?: string}).dataTestid);
const headerEl = useTemplateRef<HTMLDivElement>('headerEl');
const railEl = useTemplateRef<{el: HTMLElement | null} | null>('railEl');
const mainContentRef = useTemplateRef<{el: HTMLDivElement | null} | null>('mainContentRef');
const backdropEl = useTemplateRef<HTMLDivElement>('backdropEl');

const sideNavShell = useRailMotion({
  container: () => shellEl.value,
  rail: () => railEl.value?.el ?? null,
  main: () => mainContentRef.value?.el ?? null,
  backdrop: () => backdropEl.value,
});
const InlineSideNavMotion = defineComponent({
  name: 'AstryxInlineSideNavMotion',
  setup(_props, {slots: inlineSlots}) {
    SideNavShellContext.provide(sideNavShell);
    return () => inlineSlots.default?.();
  },
});

// ===== i18n（官方 generated-english/AppShell 同名 key） =====
const t = useComponentTranslator();
const skipToContentLabel = computed(() => t('@astryx.appShell.skipToContent'));
const mobileNavigationLabel = computed(() => t('@astryx.appShell.mobileNavigation'));

// ===== 移动导航配置解析（官方 Parse mobileNav prop） =====
const mobileNavDisabled = computed(() => props.mobileNav === false);
const mobileNavConfig = computed(() => {
  const nav = props.mobileNav;
  return nav != null && typeof nav === 'object' && !isVNode(nav) && !Array.isArray(nav) ? nav : null;
});
const customMobileNav = computed(() => {
  const nav = props.mobileNav;
  return isVNode(nav) || typeof nav === 'string' ? nav : null;
});
const sideNavBreakpoint = computed<AppShellBreakpoint>(
  () => mobileNavConfig.value?.breakpoint ?? 'md',
);
const mobileNavHasToggle = computed(() => mobileNavConfig.value?.hasToggle !== false);
const mobileNavIsControlled = computed(() => mobileNavConfig.value?.isOpen !== undefined);
/** 官方 `mobileNavConfigContent`（config.content 自定义抽屉内容）。 */
const mobileNavConfigContent = computed(() => mobileNavConfig.value?.content ?? null);

const activeTheme = useThemeDefinition();
const breakpointWidth = computed<number | null>(() => {
  const point = sideNavBreakpoint.value;
  return point === 'none' ? null :
    activeTheme.value?.__adaptations?.widthBreakpoints[point] ?? DEFAULT_WIDTH_BREAKPOINTS[point];
});
const breakpointQuery = computed(() => `(width < ${breakpointWidth.value ?? 0}px)`);
const isMobileOnServer = computed(
  () => breakpointWidth.value != null && mobileNavConfig.value?.defaultIsMobile === true,
);

const isBelowBreakpointNow = useMediaQuery(breakpointQuery, isMobileOnServer.value);
const layoutWidth = ref<'unread' | 'mobile' | 'wide'>('unread');
const isBelowBreakpoint = computed(() => layoutWidth.value === 'unread'
  ? isMobileOnServer.value
  : layoutWidth.value === 'mobile');

function reconcileLayoutWidth(): void {
  layoutWidth.value = isBelowBreakpointNow.value ? 'mobile' : 'wide';
}

watch(isBelowBreakpointNow, () => {
  if (layoutWidth.value !== 'unread') reconcileLayoutWidth();
}, {flush: 'post'});

// ===== 受控/非受控移动抽屉状态 =====
const uncontrolledMobileOpen = reactive({value: false});
const isMobileNavOpen = computed(
  () => mobileNavConfig.value?.isOpen ?? uncontrolledMobileOpen.value,
);
const autoDrawerEl = useTemplateRef<HTMLDivElement>('autoDrawerEl');
const isMobileNavCloseHeld = ref(isMobileNavOpen.value);
const ACTIVITY_HIDE_BUFFER_MS = 50;
const FIXED_MOBILE_NAV_CLOSE_DELAY_MS = 250;
// MobileNav in Vue can run theme-driven exit animation up to its local cap.
const MOBILE_NAV_EXIT_CAP_MS = 550;

watch(isMobileNavOpen, (open, _, cleanup) => {
  if (open) {
    isMobileNavCloseHeld.value = true;
    return;
  }
  if (!isMobileNavCloseHeld.value || typeof window === 'undefined') return;
  const view = autoDrawerEl.value?.ownerDocument.defaultView ?? window;
  const delay = matchesMediaQuery(view, '(prefers-reduced-motion: reduce)')
    ? 0
    : FIXED_MOBILE_NAV_CLOSE_DELAY_MS + ACTIVITY_HIDE_BUFFER_MS;
  let stopObserving: (() => void) | undefined;
  let exitCap: number | undefined;
  function hide() {
    stopObserving?.();
    if (exitCap != null) view.clearTimeout(exitCap);
    isMobileNavCloseHeld.value = false;
  }
  const hold = view.setTimeout(() => {
    const boundary = autoDrawerEl.value;
    const hasOpenDialog = () => boundary?.querySelector('dialog.astryx-mobile-nav[open]') != null;
    if (!boundary || !hasOpenDialog()) {
      hide();
      return;
    }
    // Wait for the dialog to leave the top layer before hiding its ancestor.
    stopObserving = observeMutations(
      boundary,
      {subtree: true, childList: true, attributes: true, attributeFilter: ['open']},
      () => { if (!hasOpenDialog()) hide(); },
    );
    exitCap = view.setTimeout(hide, MOBILE_NAV_EXIT_CAP_MS + ACTIVITY_HIDE_BUFFER_MS - delay);
  }, delay);
  cleanup(() => {
    view.clearTimeout(hold);
    stopObserving?.();
    if (exitCap != null) view.clearTimeout(exitCap);
  });
}, {flush: 'sync'});

function setMobileNavOpen(open: boolean) {
  if (!mobileNavIsControlled.value) uncontrolledMobileOpen.value = open;
  mobileNavConfig.value?.onOpenChange?.(open);
}

// ===== 槽位存在性 =====
const hasCustomMobileNav = computed(() => slots.mobileNav != null || customMobileNav.value != null);
const hasBanner = computed(() => isRenderableValue(props.banner) || slots.banner != null);
const hasTopNav = computed(() => isRenderableValue(props.topNav) || slots.topNav != null);
const hasSideNav = computed(() => isRenderableValue(props.sideNav) || slots.sideNav != null);
const hasNavContent = computed(() => hasTopNav.value || hasSideNav.value);
/** 官方：ReactNode 简写（自定义 MobileNav）由调用方负责，不再自动管理移动导航。 */
const mobileNavEnabled = computed(
  () => !mobileNavDisabled.value && hasNavContent.value && !hasCustomMobileNav.value,
);

const isFill = computed(() => props.height === 'fill');
const isAuto = computed(() => props.height === 'auto');
const navHasDividers = computed(() => props.variant === 'section');
const isElevated = computed(() => props.variant === 'elevated');

// ===== 导航/内容背景（内部类） =====
const navAreaClass = computed(() => {
  if (props.variant === 'wash' || props.variant === 'elevated') {
    return 'astryx-app-shell__nav-area-wash';
  }
  if (props.variant === 'surface') return 'astryx-app-shell__nav-area-surface';
  return undefined;
});
/**
 * 官方 `stickyBgStyle = navAreaStyle ?? styles.navAreaSurface`：height=auto 时
 * 侧栏 sticky 面板需要**自带不透明背景**（内容从下方滚过）。默认 variant 是
 * `elevated` → navAreaStyle 是 `navAreaWash`，此前的实现无条件拼上
 * `nav-area-surface` 且该规则在样式表中更靠后，等于把 wash 覆盖成 surface
 * （#f1f1f1 → #fff，L5 height-auto 3.43%）。这里按官方回退链取值。
 */
const stickyBgClass = computed(
  () => navAreaClass.value ?? 'astryx-app-shell__nav-area-surface',
);
const headerAreaClass = computed(
  () =>
    navAreaClass.value ??
    (isAuto.value && props.variant === 'section' ? 'astryx-app-shell__nav-area-surface' : undefined),
);
const showSideNavInline = computed(() => hasSideNav.value && !isBelowBreakpoint.value);
const contentAreaClass = computed(() => {
  if (props.variant === 'wash') return 'astryx-app-shell__content-bg-wash';
  if (props.variant === 'elevated' && hasTopNav.value && hasSideNav.value && !isBelowBreakpoint.value) {
    return 'astryx-app-shell__content-bg-transparent';
  }
  if (props.variant === 'surface' || props.variant === 'elevated') {
    return 'astryx-app-shell__content-bg-surface';
  }
  return undefined;
});
const shouldElevateWithCorner = computed(
  () => isElevated.value && hasTopNav.value && showSideNavInline.value,
);
/**
 * 官方 `topNavTakesMobileBar = !mobileNavDisabled && mobileNavReactNode == null`：
 * 只有自动模式（没有调用方自定义 MobileNav）才由 AppShell 接管顶栏的移动形态。
 */
const topNavTakesMobileBar = computed(
  () => !mobileNavDisabled.value && !hasCustomMobileNav.value,
);

// ===== 移动导航接线（官方 TopNav render/mobile-content contexts） =====
/** 桌面：默认完整顶栏；移动断点且由 AppShell 接管：`mobile-bar`。 */
const headerTopNavMode = computed<TopNavRenderMode>(() =>
  isBelowBreakpoint.value && topNavTakesMobileBar.value ? 'mobile-bar' : 'default',
);

const unreadWidthPoint = computed(() => {
  const point = sideNavBreakpoint.value;
  return layoutWidth.value === 'unread' && point !== 'none' &&
    breakpointWidth.value === DEFAULT_WIDTH_BREAKPOINTS[point]
    ? point : null;
});
const unreadSideNavPoint = computed(() =>
  showSideNavInline.value ? unreadWidthPoint.value : null,
);
const unreadTopNavRegionClass = computed(() => {
  const point = unreadWidthPoint.value;
  return point && !isBelowBreakpoint.value && topNavTakesMobileBar.value
    ? `astryx-app-shell__top-nav-region-styles-${point}` : undefined;
});

/** 官方 `{sideNav}` 内容：优先使用插槽，或投影传入的节点。 */
function renderSideNavContent(): VNodeChild {
  if (slots.sideNav != null) return slots.sideNav();
  return h(AppShellRenderNode, {node: props.sideNav});
}

/**
 * 官方 `SideNavRenderContext value="drawer-content"` 包裹的 sideNav 内容：
 * TopNav 在抽屉里渲染它时，SideNav 应只渲染条目（不带 heading/footer）。
 */
function wrapSideNavDrawerContent(): VNodeChild {
  return h(AppShellSideNavRegion, {mode: 'drawer-content'}, {default: renderSideNavContent});
}

/** 官方 `mobileContentValue`：移动顶栏告知 TopNav「抽屉里还有 SideNav 内容」。 */
function headerMobileContentNode(): VNodeChild {
  return hasSideNav.value && mobileNavHasToggle.value ? wrapSideNavDrawerContent() : null;
}

/** 官方 `drawerMobileContentValue`：抽屉里 TopNav 条目下方的 SideNav 内容。 */
function drawerMobileContentNode(): VNodeChild {
  return hasSideNav.value ? wrapSideNavDrawerContent() : null;
}

/** 官方 `shouldRenderConfigContent`（config.content 自定义抽屉内容，仅移动布局渲染）。 */
const showConfigMobileNav = computed(
  () => isBelowBreakpoint.value && mobileNavEnabled.value && mobileNavConfigContent.value != null,
);

/**
 * 官方自动抽屉的渲染条件：
 * `isBelowBreakpoint && !mobileNavDisabled && mobileNavReactNode == null && !mobileNavConfigContent`。
 * 组合布局：TopNav 在 `drawer` 模式下自己渲染 `<MobileNav>`；
 * sideNav-only 布局：SideNav 在 `drawer` 模式下自己渲染 `<MobileNav>`（下方区域）。
 */
const canRenderAutoMobileDrawer = computed(() =>
  (layoutWidth.value !== 'unread' || isMobileNavOpen.value) &&
  isBelowBreakpoint.value &&
  mobileNavEnabled.value &&
  mobileNavConfigContent.value == null,
);
const autoMobileDrawerVisible = computed(() => canRenderAutoMobileDrawer.value && hasTopNav.value);
const autoMobileSideNavDrawerVisible = computed(() =>
  canRenderAutoMobileDrawer.value && hasSideNav.value && !hasTopNav.value,
);

// ===== main 区域 =====
const mainContentId = useAppShellMainId();
const mainOverflows = reactive({value: false});
const isMainScrollRegion = computed(() => isFill.value && mainOverflows.value);
const isTabFocus = reactive({value: false});
const isMainAway = reactive({value: false});

function handleSkipLinkClick() {
  mainContentRef.value?.el?.focus();
}
function handleMainBlur(event: FocusEvent) {
  const currentTarget = event.currentTarget as HTMLElement | null;
  if (event.target !== currentTarget) return;
  if (currentTarget?.ownerDocument.activeElement === currentTarget) {
    isMainAway.value = true;
    return;
  }
  isMainAway.value = false;
  isTabFocus.value = false;
}

const mainNode = computed(() => mainContentRef.value?.el ?? null);
watch([mainNode, isFill], ([node, fill], _previous, onCleanup) => {
  mainOverflows.value = false;
  if (node && fill) onCleanup(observeMainOverflow(node, next => { mainOverflows.value = next; }));
}, {flush: 'post'});

watch([mainNode, isMainScrollRegion], ([main, scrolls], _previous, onCleanup) => {
  const doc = main?.ownerDocument;
  const view = doc?.defaultView;
  if (!main || !view || !doc || !scrolls) return;
  const releaseDelegation = attachScrollKeyboardDelegation(main, main);
  let tabKeydown: KeyboardEvent | null = null;
  let windowFocus: FocusEvent | null = null;
  let expiry: number | undefined;
  const clearMarks = () => {
    tabKeydown = null;
    windowFocus = null;
  };
  const expireMarks = () => {
    view.clearTimeout(expiry);
    expiry = view.setTimeout(clearMarks, 0);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    tabKeydown = event.key === 'Tab' ? event : null;
    windowFocus = null;
    expireMarks();
  };
  const onWindowFocus = (event: FocusEvent) => {
    windowFocus = event;
    expireMarks();
  };
  const onFocusIn = (event: FocusEvent) => {
    const tabDone = tabKeydown?.eventPhase === 0;
    const enteredDocument = windowFocus?.eventPhase === 0;
    const arrivedByTab = tabDone && tabKeydown?.defaultPrevented === false;
    if (tabDone) tabKeydown = null;
    if (enteredDocument) windowFocus = null;
    const isMain = event.target === main;
    if (isMainAway.value) {
      isMainAway.value = false;
      if (isMain && !arrivedByTab) return;
      if (!isMain) {
        isTabFocus.value = false;
        return;
      }
    }
    if (isMain) isTabFocus.value = arrivedByTab || (enteredDocument && main.matches(':focus-visible'));
  };
  doc.addEventListener('keydown', onKeyDown, true);
  doc.addEventListener('pointerdown', clearMarks, true);
  doc.addEventListener('focusin', onFocusIn, true);
  view.addEventListener('focus', onWindowFocus);
  onCleanup(() => {
    releaseDelegation();
    doc.removeEventListener('keydown', onKeyDown, true);
    doc.removeEventListener('pointerdown', clearMarks, true);
    doc.removeEventListener('focusin', onFocusIn, true);
    view.removeEventListener('focus', onWindowFocus);
    view.clearTimeout(expiry);
  });
}, {flush: 'post'});

// auto 模式下测量 header 高度，供 sticky sideNav 使用。
// Layout 以 layoutWidth 为 key 会 remount，必须在 headerEl 换新后重新 observe；
// 否则 ResizeObserver 仍盯着已卸载节点，getBoundingClientRect() 为 0，侧栏变成
// 100dvh 叠在顶栏下（短页 document 高度 +48，如 /changelog/cli/14）。
let headerObserver: ResizeObserver | null = null;
function observeHeaderHeight() {
  if (headerObserver != null) {
    headerObserver.disconnect();
    headerObserver = null;
  }
  const header = headerEl.value;
  const shell = shellEl.value;
  if (header == null || shell == null || !isAuto.value || typeof ResizeObserver === 'undefined') {
    if (shell != null && (!isAuto.value || header == null)) {
      shell.style.removeProperty('--_app-shell-header-height');
    }
    return;
  }
  const update = () => {
    const current = headerEl.value;
    if (current == null || !current.isConnected || shellEl.value == null) return;
    shellEl.value.style.setProperty(
      '--_app-shell-header-height',
      `${current.getBoundingClientRect().height}px`,
    );
  };
  headerObserver = new ResizeObserver(update);
  headerObserver.observe(header);
  update();
}

let isMounted = false;
onMounted(() => {
  isMounted = true;
  observeHeaderHeight();
  // Commit the measured width after the current hydration effects have flushed.
  // The CSS fallback is removed in the same commit as the layout correction.
  void nextTick(() => {
    if (isMounted) reconcileLayoutWidth();
  });
});
// Re-bind after Layout remounts (layoutWidth key) or when the banner/header appears.
watch([headerEl, shellEl, isAuto, layoutWidth], () => {
  if (!isMounted) return;
  void nextTick(() => observeHeaderHeight());
});
onBeforeUnmount(() => {
  isMounted = false;
  headerObserver?.disconnect();
});

// ===== 移动上下文（provide 给 MobileNavToggle 等） =====
const mobileNavId = useId();
const mobileContext = reactive<AppShellMobileContextValue>({
  isMobile: false,
  isMobileNavOpen: false,
  mobileNavId,
  toggleMobileNav: () => {
    if (mobileNavEnabled.value) setMobileNavOpen(!isMobileNavOpen.value);
  },
  openMobileNav: () => {
    if (mobileNavEnabled.value) setMobileNavOpen(true);
  },
  closeMobileNav: () => setMobileNavOpen(false),
  isMobileNavEnabled: mobileNavEnabled.value,
  hasAutoToggle: mobileNavHasToggle.value,
});
// 把响应式 props 同步进 context（remount-free 更新）
watchEffect(() => {
  mobileContext.isMobile = isBelowBreakpoint.value;
  mobileContext.isMobileNavOpen = isMobileNavOpen.value;
  mobileContext.isMobileNavEnabled = mobileNavEnabled.value;
  mobileContext.hasAutoToggle = mobileNavHasToggle.value;
});
provide(AppShellMobileContext, mobileContext);
provide(AppShellNestingContext, true);
// 官方在 shell 根上重置 Layout 的 area/slots/divider/container 默认值（FR18）
provide(LayoutAreaContext, computed(() => null));
provide(LayoutSlotsContext, computed(() => DEFAULT_LAYOUT_SLOTS));
provide(LayoutDividerContext, computed(() => null));
provide(LayoutContainerContext, computed(() => null));

// ===== 类名组合（官方 stylex.props 顺序） =====
const theme = computed(() => themeProps('app-shell', {variant: props.variant}));
const headerTheme = computed(() => themeProps('app-shell-header', {variant: props.variant}));
const sideNavTheme = computed(() => themeProps('app-shell-sidenav', {variant: props.variant}));

const rootClasses = computed(() =>
  [
    'astryx-app-shell__root',
    `astryx-app-shell__variant-${props.variant}`,
    isFill.value ? 'astryx-app-shell__root-fill' : 'astryx-app-shell__root-auto',
    props.className,
  ].filter(Boolean).join(' '),
);

const skipLinkClasses = `astryx-app-shell__skip-link ${focusOutlineStyles.focusVisible}`;

const headerClasses = computed(() =>
  [
    headerAreaClass.value,
    isAuto.value && 'astryx-app-shell__header-sticky',
    'astryx-app-shell__header-safe-area-top',
    'astryx-app-shell__header-safe-area-sides',
  ]
    .filter(Boolean)
    .join(' '),
);

const headerContentVisible = computed(
  () => hasTopNav.value || hasBanner.value,
);
const autoMobileTopBarVisible = computed(
  () =>
    isBelowBreakpoint.value &&
    !mobileNavDisabled.value &&
    mobileNavHasToggle.value &&
    !hasTopNav.value &&
    hasSideNav.value,
);
/** 官方 header 槽 = `{headerContent}{autoMobileTopBar}`，两者都为空时整槽为空。 */
const headerSlotVisible = computed(
  () => headerContentVisible.value || autoMobileTopBarVisible.value,
);

const autoMobileTopBarClasses = computed(() =>
  [
    headerAreaClass.value,
    isAuto.value && 'astryx-app-shell__header-sticky',
    'astryx-app-shell__header-safe-area-sides',
    !headerContentVisible.value && 'astryx-app-shell__header-safe-area-top',
    isAuto.value && headerContentVisible.value && 'astryx-app-shell__header-sticky-below-top-inset',
  ]
    .filter(Boolean)
    .join(' '),
);
const autoMobileTopBarInnerClasses = 'astryx-app-shell__auto-mobile-top-bar';

const bannerClasses = computed(() =>
  ['astryx-app-shell__banner', navAreaClass.value].filter(Boolean).join(' '),
);
const sideNavStickyClasses = 'astryx-app-shell__side-nav-sticky';
const sideNavPanelClasses = computed(() =>
  [
    navAreaClass.value,
    isAuto.value && stickyBgClass.value,
    isAuto.value && 'astryx-app-shell__panel-auto-fill',
    unreadSideNavPoint.value && `astryx-app-shell__side-nav-styles-${unreadSideNavPoint.value}`,
  ]
    .filter(Boolean)
    .join(' '),
);

const mainWrapperClasses = computed(() =>
  shouldElevateWithCorner.value
    ? 'astryx-app-shell__elevated-content-wrapper'
    : 'astryx-app-shell__content-wrapper',
);
const backdropClasses = computed(() => [
  'astryx-app-shell__elevated-backdrop',
  unreadSideNavPoint.value && `astryx-app-shell__corner-styles-${unreadSideNavPoint.value}`,
]);
const drawsMainFocusRing = computed(() => isTabFocus.value);
const mainClasses = computed(() => {
  const parts = [
    contentAreaClass.value,
    drawsMainFocusRing.value && shouldElevateWithCorner.value && 'astryx-app-shell__main-elevated-corner',
    drawsMainFocusRing.value
      ? `${focusOutlineStyles.focusVisible} astryx-app-shell__main-scroll-region-inset`
      : 'astryx-app-shell__main-focus-target',
    'astryx-app-shell__main-safe-area-end',
  ];
  return parts.filter(Boolean).join(' ');
});

</script>

<style>
@layer astryx-base {
  .astryx-app-shell__drawer-activity {
    display: contents;
  }

  .astryx-app-shell__drawer-activity[hidden] {
    display: none !important;
  }
}

@layer astryx-base {
  /* src/AppShell/AppShell.tsx :: root */
  .astryx-app-shell__root {
    display: flex;
    flex-direction: column;
    position: relative;
    overflow: clip;
    /* Official spreads overlayPaddingReset.reset + layoutReset.root on the
       shell so an ancestor Card/Section --container-padding-* does not make
       the inner Layout bleed with negative margins. */
    --container-padding-inline-start: 0px;
    --container-padding-inline-end: 0px;
    --container-padding-block-start: 0px;
    --container-padding-block-end: 0px;
    --container-corner-start-start: 0px;
    --container-corner-start-end: 0px;
    --container-corner-end-start: 0px;
    --container-corner-end-end: 0px;
    --_container-bleed-block-start: 0px;
    --_container-bleed-block-end: 0px;
    --layout-padding-outer-x: initial;
    --layout-padding-outer-y: initial;
    --layout-padding-own-outer-x: initial;
    --layout-padding-own-outer-y: initial;
    --layout-padding-inner-x: initial;
    --layout-padding-inner-y: initial;
    --_section-padding-propagated: initial;
    --layout-content-width: initial;
    --layout-alignment-width: initial;
    --_layout-flush-block-start: initial;
    --_layout-flush-block-end: initial;
    --container-max-height: initial;
  }

  /* src/AppShell/AppShell.tsx :: variantWash */
  .astryx-app-shell__variant-wash {
    background-color: var(--color-background-body);
  }

  /* src/AppShell/AppShell.tsx :: variantSurface */
  .astryx-app-shell__variant-surface {
    background-color: var(--color-background-surface);
  }

  /* src/AppShell/AppShell.tsx :: variantSection */
  .astryx-app-shell__variant-section {
    background-color: var(--color-background-surface);
  }

  /* src/AppShell/AppShell.tsx :: variantElevated */
  .astryx-app-shell__variant-elevated {
    background-color: var(--color-background-body);
  }

  /* src/AppShell/AppShell.tsx :: rootFill */
  .astryx-app-shell__root-fill {
    height: 100dvh;
  }

  /* src/AppShell/AppShell.tsx :: rootAuto */
  .astryx-app-shell__root-auto {
    min-height: 100dvh;
  }

  /* src/AppShell/AppShell.tsx :: skipLink */
  .astryx-app-shell__skip-link {
    position: absolute;
    width: 1px;
    height: 1px;
    padding-block: 0;
    padding-inline: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border-width: 0;
    top: 0;
    inset-inline-start: 0;
    background-color: var(--color-background-surface);
    color: var(--color-text-accent);
    z-index: 9999;
    text-decoration: none;
    font-weight: var(--font-weight-semibold);
    font-size: var(--text-body-size);
    line-height: var(--text-body-leading);
  }
  /* 官方 skipLink 的 :focus 条件值（键盘导航时可见） */
  .astryx-app-shell__skip-link:focus {
    position: fixed;
    width: auto;
    height: auto;
    padding-block: var(--spacing-2);
    padding-inline: var(--spacing-4);
    margin: 0;
    overflow: visible;
    clip-path: none;
    white-space: normal;
    top: var(--spacing-2);
    inset-inline-start: var(--spacing-2);
  }

  /* src/AppShell/AppShell.tsx :: mainFocusTarget */
  .astryx-app-shell__main-focus-target:focus {
    outline: none;
  }

  /* src/AppShell/AppShell.tsx :: mainElevatedCorner */
  .astryx-app-shell__main-elevated-corner:focus-visible {
    border-start-start-radius: var(--radius-page);
  }

  /* src/AppShell/AppShell.tsx :: mainScrollRegionInset */
  .astryx-app-shell__main-scroll-region-inset {
    outline-offset: 0;
  }
  .astryx-app-shell__main-scroll-region-inset:focus-visible {
    outline-offset: calc(-1 * var(--focus-outline-width));
  }

  /* src/AppShell/AppShell.tsx :: elevatedBackdrop */
  .astryx-app-shell__elevated-backdrop {
    position: absolute;
    inset: 0;
    background-color: var(--color-background-surface);
    border-start-start-radius: var(--radius-page);
    pointer-events: none;
  }

  /* src/AppShell/AppShell.tsx :: contentWrapper */
  .astryx-app-shell__content-wrapper {
    display: contents;
  }

  /* src/AppShell/AppShell.tsx :: elevatedContentWrapper */
  .astryx-app-shell__elevated-content-wrapper {
    position: relative;
    display: flex;
    flex: 1;
    min-height: 0;
    height: 100%;
  }

  /* src/AppShell/AppShell.tsx :: contentBgSurface */
  .astryx-app-shell__content-bg-surface {
    background-color: var(--color-background-surface);
  }

  /* src/AppShell/AppShell.tsx :: contentBgWash */
  .astryx-app-shell__content-bg-wash {
    background-color: var(--color-background-body);
  }

  /* src/AppShell/AppShell.tsx :: contentBgTransparent */
  .astryx-app-shell__content-bg-transparent {
    background-color: transparent;
    isolation: isolate;
  }

  /* src/AppShell/AppShell.tsx :: navAreaWash */
  .astryx-app-shell__nav-area-wash {
    background-color: var(--color-background-body);
  }

  /* src/AppShell/AppShell.tsx :: navAreaSurface */
  .astryx-app-shell__nav-area-surface {
    background-color: var(--color-background-surface);
  }

  /* src/AppShell/AppShell.tsx :: banner */
  .astryx-app-shell__banner {
    flex-shrink: 0;
  }

  /* src/AppShell/AppShell.tsx :: hidden */
  .astryx-app-shell__hidden {
    display: none;
  }

  /* src/AppShell/AppShell.tsx :: autoMobileTopBar */
  .astryx-app-shell__auto-mobile-top-bar {
    display: flex;
    align-items: center;
    height: var(--spacing-12);
    padding-inline: var(--spacing-2);
  }

  /* src/AppShell/AppShell.tsx :: headerSticky */
  .astryx-app-shell__header-sticky {
    position: sticky;
    top: 0;
    z-index: 1;
  }

  /* src/AppShell/AppShell.tsx :: headerSafeAreaTop */
  .astryx-app-shell__header-safe-area-top {
    padding-top: env(safe-area-inset-top, 0px);
  }

  /* src/AppShell/AppShell.tsx :: headerSafeAreaSides */
  .astryx-app-shell__header-safe-area-sides {
    padding-inline-start: env(safe-area-inset-left, 0px);
    padding-inline-end: env(safe-area-inset-right, 0px);
  }
  .astryx-app-shell__header-safe-area-sides:is([dir='rtl'] *) {
    padding-inline-start: env(safe-area-inset-right, 0px);
    padding-inline-end: env(safe-area-inset-left, 0px);
  }

  /* src/AppShell/AppShell.tsx :: headerStickyBelowTopInset */
  .astryx-app-shell__header-sticky-below-top-inset {
    top: env(safe-area-inset-top, 0px);
  }

  /* src/AppShell/AppShell.tsx :: mainSafeAreaEnd */
  .astryx-app-shell__main-safe-area-end {
    padding-bottom: calc(var(--container-padding-block-end, 0px) + env(safe-area-inset-bottom, 0px));
  }

  /* src/AppShell/AppShell.tsx :: sideNavSticky */
  .astryx-app-shell__side-nav-sticky {
    flex-shrink: 0;
    overflow: clip;
    position: sticky;
    top: var(--_app-shell-header-height, 0px);
    height: calc(100dvh - var(--_app-shell-header-height, 0px));
    display: flex;
    flex-direction: column;
  }

  /* src/AppShell/AppShell.tsx :: panelAutoFill */
  .astryx-app-shell__panel-auto-fill {
    flex: 1;
    overflow: auto;
  }

  /* src/AppShell/unreadWidthPoint.ts :: sideNavStyles.sm */
  @media not all and (min-width: 640px) {
    .astryx-app-shell-sidenav.astryx-app-shell__side-nav-styles-sm {
      display: none;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: sideNavStyles.md */
  @media not all and (min-width: 768px) {
    .astryx-app-shell-sidenav.astryx-app-shell__side-nav-styles-md {
      display: none;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: sideNavStyles.lg */
  @media not all and (min-width: 1024px) {
    .astryx-app-shell-sidenav.astryx-app-shell__side-nav-styles-lg {
      display: none;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: sideNavStyles.xl */
  @media not all and (min-width: 1280px) {
    .astryx-app-shell-sidenav.astryx-app-shell__side-nav-styles-xl {
      display: none;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: sideNavStyles.2xl */
  @media not all and (min-width: 1536px) {
    .astryx-app-shell-sidenav.astryx-app-shell__side-nav-styles-2xl {
      display: none;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: cornerStyles.sm */
  .astryx-app-shell__corner-styles-sm {
    border-start-start-radius: var(--radius-page);
  }
  @media not all and (min-width: 640px) {
    .astryx-app-shell__corner-styles-sm {
      border-start-start-radius: 0;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: cornerStyles.md */
  .astryx-app-shell__corner-styles-md {
    border-start-start-radius: var(--radius-page);
  }
  @media not all and (min-width: 768px) {
    .astryx-app-shell__corner-styles-md {
      border-start-start-radius: 0;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: cornerStyles.lg */
  .astryx-app-shell__corner-styles-lg {
    border-start-start-radius: var(--radius-page);
  }
  @media not all and (min-width: 1024px) {
    .astryx-app-shell__corner-styles-lg {
      border-start-start-radius: 0;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: cornerStyles.xl */
  .astryx-app-shell__corner-styles-xl {
    border-start-start-radius: var(--radius-page);
  }
  @media not all and (min-width: 1280px) {
    .astryx-app-shell__corner-styles-xl {
      border-start-start-radius: 0;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: cornerStyles.2xl */
  .astryx-app-shell__corner-styles-2xl {
    border-start-start-radius: var(--radius-page);
  }
  @media not all and (min-width: 1536px) {
    .astryx-app-shell__corner-styles-2xl {
      border-start-start-radius: 0;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: topNavRegionStyles.sm */
  .astryx-app-shell__top-nav-region-styles-sm:is(.astryx-top-nav__start-content, .astryx-top-nav__center-content) {
    display: flex;
  }
  @media not all and (min-width: 640px) {
    .astryx-app-shell__top-nav-region-styles-sm:is(.astryx-top-nav__start-content, .astryx-top-nav__center-content) {
      display: none;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: topNavRegionStyles.md */
  .astryx-app-shell__top-nav-region-styles-md:is(.astryx-top-nav__start-content, .astryx-top-nav__center-content) {
    display: flex;
  }
  @media not all and (min-width: 768px) {
    .astryx-app-shell__top-nav-region-styles-md:is(.astryx-top-nav__start-content, .astryx-top-nav__center-content) {
      display: none;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: topNavRegionStyles.lg */
  .astryx-app-shell__top-nav-region-styles-lg:is(.astryx-top-nav__start-content, .astryx-top-nav__center-content) {
    display: flex;
  }
  @media not all and (min-width: 1024px) {
    .astryx-app-shell__top-nav-region-styles-lg:is(.astryx-top-nav__start-content, .astryx-top-nav__center-content) {
      display: none;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: topNavRegionStyles.xl */
  .astryx-app-shell__top-nav-region-styles-xl:is(.astryx-top-nav__start-content, .astryx-top-nav__center-content) {
    display: flex;
  }
  @media not all and (min-width: 1280px) {
    .astryx-app-shell__top-nav-region-styles-xl:is(.astryx-top-nav__start-content, .astryx-top-nav__center-content) {
      display: none;
    }
  }

  /* src/AppShell/unreadWidthPoint.ts :: topNavRegionStyles.2xl */
  .astryx-app-shell__top-nav-region-styles-2xl:is(.astryx-top-nav__start-content, .astryx-top-nav__center-content) {
    display: flex;
  }
  @media not all and (min-width: 1536px) {
    .astryx-app-shell__top-nav-region-styles-2xl:is(.astryx-top-nav__start-content, .astryx-top-nav__center-content) {
      display: none;
    }
  }

}
</style>
