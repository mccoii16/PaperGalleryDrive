export type GalleryStatus = 'draft' | 'published' | 'expired' | 'archived';

export type AccessMode = 'unlisted' | 'password' | 'private';

export type GalleryLayoutMode =
  | 'masonry'
  | 'grid'
  | 'justified'
  | 'minimal'
  | 'editorial'
  | 'spotlight'
  | 'mosaic'
  | 'classic'
  | 'photostrip';

export type Phase4ALayoutType = 'masonry' | 'grid' | 'justified' | 'minimal';

export type StudioGalleryLayoutType =
  | 'masonry'
  | 'grid'
  | 'justified'
  | 'minimal'
  | 'editorial'
  | 'spotlight';

export type UniformGridAspectRatio = '1:1' | '4:5' | '3:2' | '16:9';

export type UniformGridImageFit = 'fill' | 'fit';

export type GalleryWidthPreset = 'full' | 'wide' | 'standard' | 'narrow';

export type PhotoBorderThickness = 'none' | 'thin' | 'medium';

export type PhotoShadowStyle = 'none' | 'subtle' | 'soft' | 'elevated';

export type EditorialStyle = 'balanced' | 'asymmetric' | 'spacious';

export type EditorialEmphasis = 'subtle' | 'moderate' | 'dramatic';

export type EditorialImageDisplay = 'preserve' | 'fill';

export type SpotlightFrequency = 4 | 6 | 8 | 12;

export type SpotlightWidthPreset = 'full' | '85' | '70';

export type SpotlightAlignment = 'center' | 'left' | 'right' | 'alternating';

export type SpotlightSupportingLayout = 'masonry' | 'grid' | 'justified';

export interface GalleryLayoutConfig {
  /** Gallery container width preset (Full Width, Wide, Standard, Narrow). */
  widthPreset?: GalleryWidthPreset;
  /** Desktop column count (1-6) for Masonry and Uniform Grid. */
  desktopColumns?: number;
  /** Tablet column count (1-4) for Masonry and Uniform Grid. */
  tabletColumns?: number;
  /** Mobile column count (1-3) for Masonry and Uniform Grid. */
  mobileColumns?: number;
  /** Horizontal outer gallery margin in pixels (0-80px; gracefully capped on narrow mobile screens). */
  outerMarginPx?: number;
  /** Optional photo frame border thickness. */
  borderThickness?: PhotoBorderThickness;
  /** Whether border color tracks the active theme or uses a custom color. */
  borderColorMode?: 'theme' | 'custom';
  /** Custom hex border color when borderColorMode === 'custom'. */
  borderColor?: string;
  /** Optional photo elevation shadow preset. */
  shadow?: PhotoShadowStyle;
  /** Thumbnail aspect ratio for Uniform Grid layout. */
  gridAspectRatio?: UniformGridAspectRatio;
  /** Thumbnail image scaling mode (Fill vs Fit) for Uniform Grid layout. */
  gridImageFit?: UniformGridImageFit;
  /** Target visual row height (160-420px) for Justified layout. */
  justifiedRowHeightPx?: number;
  /** Maximum photograph width (560-1200px) for Minimal layout. */
  minimalMaxWidthPx?: number;
  /** Phase 4B — Editorial composition pacing style. */
  editorialStyle?: EditorialStyle;
  /** Phase 4B — Editorial visual contrast between featured and supporting frames. */
  editorialEmphasis?: EditorialEmphasis;
  /** Phase 4B — Vertical spacing between editorial compositions (0-120px). */
  editorialSectionSpacingPx?: number;
  /** Phase 4B — Editorial image display mode ('preserve' original ratio or 'fill' frame). */
  editorialImageDisplay?: EditorialImageDisplay;
  /** Phase 4B — Spotlight cadence (every 4, 6, 8, or 12 photographs). */
  spotlightFrequency?: SpotlightFrequency;
  /** Phase 4B — Spotlight frame width ('full', '85', or '70'). */
  spotlightWidth?: SpotlightWidthPreset;
  /** Phase 4B — Spotlight horizontal alignment ('center', 'left', 'right', or 'alternating'). */
  spotlightAlignment?: SpotlightAlignment;
  /** Phase 4B — Layout used for supporting photographs between spotlights. */
  spotlightSupportingLayout?: SpotlightSupportingLayout;
  /** Phase 4B — Whether the gallery starts immediately with photograph 1 as a spotlight. */
  spotlightStartWithSpotlight?: boolean;
  /** Phase 4B — Vertical spacing around spotlight blocks (0-120px). */
  spotlightSpacingPx?: number;
}

// Phase 4C — Creative Storytelling System types
export type StoryBlockType =
  | 'featured-photo'
  | 'chapter-title'
  | 'personal-message'
  | 'quote'
  | 'divider'
  | 'spacer';

export type StoryPlacementAnchor = 'start' | 'before-photo' | 'after-photo' | 'end';

export type StoryTextAlignment = 'left' | 'center' | 'right';

export type StoryFeaturedWidth = 'full' | '85' | '70';

export type StoryChapterSize = 'sm' | 'md' | 'lg' | 'display';

export type StoryMessageWidth = 'narrow' | 'medium' | 'wide';

export type StoryTextSize = 'sm' | 'md' | 'lg';

export type StoryDividerStyle = 'line' | 'short-line' | 'dots' | 'diamond';

export type StoryDividerWidth = 'narrow' | 'medium' | 'wide' | 'full';

export interface StoryBlockBase {
  id: string;
  type: StoryBlockType;
  visible: boolean;
  /** Placement anchor for non-photo blocks. Featured photos retain their photo sequence position. */
  placement: StoryPlacementAnchor;
  /** Stable photograph ID (never array index or filename). */
  targetMediaId?: string;
  /** Deterministic sort order among blocks sharing the same placement bucket. */
  order: number;
}

export interface FeaturedPhotoStoryBlock extends StoryBlockBase {
  type: 'featured-photo';
  targetMediaId: string;
  width: StoryFeaturedWidth;
  alignment: StoryTextAlignment;
  caption?: string;
  spacingTopPx: number;
  spacingBottomPx: number;
}

export type StoryChapterNumberingMode = 'roman' | 'numeric' | 'custom' | 'hidden';

export interface ChapterTitleStoryBlock extends StoryBlockBase {
  type: 'chapter-title';
  numberingMode?: StoryChapterNumberingMode;
  overline?: string;
  title: string;
  subtitle?: string;
  alignment: StoryTextAlignment;
  size: StoryChapterSize;
  showDecorativeLine: boolean;
  spacingTopPx: number;
  spacingBottomPx: number;
}

export interface PersonalMessageStoryBlock extends StoryBlockBase {
  type: 'personal-message';
  heading?: string;
  body: string;
  alignment: StoryTextAlignment;
  containerWidth: StoryMessageWidth;
  textSize: StoryTextSize;
  spacingTopPx: number;
  spacingBottomPx: number;
}

export interface QuoteStoryBlock extends StoryBlockBase {
  type: 'quote';
  quote: string;
  attribution?: string;
  fontStyle: 'regular' | 'italic';
  showQuoteMarks: boolean;
  alignment: StoryTextAlignment;
  textSize: StoryTextSize;
  spacingTopPx: number;
  spacingBottomPx: number;
}

export interface DividerStoryBlock extends StoryBlockBase {
  type: 'divider';
  style: StoryDividerStyle;
  width: StoryDividerWidth;
  colorMode: 'theme' | 'accent' | 'custom';
  customColor?: string;
  opacityPct: number;
  spacingTopPx: number;
  spacingBottomPx: number;
}

export interface SpacerStoryBlock extends StoryBlockBase {
  type: 'spacer';
  desktopHeightPx: number;
  mobileHeightPx: number;
  autoScaleMobile: boolean;
}

export type StoryBlock =
  | FeaturedPhotoStoryBlock
  | ChapterTitleStoryBlock
  | PersonalMessageStoryBlock
  | QuoteStoryBlock
  | DividerStoryBlock
  | SpacerStoryBlock;

export interface GalleryStorytellingConfig {
  enabled: boolean;
  blocks: StoryBlock[];
}

// Phase 5A — Professional Photographer Branding & Account Brand Kit types
export type BrandDisplayMode = 'logo-only' | 'name-only' | 'logo-and-name';
export type BrandLogoVariantMode = 'auto' | 'light' | 'dark';
export type BrandLogoSizePreset = 'sm' | 'md' | 'lg' | 'custom';
export type BrandAlignment = 'left' | 'center' | 'right';
export type BrandCoverPlacement = 'above-title' | 'below-description' | 'hidden';
export type BrandCreditPrefixPreset =
  | 'Photography by'
  | 'Captured by'
  | 'A gallery by'
  | 'Presented by'
  | 'custom';
export type BrandCreditPlacement = 'below-cover-description' | 'above-gallery' | 'footer';

export interface BrandLogoAssetRef {
  assetId?: string;
  url: string;
  filename?: string;
  mimeType?: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
}

export interface BrandAccentTargets {
  activeCollection: boolean;
  buttons: boolean;
  links: boolean;
  selectedStates: boolean;
  decorativeAccents: boolean;
}

export interface GalleryBrandingConfig {
  enabled: boolean;
  businessName: string;
  tagline?: string;
  displayMode: BrandDisplayMode;

  lightLogo?: BrandLogoAssetRef | null;
  darkLogo?: BrandLogoAssetRef | null;
  logoVariantMode: BrandLogoVariantMode;
  logoSizePreset: BrandLogoSizePreset;
  logoWidthPx: number; // 40..240
  mobileLogoWidthPx?: number; // 32..180

  showInNav: boolean;
  navAlignment: BrandAlignment;
  showInCover: boolean;
  coverPlacement: BrandCoverPlacement;
  coverAlignment: BrandAlignment;
  showInFooter: boolean;
  footerAlignment: BrandAlignment;

  creditEnabled: boolean;
  creditPrefixPreset: BrandCreditPrefixPreset;
  creditCustomPrefix?: string;
  creditName?: string;
  creditWebsiteUrl?: string;
  creditPlacement: BrandCreditPlacement;

  useBrandAccentColor: boolean;
  brandAccentColor?: string;
  brandAccentTargets: BrandAccentTargets;

  websiteLinkEnabled: boolean;
  websiteUrl?: string;
  websiteOpenInNewTab: boolean;

  sourceMode?: 'custom' | 'brand-kit';
  appliedBrandKitAt?: string;
}

export type FooterLayoutStyle = 'minimal' | 'signature' | 'split';

export type FooterClosingMessagePreset =
  | 'thank-you'
  | 'wedding'
  | 'event'
  | 'professional'
  | 'custom';

export interface FooterClosingMessageConfig {
  enabled: boolean;
  preset: FooterClosingMessagePreset;
  heading?: string;
  body: string;
  alignment: BrandAlignment;
  textSize: 'sm' | 'md' | 'lg';
  maxWidth: 'narrow' | 'standard' | 'wide';
}

export type FooterSocialPlatform =
  | 'facebook'
  | 'instagram'
  | 'tiktok'
  | 'youtube'
  | 'pinterest'
  | 'linkedin'
  | 'threads'
  | 'website';

export type FooterSocialIconStyle = 'minimal-outline' | 'solid' | 'circular-outline';
export type FooterSocialIconSize = 'sm' | 'md' | 'lg';

export interface FooterSocialLinkItem {
  id: string;
  platform: FooterSocialPlatform;
  url: string;
  visible: boolean;
}

export interface FooterSocialConfig {
  enabled: boolean;
  links: FooterSocialLinkItem[];
  iconStyle: FooterSocialIconStyle;
  iconSize: FooterSocialIconSize;
  colorMode: 'theme' | 'custom';
  customColor?: string;
}

export type FooterActionType =
  | 'website'
  | 'portfolio'
  | 'booking'
  | 'email'
  | 'phone'
  | 'whatsapp'
  | 'messenger'
  | 'custom';

export type FooterButtonStyle = 'filled' | 'outline' | 'minimal-text';
export type FooterButtonSize = 'sm' | 'md' | 'lg';
export type FooterButtonCorner = 'square' | 'soft' | 'pill';
export type FooterButtonColorMode = 'theme' | 'brand-accent' | 'custom';

export interface FooterActionButtonConfig {
  id: string;
  enabled: boolean;
  label: string;
  actionType: FooterActionType;
  destination: string;
  emailSubject?: string;
  whatsappMessage?: string;
  style: FooterButtonStyle;
  size: FooterButtonSize;
  corner: FooterButtonCorner;
  showIcon: boolean;
  colorMode: FooterButtonColorMode;
  customColor?: string;
}

export interface FooterCopyrightConfig {
  enabled: boolean;
  businessName?: string;
  yearMode: 'auto' | 'custom';
  customYear?: string;
  customText?: string;
  rightsStatement?: string;
}

export type FooterBackgroundMode = 'theme' | 'transparent' | 'custom';
export type FooterDividerStyle = 'none' | 'thin' | 'short-centered';
export type FooterSpacingPreset = 'compact' | 'standard' | 'spacious' | 'custom';
export type FooterContentWidth = 'narrow' | 'standard' | 'wide';

export interface FooterAppearanceConfig {
  backgroundMode: FooterBackgroundMode;
  customBackgroundColor?: string;
  textColorMode: 'theme' | 'custom';
  customTextColor?: string;
  dividerStyle: FooterDividerStyle;
  spacingPreset: FooterSpacingPreset;
  customSpacingPx?: number;
  contentWidth: FooterContentWidth;
  alignment: BrandAlignment;
}

export type FooterBackToTopStyle = 'text-arrow' | 'minimal-arrow' | 'circular-button';
export type FooterBackToTopPlacement = 'footer' | 'floating';

export interface FooterBackToTopConfig {
  enabled: boolean;
  style: FooterBackToTopStyle;
  placement: FooterBackToTopPlacement;
  label?: string;
}

export interface GalleryFooterConfig {
  layout: FooterLayoutStyle;
  closingMessage: FooterClosingMessageConfig;
  social: FooterSocialConfig;
  actionButtons: FooterActionButtonConfig[];
  copyright: FooterCopyrightConfig;
  appearance: FooterAppearanceConfig;
  backToTop: FooterBackToTopConfig;
}

export interface AccountFooterDefaults {
  socialLinks: FooterSocialLinkItem[];
  bookingUrl: string;
  portfolioUrl: string;
  publicContactEmail: string;
  publicPhone: string;
  whatsappNumber: string;
  messengerTarget: string;
  primaryActionLabel: string;
  primaryActionType: FooterActionType;
  secondaryActionLabel: string;
  secondaryActionType: FooterActionType;
  closingHeading: string;
  closingMessage: string;
}

export interface AccountBrandKit {
  businessName: string;
  tagline: string;
  lightLogo?: BrandLogoAssetRef | null;
  darkLogo?: BrandLogoAssetRef | null;
  websiteUrl: string;
  brandAccentColor: string;
  useBrandAccentColor: boolean;
  creditEnabled: boolean;
  creditPrefixPreset: BrandCreditPrefixPreset;
  creditCustomPrefix?: string;
  creditName?: string;
  creditWebsiteUrl?: string;
  creditPlacement: BrandCreditPlacement;
  applyToNewGalleries: boolean;
  /** Phase 5B — Optional reusable footer defaults (never reads private contactEmail) */
  footerDefaults?: AccountFooterDefaults;
  updatedAt?: string;
}

export interface BrandAssetRecord {
  id: string;
  ownerId: string;
  filename: string;
  mimeType: 'image/png' | 'image/webp' | 'image/jpeg';
  sizeBytes: number;
  width?: number;
  height?: number;
  variantHint?: 'light' | 'dark';
  storageFilename: string;
  createdAt: string;
}

export type CoverStyle = 'fullscreen' | 'split' | 'minimal';

export type CoverTemplateId =
  | 'classic'
  | 'cinematic'
  | 'editorial'
  | 'split'
  | 'minimal'
  | 'framed'
  | 'poster'
  | 'immersive';

export type GalleryThemeId =
  | 'amour'
  | 'noir'
  | 'lumiere'
  | 'soleil'
  | 'evergreen'
  | 'velvet'
  | 'blush'
  | 'canvas'
  | 'fiesta'
  | 'monochrome';

export type GalleryFontFamily =
  | 'Cormorant Garamond'
  | 'Playfair Display'
  | 'DM Serif Display'
  | 'Bodoni Moda'
  | 'Marcellus'
  | 'Lora'
  | 'Manrope'
  | 'Inter'
  | 'Montserrat'
  | 'DM Sans'
  | 'Poppins'
  | 'Great Vibes'
  | 'Allura';

export type CoverImageFitMode = 'fill' | 'fit' | 'original' | 'blur-fit';

export type CoverHeightPreset =
  | 'compact'
  | 'standard'
  | 'large'
  | 'cinematic'
  | 'fullscreen'
  | 'custom';

export type CoverNinePointPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'middle-center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export type CoverOverlayType =
  | 'none'
  | 'solid'
  | 'bottom-gradient'
  | 'top-gradient'
  | 'left-gradient'
  | 'right-gradient'
  | 'vignette';

export type CoverPosterBackdrop = 'blur' | 'solid' | 'gradient';

export type CoverTextTransform = 'none' | 'uppercase' | 'capitalize';

export interface CoverTextStyleConfig {
  fontFamily?: GalleryFontFamily;
  fontWeight?: number;
  fontSizePx?: number;
  letterSpacingEm?: number;
  lineHeight?: number;
  textTransform?: CoverTextTransform;
  color?: string;
}

// Phase 3A — Motion & Effects Studio types
export type MotionPresetId =
  | 'still'
  | 'elegant'
  | 'cinematic'
  | 'editorial'
  | 'romantic'
  | 'dynamic';

export type MotionIntensity = 'subtle' | 'moderate' | 'expressive';

export type CoverMotionType =
  | 'none'
  | 'soft-fade'
  | 'cinematic-zoom'
  | 'cinematic-pullback'
  | 'parallax'
  | 'curtain-reveal'
  | 'ken-burns';

export type CoverCurtainDirection = 'left' | 'right' | 'top' | 'bottom';

export type TextMotionType =
  | 'none'
  | 'soft-fade'
  | 'fade-up'
  | 'mask-reveal'
  | 'word-reveal'
  | 'letter-reveal'
  | 'blur-to-focus';

export type GalleryRevealType =
  | 'none'
  | 'staggered-fade'
  | 'soft-rise'
  | 'scale-reveal'
  | 'curtain-reveal'
  | 'alternating-reveal';

export type TileHoverEffect =
  | 'none'
  | 'gentle-zoom'
  | 'soft-shadow'
  | 'floating-lift'
  | 'focus-mode'
  | 'grayscale-to-color'
  | 'subtle-dark-overlay';

export interface CoverMotionConfig {
  type: CoverMotionType;
  durationMs: number;
  intensity: MotionIntensity;
  direction: CoverCurtainDirection;
  delayMs: number;
  playback: 'once' | 'repeat';
}

export interface TextRoleMotionConfig {
  type: TextMotionType;
  durationMs: number;
  delayMs: number;
  staggerMs: number;
  distancePx: number;
}

export interface GalleryRevealMotionConfig {
  type: GalleryRevealType;
  durationMs: number;
  staggerMs: number;
  once: boolean;
}

// Phase 3B — Premium Lightbox & Slideshow customization types
export type LightboxOpenAnimation = 'none' | 'soft-fade' | 'expand-thumbnail';
export type LightboxPhotoTransition = 'none' | 'crossfade' | 'slide' | 'fade-scale';
export type LightboxTransitionSpeed = 'fast' | 'normal' | 'slow';
export type LightboxBackgroundStyle =
  | 'pure-black'
  | 'pure-white'
  | 'match-theme'
  | 'blurred-photo';

export interface LightboxMotionConfig {
  openAnimation: LightboxOpenAnimation;
  photoTransition: LightboxPhotoTransition;
  transitionSpeed: LightboxTransitionSpeed;
  backgroundStyle: LightboxBackgroundStyle;
  blurIntensityPx: number; // 12 - 48
  backdropDarknessPct: number; // 20 - 85
  autoHideControls: boolean;
}

export type SlideshowDurationPresetSec = 3 | 5 | 7 | 10;
export type SlideshowTransitionStyle = 'crossfade' | 'smooth-slide' | 'cinematic';

export interface SlideshowMotionConfig {
  durationSec: SlideshowDurationPresetSec;
  transition: SlideshowTransitionStyle;
  loop: boolean;
  autoHideControls: boolean;
}

export interface GalleryMotionConfig {
  enabled: boolean;
  presetId?: MotionPresetId;
  intensity: MotionIntensity;
  speedMultiplier: number; // 0.6 - 1.6 (higher = brisker, lower = slower)
  disableOnMobile: boolean;
  cover: CoverMotionConfig;
  text: {
    linked: boolean;
    title: TextRoleMotionConfig;
    subtitle: TextRoleMotionConfig;
    support: TextRoleMotionConfig;
  };
  galleryReveal: GalleryRevealMotionConfig;
  hoverEffect: TileHoverEffect;
  /** Phase 3B — Optional Photo Viewer (Lightbox) customization */
  lightbox?: LightboxMotionConfig;
  /** Phase 3B — Optional Slideshow customization */
  slideshow?: SlideshowMotionConfig;
}

export type EventCategory =
  | 'Wedding'
  | 'Birthday'
  | 'Corporate event'
  | 'Photobooth'
  | 'Studio session'
  | 'Other';

export type UserRole = 'super_admin' | 'user';

export type AccountStatus = 'active' | 'suspended';

export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'none';

export type BillingInterval = 'none' | 'monthly' | 'annual';

export interface PlanEntitlements {
  maxGalleries: number | null; // null = unlimited
  maxPhotosPerGallery: number | null; // null = unlimited
  allowedLayouts: GalleryLayoutMode[];
  customBranding: boolean;
  removePlatformAttribution: boolean;
  advancedAnalytics: boolean;
  customDomain: boolean;
  videoSupport: boolean;
  galleryExpirationControl: boolean;
  bulkDownloads: boolean;
}

export interface PlanDefinition {
  id: string;
  name: string;
  description: string;
  active: boolean;
  isDefault: boolean;
  priceMonthlyUsd: number;
  priceAnnualUsd: number;
  entitlementVersion: number;
  entitlements: PlanEntitlements;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  normalizedEmail: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
  planId: string;
  subscriptionStatus: SubscriptionStatus;
  billingInterval: BillingInterval;
  subscriptionStartDate: string;
  subscriptionEndDate: string | null;
  entitlementVersion: number;
}

export interface PlatformSettings {
  appName: string;
  brandingTagline: string;
  earlyAccessEnabled: boolean;
  earlyAccessBannerText: string;
  registrationOpen: boolean;
  defaultExpirationDays: number;
  maxZipFiles: number;
  maxZipMb: number;
  supportEmail: string;
  publicBaseUrl: string;
  featuredSampleGalleryId: string | null;
  sampleGalleryIds: string[];
}

export interface DriveFolderAuthorization {
  folderId: string;
  ownerId: string;
  folderName: string;
  status: 'pending' | 'verified';
  verificationToken: string;
  verifiedVia?: 'viewer_link' | 'drive_owner_email' | 'folder_token' | 'legacy_migration';
  createdAt: string;
  verifiedAt: string | null;
}

/**
 * Legacy invitation/membership interfaces preserved non-destructively in storage
 * so historical production records are never deleted during SaaS migration.
 */
export type MembershipStatus = 'active' | 'revoked';

export interface GalleryMembership {
  id: string;
  galleryId: string;
  userId: string;
  status: MembershipStatus;
  accessSource: 'invite_link' | 'access_code' | 'admin_grant' | 'email_invite';
  invitationId?: string;
  grantedBy: string;
  grantedAt: string;
  revokedAt?: string;
  expiresAt?: string;
}

export interface GalleryInvitation {
  id: string;
  galleryId: string;
  label: string;
  tokenHash: string;
  codeHash?: string;
  codePreview?: string;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  maxUses: number;
  usedCount: number;
  status: 'active' | 'revoked';
  restrictedEmail?: string;
  lastRedeemedAt?: string;
}

export interface PendingEmailAssignment {
  id: string;
  galleryId: string;
  email: string;
  normalizedEmail: string;
  status: 'pending' | 'claimed' | 'revoked' | 'expired';
  createdBy: string;
  createdAt: string;
  expiresAt?: string;
  claimedAt?: string;
  claimedByUid?: string;
}

export interface PublicSampleGallerySummary {
  id: string;
  slug: string;
  eventName: string;
  eventDate: string;
  category: EventCategory | '';
  photoCount: number;
}

export interface PublicSiteInfo {
  appName: string;
  brandingTagline: string;
  earlyAccessEnabled: boolean;
  earlyAccessBannerText: string;
  registrationOpen: boolean;
  supportEmail: string;
  businessName: string;
  logoText: string;
  contactEmail: string;
  websiteUrl: string;
  facebookUrl: string;
  messengerUrl: string;
  footerMessage: string;
  featuredSampleGallerySlug?: string;
  sampleGalleries?: PublicSampleGallerySummary[];
}

export interface GalleryDesignConfig {
  // Cover
  coverMediaId: string;
  coverStyle: CoverStyle;
  coverFocalX: number; // 0 - 100
  coverFocalY: number; // 0 - 100
  overlayOpacity: number; // 0 - 75
  titleAlignment: 'left' | 'center' | 'right';
  coverHeight: 'compact' | 'standard' | 'cinema';

  // Phase 1B — Premium Cover Designer (all optional for full backward compatibility)
  coverTemplate?: CoverTemplateId;
  coverSplitMediaPosition?: 'left' | 'right';
  coverImageFit?: CoverImageFitMode;
  coverZoom?: number; // 1.0 - 2.2
  coverMobileMediaId?: string;
  coverMobileFocalX?: number; // 0 - 100
  coverMobileFocalY?: number; // 0 - 100
  coverHeightPreset?: CoverHeightPreset;
  coverCustomHeightVh?: number; // 35 - 100 svh
  coverMobileHeightPreset?: CoverHeightPreset;
  coverMobileCustomHeightVh?: number; // 35 - 100 svh
  coverFrameMarginPx?: number; // 12 - 72
  coverFrameBorder?: boolean;
  coverBackgroundColor?: string;
  coverPosterBackdrop?: CoverPosterBackdrop;

  // Phase 1B — Advanced Cover Text Positioning & Content
  coverTextPosition?: CoverNinePointPosition;
  coverTextAlign?: 'left' | 'center' | 'right';
  coverPaddingX?: number; // 16 - 96 px
  coverPaddingY?: number; // 16 - 96 px
  coverMaxTextWidth?: number; // 320 - 960 px
  coverTitleSubtitleGap?: number; // 4 - 40 px
  coverDisplayTitle?: string;
  coverOverline?: string;
  coverSubtitle?: string;
  coverLocation?: string;
  coverShowOverline?: boolean;
  coverShowTitle?: boolean;
  coverShowSubtitle?: boolean;
  coverShowDate?: boolean;
  coverShowLocation?: boolean;
  coverShowWelcome?: boolean;
  coverWelcomePlacement?: 'cover' | 'below';
  coverShowCta?: boolean;
  coverCtaLabel?: string;
  coverShowScrollIndicator?: boolean;

  // Phase 1B — Independent Cover Typography & Pairing Presets
  coverFontPresetId?: string;
  coverTitleTypography?: CoverTextStyleConfig;
  coverSubtitleTypography?: CoverTextStyleConfig;
  coverSupportTypography?: CoverTextStyleConfig;

  // Phase 1B — Cover Overlays & Contrast
  coverOverlayType?: CoverOverlayType;
  coverOverlayColor?: string;
  coverTextShadow?: boolean;

  // Typography
  headingFont: GalleryFontFamily;
  bodyFont: GalleryFontFamily;
  headingSize: 'sm' | 'md' | 'lg';
  bodySize: 'sm' | 'md';
  headingWeight: 400 | 500 | 600;
  textAlignment: 'left' | 'center';
  headingColor: string;
  bodyColor: string;

  // Appearance
  theme: 'light' | 'dark';
  themePresetId?: GalleryThemeId;
  backgroundColor: string;
  accentColor: string;
  imageSpacing: 'tight' | 'balanced' | 'airy';
  imageSpacingPx?: number;
  imageCornerRadiusPx?: number;
  contentWidth: 'narrow' | 'standard' | 'wide';
  showBranding: boolean;
  showHeader: boolean;
  showFooter: boolean;

  // Layout
  layout: GalleryLayoutMode;

  // Branding & Welcome
  businessName: string;
  logoText: string;
  logoUrl: string;
  websiteUrl: string;
  facebookUrl: string;
  messengerUrl: string;
  bookingCtaEnabled: boolean;
  bookingCtaLabel: string;
  footerMessage: string;
  welcomeMessage: string;
  hidePlatformAttribution?: boolean;
  /**
   * Presentation version for backward compatibility.
   * undefined | 1 = Classic gallery presentation (preserves existing published galleries unchanged).
   * 2 = Gallery Design Studio presentation (applies full Cover, Typography, Color, Spacing, Width & Layout controls).
   */
  designVersion?: 1 | 2;
  /**
   * Phase 3A — Motion & Effects Studio configuration.
   * Optional so existing published galleries preserve legacy behavior untouched.
   */
  motion?: GalleryMotionConfig;
  /**
   * Phase 4A — Advanced Gallery Layout System configuration.
   * Optional so existing published galleries preserve legacy behavior untouched.
   */
  layoutConfig?: GalleryLayoutConfig;
  /**
   * Phase 4C — Creative Storytelling System configuration.
   * Optional and disabled by default so existing galleries remain unchanged.
   */
  storytelling?: GalleryStorytellingConfig;
  /**
   * Phase 5A — Professional Photographer Branding & Identity System configuration.
   * Optional so existing published galleries retain their exact previous presentation.
   */
  branding?: GalleryBrandingConfig;
  /**
   * Phase 5B — Custom Footer & Client Engagement configuration.
   * Optional so existing published galleries retain their exact previous footer presentation.
   */
  footer?: GalleryFooterConfig;
}

export interface GalleryCollection {
  id: string;
  galleryId: string;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface GalleryMediaItem {
  id: string;
  galleryId: string;
  driveFileId?: string;
  filename: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  collectionId: string;
  sortOrder: number;
  hidden: boolean;
  isPhotostrip: boolean;
  takenAt: string;
  thumbUrl: string;
  previewUrl: string;
  stripFrames?: string[];
  stripCaption?: string;
}

export interface GalleryRecord {
  id: string;
  ownerId: string;
  slug: string;
  eventName: string;
  clientName: string;
  eventDate: string; // YYYY-MM-DD or empty if omitted
  category: EventCategory | '';
  description: string;
  status: GalleryStatus;
  accessMode: AccessMode;
  hasPassword: boolean;
  allowIndividualDownload: boolean;
  allowBulkDownload: boolean;
  expiresAt: string; // ISO date string
  photoCount: number;
  driveFolderId: string;
  driveFolderName: string;
  driveLastSyncedAt: string;
  autoSyncEnabled?: boolean;
  isSampleDemo: boolean;
  draftConfig: GalleryDesignConfig;
  publishedConfig: GalleryDesignConfig | null;
  hasUnpublishedChanges: boolean;
  visitsCount: number;
  downloadsCount: number;
  favoritesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FavoriteSubmission {
  id: string;
  galleryId: string;
  galleryName: string;
  sessionKey: string;
  guestName: string;
  guestEmail: string;
  note: string;
  mediaIds: string[];
  filenames: string[];
  isPrintInquiry: boolean;
  createdAt: string;
}

export interface DailyAnalyticsPoint {
  dateKey: string; // YYYY-MM-DD
  galleryId?: string;
  visits: number;
  uniqueSessions: number;
  photoDownloads: number;
  bulkDownloads: number;
  favoritesCount: number;
}

export interface AppSettings {
  businessName: string;
  logoText: string;
  logoUrl: string;
  contactEmail: string;
  websiteUrl: string;
  facebookUrl: string;
  messengerUrl: string;
  footerMessage: string;
  publicBaseUrl: string;
  defaultExpirationDays: number;
  defaultAllowIndividualDownload: boolean;
  defaultAllowBulkDownload: boolean;
  defaultAccessMode?: AccessMode | '';
  defaultAutoSync?: boolean;
  defaultTheme: 'light' | 'dark';
  defaultBackgroundColor: string;
  defaultAccentColor: string;
  defaultHeadingFont: 'Cormorant Garamond' | 'Manrope';
  defaultBodyFont: 'Manrope' | 'Cormorant Garamond';
  hidePlatformAttribution: boolean;
  maxZipFiles: number;
  maxZipMb: number;
  /** Phase 5A — Reusable account-level Photographer Brand Kit */
  brandKit?: AccountBrandKit;
}

export interface DriveProviderStatus {
  configured: boolean;
  mode: 'service_account' | 'unconfigured';
  serviceAccountEmailMasked: string | null;
  serviceAccountShareEmail?: string | null;
  lastError: string | null;
  setupSteps: string[];
}

export interface PublicGalleryMediaItem {
  id: string;
  filename: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  collectionId: string;
  sortOrder: number;
  isPhotostrip: boolean;
  takenAt: string;
  thumbUrl: string;
  previewUrl: string;
  fallbackThumbUrl?: string;
  fallbackPreviewUrl?: string;
  downloadUrl: string;
  stripFrames?: string[];
  stripCaption?: string;
}

export interface PublicGalleryResponse {
  status: 'ready' | 'locked' | 'expired' | 'unavailable' | 'auth_required' | 'forbidden';
  message?: string;
  gallery?: {
    id: string;
    slug: string;
    eventName: string;
    eventDate: string;
    category: EventCategory | '';
    description: string;
    accessMode: AccessMode;
    allowIndividualDownload: boolean;
    allowBulkDownload: boolean;
    expiresAt: string;
    photoCount: number;
    config: GalleryDesignConfig;
    collections: Array<{ id: string; name: string; sortOrder: number }>;
    coverPreviewUrl: string;
    maxZipFiles: number;
    maxZipMb: number;
    showPlatformAttribution: boolean;
    isSampleDemo?: boolean;
    autoSyncEnabled?: boolean;
    driveLastSyncedAt?: string;
  };
  media?: PublicGalleryMediaItem[];
  lockedPreview?: {
    eventName: string;
    eventDate: string;
    businessName: string;
    coverPreviewUrl: string;
    theme: 'light' | 'dark';
    accentColor: string;
  };
}

export interface PersistenceStatus {
  mode: 'redis' | 'local_file' | 'ephemeral_tmp';
  persistent: boolean;
  provider: string;
  lastError: string | null;
}

export type PayMongoMode = 'test' | 'live';

export type PaidPackageId = 'freelancer' | 'studio' | 'event-pass';

export type CheckoutBillingPeriod = 'monthly' | 'annual' | 'one_time_60d';

export type BillingOrderStatus = 'pending' | 'paid' | 'canceled' | 'failed' | 'expired';

export interface BillingOrder {
  id: string;
  ownerId: string;
  packageId: PaidPackageId;
  billingPeriod: CheckoutBillingPeriod;
  galleryId: string | null;
  galleryName: string | null;
  amountPhp: number;
  amountCentavos: number;
  currency: 'PHP';
  mode: PayMongoMode;
  status: BillingOrderStatus;
  checkoutSessionId: string | null;
  checkoutUrl: string | null;
  paymentId: string | null;
  paymentMethod: string | null;
  grantedAccessStartAt: string | null;
  grantedAccessEndAt: string | null;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
}

export interface BillingPayment {
  id: string;
  orderId: string;
  ownerId: string;
  packageId: PaidPackageId;
  billingPeriod: CheckoutBillingPeriod;
  galleryId: string | null;
  paymongoPaymentId: string;
  paymongoEventId: string | null;
  checkoutSessionId: string;
  amountPhp: number;
  amountCentavos: number;
  currency: 'PHP';
  mode: PayMongoMode;
  paymentMethod: string | null;
  accessStartAt: string;
  accessEndAt: string;
  paidAt: string;
  createdAt: string;
}

export interface EventPassGrant {
  id: string;
  ownerId: string;
  galleryId: string;
  galleryName: string;
  orderId: string;
  paymentId: string;
  status: 'active' | 'expired';
  startsAt: string;
  expiresAt: string;
  archivedAtExpiry: boolean;
  createdAt: string;
}

export interface WorkspaceBillingSummary {
  effectivePlanId: string;
  effectivePlanName: string;
  isGrandfatheredEarlyAccess: boolean;
  canRemoveAttribution: boolean;
  activeGalleriesCount: number;
  baseActiveGalleriesCount: number;
  draftGalleriesCount: number;
  archivedGalleriesCount: number;
  activeGalleriesLimit: number | null;
  activeEventPassesCount: number;
  isOverFreeLimitAfterExpiry: boolean;
  paidThroughAt: string | null;
  lastExpiredPlanId: string | null;
  lastExpiredAt: string | null;
  billingMode: PayMongoMode;
  paymongoConfigured: boolean;
  paymentMethods: string[];
  activeEventPasses: EventPassGrant[];
  expiredEventPasses: EventPassGrant[];
  orders: BillingOrder[];
  payments: BillingPayment[];
  rolloutPolicy: {
    newSignupsDefaultPlanId: string;
    existingEarlyAccessPolicy: string;
    prepaidRenewalPolicy: string;
  };
}

export interface ActiveGalleryLimitErrorPayload {
  code: 'ACTIVE_GALLERY_LIMIT_REACHED' | 'FREELANCER_FEATURE_REQUIRED';
  error: string;
  activeCount?: number;
  limit?: number;
  planId?: string;
  galleryId?: string;
  feature?: string;
}

export interface WorkspaceBootstrapPayload {
  userProfile: UserProfile;
  plan: PlanDefinition;
  entitlements: PlanEntitlements;
  billing?: WorkspaceBillingSummary;
  platformSettings: PlatformSettings;
  settings: AppSettings;
  galleries: GalleryRecord[];
  collections: GalleryCollection[];
  media: GalleryMediaItem[];
  favorites: FavoriteSubmission[];
  analytics: DailyAnalyticsPoint[];
  analyticsByGallery?: Record<string, DailyAnalyticsPoint[]>;
  driveAuthorizations: DriveFolderAuthorization[];
  driveStatus: DriveProviderStatus;
  brandAssets?: BrandAssetRecord[];
  persistence?: PersistenceStatus;
}

export type AdminBootstrapPayload = WorkspaceBootstrapPayload;

export interface SuperAdminOverview {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  totalGalleries: number;
  publishedGalleries: number;
  draftGalleries: number;
  totalPhotos: number;
  totalVisits: number;
  totalDownloads: number;
  totalFavorites: number;
  verifiedDriveFolders: number;
  earlyAccessEnabled: boolean;
  registrationOpen: boolean;
  totalFeedbackCount?: number;
  openFeedbackCount?: number;
}

export type FeedbackCategory = 'bug' | 'feature' | 'feedback' | 'other';

export type FeedbackStatus = 'new' | 'under_review' | 'in_progress' | 'resolved' | 'closed';

export interface FeedbackSubmission {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  category: FeedbackCategory;
  subject: string;
  description: string;
  pagePath: string;
  status: FeedbackStatus;
  createdAt: string;
  updatedAt: string;
  updatedByUid?: string | null;
}

export interface SuperAdminUserSummary {
  profile: UserProfile;
  galleryCount: number;
  publishedGalleryCount: number;
  photoCount: number;
  totalVisits: number;
  totalDownloads: number;
}

export interface SuperAdminPaymentGatewayStatus {
  configured: boolean;
  mode: PayMongoMode;
  paymentMethods: string[];
}

export interface SuperAdminSampleCandidate {
  id: string;
  slug: string;
  eventName: string;
  clientName: string;
  eventDate: string;
  category: EventCategory | '';
  status: GalleryStatus;
  accessMode: AccessMode;
  photoCount: number;
  ownerEmail: string;
  ownerName: string;
  isExpired: boolean;
  eligibleAsSample: boolean;
  isSample: boolean;
  isFeaturedSample: boolean;
  coverUrl: string;
}
