// server/apiApp.ts
import express from "express";
import fs3 from "node:fs";
import path4 from "node:path";
import * as archiverNs from "archiver";

// server/store.ts
import crypto2 from "node:crypto";
import fs from "node:fs";
import path2 from "node:path";

// src/utils/galleryUtils.ts
var SUPPORTED_IMAGE_MIME_TYPES = /* @__PURE__ */ new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif"
]);
function extractDriveFolderId(rawInput) {
  const input = rawInput.trim();
  if (!input) {
    return {
      valid: false,
      folderId: null,
      error: "Please paste your Google Drive folder link."
    };
  }
  if (/^[a-zA-Z0-9_-]{18,64}$/.test(input)) {
    return { valid: true, folderId: input };
  }
  let parsed;
  try {
    parsed = new URL(input);
  } catch {
    return {
      valid: false,
      folderId: null,
      error: "This doesn't look like a Google Drive folder link. Please check the link and try again."
    };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      valid: false,
      folderId: null,
      error: "This doesn't look like a Google Drive folder link. Please check the link and try again."
    };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (hostname !== "drive.google.com" && hostname !== "www.drive.google.com") {
    return {
      valid: false,
      folderId: null,
      error: "This doesn't look like a Google Drive folder link. Please check the link and try again."
    };
  }
  if (parsed.pathname.includes("/file/d/") || parsed.pathname.includes("/uc") || parsed.pathname.includes("/thumbnail")) {
    return {
      valid: false,
      folderId: null,
      error: "This link opens a single photo. Please copy the link to the folder containing your photos instead."
    };
  }
  const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]{10,64})/);
  if (folderMatch && folderMatch[1]) {
    return { valid: true, folderId: folderMatch[1] };
  }
  const queryId = parsed.searchParams.get("id");
  if (queryId && /^[a-zA-Z0-9_-]{10,64}$/.test(queryId)) {
    return { valid: true, folderId: queryId };
  }
  return {
    valid: false,
    folderId: null,
    error: "This doesn't look like a Google Drive folder link. Please check the link and try again."
  };
}
function isGalleryExpired(expiresAt, now = /* @__PURE__ */ new Date()) {
  const expiryMs = Date.parse(expiresAt);
  if (Number.isNaN(expiryMs)) return false;
  return expiryMs < now.getTime();
}
function addDaysIso(days, from = /* @__PURE__ */ new Date()) {
  const d = new Date(from.getTime() + days * 24 * 60 * 60 * 1e3);
  return d.toISOString();
}
function normalizePublicBaseUrl(rawUrl) {
  let candidate = (rawUrl || "").trim().replace(/^["']|["']$/g, "").trim();
  if (!candidate) return "";
  try {
    let parsed = new URL(candidate);
    if ((parsed.hostname === "www.google.com" || parsed.hostname === "google.com") && parsed.pathname === "/url") {
      const target = parsed.searchParams.get("q") || parsed.searchParams.get("url");
      if (target) {
        candidate = target.trim();
        parsed = new URL(candidate);
      }
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "";
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.origin}${cleanPath}`;
  } catch {
    return "";
  }
}
var DEFAULT_PUBLIC_GALLERY_BASE_URL = "https://piclaya.com";
function isLegacyPublicGalleryHost(rawUrl) {
  const normalized = normalizePublicBaseUrl(rawUrl || "");
  if (!normalized) return false;
  try {
    const hostname = new URL(normalized).hostname.toLowerCase();
    return hostname === "paper-gallery-drive.vercel.app" || hostname.endsWith(".paper-gallery-drive.vercel.app") || hostname.endsWith(".vercel.app") && (hostname.includes("paper-gallery") || hostname.includes("paper-drive"));
  } catch {
    return false;
  }
}
function createDefaultDesignConfig(settings, coverMediaId = "") {
  const isDark = settings.defaultTheme === "dark";
  return {
    coverMediaId,
    coverStyle: "split",
    coverFocalX: 50,
    coverFocalY: 42,
    overlayOpacity: 34,
    titleAlignment: "left",
    coverHeight: "standard",
    headingFont: settings.defaultHeadingFont || "Cormorant Garamond",
    bodyFont: settings.defaultBodyFont || "Manrope",
    headingSize: "lg",
    bodySize: "md",
    headingWeight: 400,
    textAlignment: "left",
    headingColor: isDark ? "#FFFAF6" : "#142D2B",
    bodyColor: isDark ? "#D5CFC5" : "#3B5754",
    theme: settings.defaultTheme,
    backgroundColor: settings.defaultBackgroundColor || (isDark ? "#101F1E" : "#F3ECDF"),
    accentColor: settings.defaultAccentColor || "#B84634",
    imageSpacing: "balanced",
    contentWidth: "standard",
    showBranding: true,
    showHeader: true,
    showFooter: true,
    layout: "masonry",
    businessName: settings.businessName,
    logoText: settings.logoText,
    logoUrl: settings.logoUrl,
    websiteUrl: settings.websiteUrl,
    facebookUrl: settings.facebookUrl,
    messengerUrl: settings.messengerUrl,
    bookingCtaEnabled: Boolean(settings.messengerUrl),
    bookingCtaLabel: "Inquire on Messenger",
    footerMessage: settings.footerMessage,
    welcomeMessage: "Thank you for celebrating with us. Browse, favorite, and download your keepsakes below."
  };
}

// src/utils/feedbackUtils.ts
var FEEDBACK_CATEGORIES = [
  {
    value: "bug",
    label: "Report a bug",
    description: "Something is broken, stuck, or behaving unexpectedly."
  },
  {
    value: "feature",
    label: "Suggest a feature",
    description: "Share an idea that would improve your workflow."
  },
  {
    value: "feedback",
    label: "Share feedback",
    description: "Tell us what is working well or what feels confusing."
  },
  {
    value: "other",
    label: "Other",
    description: "General questions, limit requests, or anything else."
  }
];
var FEEDBACK_STATUSES = [
  { value: "new", label: "New" },
  { value: "under_review", label: "Under Review" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" }
];
var VALID_FEEDBACK_CATEGORIES = new Set(
  FEEDBACK_CATEGORIES.map((c) => c.value)
);
var VALID_FEEDBACK_STATUSES = new Set(
  FEEDBACK_STATUSES.map((s) => s.value)
);
var FEEDBACK_SUBJECT_MIN = 3;
var FEEDBACK_SUBJECT_MAX = 120;
var FEEDBACK_DESCRIPTION_MIN = 10;
var FEEDBACK_DESCRIPTION_MAX = 2e3;
function isFeedbackCategory(value) {
  return typeof value === "string" && VALID_FEEDBACK_CATEGORIES.has(value);
}
function isFeedbackStatus(value) {
  return typeof value === "string" && VALID_FEEDBACK_STATUSES.has(value);
}
function sanitizeFeedbackPagePath(rawPath) {
  if (typeof rawPath !== "string") return "/dashboard";
  const trimmed = rawPath.trim();
  if (!trimmed) return "/dashboard";
  let pathname = trimmed;
  if (/^https?:\/\//i.test(pathname)) {
    try {
      pathname = new URL(pathname).pathname;
    } catch {
      return "/dashboard";
    }
  }
  pathname = pathname.split(/[?#]/)[0] || "/dashboard";
  pathname = pathname.replace(/[\u0000-\u001F\u007F\s]+/g, "");
  pathname = pathname.replace(/\.\.+/g, "").replace(/\/{2,}/g, "/");
  if (!pathname.startsWith("/")) {
    pathname = `/${pathname}`;
  }
  if (pathname.length > 160) {
    pathname = pathname.slice(0, 160);
  }
  return pathname || "/dashboard";
}
function validateFeedbackInput(input) {
  if (!isFeedbackCategory(input.category)) {
    return { ok: false, error: "Please choose a feedback category." };
  }
  const subject = typeof input.subject === "string" ? input.subject.trim().replace(/\s+/g, " ") : "";
  if (subject.length < FEEDBACK_SUBJECT_MIN) {
    return {
      ok: false,
      error: `Please enter a short subject (at least ${FEEDBACK_SUBJECT_MIN} characters).`
    };
  }
  if (subject.length > FEEDBACK_SUBJECT_MAX) {
    return {
      ok: false,
      error: `Subject must be ${FEEDBACK_SUBJECT_MAX} characters or fewer.`
    };
  }
  const description = typeof input.description === "string" ? input.description.trim() : "";
  if (description.length < FEEDBACK_DESCRIPTION_MIN) {
    return {
      ok: false,
      error: `Please share a few more details (at least ${FEEDBACK_DESCRIPTION_MIN} characters).`
    };
  }
  if (description.length > FEEDBACK_DESCRIPTION_MAX) {
    return {
      ok: false,
      error: `Description must be ${FEEDBACK_DESCRIPTION_MAX} characters or fewer.`
    };
  }
  return {
    ok: true,
    data: {
      category: input.category,
      subject,
      description
    }
  };
}

// src/utils/galleryFonts.ts
var CURATED_GALLERY_FONTS = [
  // SERIF
  {
    id: "Cormorant Garamond",
    label: "Cormorant Garamond",
    category: "serif",
    weights: [400, 500, 600],
    cssStack: '"Cormorant Garamond", Georgia, "Times New Roman", serif',
    googleSpec: "Cormorant+Garamond:wght@400;500;600",
    sampleText: "Timeless Editorial",
    preloaded: true
  },
  {
    id: "Playfair Display",
    label: "Playfair Display",
    category: "serif",
    weights: [400, 500, 600, 700],
    cssStack: '"Playfair Display", Georgia, serif',
    googleSpec: "Playfair+Display:wght@400;500;600;700",
    sampleText: "Classic Romance"
  },
  {
    id: "DM Serif Display",
    label: "DM Serif Display",
    category: "serif",
    weights: [400],
    cssStack: '"DM Serif Display", Georgia, serif',
    googleSpec: "DM+Serif+Display:wght@400",
    sampleText: "Sculpted High Contrast"
  },
  {
    id: "Bodoni Moda",
    label: "Bodoni Moda",
    category: "serif",
    weights: [400, 500, 600, 700],
    cssStack: '"Bodoni Moda", Georgia, serif',
    googleSpec: "Bodoni+Moda:opsz,wght@6..96,400;6..96,500;6..96,600;6..96,700",
    sampleText: "Luxury Monograph"
  },
  {
    id: "Marcellus",
    label: "Marcellus",
    category: "serif",
    weights: [400],
    cssStack: '"Marcellus", Georgia, serif',
    googleSpec: "Marcellus:wght@400",
    sampleText: "Refined Inscription"
  },
  {
    id: "Lora",
    label: "Lora",
    category: "serif",
    weights: [400, 500, 600, 700],
    cssStack: '"Lora", Georgia, serif',
    googleSpec: "Lora:wght@400;500;600;700",
    sampleText: "Warm Contemporary Serif"
  },
  // SANS SERIF
  {
    id: "Manrope",
    label: "Manrope",
    category: "sans",
    weights: [400, 500, 600, 700],
    cssStack: '"Manrope", "Inter", system-ui, sans-serif',
    googleSpec: "Manrope:wght@400;500;600;700",
    sampleText: "Modern Studio Sans",
    preloaded: true
  },
  {
    id: "Inter",
    label: "Inter",
    category: "sans",
    weights: [400, 500, 600, 700],
    cssStack: '"Inter", system-ui, sans-serif',
    googleSpec: "Inter:wght@400;500;600;700",
    sampleText: "Crisp Swiss Clarity",
    preloaded: true
  },
  {
    id: "Montserrat",
    label: "Montserrat",
    category: "sans",
    weights: [400, 500, 600, 700],
    cssStack: '"Montserrat", system-ui, sans-serif',
    googleSpec: "Montserrat:wght@400;500;600;700",
    sampleText: "Geometric Architectural"
  },
  {
    id: "DM Sans",
    label: "DM Sans",
    category: "sans",
    weights: [400, 500, 600, 700],
    cssStack: '"DM Sans", system-ui, sans-serif',
    googleSpec: "DM+Sans:wght@400;500;600;700",
    sampleText: "Clean Studio Grotesque"
  },
  {
    id: "Poppins",
    label: "Poppins",
    category: "sans",
    weights: [400, 500, 600, 700],
    cssStack: '"Poppins", system-ui, sans-serif',
    googleSpec: "Poppins:wght@400;500;600;700",
    sampleText: "Balanced Geometric"
  },
  // SCRIPT
  {
    id: "Great Vibes",
    label: "Great Vibes",
    category: "script",
    weights: [400],
    cssStack: '"Great Vibes", "Cormorant Garamond", cursive',
    googleSpec: "Great+Vibes:wght@400",
    sampleText: "Isabella & Mateo"
  },
  {
    id: "Allura",
    label: "Allura",
    category: "script",
    weights: [400],
    cssStack: '"Allura", "Cormorant Garamond", cursive',
    googleSpec: "Allura:wght@400",
    sampleText: "Forever Begins"
  }
];
var FONT_MAP = new Map(
  CURATED_GALLERY_FONTS.map((spec) => [spec.id, spec])
);

// src/utils/galleryDesignStudio.ts
function parseHexColor(raw) {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    return [r, g, b];
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return [r, g, b];
  }
  return null;
}
function normalizeHexColor(raw, fallback) {
  const rgb = parseHexColor(raw);
  if (!rgb) return fallback;
  return `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

// src/utils/footerEngine.ts
var MAX_FOOTER_ACTION_BUTTONS = 2;
var MAX_FOOTER_SOCIAL_LINKS = 12;
var VALID_LAYOUTS = /* @__PURE__ */ new Set(["minimal", "signature", "split"]);
var VALID_CLOSING_PRESETS = /* @__PURE__ */ new Set([
  "thank-you",
  "wedding",
  "event",
  "professional",
  "custom"
]);
var VALID_ALIGNMENTS = /* @__PURE__ */ new Set(["left", "center", "right"]);
var VALID_TEXT_SIZES = /* @__PURE__ */ new Set(["sm", "md", "lg"]);
var VALID_WIDTHS = /* @__PURE__ */ new Set(["narrow", "standard", "wide"]);
var VALID_SOCIAL_PLATFORMS = /* @__PURE__ */ new Set([
  "facebook",
  "instagram",
  "tiktok",
  "youtube",
  "pinterest",
  "linkedin",
  "threads",
  "website"
]);
var VALID_SOCIAL_STYLES = /* @__PURE__ */ new Set(["minimal-outline", "solid", "circular-outline"]);
var VALID_ACTION_TYPES = /* @__PURE__ */ new Set([
  "website",
  "portfolio",
  "booking",
  "email",
  "phone",
  "whatsapp",
  "messenger",
  "custom"
]);
var VALID_BTN_STYLES = /* @__PURE__ */ new Set(["filled", "outline", "minimal-text"]);
var VALID_BTN_CORNERS = /* @__PURE__ */ new Set(["square", "soft", "pill"]);
var VALID_BTN_COLORS = /* @__PURE__ */ new Set(["theme", "brand-accent", "custom"]);
var VALID_BG_MODES = /* @__PURE__ */ new Set(["theme", "transparent", "custom"]);
var VALID_DIVIDERS = /* @__PURE__ */ new Set(["none", "thin", "short-centered"]);
var VALID_SPACINGS = /* @__PURE__ */ new Set(["compact", "standard", "spacious", "custom"]);
var VALID_TOP_STYLES = /* @__PURE__ */ new Set(["text-arrow", "minimal-arrow", "circular-button"]);
var VALID_TOP_PLACEMENTS = /* @__PURE__ */ new Set(["footer", "floating"]);
function clampInt(val, min, max, fallback) {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}
function sanitizeFooterInlineText(raw, maxLength = 120) {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/<\/?[^>]+(>|$)/g, "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}
function sanitizeFooterMultilineText(raw, maxLength = 600) {
  if (typeof raw !== "string") return "";
  return raw.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/<\/?[^>]+(>|$)/g, "").replace(/\n{4,}/g, "\n\n\n").trim().slice(0, maxLength);
}
var UNSAFE_SCHEME_RE = /^(javascript|data|vbscript|file|blob|ftp|about):/i;
function validateSafeFooterWebUrl(raw) {
  if (typeof raw !== "string") {
    return { valid: true, href: "", normalized: "", openInNewTab: true };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, href: "", normalized: "", openInNewTab: true };
  }
  if (trimmed.length > 500) {
    return {
      valid: false,
      href: "",
      normalized: "",
      openInNewTab: true,
      error: "URL is too long (max 500 characters)."
    };
  }
  if (UNSAFE_SCHEME_RE.test(trimmed)) {
    return {
      valid: false,
      href: "",
      normalized: "",
      openInNewTab: true,
      error: "Only https:// or http:// web links are allowed."
    };
  }
  if (/[<>"'\s]/.test(trimmed)) {
    return {
      valid: false,
      href: "",
      normalized: "",
      openInNewTab: true,
      error: "URL cannot contain spaces or invalid characters."
    };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return {
        valid: false,
        href: "",
        normalized: "",
        openInNewTab: true,
        error: "Only https:// or http:// links are supported."
      };
    }
    if (!parsed.hostname || !parsed.hostname.includes(".") || parsed.hostname.startsWith(".") || parsed.hostname.endsWith(".")) {
      return {
        valid: false,
        href: "",
        normalized: "",
        openInNewTab: true,
        error: "Enter a valid web domain (e.g. https://yourstudio.com)."
      };
    }
    return {
      valid: true,
      href: parsed.toString(),
      normalized: parsed.toString(),
      openInNewTab: true
    };
  } catch {
    return {
      valid: false,
      href: "",
      normalized: "",
      openInNewTab: true,
      error: "Enter a valid web address (e.g. https://yourstudio.com)."
    };
  }
}
var SIMPLE_EMAIL_RE = /^[^\s@<>,"'()[\]\\]+@[^\s@<>,"'()[\]\\]+\.[^\s@<>,"'()[\]\\]{2,}$/;
function validateFooterEmail(rawEmail, subject) {
  if (typeof rawEmail !== "string") {
    return { valid: true, href: "", normalized: "", openInNewTab: false };
  }
  const trimmed = rawEmail.trim().replace(/^mailto:/i, "");
  if (!trimmed) {
    return { valid: true, href: "", normalized: "", openInNewTab: false };
  }
  if (trimmed.length > 254 || !SIMPLE_EMAIL_RE.test(trimmed)) {
    return {
      valid: false,
      href: "",
      normalized: "",
      openInNewTab: false,
      error: "Enter a valid email address (e.g. hello@yourstudio.com)."
    };
  }
  const cleanSubject = sanitizeFooterInlineText(subject, 140);
  const href = cleanSubject ? `mailto:${trimmed}?subject=${encodeURIComponent(cleanSubject)}` : `mailto:${trimmed}`;
  return {
    valid: true,
    href,
    normalized: trimmed,
    openInNewTab: false
  };
}
function validateFooterPhone(rawPhone) {
  if (typeof rawPhone !== "string") {
    return { valid: true, href: "", normalized: "", openInNewTab: false };
  }
  const trimmed = rawPhone.trim().replace(/^tel:/i, "");
  if (!trimmed) {
    return { valid: true, href: "", normalized: "", openInNewTab: false };
  }
  if (/[^0-9+\s().-]/.test(trimmed)) {
    return {
      valid: false,
      href: "",
      normalized: "",
      openInNewTab: false,
      error: "Use digits and an optional leading + country code."
    };
  }
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return {
      valid: false,
      href: "",
      normalized: "",
      openInNewTab: false,
      error: "Phone number should contain 7 to 15 digits."
    };
  }
  const dialTarget = `${hasPlus ? "+" : ""}${digits}`;
  return {
    valid: true,
    href: `tel:${dialTarget}`,
    normalized: trimmed.slice(0, 32),
    openInNewTab: false
  };
}
function validateFooterWhatsApp(rawNumberOrUrl, prefilledMessage) {
  if (typeof rawNumberOrUrl !== "string") {
    return { valid: true, href: "", normalized: "", openInNewTab: true };
  }
  const trimmed = rawNumberOrUrl.trim();
  if (!trimmed) {
    return { valid: true, href: "", normalized: "", openInNewTab: true };
  }
  if (UNSAFE_SCHEME_RE.test(trimmed)) {
    return {
      valid: false,
      href: "",
      normalized: "",
      openInNewTab: true,
      error: "Enter an international WhatsApp number (e.g. +63 917 555 0148)."
    };
  }
  let digits = "";
  if (/^https?:\/\/(www\.)?(wa\.me|api\.whatsapp\.com)\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.hostname.toLowerCase().endsWith("wa.me")) {
        digits = parsed.pathname.replace(/\D/g, "");
      } else {
        digits = (parsed.searchParams.get("phone") || "").replace(/\D/g, "");
      }
    } catch {
      digits = "";
    }
  } else {
    if (/[^0-9+\s().-]/.test(trimmed)) {
      return {
        valid: false,
        href: "",
        normalized: "",
        openInNewTab: true,
        error: "Enter an international WhatsApp phone number (digits and optional +)."
      };
    }
    digits = trimmed.replace(/\D/g, "");
  }
  if (digits.length < 7 || digits.length > 15) {
    return {
      valid: false,
      href: "",
      normalized: "",
      openInNewTab: true,
      error: "WhatsApp number should include country code (7\u201315 digits)."
    };
  }
  const cleanMessage = sanitizeFooterInlineText(prefilledMessage, 240);
  const href = cleanMessage ? `https://wa.me/${digits}?text=${encodeURIComponent(cleanMessage)}` : `https://wa.me/${digits}`;
  return {
    valid: true,
    href,
    normalized: trimmed.slice(0, 80),
    openInNewTab: true
  };
}
var MESSENGER_USERNAME_RE = /^[a-zA-Z0-9._-]{2,80}$/;
function validateFooterMessenger(rawTarget) {
  if (typeof rawTarget !== "string") {
    return { valid: true, href: "", normalized: "", openInNewTab: true };
  }
  const trimmed = rawTarget.trim();
  if (!trimmed) {
    return { valid: true, href: "", normalized: "", openInNewTab: true };
  }
  if (UNSAFE_SCHEME_RE.test(trimmed)) {
    return {
      valid: false,
      href: "",
      normalized: "",
      openInNewTab: true,
      error: "Enter a Facebook Page username or valid m.me link."
    };
  }
  const bareHandle = trimmed.replace(/^@/, "");
  if (!trimmed.includes("/") && !trimmed.includes(":") && MESSENGER_USERNAME_RE.test(bareHandle)) {
    return {
      valid: true,
      href: `https://m.me/${encodeURIComponent(bareHandle)}`,
      normalized: bareHandle,
      openInNewTab: true
    };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    const isAllowedHost = host === "m.me" || host === "www.m.me" || host === "messenger.com" || host === "www.messenger.com" || host === "facebook.com" || host === "www.facebook.com" || host === "fb.com" || host === "www.fb.com";
    if (!isAllowedHost || parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return {
        valid: false,
        href: "",
        normalized: "",
        openInNewTab: true,
        error: "Use a Facebook Page username or an m.me / messenger.com link."
      };
    }
    if (!parsed.pathname || parsed.pathname === "/") {
      return {
        valid: false,
        href: "",
        normalized: "",
        openInNewTab: true,
        error: "Include your Facebook Page username after m.me/."
      };
    }
    return {
      valid: true,
      href: parsed.toString(),
      normalized: parsed.toString(),
      openInNewTab: true
    };
  } catch {
    return {
      valid: false,
      href: "",
      normalized: "",
      openInNewTab: true,
      error: "Enter a valid Facebook Page username or m.me link."
    };
  }
}
function resolveFooterActionDestination(button) {
  switch (button.actionType) {
    case "email":
      return validateFooterEmail(button.destination, button.emailSubject);
    case "phone":
      return validateFooterPhone(button.destination);
    case "whatsapp":
      return validateFooterWhatsApp(button.destination, button.whatsappMessage);
    case "messenger":
      return validateFooterMessenger(button.destination);
    case "website":
    case "portfolio":
    case "booking":
    case "custom":
    default:
      return validateSafeFooterWebUrl(button.destination);
  }
}
function hasCustomFooterConfig(config) {
  return Boolean(config && config.footer && typeof config.footer === "object");
}
function createDefaultFooterActionButtons(config) {
  const legacyMessenger = config?.messengerUrl?.trim() || "";
  const legacyBookingEnabled = Boolean(config?.bookingCtaEnabled && legacyMessenger);
  const legacyBookingLabel = sanitizeFooterInlineText(config?.bookingCtaLabel, 48) || "Book a Session";
  return [
    {
      id: "footer-action-1",
      enabled: legacyBookingEnabled,
      label: legacyBookingLabel,
      actionType: legacyMessenger && /m\.me|messenger\.com/i.test(legacyMessenger) ? "messenger" : "booking",
      destination: legacyMessenger,
      emailSubject: "",
      whatsappMessage: "",
      style: "filled",
      size: "md",
      corner: "soft",
      showIcon: true,
      colorMode: "theme",
      customColor: void 0
    },
    {
      id: "footer-action-2",
      enabled: false,
      label: "View Portfolio",
      actionType: "portfolio",
      destination: "",
      emailSubject: "",
      whatsappMessage: "",
      style: "outline",
      size: "md",
      corner: "soft",
      showIcon: false,
      colorMode: "theme",
      customColor: void 0
    }
  ];
}
function createDefaultFooterConfig(config) {
  const legacyLinks = [];
  const fbCheck = validateSafeFooterWebUrl(config?.facebookUrl || "");
  if (fbCheck.valid && fbCheck.normalized) {
    legacyLinks.push({
      id: "social-facebook",
      platform: "facebook",
      url: fbCheck.normalized,
      visible: true
    });
  }
  const webCheck = validateSafeFooterWebUrl(config?.websiteUrl || "");
  if (webCheck.valid && webCheck.normalized) {
    legacyLinks.push({
      id: "social-website",
      platform: "website",
      url: webCheck.normalized,
      visible: true
    });
  }
  const legacyMessage = sanitizeFooterMultilineText(config?.footerMessage || "", 600);
  return {
    layout: "signature",
    closingMessage: {
      enabled: Boolean(legacyMessage),
      preset: "custom",
      heading: "",
      body: legacyMessage,
      alignment: "center",
      textSize: "md",
      maxWidth: "standard"
    },
    social: {
      enabled: legacyLinks.length > 0,
      links: legacyLinks,
      iconStyle: "minimal-outline",
      iconSize: "md",
      colorMode: "theme",
      customColor: void 0
    },
    actionButtons: createDefaultFooterActionButtons(config),
    copyright: {
      enabled: true,
      businessName: "",
      yearMode: "auto",
      customYear: "",
      customText: "",
      rightsStatement: "All rights reserved."
    },
    appearance: {
      backgroundMode: "theme",
      customBackgroundColor: void 0,
      textColorMode: "theme",
      customTextColor: void 0,
      dividerStyle: "thin",
      spacingPreset: "standard",
      customSpacingPx: 64,
      contentWidth: "standard",
      alignment: "center"
    },
    backToTop: {
      enabled: true,
      style: "text-arrow",
      placement: "footer",
      label: "Back to top"
    }
  };
}
function sanitizeSocialLinkItem(raw, index) {
  if (!raw || typeof raw !== "object") return null;
  const platform = typeof raw.platform === "string" && VALID_SOCIAL_PLATFORMS.has(raw.platform) ? raw.platform : "website";
  const rawUrl = typeof raw.url === "string" ? raw.url.trim() : "";
  let safeUrl = "";
  if (rawUrl) {
    const check = validateSafeFooterWebUrl(rawUrl);
    safeUrl = check.valid ? check.normalized : UNSAFE_SCHEME_RE.test(rawUrl) ? "" : rawUrl.slice(0, 500);
  }
  const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim().slice(0, 64) : `social-${platform}-${index + 1}`;
  return {
    id,
    platform,
    url: safeUrl,
    visible: raw.visible !== false
  };
}
function sanitizeActionButtonItem(raw, fallback) {
  if (!raw || typeof raw !== "object") return { ...fallback };
  const actionType = typeof raw.actionType === "string" && VALID_ACTION_TYPES.has(raw.actionType) ? raw.actionType : fallback.actionType;
  const rawDest = typeof raw.destination === "string" ? raw.destination.trim().slice(0, 500) : "";
  const safeDest = UNSAFE_SCHEME_RE.test(rawDest) ? "" : rawDest;
  const style = typeof raw.style === "string" && VALID_BTN_STYLES.has(raw.style) ? raw.style : fallback.style;
  const size = typeof raw.size === "string" && VALID_TEXT_SIZES.has(raw.size) ? raw.size : fallback.size;
  const corner = typeof raw.corner === "string" && VALID_BTN_CORNERS.has(raw.corner) ? raw.corner : fallback.corner;
  const colorMode = typeof raw.colorMode === "string" && VALID_BTN_COLORS.has(raw.colorMode) ? raw.colorMode : fallback.colorMode;
  const customColor = typeof raw.customColor === "string" && parseHexColor(raw.customColor) ? normalizeHexColor(raw.customColor, "#18181B") : void 0;
  return {
    id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim().slice(0, 64) : fallback.id,
    enabled: raw.enabled === true,
    label: sanitizeFooterInlineText(raw.label, 48) || fallback.label,
    actionType,
    destination: safeDest,
    emailSubject: sanitizeFooterInlineText(raw.emailSubject, 140) || void 0,
    whatsappMessage: sanitizeFooterInlineText(raw.whatsappMessage, 240) || void 0,
    style,
    size,
    corner,
    showIcon: raw.showIcon === true,
    colorMode,
    customColor
  };
}
function normalizeFooterConfig(config) {
  const defaults = createDefaultFooterConfig(config || void 0);
  const raw = config?.footer;
  if (!raw || typeof raw !== "object") {
    return defaults;
  }
  const layout = typeof raw.layout === "string" && VALID_LAYOUTS.has(raw.layout) ? raw.layout : defaults.layout;
  const rawMsg = raw.closingMessage || {};
  const closingMessage = {
    enabled: rawMsg.enabled === true,
    preset: typeof rawMsg.preset === "string" && VALID_CLOSING_PRESETS.has(rawMsg.preset) ? rawMsg.preset : "custom",
    heading: sanitizeFooterInlineText(rawMsg.heading, 100) || void 0,
    body: sanitizeFooterMultilineText(rawMsg.body, 600),
    alignment: typeof rawMsg.alignment === "string" && VALID_ALIGNMENTS.has(rawMsg.alignment) ? rawMsg.alignment : "center",
    textSize: typeof rawMsg.textSize === "string" && VALID_TEXT_SIZES.has(rawMsg.textSize) ? rawMsg.textSize : "md",
    maxWidth: typeof rawMsg.maxWidth === "string" && VALID_WIDTHS.has(rawMsg.maxWidth) ? rawMsg.maxWidth : "standard"
  };
  const rawSocial = raw.social || {};
  const rawLinks = Array.isArray(rawSocial.links) ? rawSocial.links : [];
  const socialLinks = [];
  const seenIds = /* @__PURE__ */ new Set();
  for (let i = 0; i < rawLinks.length && socialLinks.length < MAX_FOOTER_SOCIAL_LINKS; i++) {
    const clean = sanitizeSocialLinkItem(rawLinks[i], i);
    if (!clean) continue;
    let uniqueId = clean.id;
    while (seenIds.has(uniqueId)) {
      uniqueId = `${clean.id}-${socialLinks.length + 1}`;
    }
    seenIds.add(uniqueId);
    socialLinks.push({ ...clean, id: uniqueId });
  }
  const socialCustomColor = typeof rawSocial.customColor === "string" && parseHexColor(rawSocial.customColor) ? normalizeHexColor(rawSocial.customColor, "#6E6E7D") : void 0;
  const social = {
    enabled: rawSocial.enabled !== false,
    links: socialLinks,
    iconStyle: typeof rawSocial.iconStyle === "string" && VALID_SOCIAL_STYLES.has(rawSocial.iconStyle) ? rawSocial.iconStyle : "minimal-outline",
    iconSize: typeof rawSocial.iconSize === "string" && VALID_TEXT_SIZES.has(rawSocial.iconSize) ? rawSocial.iconSize : "md",
    colorMode: rawSocial.colorMode === "custom" && socialCustomColor ? "custom" : "theme",
    customColor: socialCustomColor
  };
  const defaultButtons = createDefaultFooterActionButtons(config || void 0);
  const rawButtons = Array.isArray(raw.actionButtons) ? raw.actionButtons : [];
  const actionButtons = [
    sanitizeActionButtonItem(rawButtons[0], defaultButtons[0]),
    sanitizeActionButtonItem(rawButtons[1], defaultButtons[1])
  ];
  const rawCopy = raw.copyright || {};
  const customYear = typeof rawCopy.customYear === "string" ? rawCopy.customYear.replace(/[^0-9–—-\s]/g, "").trim().slice(0, 16) : "";
  const copyright = {
    enabled: rawCopy.enabled !== false,
    businessName: sanitizeFooterInlineText(rawCopy.businessName, 100) || void 0,
    yearMode: rawCopy.yearMode === "custom" ? "custom" : "auto",
    customYear: customYear || void 0,
    customText: sanitizeFooterInlineText(rawCopy.customText, 160) || void 0,
    rightsStatement: rawCopy.rightsStatement !== void 0 ? sanitizeFooterInlineText(rawCopy.rightsStatement, 80) : "All rights reserved."
  };
  const rawApp = raw.appearance || {};
  const customBg = typeof rawApp.customBackgroundColor === "string" && parseHexColor(rawApp.customBackgroundColor) ? normalizeHexColor(rawApp.customBackgroundColor, "#FAF9F7") : void 0;
  const customText = typeof rawApp.customTextColor === "string" && parseHexColor(rawApp.customTextColor) ? normalizeHexColor(rawApp.customTextColor, "#1C1B1A") : void 0;
  const appearance = {
    backgroundMode: typeof rawApp.backgroundMode === "string" && VALID_BG_MODES.has(rawApp.backgroundMode) ? rawApp.backgroundMode : "theme",
    customBackgroundColor: customBg,
    textColorMode: rawApp.textColorMode === "custom" && customText ? "custom" : "theme",
    customTextColor: customText,
    dividerStyle: typeof rawApp.dividerStyle === "string" && VALID_DIVIDERS.has(rawApp.dividerStyle) ? rawApp.dividerStyle : "thin",
    spacingPreset: typeof rawApp.spacingPreset === "string" && VALID_SPACINGS.has(rawApp.spacingPreset) ? rawApp.spacingPreset : "standard",
    customSpacingPx: clampInt(rawApp.customSpacingPx, 24, 140, 64),
    contentWidth: typeof rawApp.contentWidth === "string" && VALID_WIDTHS.has(rawApp.contentWidth) ? rawApp.contentWidth : "standard",
    alignment: typeof rawApp.alignment === "string" && VALID_ALIGNMENTS.has(rawApp.alignment) ? rawApp.alignment : "center"
  };
  const rawTop = raw.backToTop || {};
  const backToTop = {
    enabled: rawTop.enabled !== false,
    style: typeof rawTop.style === "string" && VALID_TOP_STYLES.has(rawTop.style) ? rawTop.style : "text-arrow",
    placement: typeof rawTop.placement === "string" && VALID_TOP_PLACEMENTS.has(rawTop.placement) ? rawTop.placement : "footer",
    label: sanitizeFooterInlineText(rawTop.label, 32) || "Back to top"
  };
  return {
    layout,
    closingMessage,
    social,
    actionButtons,
    copyright,
    appearance,
    backToTop
  };
}
function sanitizeFooterConfigForPersistence(config) {
  if (!hasCustomFooterConfig(config)) return void 0;
  const normalized = normalizeFooterConfig(config);
  const sanitizedLinks = normalized.social.links.map((link) => {
    const check = validateSafeFooterWebUrl(link.url);
    return {
      ...link,
      url: check.valid ? check.normalized : ""
    };
  });
  const sanitizedButtons = normalized.actionButtons.slice(0, MAX_FOOTER_ACTION_BUTTONS).map((btn) => {
    const check = resolveFooterActionDestination(btn);
    return {
      ...btn,
      destination: check.valid ? check.normalized : ""
    };
  });
  return {
    ...normalized,
    social: {
      ...normalized.social,
      links: sanitizedLinks
    },
    actionButtons: sanitizedButtons
  };
}
function createEmptyAccountFooterDefaults() {
  return {
    socialLinks: [],
    bookingUrl: "",
    portfolioUrl: "",
    publicContactEmail: "",
    publicPhone: "",
    whatsappNumber: "",
    messengerTarget: "",
    primaryActionLabel: "Book a Session",
    primaryActionType: "booking",
    secondaryActionLabel: "View Portfolio",
    secondaryActionType: "portfolio",
    closingHeading: "",
    closingMessage: ""
  };
}
function normalizeAccountFooterDefaults(raw) {
  const empty = createEmptyAccountFooterDefaults();
  if (!raw || typeof raw !== "object") return empty;
  const socialLinks = [];
  const rawLinks = Array.isArray(raw.socialLinks) ? raw.socialLinks : [];
  for (let i = 0; i < rawLinks.length && socialLinks.length < MAX_FOOTER_SOCIAL_LINKS; i++) {
    const clean = sanitizeSocialLinkItem(rawLinks[i], i);
    if (clean) socialLinks.push(clean);
  }
  const bookingCheck = validateSafeFooterWebUrl(raw.bookingUrl || "");
  const portfolioCheck = validateSafeFooterWebUrl(raw.portfolioUrl || "");
  const emailCheck = validateFooterEmail(raw.publicContactEmail || "");
  const phoneCheck = validateFooterPhone(raw.publicPhone || "");
  const whatsappCheck = validateFooterWhatsApp(raw.whatsappNumber || "");
  const messengerCheck = validateFooterMessenger(raw.messengerTarget || "");
  const primaryActionType = typeof raw.primaryActionType === "string" && VALID_ACTION_TYPES.has(raw.primaryActionType) ? raw.primaryActionType : "booking";
  const secondaryActionType = typeof raw.secondaryActionType === "string" && VALID_ACTION_TYPES.has(raw.secondaryActionType) ? raw.secondaryActionType : "portfolio";
  return {
    socialLinks,
    bookingUrl: bookingCheck.valid ? bookingCheck.normalized : "",
    portfolioUrl: portfolioCheck.valid ? portfolioCheck.normalized : "",
    publicContactEmail: emailCheck.valid ? emailCheck.normalized : "",
    publicPhone: phoneCheck.valid ? phoneCheck.normalized : "",
    whatsappNumber: whatsappCheck.valid ? whatsappCheck.normalized : "",
    messengerTarget: messengerCheck.valid ? messengerCheck.normalized : "",
    primaryActionLabel: sanitizeFooterInlineText(raw.primaryActionLabel, 48) || "Book a Session",
    primaryActionType,
    secondaryActionLabel: sanitizeFooterInlineText(raw.secondaryActionLabel, 48) || "View Portfolio",
    secondaryActionType,
    closingHeading: sanitizeFooterInlineText(raw.closingHeading, 100),
    closingMessage: sanitizeFooterMultilineText(raw.closingMessage, 600)
  };
}
function isAccountFooterDefaultsConfigured(defaults) {
  if (!defaults) return false;
  return Boolean(
    defaults.socialLinks.some((l) => l.visible && l.url.trim()) || defaults.bookingUrl.trim() || defaults.portfolioUrl.trim() || defaults.publicContactEmail.trim() || defaults.publicPhone.trim() || defaults.whatsappNumber.trim() || defaults.messengerTarget.trim() || defaults.closingHeading.trim() || defaults.closingMessage.trim()
  );
}
function resolveDefaultDestinationForActionType(type, defaults, brandWebsiteUrl) {
  switch (type) {
    case "booking":
      return defaults.bookingUrl;
    case "portfolio":
      return defaults.portfolioUrl;
    case "website":
      return brandWebsiteUrl;
    case "email":
      return defaults.publicContactEmail;
    case "phone":
      return defaults.publicPhone;
    case "whatsapp":
      return defaults.whatsappNumber;
    case "messenger":
      return defaults.messengerTarget;
    case "custom":
    default:
      return defaults.bookingUrl || defaults.portfolioUrl || brandWebsiteUrl;
  }
}
function buildGalleryFooterPatchFromBrandKit(brandKit, currentConfig) {
  const defaults = normalizeAccountFooterDefaults(brandKit.footerDefaults);
  const currentFooter = normalizeFooterConfig(currentConfig);
  const nextSocialLinks = defaults.socialLinks.filter((l) => l.url.trim()).map((l, idx) => ({
    ...l,
    id: `social-kit-${l.platform}-${idx + 1}`
  }));
  const primaryDest = resolveDefaultDestinationForActionType(
    defaults.primaryActionType,
    defaults,
    brandKit.websiteUrl || ""
  );
  const secondaryDest = resolveDefaultDestinationForActionType(
    defaults.secondaryActionType,
    defaults,
    brandKit.websiteUrl || ""
  );
  const nextButtons = [
    {
      ...currentFooter.actionButtons[0],
      enabled: Boolean(primaryDest),
      label: defaults.primaryActionLabel || "Book a Session",
      actionType: defaults.primaryActionType,
      destination: primaryDest
    },
    {
      ...currentFooter.actionButtons[1],
      enabled: Boolean(secondaryDest && secondaryDest !== primaryDest),
      label: defaults.secondaryActionLabel || "View Portfolio",
      actionType: defaults.secondaryActionType,
      destination: secondaryDest && secondaryDest !== primaryDest ? secondaryDest : ""
    }
  ];
  const hasClosing = Boolean(defaults.closingHeading.trim() || defaults.closingMessage.trim());
  const nextFooter = {
    ...currentFooter,
    closingMessage: hasClosing ? {
      ...currentFooter.closingMessage,
      enabled: true,
      preset: "custom",
      heading: defaults.closingHeading || void 0,
      body: defaults.closingMessage
    } : currentFooter.closingMessage,
    social: nextSocialLinks.length > 0 ? {
      ...currentFooter.social,
      enabled: true,
      links: nextSocialLinks
    } : currentFooter.social,
    actionButtons: nextButtons,
    copyright: {
      ...currentFooter.copyright,
      enabled: true,
      businessName: currentFooter.copyright.businessName || brandKit.businessName || ""
    }
  };
  return {
    showFooter: true,
    footer: nextFooter
  };
}

// src/utils/brandingEngine.ts
var MAX_BRAND_LOGO_BYTES = 2 * 1024 * 1024;
var ALLOWED_BRAND_LOGO_MIME_TYPES = ["image/png", "image/webp", "image/jpeg"];
var BRAND_LOGO_SIZE_PRESETS = [
  { value: "sm", label: "Small", widthPx: 72 },
  { value: "md", label: "Medium", widthPx: 120 },
  { value: "lg", label: "Large", widthPx: 176 },
  { value: "custom", label: "Custom", widthPx: 120 }
];
var DEFAULT_BRAND_ACCENT_TARGETS = {
  activeCollection: true,
  buttons: true,
  links: true,
  selectedStates: true,
  decorativeAccents: true
};
var VALID_DISPLAY_MODES = /* @__PURE__ */ new Set([
  "logo-only",
  "name-only",
  "logo-and-name"
]);
var VALID_VARIANT_MODES = /* @__PURE__ */ new Set(["auto", "light", "dark"]);
var VALID_SIZE_PRESETS = /* @__PURE__ */ new Set(["sm", "md", "lg", "custom"]);
var VALID_ALIGNMENTS2 = /* @__PURE__ */ new Set(["left", "center", "right"]);
var VALID_COVER_PLACEMENTS = /* @__PURE__ */ new Set([
  "above-title",
  "below-description",
  "hidden"
]);
var VALID_CREDIT_PREFIXES = /* @__PURE__ */ new Set([
  "Photography by",
  "Captured by",
  "A gallery by",
  "Presented by",
  "custom"
]);
var VALID_CREDIT_PLACEMENTS = /* @__PURE__ */ new Set([
  "below-cover-description",
  "above-gallery",
  "footer"
]);
function clampInt2(raw, min, max, fallback) {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.round(raw)));
}
function sanitizeBrandPlainText(raw, maxLength) {
  if (typeof raw !== "string") return "";
  return raw.replace(/\r\n?/g, " ").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, maxLength);
}
function validateSafeBrandWebsiteUrl(raw) {
  if (typeof raw !== "string") {
    return { valid: true, normalized: "" };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, normalized: "" };
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return {
      valid: false,
      normalized: "",
      error: "Website URL must start with https:// or http://"
    };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return {
        valid: false,
        normalized: "",
        error: "Website URL must use https:// or http://"
      };
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes(".") || host.startsWith(".") || host.endsWith(".")) {
      return {
        valid: false,
        normalized: "",
        error: "Enter a valid website domain (e.g. https://yourstudio.com)"
      };
    }
    if (/[\s<>"'`]/.test(candidate)) {
      return {
        valid: false,
        normalized: "",
        error: "Website URL contains invalid characters"
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalized: "",
      error: "Enter a valid website URL (e.g. https://yourstudio.com)"
    };
  }
}
function sanitizeBrandLogoRef(raw) {
  if (!raw || typeof raw !== "object") return null;
  const src = raw;
  const rawUrl = typeof src.url === "string" ? src.url.trim() : "";
  if (!rawUrl) return null;
  if (/^(data:|javascript:|vbscript:|blob:)/i.test(rawUrl)) {
    return null;
  }
  const isAuthorizedAssetPath = /^\/api\/brand-assets\/[a-zA-Z0-9_-]{6,120}$/.test(rawUrl);
  let safeUrl = "";
  if (isAuthorizedAssetPath) {
    safeUrl = rawUrl;
  } else {
    const check = validateSafeBrandWebsiteUrl(rawUrl);
    if (!check.valid || !check.normalized) return null;
    safeUrl = check.normalized;
  }
  const assetId = typeof src.assetId === "string" && /^[a-zA-Z0-9_-]{6,120}$/.test(src.assetId.trim()) ? src.assetId.trim() : isAuthorizedAssetPath ? rawUrl.split("/").pop() : void 0;
  const filename = sanitizeBrandPlainText(src.filename, 140) || void 0;
  const mimeType = typeof src.mimeType === "string" && ALLOWED_BRAND_LOGO_MIME_TYPES.includes(
    src.mimeType
  ) ? src.mimeType : void 0;
  const width = typeof src.width === "number" && Number.isFinite(src.width) && src.width > 0 ? Math.round(src.width) : void 0;
  const height = typeof src.height === "number" && Number.isFinite(src.height) && src.height > 0 ? Math.round(src.height) : void 0;
  const sizeBytes = typeof src.sizeBytes === "number" && Number.isFinite(src.sizeBytes) && src.sizeBytes > 0 && src.sizeBytes <= MAX_BRAND_LOGO_BYTES ? Math.round(src.sizeBytes) : void 0;
  return {
    assetId,
    url: safeUrl,
    filename,
    mimeType,
    width,
    height,
    sizeBytes
  };
}
function extractBrandAssetIdsFromBranding(branding) {
  if (!branding) return [];
  const ids = /* @__PURE__ */ new Set();
  const candidates = [branding.lightLogo, branding.darkLogo];
  for (const logo of candidates) {
    if (!logo) continue;
    if (logo.assetId && /^[a-zA-Z0-9_-]{6,120}$/.test(logo.assetId)) {
      ids.add(logo.assetId);
    } else if (typeof logo.url === "string") {
      const match = logo.url.match(/^\/api\/brand-assets\/([a-zA-Z0-9_-]{6,120})$/);
      if (match) ids.add(match[1]);
    }
  }
  return Array.from(ids);
}
function createDefaultBrandingConfig(fromConfig) {
  const businessName = sanitizeBrandPlainText(
    fromConfig?.businessName || fromConfig?.logoText || "",
    100
  );
  const legacyLogo = fromConfig?.logoUrl ? sanitizeBrandLogoRef({ url: fromConfig.logoUrl }) : null;
  const legacyWebsite = validateSafeBrandWebsiteUrl(fromConfig?.websiteUrl || "");
  const hasLegacyBranding = Boolean(
    fromConfig?.showBranding !== false && (businessName || legacyLogo)
  );
  return {
    enabled: hasLegacyBranding,
    businessName,
    tagline: "",
    displayMode: legacyLogo && businessName ? "logo-and-name" : legacyLogo ? "logo-only" : "name-only",
    lightLogo: legacyLogo,
    darkLogo: null,
    logoVariantMode: "auto",
    logoSizePreset: "md",
    logoWidthPx: 120,
    mobileLogoWidthPx: void 0,
    showInNav: fromConfig?.showBranding !== false,
    navAlignment: "left",
    showInCover: false,
    coverPlacement: "above-title",
    coverAlignment: "center",
    showInFooter: fromConfig?.showBranding !== false,
    footerAlignment: "center",
    creditEnabled: false,
    creditPrefixPreset: "Photography by",
    creditCustomPrefix: "",
    creditName: businessName,
    creditWebsiteUrl: legacyWebsite.valid ? legacyWebsite.normalized : "",
    creditPlacement: "footer",
    useBrandAccentColor: false,
    brandAccentColor: void 0,
    brandAccentTargets: { ...DEFAULT_BRAND_ACCENT_TARGETS },
    websiteLinkEnabled: Boolean(legacyWebsite.valid && legacyWebsite.normalized),
    websiteUrl: legacyWebsite.valid ? legacyWebsite.normalized : "",
    websiteOpenInNewTab: true,
    sourceMode: "custom"
  };
}
function normalizeBrandingConfig(config) {
  const defaults = createDefaultBrandingConfig(config);
  const raw = config.branding;
  if (!raw || typeof raw !== "object") {
    return defaults;
  }
  const businessName = sanitizeBrandPlainText(
    raw.businessName !== void 0 ? raw.businessName : defaults.businessName,
    100
  );
  const tagline = sanitizeBrandPlainText(raw.tagline, 140);
  const displayMode = typeof raw.displayMode === "string" && VALID_DISPLAY_MODES.has(raw.displayMode) ? raw.displayMode : defaults.displayMode;
  const lightLogo = sanitizeBrandLogoRef(raw.lightLogo);
  const darkLogo = sanitizeBrandLogoRef(raw.darkLogo);
  const logoVariantMode = typeof raw.logoVariantMode === "string" && VALID_VARIANT_MODES.has(raw.logoVariantMode) ? raw.logoVariantMode : "auto";
  const logoSizePreset = typeof raw.logoSizePreset === "string" && VALID_SIZE_PRESETS.has(raw.logoSizePreset) ? raw.logoSizePreset : "md";
  const presetMeta = BRAND_LOGO_SIZE_PRESETS.find((p) => p.value === logoSizePreset);
  const logoWidthPx = logoSizePreset === "custom" ? clampInt2(raw.logoWidthPx, 40, 240, 120) : presetMeta?.widthPx || 120;
  const mobileLogoWidthPx = typeof raw.mobileLogoWidthPx === "number" && Number.isFinite(raw.mobileLogoWidthPx) ? clampInt2(raw.mobileLogoWidthPx, 32, 180, Math.min(logoWidthPx, 120)) : void 0;
  const navAlignment = typeof raw.navAlignment === "string" && VALID_ALIGNMENTS2.has(raw.navAlignment) ? raw.navAlignment : "left";
  const coverPlacement = typeof raw.coverPlacement === "string" && VALID_COVER_PLACEMENTS.has(raw.coverPlacement) ? raw.coverPlacement : "above-title";
  const coverAlignment = typeof raw.coverAlignment === "string" && VALID_ALIGNMENTS2.has(raw.coverAlignment) ? raw.coverAlignment : "center";
  const footerAlignment = typeof raw.footerAlignment === "string" && VALID_ALIGNMENTS2.has(raw.footerAlignment) ? raw.footerAlignment : "center";
  const creditPrefixPreset = typeof raw.creditPrefixPreset === "string" && VALID_CREDIT_PREFIXES.has(raw.creditPrefixPreset) ? raw.creditPrefixPreset : "Photography by";
  const creditPlacement = typeof raw.creditPlacement === "string" && VALID_CREDIT_PLACEMENTS.has(raw.creditPlacement) ? raw.creditPlacement : "footer";
  const rawTargets = raw.brandAccentTargets || {};
  const brandAccentTargets = {
    activeCollection: rawTargets.activeCollection !== false,
    buttons: rawTargets.buttons !== false,
    links: rawTargets.links !== false,
    selectedStates: rawTargets.selectedStates !== false,
    decorativeAccents: rawTargets.decorativeAccents !== false
  };
  const validBrandAccent = typeof raw.brandAccentColor === "string" && parseHexColor(raw.brandAccentColor) ? normalizeHexColor(raw.brandAccentColor, "#7020F8") : void 0;
  const websiteCheck = validateSafeBrandWebsiteUrl(raw.websiteUrl || "");
  const creditWebsiteCheck = validateSafeBrandWebsiteUrl(raw.creditWebsiteUrl || "");
  return {
    enabled: raw.enabled === true,
    businessName,
    tagline: tagline || void 0,
    displayMode,
    lightLogo,
    darkLogo,
    logoVariantMode,
    logoSizePreset,
    logoWidthPx,
    mobileLogoWidthPx,
    showInNav: raw.showInNav !== false,
    navAlignment,
    showInCover: raw.showInCover === true,
    coverPlacement,
    coverAlignment,
    showInFooter: raw.showInFooter !== false,
    footerAlignment,
    creditEnabled: raw.creditEnabled === true,
    creditPrefixPreset,
    creditCustomPrefix: sanitizeBrandPlainText(raw.creditCustomPrefix, 48) || void 0,
    creditName: sanitizeBrandPlainText(raw.creditName, 100) || void 0,
    creditWebsiteUrl: creditWebsiteCheck.valid && creditWebsiteCheck.normalized ? creditWebsiteCheck.normalized : void 0,
    creditPlacement,
    useBrandAccentColor: raw.useBrandAccentColor === true && Boolean(validBrandAccent),
    brandAccentColor: validBrandAccent,
    brandAccentTargets,
    websiteLinkEnabled: raw.websiteLinkEnabled === true,
    websiteUrl: websiteCheck.valid && websiteCheck.normalized ? websiteCheck.normalized : void 0,
    websiteOpenInNewTab: raw.websiteOpenInNewTab !== false,
    sourceMode: raw.sourceMode === "brand-kit" ? "brand-kit" : "custom",
    appliedBrandKitAt: typeof raw.appliedBrandKitAt === "string" && raw.appliedBrandKitAt.trim() ? raw.appliedBrandKitAt.trim().slice(0, 64) : void 0
  };
}
function createDefaultAccountBrandKit(settings) {
  const businessName = sanitizeBrandPlainText(settings?.businessName || "", 100);
  const websiteCheck = validateSafeBrandWebsiteUrl(settings?.websiteUrl || "");
  const legacyLogo = settings?.logoUrl ? sanitizeBrandLogoRef({ url: settings.logoUrl }) : null;
  const accent = parseHexColor(settings?.defaultAccentColor) ? normalizeHexColor(settings?.defaultAccentColor, "#7020F8") : "#7020F8";
  return {
    businessName,
    tagline: "",
    lightLogo: legacyLogo,
    darkLogo: null,
    websiteUrl: websiteCheck.valid ? websiteCheck.normalized : "",
    brandAccentColor: accent,
    useBrandAccentColor: false,
    creditEnabled: false,
    creditPrefixPreset: "Photography by",
    creditCustomPrefix: "",
    creditName: businessName,
    creditWebsiteUrl: websiteCheck.valid ? websiteCheck.normalized : "",
    creditPlacement: "footer",
    applyToNewGalleries: false
  };
}
function normalizeAccountBrandKit(raw, fallbackSettings) {
  const defaults = createDefaultAccountBrandKit(fallbackSettings);
  if (!raw || typeof raw !== "object") return defaults;
  const businessName = sanitizeBrandPlainText(
    raw.businessName !== void 0 ? raw.businessName : defaults.businessName,
    100
  );
  const tagline = sanitizeBrandPlainText(raw.tagline, 140);
  const websiteCheck = validateSafeBrandWebsiteUrl(raw.websiteUrl ?? defaults.websiteUrl);
  const creditWebsiteCheck = validateSafeBrandWebsiteUrl(raw.creditWebsiteUrl ?? "");
  const accent = parseHexColor(raw.brandAccentColor) ? normalizeHexColor(raw.brandAccentColor, defaults.brandAccentColor) : defaults.brandAccentColor;
  const creditPrefixPreset = typeof raw.creditPrefixPreset === "string" && VALID_CREDIT_PREFIXES.has(raw.creditPrefixPreset) ? raw.creditPrefixPreset : "Photography by";
  const creditPlacement = typeof raw.creditPlacement === "string" && VALID_CREDIT_PLACEMENTS.has(raw.creditPlacement) ? raw.creditPlacement : "footer";
  return {
    businessName,
    tagline,
    lightLogo: sanitizeBrandLogoRef(raw.lightLogo),
    darkLogo: sanitizeBrandLogoRef(raw.darkLogo),
    websiteUrl: websiteCheck.valid ? websiteCheck.normalized : "",
    brandAccentColor: accent,
    useBrandAccentColor: raw.useBrandAccentColor === true,
    creditEnabled: raw.creditEnabled === true,
    creditPrefixPreset,
    creditCustomPrefix: sanitizeBrandPlainText(raw.creditCustomPrefix, 48),
    creditName: sanitizeBrandPlainText(raw.creditName, 100),
    creditWebsiteUrl: creditWebsiteCheck.valid ? creditWebsiteCheck.normalized : "",
    creditPlacement,
    applyToNewGalleries: raw.applyToNewGalleries === true,
    footerDefaults: raw.footerDefaults ? normalizeAccountFooterDefaults(raw.footerDefaults) : void 0,
    updatedAt: typeof raw.updatedAt === "string" && raw.updatedAt.trim() ? raw.updatedAt.trim().slice(0, 64) : void 0
  };
}
function isAccountBrandKitConfigured(kit) {
  if (!kit) return false;
  return Boolean(
    kit.businessName.trim() || kit.lightLogo?.url || kit.darkLogo?.url || kit.tagline.trim() || kit.websiteUrl.trim()
  );
}
function buildGalleryBrandingPatchFromBrandKit(brandKit, currentConfig, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
  const normalizedKit = normalizeAccountBrandKit(brandKit);
  const currentBranding = normalizeBrandingConfig(currentConfig);
  const hasAnyLogo = Boolean(normalizedKit.lightLogo?.url || normalizedKit.darkLogo?.url);
  const hasName = Boolean(normalizedKit.businessName.trim());
  const nextDisplayMode = hasAnyLogo ? hasName ? "logo-and-name" : "logo-only" : "name-only";
  const nextBranding = {
    ...currentBranding,
    enabled: true,
    businessName: normalizedKit.businessName,
    tagline: normalizedKit.tagline || void 0,
    displayMode: nextDisplayMode,
    lightLogo: normalizedKit.lightLogo ? { ...normalizedKit.lightLogo } : null,
    darkLogo: normalizedKit.darkLogo ? { ...normalizedKit.darkLogo } : null,
    logoVariantMode: "auto",
    showInNav: true,
    showInFooter: true,
    creditEnabled: normalizedKit.creditEnabled,
    creditPrefixPreset: normalizedKit.creditPrefixPreset,
    creditCustomPrefix: normalizedKit.creditCustomPrefix || void 0,
    creditName: normalizedKit.creditName || normalizedKit.businessName || void 0,
    creditWebsiteUrl: normalizedKit.creditWebsiteUrl || normalizedKit.websiteUrl || void 0,
    creditPlacement: normalizedKit.creditPlacement,
    useBrandAccentColor: normalizedKit.useBrandAccentColor && Boolean(normalizedKit.brandAccentColor),
    brandAccentColor: normalizedKit.brandAccentColor || currentBranding.brandAccentColor,
    brandAccentTargets: { ...currentBranding.brandAccentTargets },
    websiteLinkEnabled: Boolean(normalizedKit.websiteUrl),
    websiteUrl: normalizedKit.websiteUrl || void 0,
    websiteOpenInNewTab: true,
    sourceMode: "brand-kit",
    appliedBrandKitAt: nowIso
  };
  return {
    showBranding: true,
    businessName: normalizedKit.businessName || currentConfig.businessName,
    logoText: normalizedKit.businessName || currentConfig.logoText,
    logoUrl: normalizedKit.lightLogo?.url || normalizedKit.darkLogo?.url || "",
    websiteUrl: normalizedKit.websiteUrl || "",
    branding: nextBranding
  };
}

// shared/planCatalog.ts
var ROLLOUT_POLICY = {
  newSignupsDefaultPlanId: "free",
  existingEarlyAccessPolicy: "Existing early-access workspaces and published client links remain active on Early Access until a scheduled rollout notice. All new photographer signups start on the Free plan (3 active galleries) with no card required.",
  prepaidRenewalPolicy: "Prepaid periods only \u2014 no automatic recurring charges. Renew manually anytime before or after your access end date."
};
var SERVER_PLAN_CATALOG = {
  free: {
    id: "free",
    name: "Free",
    shortTagline: "Start delivering shoots with zero card or checkout required.",
    activeGalleryLimit: 3,
    isAddOn: false,
    seats: 1,
    monthlyPricePhp: 0,
    annualPricePhp: 0,
    oneTimePricePhp: null,
    eventPassDurationDays: null,
    checkoutEnabled: false,
    implementedPaidBenefits: [],
    plannedFeatures: [
      "Exact filename export for Lightroom culling",
      "Editable English & Filipino delivery messages",
      "Event presets, sneak peeks & photo-number lookup"
    ]
  },
  freelancer: {
    id: "freelancer",
    name: "Freelancer",
    shortTagline: "20 active galleries plus full studio branding for busy solo photographers.",
    activeGalleryLimit: 20,
    isAddOn: false,
    seats: 1,
    monthlyPricePhp: 299,
    annualPricePhp: 2990,
    oneTimePricePhp: null,
    eventPassDurationDays: null,
    checkoutEnabled: true,
    implementedPaidBenefits: [
      "Up to 20 active published galleries (vs. 3 on Free)",
      "Custom studio branding logo & footer across every gallery",
      'Remove "Powered by Piclaya" attribution on client galleries',
      "Extended gallery expiration control & live Google Drive auto-sync"
    ],
    plannedFeatures: [
      "Per-photo editing notes, revision tracking & album proof approval",
      "Scheduled gallery releases, chapter-specific QR codes & Drive access alerts",
      "Reusable shoot packages, gallery-specific booking offers & private deposit/balance records"
    ]
  },
  studio: {
    id: "studio",
    name: "Studio",
    shortTagline: "75 active galleries and 3 team seats for multi-shooter studios.",
    activeGalleryLimit: 75,
    isAddOn: false,
    seats: 3,
    monthlyPricePhp: 699,
    annualPricePhp: 6990,
    oneTimePricePhp: null,
    eventPassDurationDays: null,
    checkoutEnabled: false,
    checkoutDisabledReason: "Studio team seats, class rosters, bulk QR claim cards, and shared inbox are still in development. Checkout opens once these Studio tools launch.",
    implementedPaidBenefits: [],
    plannedFeatures: [
      "3 team seats with roles, job assignments & second-shooter review",
      "Roster-based individual student galleries, bulk QR claim cards & print-lab order exports",
      "Shared inquiry inbox, deadline calendar & monthly studio reports"
    ]
  },
  "event-pass": {
    id: "event-pass",
    name: "Event Pass",
    shortTagline: "1 additional active gallery with Freelancer branding tools for 60 days.",
    activeGalleryLimit: 1,
    isAddOn: true,
    seats: 1,
    monthlyPricePhp: null,
    annualPricePhp: null,
    oneTimePricePhp: 149,
    eventPassDurationDays: 60,
    checkoutEnabled: true,
    implementedPaidBenefits: [
      "Adds 1 dedicated active gallery slot bound to this event for 60 days",
      "Unlocks Freelancer studio branding & attribution removal for that gallery",
      "Auto-archives only this gallery after 60 days while retaining settings, selections, and order records"
    ],
    plannedFeatures: [
      "Scheduled gallery reveal & chapter-specific QR codes",
      "Per-photo editing notes, album proof approval & extra-retouch orders",
      "Drive access alerts & private deposit/balance records"
    ]
  }
};
function formatPhp(amount) {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return rounded < 0 ? `-\u20B1${absFormatted}` : `\u20B1${absFormatted}`;
}
function calculatePrepaidAccessEndDate(baseDate, billingPeriod) {
  const start = typeof baseDate === "string" ? new Date(baseDate) : new Date(baseDate.getTime());
  if (Number.isNaN(start.getTime())) {
    throw new Error("Invalid base date for prepaid period calculation.");
  }
  if (billingPeriod === "one_time_60d") {
    return new Date(start.getTime() + 60 * 864e5).toISOString();
  }
  const next = new Date(start.getTime());
  const originalDay = next.getUTCDate();
  if (billingPeriod === "monthly") {
    next.setUTCDate(1);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const daysInTargetMonth2 = new Date(
      Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)
    ).getUTCDate();
    next.setUTCDate(Math.min(originalDay, daysInTargetMonth2));
    return next.toISOString();
  }
  next.setUTCDate(1);
  next.setUTCFullYear(next.getUTCFullYear() + 1);
  const daysInTargetMonth = new Date(
    Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)
  ).getUTCDate();
  next.setUTCDate(Math.min(originalDay, daysInTargetMonth));
  return next.toISOString();
}
function resolvePrepaidOffer(packageId, billingPeriod) {
  if (packageId === "freelancer") {
    const entry = SERVER_PLAN_CATALOG.freelancer;
    if (billingPeriod === "monthly" && entry.monthlyPricePhp !== null) {
      return {
        packageId: "freelancer",
        billingPeriod: "monthly",
        amountPhp: entry.monthlyPricePhp,
        amountCentavos: entry.monthlyPricePhp * 100,
        currency: "PHP",
        durationLabel: "one month",
        ctaLabel: `Pay ${formatPhp(entry.monthlyPricePhp)} for one month`,
        shortDescription: "Piclaya Freelancer \u2014 1 month prepaid (manual renewal)",
        checkoutEnabled: entry.checkoutEnabled
      };
    }
    if (billingPeriod === "annual" && entry.annualPricePhp !== null) {
      return {
        packageId: "freelancer",
        billingPeriod: "annual",
        amountPhp: entry.annualPricePhp,
        amountCentavos: entry.annualPricePhp * 100,
        currency: "PHP",
        durationLabel: "one year",
        ctaLabel: `Pay ${formatPhp(entry.annualPricePhp)} for one year`,
        shortDescription: "Piclaya Freelancer \u2014 1 year prepaid (manual renewal)",
        checkoutEnabled: entry.checkoutEnabled
      };
    }
    return null;
  }
  if (packageId === "studio") {
    const entry = SERVER_PLAN_CATALOG.studio;
    if (billingPeriod === "monthly" && entry.monthlyPricePhp !== null) {
      return {
        packageId: "studio",
        billingPeriod: "monthly",
        amountPhp: entry.monthlyPricePhp,
        amountCentavos: entry.monthlyPricePhp * 100,
        currency: "PHP",
        durationLabel: "one month",
        ctaLabel: `Pay ${formatPhp(entry.monthlyPricePhp)} for one month`,
        shortDescription: "Piclaya Studio \u2014 1 month prepaid (manual renewal)",
        checkoutEnabled: entry.checkoutEnabled
      };
    }
    if (billingPeriod === "annual" && entry.annualPricePhp !== null) {
      return {
        packageId: "studio",
        billingPeriod: "annual",
        amountPhp: entry.annualPricePhp,
        amountCentavos: entry.annualPricePhp * 100,
        currency: "PHP",
        durationLabel: "one year",
        ctaLabel: `Pay ${formatPhp(entry.annualPricePhp)} for one year`,
        shortDescription: "Piclaya Studio \u2014 1 year prepaid (manual renewal)",
        checkoutEnabled: entry.checkoutEnabled
      };
    }
    return null;
  }
  if (packageId === "event-pass") {
    const entry = SERVER_PLAN_CATALOG["event-pass"];
    if ((billingPeriod === "one_time_60d" || billingPeriod === "one_time" || billingPeriod === "monthly") && entry.oneTimePricePhp !== null) {
      return {
        packageId: "event-pass",
        billingPeriod: "one_time_60d",
        amountPhp: entry.oneTimePricePhp,
        amountCentavos: entry.oneTimePricePhp * 100,
        currency: "PHP",
        durationLabel: "60 days",
        ctaLabel: `Pay ${formatPhp(entry.oneTimePricePhp)} for 60 days`,
        shortDescription: "Piclaya Event Pass \u2014 1 additional gallery for 60 days",
        checkoutEnabled: entry.checkoutEnabled
      };
    }
    return null;
  }
  return null;
}

// server/security.ts
import crypto from "node:crypto";
import path from "node:path";
function resolveSessionSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32) {
    return process.env.SESSION_SECRET;
  }
  const driveKeyMaterial = (process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || "").trim();
  if (driveKeyMaterial.length >= 64) {
    return crypto.createHash("sha256").update("papergallery-session-key-v1:").update(driveKeyMaterial).digest("hex");
  }
  return crypto.randomBytes(32).toString("hex");
}
var SESSION_SIGNING_SECRET = resolveSessionSecret();
var SCRYPT_KEYLEN = 64;
function hashGalleryPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt$${salt}$${derived}`;
}
function verifyGalleryPassword(password, storedHash) {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}
function issueGallerySessionToken(slug, ttlMinutes = 120) {
  const exp = Date.now() + ttlMinutes * 60 * 1e3;
  const payload = {
    slug,
    exp,
    nonce: crypto.randomBytes(12).toString("hex")
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = crypto.createHmac("sha256", SESSION_SIGNING_SECRET).update(encoded).digest("base64url");
  return {
    token: `${encoded}.${signature}`,
    expiresAt: new Date(exp).toISOString()
  };
}
function verifyGallerySessionToken(token, expectedSlug) {
  if (!token || typeof token !== "string") return false;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return false;
  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encoded || !providedSig) return false;
  const expectedSig = crypto.createHmac("sha256", SESSION_SIGNING_SECRET).update(encoded).digest("base64url");
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return false;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (payload.slug !== expectedSlug) return false;
    if (typeof payload.exp !== "number" || payload.exp < Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}
var MAX_ATTEMPTS = 5;
var WINDOW_MS = 15 * 60 * 1e3;
var LOCKOUT_MS = 15 * 60 * 1e3;
var rateLimitStore = /* @__PURE__ */ new Map();
function checkPasswordRateLimit(key, now = Date.now()) {
  const entry = rateLimitStore.get(key);
  if (!entry) {
    return { allowed: true, retryAfterSeconds: 0, remainingAttempts: MAX_ATTEMPTS };
  }
  if (entry.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1e3),
      remainingAttempts: 0
    };
  }
  if (now - entry.windowStart > WINDOW_MS) {
    rateLimitStore.delete(key);
    return { allowed: true, retryAfterSeconds: 0, remainingAttempts: MAX_ATTEMPTS };
  }
  return {
    allowed: true,
    retryAfterSeconds: 0,
    remainingAttempts: Math.max(0, MAX_ATTEMPTS - entry.attempts)
  };
}
function recordFailedPasswordAttempt(key, now = Date.now()) {
  const existing = rateLimitStore.get(key);
  if (!existing || now - existing.windowStart > WINDOW_MS) {
    rateLimitStore.set(key, { attempts: 1, windowStart: now, lockedUntil: 0 });
    return { locked: false, remainingAttempts: MAX_ATTEMPTS - 1, retryAfterSeconds: 0 };
  }
  const nextAttempts = existing.attempts + 1;
  if (nextAttempts >= MAX_ATTEMPTS) {
    const lockedUntil = now + LOCKOUT_MS;
    rateLimitStore.set(key, { ...existing, attempts: nextAttempts, lockedUntil });
    return {
      locked: true,
      remainingAttempts: 0,
      retryAfterSeconds: Math.ceil(LOCKOUT_MS / 1e3)
    };
  }
  rateLimitStore.set(key, { ...existing, attempts: nextAttempts });
  return {
    locked: false,
    remainingAttempts: MAX_ATTEMPTS - nextAttempts,
    retryAfterSeconds: 0
  };
}
function resetPasswordRateLimit(key) {
  rateLimitStore.delete(key);
}
function sanitizeDownloadFilename(filename) {
  const base = path.basename(filename).replace(/[\r\n"\\/:*?<>|]+/g, "_").trim();
  return base.slice(0, 180) || "photo.jpg";
}
function resolveContainedAssetPath(baseDir, assetRelativePath) {
  const normalizedBase = path.resolve(baseDir);
  const cleaned = assetRelativePath.replace(/^\/+/, "");
  const resolved = path.resolve(process.cwd(), cleaned);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    return null;
  }
  return resolved;
}
function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}
function issueMediaAccessToken(input, ttlMinutes = 30) {
  const payload = {
    kind: "media",
    uid: input.uid,
    galleryId: input.galleryId,
    slug: input.slug,
    exp: Date.now() + ttlMinutes * 60 * 1e3
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SIGNING_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifyMediaAccessToken(token, expected) {
  if (!token || typeof token !== "string") return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encoded || !providedSig) return null;
  const expectedSig = crypto.createHmac("sha256", SESSION_SIGNING_SECRET).update(encoded).digest("base64url");
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (payload.kind !== "media") return null;
    if (!payload.uid || !payload.galleryId || !payload.slug) return null;
    if (typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
    if (expected.slug && payload.slug.toLowerCase() !== expected.slug.toLowerCase()) return null;
    if (expected.galleryId && payload.galleryId !== expected.galleryId) return null;
    return { uid: payload.uid, galleryId: payload.galleryId, slug: payload.slug };
  } catch {
    return null;
  }
}
function issueAdminMediaToken(uid, ttlMinutes = 60) {
  const payload = {
    kind: "admin_media",
    uid,
    exp: Date.now() + ttlMinutes * 60 * 1e3
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SIGNING_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifyAdminMediaToken(token) {
  if (!token || typeof token !== "string") return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encoded || !providedSig) return null;
  const expectedSig = crypto.createHmac("sha256", SESSION_SIGNING_SECRET).update(encoded).digest("base64url");
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (payload.kind !== "admin_media" || !payload.uid) return null;
    if (typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
    return { uid: payload.uid };
  } catch {
    return null;
  }
}
var INVITE_WINDOW_MS = 15 * 60 * 1e3;
var INVITE_LOCKOUT_MS = 15 * 60 * 1e3;

// server/store.ts
var DEMO_PHOTO_ASSETS = {
  weddingHero: "/src/assets/images/wedding_cebu_hero_1796299494343.jpg",
  weddingFloral: "/src/assets/images/wedding_floral_detail_1796299494768.jpg",
  debutTablescape: "/src/assets/images/debut_celebration_portrait_1796299495853.jpg",
  corporateGala: "/src/assets/images/corporate_gala_editorial_1796299497060.jpg",
  studioCouple: "/src/assets/images/studio_portrait_minimal_1796299497377.jpg",
  photoboothToast: "/src/assets/images/photobooth_strip_moment_1796299499061.jpg"
};
var BOOTSTRAPPED_ADMIN_EMAIL = "martiligando@gmail.com";
var LEGACY_SUPER_ADMIN_OWNER_ID = "super-admin-owner";
var EARLY_ACCESS_PLAN_ID = "early_access";
var FREE_PLAN_ID = "free";
var FREELANCER_PLAN_ID = "freelancer";
var STUDIO_PLAN_ID = "studio";
function isAdminEmail(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  if (normalized === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  const envAdmins = (process.env.ADMIN_EMAILS || "").split(",").map((entry) => normalizeEmail(entry)).filter(Boolean);
  return envAdmins.includes(normalized);
}
function isDefaultableVercelHost(rawUrl) {
  const normalized = normalizePublicBaseUrl(rawUrl || "");
  if (!normalized) return false;
  try {
    return new URL(normalized).hostname.toLowerCase().endsWith(".vercel.app");
  } catch {
    return false;
  }
}
function sanitizeStoredPublicBaseUrl(rawUrl, fallback) {
  const normalized = normalizePublicBaseUrl(rawUrl || "");
  if (!normalized || isLegacyPublicGalleryHost(normalized)) {
    return fallback;
  }
  return normalized;
}
function resolveDefaultPublicBaseUrl() {
  const envPublic = normalizePublicBaseUrl(process.env.PUBLIC_BASE_URL || "");
  if (envPublic && !isLegacyPublicGalleryHost(envPublic)) {
    return envPublic;
  }
  const vercelProd = normalizePublicBaseUrl(
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : ""
  );
  if (vercelProd && !isLegacyPublicGalleryHost(vercelProd) && !isDefaultableVercelHost(vercelProd)) {
    return vercelProd;
  }
  return DEFAULT_PUBLIC_GALLERY_BASE_URL;
}
var DEFAULT_PUBLIC_BETA_BANNER_TEXT = "Piclaya is in Public Beta! Enjoy free access while we improve the platform. Your feedback helps us make Piclaya better.";
function makeDefaultPlatformSettings() {
  return {
    appName: "Piclaya",
    brandingTagline: "Turn Google Drive folders into professional photo galleries.",
    earlyAccessEnabled: true,
    earlyAccessBannerText: DEFAULT_PUBLIC_BETA_BANNER_TEXT,
    registrationOpen: true,
    defaultExpirationDays: 90,
    maxZipFiles: 50,
    maxZipMb: 250,
    supportEmail: "hello@piclaya.app",
    publicBaseUrl: resolveDefaultPublicBaseUrl(),
    featuredSampleGalleryId: null,
    sampleGalleryIds: []
  };
}
function makeDefaultPlans() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const allLayouts = ["masonry", "editorial", "mosaic", "classic", "photostrip"];
  return [
    {
      id: FREE_PLAN_ID,
      name: SERVER_PLAN_CATALOG.free.name,
      description: SERVER_PLAN_CATALOG.free.shortTagline,
      active: true,
      isDefault: true,
      priceMonthlyUsd: 0,
      priceAnnualUsd: 0,
      entitlementVersion: 2,
      entitlements: {
        maxGalleries: SERVER_PLAN_CATALOG.free.activeGalleryLimit,
        maxPhotosPerGallery: null,
        allowedLayouts: [...allLayouts],
        customBranding: false,
        removePlatformAttribution: false,
        advancedAnalytics: true,
        customDomain: false,
        videoSupport: true,
        galleryExpirationControl: true,
        bulkDownloads: true
      },
      updatedAt: now
    },
    {
      id: FREELANCER_PLAN_ID,
      name: SERVER_PLAN_CATALOG.freelancer.name,
      description: SERVER_PLAN_CATALOG.freelancer.shortTagline,
      active: true,
      isDefault: false,
      priceMonthlyUsd: SERVER_PLAN_CATALOG.freelancer.monthlyPricePhp || 299,
      priceAnnualUsd: SERVER_PLAN_CATALOG.freelancer.annualPricePhp || 2990,
      entitlementVersion: 2,
      entitlements: {
        maxGalleries: SERVER_PLAN_CATALOG.freelancer.activeGalleryLimit,
        maxPhotosPerGallery: null,
        allowedLayouts: [...allLayouts],
        customBranding: true,
        removePlatformAttribution: true,
        advancedAnalytics: true,
        customDomain: false,
        videoSupport: true,
        galleryExpirationControl: true,
        bulkDownloads: true
      },
      updatedAt: now
    },
    {
      id: STUDIO_PLAN_ID,
      name: SERVER_PLAN_CATALOG.studio.name,
      description: SERVER_PLAN_CATALOG.studio.shortTagline,
      active: false,
      // Planned team features not yet open for self-serve checkout
      isDefault: false,
      priceMonthlyUsd: SERVER_PLAN_CATALOG.studio.monthlyPricePhp || 699,
      priceAnnualUsd: SERVER_PLAN_CATALOG.studio.annualPricePhp || 6990,
      entitlementVersion: 2,
      entitlements: {
        maxGalleries: SERVER_PLAN_CATALOG.studio.activeGalleryLimit,
        maxPhotosPerGallery: null,
        allowedLayouts: [...allLayouts],
        customBranding: true,
        removePlatformAttribution: true,
        advancedAnalytics: true,
        customDomain: true,
        videoSupport: true,
        galleryExpirationControl: true,
        bulkDownloads: true
      },
      updatedAt: now
    },
    {
      id: EARLY_ACCESS_PLAN_ID,
      name: "Early Access",
      description: "Grandfathered plan preserving existing early-access workspaces and published client links.",
      active: true,
      isDefault: false,
      priceMonthlyUsd: 0,
      priceAnnualUsd: 0,
      entitlementVersion: 1,
      entitlements: {
        maxGalleries: null,
        maxPhotosPerGallery: null,
        allowedLayouts: [...allLayouts],
        customBranding: true,
        removePlatformAttribution: true,
        advancedAnalytics: true,
        customDomain: false,
        videoSupport: true,
        galleryExpirationControl: true,
        bulkDownloads: true
      },
      updatedAt: now
    }
  ];
}
function makeLegacyOwnerSettings() {
  return {
    businessName: "Piclaya",
    logoText: "Piclaya",
    logoUrl: "",
    contactEmail: "hello@piclaya.app",
    websiteUrl: "",
    facebookUrl: "",
    messengerUrl: "",
    footerMessage: "Delivered with Piclaya.",
    publicBaseUrl: resolveDefaultPublicBaseUrl(),
    defaultExpirationDays: 90,
    defaultAllowIndividualDownload: true,
    defaultAllowBulkDownload: true,
    defaultTheme: "light",
    defaultBackgroundColor: "#FFFFFF",
    defaultAccentColor: "#7020F8",
    defaultHeadingFont: "Manrope",
    defaultBodyFont: "Manrope",
    hidePlatformAttribution: false,
    maxZipFiles: 50,
    maxZipMb: 250
  };
}
function makeDefaultUserWorkspaceSettings(user, platform) {
  const studioLabel = user.fullName?.trim() || "Photography Studio";
  return {
    businessName: studioLabel,
    logoText: studioLabel,
    logoUrl: "",
    contactEmail: user.email || "",
    websiteUrl: "",
    facebookUrl: "",
    messengerUrl: "",
    footerMessage: `Photographs curated by ${studioLabel}.`,
    publicBaseUrl: platform.publicBaseUrl || resolveDefaultPublicBaseUrl(),
    defaultExpirationDays: platform.defaultExpirationDays || 90,
    defaultAllowIndividualDownload: true,
    defaultAllowBulkDownload: true,
    defaultTheme: "light",
    defaultBackgroundColor: "#F3ECDF",
    defaultAccentColor: "#B84634",
    defaultHeadingFont: "Cormorant Garamond",
    defaultBodyFont: "Manrope",
    hidePlatformAttribution: false,
    maxZipFiles: platform.maxZipFiles || 50,
    maxZipMb: platform.maxZipMb || 250
  };
}
function buildDemoAnalytics() {
  const days = [];
  const today = /* @__PURE__ */ new Date();
  const basePattern = [
    [42, 28, 19, 3, 14],
    [58, 36, 27, 5, 22],
    [35, 22, 16, 2, 11],
    [74, 49, 44, 7, 31],
    [91, 63, 52, 9, 38],
    [66, 44, 38, 6, 25],
    [83, 55, 49, 8, 34],
    [108, 72, 61, 11, 46],
    [95, 64, 54, 8, 40],
    [79, 51, 41, 6, 29],
    [116, 78, 68, 12, 51],
    [129, 85, 74, 14, 58],
    [104, 69, 63, 10, 44],
    [138, 92, 81, 15, 62]
  ];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(today.getTime() - i * 864e5);
    const key = d.toISOString().slice(0, 10);
    const [visits, uniqueSessions, photoDownloads, bulkDownloads, favoritesCount] = basePattern[13 - i] || [40, 26, 20, 3, 12];
    days.push({
      dateKey: key,
      visits,
      uniqueSessions,
      photoDownloads,
      bulkDownloads,
      favoritesCount
    });
  }
  return days;
}
function createInitialStore() {
  const settings = makeLegacyOwnerSettings();
  const platformSettings = makeDefaultPlatformSettings();
  const plans = makeDefaultPlans();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const g1Base = createDefaultDesignConfig(settings, "m-wed-1");
  const g1Config = {
    ...g1Base,
    layout: "editorial",
    coverStyle: "split",
    coverFocalX: 52,
    coverFocalY: 38,
    overlayOpacity: 32,
    titleAlignment: "left",
    welcomeMessage: "Captured beneath golden string lights in Mactan. Browse each chapter of Isabella & Mateo\u2019s wedding day, favorite prints for the album, or download full-resolution keepsakes."
  };
  const g2Base = createDefaultDesignConfig(settings, "m-deb-1");
  const g2Config = {
    ...g2Base,
    layout: "mosaic",
    coverStyle: "split",
    overlayOpacity: 22,
    titleAlignment: "left",
    accentColor: "#B98094",
    welcomeMessage: "Warm candlelight, garden blooms, and every joyful toast from Chloe\u2019s 18th celebration at Montebello Pavilion."
  };
  const g3Base = createDefaultDesignConfig(settings, "m-corp-1");
  const g3Config = {
    ...g3Base,
    theme: "dark",
    backgroundColor: "#141413",
    headingColor: "#F9F8F5",
    bodyColor: "#B5B0AC",
    accentColor: "#F3D5DE",
    layout: "classic",
    coverStyle: "minimal",
    coverHeight: "standard",
    overlayOpacity: 40,
    welcomeMessage: "Private executive photography archive for the Ayala Land Cebu Annual Gala. Downloads are enabled for accredited guests."
  };
  const g4Base = createDefaultDesignConfig(settings, "m-pb-1");
  const g4Config = {
    ...g4Base,
    layout: "photostrip",
    coverStyle: "split",
    coverHeight: "compact",
    coverFocalX: 50,
    coverFocalY: 74,
    accentColor: "#B98094",
    welcomeMessage: "Every uncut 2\xD76 photobooth strip from Maya & Paolo\u2019s reception. Tap any strip to view full height or save straight to your phone."
  };
  const g5Base = createDefaultDesignConfig(settings, "m-stu-1");
  const g5Config = {
    ...g5Base,
    layout: "editorial",
    coverStyle: "minimal",
    welcomeMessage: "Intimate natural-light studio portrait session."
  };
  const galleries = [
    {
      id: "gal-cebu-wedding",
      ownerId: LEGACY_SUPER_ADMIN_OWNER_ID,
      slug: "cebu-garden-wedding",
      eventName: "Isabella & Mateo \u2014 Garden Wedding",
      clientName: "Isabella Reyes & Mateo Tan",
      eventDate: "2026-11-18",
      category: "Wedding",
      description: "Golden-hour garden ceremony and candlelit dinner at Shangri-La Mactan, Cebu.",
      status: "published",
      accessMode: "unlisted",
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(74),
      photoCount: 8,
      driveFolderId: "",
      driveFolderName: "Sample Demo \u2014 Isabella & Mateo Wedding",
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g1Config,
      publishedConfig: structuredClone(g1Config),
      hasUnpublishedChanges: false,
      visitsCount: 486,
      downloadsCount: 214,
      favoritesCount: 89,
      createdAt: addDaysIso(-16),
      updatedAt: addDaysIso(-2)
    },
    {
      id: "gal-chloe-debut",
      ownerId: LEGACY_SUPER_ADMIN_OWNER_ID,
      slug: "chloe-18th-debut",
      eventName: "Chloe\u2019s 18th at Montebello Pavilion",
      clientName: "Chloe Lim & Family",
      eventDate: "2026-11-24",
      category: "Birthday",
      description: "Heritage pavilion debut dinner styled in warm off-white linens and muted blush roses.",
      status: "published",
      accessMode: "unlisted",
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(12),
      photoCount: 6,
      driveFolderId: "",
      driveFolderName: "Sample Demo \u2014 Chloe 18th Debut",
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g2Config,
      publishedConfig: structuredClone(g2Config),
      hasUnpublishedChanges: false,
      visitsCount: 312,
      downloadsCount: 148,
      favoritesCount: 64,
      createdAt: addDaysIso(-10),
      updatedAt: addDaysIso(-1)
    },
    {
      id: "gal-ayala-gala",
      ownerId: LEGACY_SUPER_ADMIN_OWNER_ID,
      slug: "ayala-corporate-gala",
      eventName: "Ayala Land Cebu Annual Gala",
      clientName: "Ayala Land VisMin Events",
      eventDate: "2026-11-28",
      category: "Corporate event",
      description: "Black-tie recognition banquet and executive portraits.",
      status: "published",
      accessMode: "password",
      hasPassword: true,
      passwordHash: hashGalleryPassword("cebu2026"),
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(86),
      photoCount: 6,
      driveFolderId: "",
      driveFolderName: "Sample Demo \u2014 Ayala Gala 2026",
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g3Config,
      publishedConfig: structuredClone(g3Config),
      hasUnpublishedChanges: false,
      visitsCount: 194,
      downloadsCount: 92,
      favoritesCount: 27,
      createdAt: addDaysIso(-6),
      updatedAt: addDaysIso(-1)
    },
    {
      id: "gal-maya-photobooth",
      ownerId: LEGACY_SUPER_ADMIN_OWNER_ID,
      slug: "maya-paolo-photobooth",
      eventName: "Maya & Paolo \u2014 2\xD76 Photobooth Strips",
      clientName: "Maya Soriano & Paolo Villanueva",
      eventDate: "2026-12-01",
      category: "Photobooth",
      description: "Studio-flash vertical 2\xD76 photobooth keepsake strips captured live during the cocktail reception.",
      status: "published",
      accessMode: "unlisted",
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: addDaysIso(89),
      photoCount: 6,
      driveFolderId: "",
      driveFolderName: "Sample Demo \u2014 Maya & Paolo Photobooth",
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g4Config,
      publishedConfig: structuredClone(g4Config),
      hasUnpublishedChanges: false,
      visitsCount: 268,
      downloadsCount: 189,
      favoritesCount: 53,
      createdAt: addDaysIso(-3),
      updatedAt: nowIso
    },
    {
      id: "gal-camille-studio",
      ownerId: LEGACY_SUPER_ADMIN_OWNER_ID,
      slug: "camille-ken-studio",
      eventName: "Camille & Ken \u2014 Pre-Nup Studio",
      clientName: "Camille Go & Kenji Sato",
      eventDate: "2026-12-02",
      category: "Studio session",
      description: "Minimalist plaster-backdrop editorial portraits currently awaiting final color curation.",
      status: "draft",
      accessMode: "private",
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: false,
      expiresAt: addDaysIso(90),
      photoCount: 4,
      driveFolderId: "",
      driveFolderName: "Sample Demo \u2014 Studio Session",
      driveLastSyncedAt: nowIso,
      isSampleDemo: true,
      draftConfig: g5Config,
      publishedConfig: null,
      hasUnpublishedChanges: true,
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
      createdAt: addDaysIso(-2),
      updatedAt: nowIso
    }
  ];
  const collections = [
    { id: "col-wed-1", galleryId: "gal-cebu-wedding", name: "Ceremony & Vows", sortOrder: 0, createdAt: nowIso },
    { id: "col-wed-2", galleryId: "gal-cebu-wedding", name: "Bridal Portraits", sortOrder: 1, createdAt: nowIso },
    { id: "col-wed-3", galleryId: "gal-cebu-wedding", name: "Garden Reception", sortOrder: 2, createdAt: nowIso },
    { id: "col-deb-1", galleryId: "gal-chloe-debut", name: "Tablescape & Styling", sortOrder: 0, createdAt: nowIso },
    { id: "col-deb-2", galleryId: "gal-chloe-debut", name: "Portraits & Toasts", sortOrder: 1, createdAt: nowIso },
    { id: "col-corp-1", galleryId: "gal-ayala-gala", name: "Ballroom & Ambience", sortOrder: 0, createdAt: nowIso },
    { id: "col-corp-2", galleryId: "gal-ayala-gala", name: "Evening Highlights", sortOrder: 1, createdAt: nowIso },
    { id: "col-pb-1", galleryId: "gal-maya-photobooth", name: "Cocktail Hour Strips", sortOrder: 0, createdAt: nowIso },
    { id: "col-pb-2", galleryId: "gal-maya-photobooth", name: "Late Night Strips", sortOrder: 1, createdAt: nowIso },
    { id: "col-stu-1", galleryId: "gal-camille-studio", name: "Selects", sortOrder: 0, createdAt: nowIso }
  ];
  const media = [
    {
      id: "m-wed-1",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_001_GoldenWalk.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 342e4,
      collectionId: "col-wed-1",
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T17:12:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero
    },
    {
      id: "m-wed-2",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_014_LimestoneArch.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 289e4,
      collectionId: "col-wed-2",
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T16:25:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral
    },
    {
      id: "m-wed-3",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_029_Tablescape.jpg",
      mimeType: "image/jpeg",
      width: 1600,
      height: 1200,
      sizeBytes: 265e4,
      collectionId: "col-wed-3",
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T18:05:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape
    },
    {
      id: "m-wed-4",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_042_StudioBench.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 274e4,
      collectionId: "col-wed-2",
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T15:40:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple
    },
    {
      id: "m-wed-5",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_063_ChampagneToast.jpg",
      mimeType: "image/jpeg",
      width: 1080,
      height: 1920,
      sizeBytes: 241e4,
      collectionId: "col-wed-3",
      sortOrder: 4,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T19:15:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast
    },
    {
      id: "m-wed-6",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_078_EveningDinner.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 318e4,
      collectionId: "col-wed-3",
      sortOrder: 5,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T19:45:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala
    },
    {
      id: "m-wed-7",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_091_VeilLight.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 295e4,
      collectionId: "col-wed-1",
      sortOrder: 6,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T16:48:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral
    },
    {
      id: "m-wed-8",
      galleryId: "gal-cebu-wedding",
      filename: "PDC_Wedding_104_PalmCanopy.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 339e4,
      collectionId: "col-wed-1",
      sortOrder: 7,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-18T17:32:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero
    },
    {
      id: "m-deb-1",
      galleryId: "gal-chloe-debut",
      filename: "PDC_Debut_001_PavilionTable.jpg",
      mimeType: "image/jpeg",
      width: 1600,
      height: 1200,
      sizeBytes: 279e4,
      collectionId: "col-deb-1",
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-24T17:10:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape
    },
    {
      id: "m-deb-2",
      galleryId: "gal-chloe-debut",
      filename: "PDC_Debut_012_ArchPortrait.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 264e4,
      collectionId: "col-deb-2",
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-24T17:45:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral
    },
    {
      id: "m-deb-3",
      galleryId: "gal-chloe-debut",
      filename: "PDC_Debut_024_ToastFriends.jpg",
      mimeType: "image/jpeg",
      width: 1080,
      height: 1920,
      sizeBytes: 235e4,
      collectionId: "col-deb-2",
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-24T18:30:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast
    },
    {
      id: "m-deb-4",
      galleryId: "gal-chloe-debut",
      filename: "PDC_Debut_031_GardenStroll.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 312e4,
      collectionId: "col-deb-2",
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-24T18:55:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero
    },
    {
      id: "m-deb-5",
      galleryId: "gal-chloe-debut",
      filename: "PDC_Debut_047_LinenStudio.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 251e4,
      collectionId: "col-deb-1",
      sortOrder: 4,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-24T19:20:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple
    },
    {
      id: "m-deb-6",
      galleryId: "gal-chloe-debut",
      filename: "PDC_Debut_058_Candlelight.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 298e4,
      collectionId: "col-deb-1",
      sortOrder: 5,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-24T20:10:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala
    },
    {
      id: "m-corp-1",
      galleryId: "gal-ayala-gala",
      filename: "PDC_Gala_001_GrandBallroom.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 356e4,
      collectionId: "col-corp-1",
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-28T19:05:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala
    },
    {
      id: "m-corp-2",
      galleryId: "gal-ayala-gala",
      filename: "PDC_Gala_018_ExecutiveToast.jpg",
      mimeType: "image/jpeg",
      width: 1080,
      height: 1920,
      sizeBytes: 249e4,
      collectionId: "col-corp-2",
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-28T19:40:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast
    },
    {
      id: "m-corp-3",
      galleryId: "gal-ayala-gala",
      filename: "PDC_Gala_027_TableSetting.jpg",
      mimeType: "image/jpeg",
      width: 1600,
      height: 1200,
      sizeBytes: 281e4,
      collectionId: "col-corp-1",
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-28T18:50:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape
    },
    {
      id: "m-corp-4",
      galleryId: "gal-ayala-gala",
      filename: "PDC_Gala_039_LeadershipPortrait.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 263e4,
      collectionId: "col-corp-2",
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-28T20:15:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple
    },
    {
      id: "m-corp-5",
      galleryId: "gal-ayala-gala",
      filename: "PDC_Gala_051_CourtyardWalk.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 311e4,
      collectionId: "col-corp-2",
      sortOrder: 4,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-28T20:42:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero
    },
    {
      id: "m-corp-6",
      galleryId: "gal-ayala-gala",
      filename: "PDC_Gala_064_BallroomLights.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 329e4,
      collectionId: "col-corp-1",
      sortOrder: 5,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-11-28T21:10:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala
    },
    {
      id: "m-pb-1",
      galleryId: "gal-maya-photobooth",
      filename: "Strip_001_2x6_MayaPaolo.jpg",
      mimeType: "image/jpeg",
      width: 600,
      height: 1800,
      sizeBytes: 184e4,
      collectionId: "col-pb-1",
      sortOrder: 0,
      hidden: false,
      isPhotostrip: true,
      takenAt: "2026-12-01T18:15:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      previewUrl: DEMO_PHOTO_ASSETS.photoboothToast,
      stripFrames: [DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.studioCouple, DEMO_PHOTO_ASSETS.weddingHero],
      stripCaption: "Maya & Paolo \xB7 12.01.26"
    },
    {
      id: "m-pb-2",
      galleryId: "gal-maya-photobooth",
      filename: "Strip_002_2x6_MayaPaolo.jpg",
      mimeType: "image/jpeg",
      width: 600,
      height: 1800,
      sizeBytes: 179e4,
      collectionId: "col-pb-1",
      sortOrder: 1,
      hidden: false,
      isPhotostrip: true,
      takenAt: "2026-12-01T18:22:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple,
      stripFrames: [DEMO_PHOTO_ASSETS.studioCouple, DEMO_PHOTO_ASSETS.weddingFloral, DEMO_PHOTO_ASSETS.photoboothToast],
      stripCaption: "Maya & Paolo \xB7 12.01.26"
    },
    {
      id: "m-pb-3",
      galleryId: "gal-maya-photobooth",
      filename: "Strip_003_2x6_MayaPaolo.jpg",
      mimeType: "image/jpeg",
      width: 600,
      height: 1800,
      sizeBytes: 182e4,
      collectionId: "col-pb-1",
      sortOrder: 2,
      hidden: false,
      isPhotostrip: true,
      takenAt: "2026-12-01T18:36:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      stripFrames: [DEMO_PHOTO_ASSETS.weddingFloral, DEMO_PHOTO_ASSETS.debutTablescape, DEMO_PHOTO_ASSETS.photoboothToast],
      stripCaption: "Maya & Paolo \xB7 12.01.26"
    },
    {
      id: "m-pb-4",
      galleryId: "gal-maya-photobooth",
      filename: "Strip_004_2x6_MayaPaolo.jpg",
      mimeType: "image/jpeg",
      width: 600,
      height: 1800,
      sizeBytes: 191e4,
      collectionId: "col-pb-2",
      sortOrder: 3,
      hidden: false,
      isPhotostrip: true,
      takenAt: "2026-12-01T19:44:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.corporateGala,
      previewUrl: DEMO_PHOTO_ASSETS.corporateGala,
      stripFrames: [DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.corporateGala, DEMO_PHOTO_ASSETS.studioCouple],
      stripCaption: "Maya & Paolo \xB7 12.01.26"
    },
    {
      id: "m-pb-5",
      galleryId: "gal-maya-photobooth",
      filename: "Strip_005_2x6_MayaPaolo.jpg",
      mimeType: "image/jpeg",
      width: 600,
      height: 1800,
      sizeBytes: 187e4,
      collectionId: "col-pb-2",
      sortOrder: 4,
      hidden: false,
      isPhotostrip: true,
      takenAt: "2026-12-01T20:10:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      stripFrames: [DEMO_PHOTO_ASSETS.debutTablescape, DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.weddingFloral],
      stripCaption: "Maya & Paolo \xB7 12.01.26"
    },
    {
      id: "m-pb-6",
      galleryId: "gal-maya-photobooth",
      filename: "Strip_006_2x6_MayaPaolo.jpg",
      mimeType: "image/jpeg",
      width: 600,
      height: 1800,
      sizeBytes: 185e4,
      collectionId: "col-pb-2",
      sortOrder: 5,
      hidden: false,
      isPhotostrip: true,
      takenAt: "2026-12-01T20:38:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero,
      stripFrames: [DEMO_PHOTO_ASSETS.weddingHero, DEMO_PHOTO_ASSETS.photoboothToast, DEMO_PHOTO_ASSETS.studioCouple],
      stripCaption: "Maya & Paolo \xB7 12.01.26"
    },
    {
      id: "m-stu-1",
      galleryId: "gal-camille-studio",
      filename: "PDC_Studio_001_PlasterBench.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 278e4,
      collectionId: "col-stu-1",
      sortOrder: 0,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-12-02T10:15:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.studioCouple,
      previewUrl: DEMO_PHOTO_ASSETS.studioCouple
    },
    {
      id: "m-stu-2",
      galleryId: "gal-camille-studio",
      filename: "PDC_Studio_009_Archway.jpg",
      mimeType: "image/jpeg",
      width: 1200,
      height: 1600,
      sizeBytes: 262e4,
      collectionId: "col-stu-1",
      sortOrder: 1,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-12-02T10:32:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingFloral,
      previewUrl: DEMO_PHOTO_ASSETS.weddingFloral
    },
    {
      id: "m-stu-3",
      galleryId: "gal-camille-studio",
      filename: "PDC_Studio_017_GardenWalk.jpg",
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      sizeBytes: 315e4,
      collectionId: "col-stu-1",
      sortOrder: 2,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-12-02T11:04:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.weddingHero,
      previewUrl: DEMO_PHOTO_ASSETS.weddingHero
    },
    {
      id: "m-stu-4",
      galleryId: "gal-camille-studio",
      filename: "PDC_Studio_025_Details.jpg",
      mimeType: "image/jpeg",
      width: 1600,
      height: 1200,
      sizeBytes: 248e4,
      collectionId: "col-stu-1",
      sortOrder: 3,
      hidden: false,
      isPhotostrip: false,
      takenAt: "2026-12-02T11:28:00Z",
      thumbUrl: DEMO_PHOTO_ASSETS.debutTablescape,
      previewUrl: DEMO_PHOTO_ASSETS.debutTablescape
    }
  ];
  const favorites = [
    {
      id: "fav-demo-1",
      galleryId: "gal-cebu-wedding",
      galleryName: "Isabella & Mateo \u2014 Garden Wedding",
      sessionKey: "guest-isabella-01",
      guestName: "Isabella Reyes",
      guestEmail: "isabella.reyes@example.ph",
      note: "Would love 8x10 fine art matte prints of these three for our parents!",
      mediaIds: ["m-wed-1", "m-wed-2", "m-wed-4"],
      filenames: [
        "PDC_Wedding_001_GoldenWalk.jpg",
        "PDC_Wedding_014_LimestoneArch.jpg",
        "PDC_Wedding_042_StudioBench.jpg"
      ],
      isPrintInquiry: true,
      createdAt: addDaysIso(-3)
    },
    {
      id: "fav-demo-2",
      galleryId: "gal-chloe-debut",
      galleryName: "Chloe\u2019s 18th at Montebello Pavilion",
      sessionKey: "guest-chloe-02",
      guestName: "Tita Marisol Lim",
      guestEmail: "",
      note: "Album shortlist for linen coffee-table book.",
      mediaIds: ["m-deb-1", "m-deb-2"],
      filenames: ["PDC_Debut_001_PavilionTable.jpg", "PDC_Debut_012_ArchPortrait.jpg"],
      isPrintInquiry: true,
      createdAt: addDaysIso(-1)
    }
  ];
  const demoAnalytics = buildDemoAnalytics();
  return {
    settings,
    platformSettings,
    plans,
    workspaceSettingsByUser: {
      [LEGACY_SUPER_ADMIN_OWNER_ID]: structuredClone(settings)
    },
    driveAuthorizations: [],
    galleries,
    collections,
    media,
    favorites,
    analytics: demoAnalytics,
    analyticsByGallery: {
      "gal-cebu-wedding": demoAnalytics.map((p) => ({ ...p, galleryId: "gal-cebu-wedding" }))
    },
    users: [],
    billingOrders: [],
    billingPayments: [],
    eventPasses: [],
    feedback: [],
    brandAssets: [],
    memberships: [],
    invitations: [],
    pendingEmailAssignments: []
  };
}
var STORE_DATA_FILE = process.env.VERCEL ? path2.join("/tmp", "papergallery-data.json") : path2.resolve(process.cwd(), ".papergallery-data.json");
var REDIS_STATE_KEY = "papergallery:studio_state:v1";
var REDIS_BRAND_ASSET_PREFIX = "papergallery:brand_asset:v1:";
function getRemoteKvConfig() {
  const upstashUrl = (process.env.UPSTASH_REDIS_REST_URL || "").trim().replace(/\/+$/, "");
  const upstashToken = (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  if (upstashUrl && upstashToken) {
    return { url: upstashUrl, token: upstashToken, provider: "Upstash Redis" };
  }
  const kvUrl = (process.env.KV_REST_API_URL || "").trim().replace(/\/+$/, "");
  const kvToken = (process.env.KV_REST_API_TOKEN || "").trim();
  if (kvUrl && kvToken) {
    return { url: kvUrl, token: kvToken, provider: "Vercel KV / Upstash" };
  }
  for (const [key, rawVal] of Object.entries(process.env)) {
    const val = (rawVal || "").trim().replace(/\/+$/, "");
    if (!val || !val.startsWith("https://")) continue;
    if (key.endsWith("_REST_API_URL")) {
      const tokenKey = key.replace(/_REST_API_URL$/, "_REST_API_TOKEN");
      const token = (process.env[tokenKey] || "").trim();
      if (token) return { url: val, token, provider: "Vercel Upstash Redis" };
    }
    if (key.endsWith("_REDIS_REST_URL")) {
      const tokenKey = key.replace(/_REDIS_REST_URL$/, "_REDIS_REST_TOKEN");
      const token = (process.env[tokenKey] || "").trim();
      if (token) return { url: val, token, provider: "Upstash Redis" };
    }
  }
  return null;
}
function normalizeLegacyRole(raw, email) {
  if (isAdminEmail(email)) return "super_admin";
  if (raw === "super_admin" || raw === "admin") return "super_admin";
  return "user";
}
function normalizeLegacyStatus(raw) {
  if (raw === "suspended" || raw === "disabled") return "suspended";
  return "active";
}
function hydrateMediaUrls(item) {
  if (!item.driveFileId) return item;
  const encodedId = encodeURIComponent(item.driveFileId);
  return {
    ...item,
    thumbUrl: item.thumbUrl || `/api/workspace/drive-media/${encodedId}/thumb`,
    previewUrl: item.previewUrl || `/api/workspace/drive-media/${encodedId}/preview`
  };
}
function hydrateLoadedState(parsed, fallback) {
  if (!Array.isArray(parsed.galleries) || !Array.isArray(parsed.media)) {
    return null;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const rawBannerText = typeof parsed.platformSettings?.earlyAccessBannerText === "string" ? parsed.platformSettings.earlyAccessBannerText.trim() : "";
  const hydratedBannerText = !rawBannerText || rawBannerText === "All available features are free during early access. No payment is required today." ? DEFAULT_PUBLIC_BETA_BANNER_TEXT : rawBannerText;
  const defaultBaseUrl = resolveDefaultPublicBaseUrl();
  const platformSettings = {
    ...fallback.platformSettings,
    ...parsed.platformSettings || {},
    earlyAccessBannerText: hydratedBannerText,
    publicBaseUrl: sanitizeStoredPublicBaseUrl(
      parsed.platformSettings?.publicBaseUrl || parsed.settings?.publicBaseUrl,
      defaultBaseUrl
    ),
    featuredSampleGalleryId: typeof parsed.platformSettings?.featuredSampleGalleryId === "string" && parsed.platformSettings.featuredSampleGalleryId.trim() ? parsed.platformSettings.featuredSampleGalleryId.trim() : null,
    sampleGalleryIds: Array.isArray(parsed.platformSettings?.sampleGalleryIds) ? Array.from(
      new Set(
        parsed.platformSettings.sampleGalleryIds.filter((id) => typeof id === "string" && id.trim().length > 0).map((id) => id.trim())
      )
    ) : []
  };
  const defaultPlans = makeDefaultPlans();
  const parsedPlans = Array.isArray(parsed.plans) ? parsed.plans : [];
  const planMap = /* @__PURE__ */ new Map();
  for (const dp of defaultPlans) {
    planMap.set(dp.id, structuredClone(dp));
  }
  for (const pp of parsedPlans) {
    if (!pp?.id) continue;
    if (pp.id === FREE_PLAN_ID || pp.id === FREELANCER_PLAN_ID || pp.id === STUDIO_PLAN_ID) {
      continue;
    }
    if (pp.id === EARLY_ACCESS_PLAN_ID) {
      planMap.set(EARLY_ACCESS_PLAN_ID, {
        ...planMap.get(EARLY_ACCESS_PLAN_ID),
        ...pp,
        isDefault: false,
        active: true
      });
      continue;
    }
    planMap.set(pp.id, pp);
  }
  const plans = Array.from(planMap.values());
  const hydratedUsers = (Array.isArray(parsed.users) ? parsed.users : []).map((raw) => {
    const u = raw;
    const email = String(u.email || "");
    const normalizedEmail = normalizeEmail(String(u.normalizedEmail || email));
    const role = normalizeLegacyRole(u.role, email);
    const status = normalizeLegacyStatus(u.status);
    const createdAt = String(u.createdAt || now);
    return {
      uid: String(u.uid || ""),
      fullName: String(u.fullName || normalizedEmail.split("@")[0] || "Creator"),
      email,
      normalizedEmail,
      role,
      status,
      emailVerified: Boolean(u.emailVerified),
      createdAt,
      updatedAt: String(u.updatedAt || now),
      lastLoginAt: String(u.lastLoginAt || now),
      planId: typeof u.planId === "string" && u.planId ? u.planId : EARLY_ACCESS_PLAN_ID,
      subscriptionStatus: u.subscriptionStatus || "active",
      billingInterval: u.billingInterval || "none",
      subscriptionStartDate: String(u.subscriptionStartDate || createdAt),
      subscriptionEndDate: typeof u.subscriptionEndDate === "string" ? u.subscriptionEndDate : null,
      entitlementVersion: typeof u.entitlementVersion === "number" ? u.entitlementVersion : 1
    };
  });
  const existingSuperAdmin = hydratedUsers.find((u) => u.role === "super_admin");
  const legacyOwnerId = existingSuperAdmin?.uid || LEGACY_SUPER_ADMIN_OWNER_ID;
  const demoCorporate = fallback.galleries.find((g) => g.id === "gal-ayala-gala");
  const sanitizeSampleDemoDesign = (cfg) => {
    if (!cfg) return cfg;
    const isLegacyStudio = (cfg.businessName || "").trim().toLowerCase() === "paper dreams cebu";
    if (!isLegacyStudio) return cfg;
    return {
      ...cfg,
      businessName: "Piclaya",
      logoText: "Piclaya",
      websiteUrl: (cfg.websiteUrl || "").includes("paperdreamscebu.com") ? "" : cfg.websiteUrl,
      facebookUrl: (cfg.facebookUrl || "").includes("paperdreamscebu") ? "" : cfg.facebookUrl,
      messengerUrl: (cfg.messengerUrl || "").includes("paperdreamscebu") ? "" : cfg.messengerUrl,
      footerMessage: (cfg.footerMessage || "").includes("Paper Dreams Cebu") ? "Delivered with Piclaya." : cfg.footerMessage,
      welcomeMessage: (cfg.welcomeMessage || "").includes("Paper Dreams Cebu") ? "Intimate natural-light studio portrait session." : cfg.welcomeMessage
    };
  };
  const hydratedGalleries = parsed.galleries.map((g) => {
    const copy = { ...g };
    if (!copy.ownerId) {
      copy.ownerId = legacyOwnerId;
    }
    if (copy.id === "gal-ayala-gala" && !copy.passwordHash && demoCorporate?.passwordHash) {
      copy.passwordHash = demoCorporate.passwordHash;
    }
    if (copy.isSampleDemo) {
      copy.draftConfig = sanitizeSampleDemoDesign(copy.draftConfig) || copy.draftConfig;
      if (copy.publishedConfig) {
        copy.publishedConfig = sanitizeSampleDemoDesign(copy.publishedConfig) || copy.publishedConfig;
      }
    }
    return copy;
  });
  const mergedLegacySettings = {
    ...fallback.settings,
    ...parsed.settings || {},
    publicBaseUrl: platformSettings.publicBaseUrl
  };
  const workspaceSettingsByUser = {};
  for (const [uid, ws] of Object.entries(parsed.workspaceSettingsByUser || {})) {
    if (!ws) continue;
    workspaceSettingsByUser[uid] = {
      ...ws,
      publicBaseUrl: sanitizeStoredPublicBaseUrl(ws.publicBaseUrl, platformSettings.publicBaseUrl)
    };
  }
  if (!workspaceSettingsByUser[legacyOwnerId]) {
    workspaceSettingsByUser[legacyOwnerId] = structuredClone(mergedLegacySettings);
  }
  const driveAuthorizations = Array.isArray(parsed.driveAuthorizations) ? parsed.driveAuthorizations.map((a) => ({ ...a })) : [];
  for (const gal of hydratedGalleries) {
    if (!gal.driveFolderId || gal.isSampleDemo) continue;
    const exists = driveAuthorizations.some(
      (a) => a.folderId === gal.driveFolderId && a.status === "verified"
    );
    if (!exists) {
      driveAuthorizations.push({
        folderId: gal.driveFolderId,
        ownerId: gal.ownerId,
        folderName: gal.driveFolderName || gal.eventName,
        status: "verified",
        verificationToken: `PG-LEGACY-${gal.id.slice(0, 8).toUpperCase()}`,
        verifiedVia: "legacy_migration",
        createdAt: gal.createdAt || now,
        verifiedAt: gal.createdAt || now
      });
    }
  }
  const analytics = Array.isArray(parsed.analytics) ? parsed.analytics : fallback.analytics;
  const analyticsByGallery = parsed.analyticsByGallery && typeof parsed.analyticsByGallery === "object" ? parsed.analyticsByGallery : {};
  if (Object.keys(analyticsByGallery).length === 0 && analytics.length > 0 && hydratedGalleries[0]) {
    const primaryGalId = hydratedGalleries[0].id;
    analyticsByGallery[primaryGalId] = analytics.map((p) => ({ ...p, galleryId: primaryGalId }));
  }
  return {
    settings: mergedLegacySettings,
    platformSettings,
    plans,
    workspaceSettingsByUser,
    driveAuthorizations,
    galleries: hydratedGalleries,
    collections: Array.isArray(parsed.collections) ? parsed.collections : [],
    media: parsed.media.map(hydrateMediaUrls),
    favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
    analytics,
    analyticsByGallery,
    users: hydratedUsers,
    billingOrders: Array.isArray(parsed.billingOrders) ? parsed.billingOrders : [],
    billingPayments: Array.isArray(parsed.billingPayments) ? parsed.billingPayments : [],
    eventPasses: Array.isArray(parsed.eventPasses) ? parsed.eventPasses : [],
    feedback: Array.isArray(parsed.feedback) ? parsed.feedback.filter((item) => Boolean(item && typeof item.id === "string")).map((item) => ({
      ...item,
      category: isFeedbackCategory(item.category) ? item.category : "other",
      status: isFeedbackStatus(item.status) ? item.status : "new",
      pagePath: sanitizeFeedbackPagePath(item.pagePath)
    })) : [],
    brandAssets: Array.isArray(parsed.brandAssets) ? parsed.brandAssets.filter(
      (a) => Boolean(a && typeof a.id === "string" && typeof a.ownerId === "string" && typeof a.storageFilename === "string")
    ) : [],
    // Non-destructively preserved legacy records
    memberships: Array.isArray(parsed.memberships) ? parsed.memberships : [],
    invitations: Array.isArray(parsed.invitations) ? parsed.invitations : [],
    pendingEmailAssignments: Array.isArray(parsed.pendingEmailAssignments) ? parsed.pendingEmailAssignments : []
  };
}
var GalleryServerStore = class {
  constructor(dataFilePath = STORE_DATA_FILE) {
    this.remoteHydratedAt = 0;
    this.inFlightHydration = null;
    this.pendingRemoteWrite = null;
    this.lastRemoteError = null;
    this.dataFilePath = dataFilePath;
    this.state = this.loadLocalFileOrInitial();
  }
  createSeedState() {
    if (process.env.START_EMPTY === "true") {
      const platformSettings = makeDefaultPlatformSettings();
      const legacySettings = makeLegacyOwnerSettings();
      return {
        settings: legacySettings,
        platformSettings,
        plans: makeDefaultPlans(),
        workspaceSettingsByUser: {
          [LEGACY_SUPER_ADMIN_OWNER_ID]: structuredClone(legacySettings)
        },
        driveAuthorizations: [],
        galleries: [],
        collections: [],
        media: [],
        favorites: [],
        analytics: [],
        analyticsByGallery: {},
        users: [],
        billingOrders: [],
        billingPayments: [],
        eventPasses: [],
        feedback: [],
        brandAssets: [],
        memberships: [],
        invitations: [],
        pendingEmailAssignments: []
      };
    }
    return createInitialStore();
  }
  loadLocalFileOrInitial() {
    const fallback = this.createSeedState();
    try {
      if (fs.existsSync(this.dataFilePath)) {
        const raw = fs.readFileSync(this.dataFilePath, "utf8");
        const parsed = JSON.parse(raw);
        const hydrated = hydrateLoadedState(parsed, fallback);
        if (hydrated) return hydrated;
      }
    } catch {
    }
    return fallback;
  }
  getPersistenceStatus() {
    const kv = getRemoteKvConfig();
    if (kv) {
      return {
        mode: "redis",
        persistent: true,
        provider: kv.provider,
        lastError: this.lastRemoteError
      };
    }
    if (process.env.VERCEL) {
      return {
        mode: "ephemeral_tmp",
        persistent: false,
        provider: "Vercel temporary memory (connect Upstash Redis for permanent storage)",
        lastError: null
      };
    }
    return {
      mode: "local_file",
      persistent: true,
      provider: "Local disk storage",
      lastError: null
    };
  }
  async ensureHydrated(force = false) {
    const kv = getRemoteKvConfig();
    if (!kv) return;
    const now = Date.now();
    if (!force && this.remoteHydratedAt > 0 && now - this.remoteHydratedAt < 15e3) {
      return;
    }
    if (this.inFlightHydration) {
      await this.inFlightHydration;
      if (!force) return;
    }
    const task = (async () => {
      try {
        const res = await fetch(`${kv.url}/get/${encodeURIComponent(REDIS_STATE_KEY)}`, {
          headers: { Authorization: `Bearer ${kv.token}` },
          cache: "no-store"
        });
        if (!res.ok) {
          this.lastRemoteError = `Remote storage read failed (${res.status})`;
          return;
        }
        const body = await res.json();
        if (typeof body.result === "string" && body.result.length > 2) {
          const parsed = JSON.parse(body.result);
          const hydrated = hydrateLoadedState(parsed, this.createSeedState());
          if (hydrated) {
            this.state = hydrated;
          }
        } else if (this.remoteHydratedAt === 0) {
          await this.writeRemoteState(kv);
        }
        this.remoteHydratedAt = Date.now();
        this.lastRemoteError = null;
      } catch (err) {
        this.lastRemoteError = err instanceof Error ? err.message : "Unable to reach remote storage.";
      }
    })().finally(() => {
      if (this.inFlightHydration === task) {
        this.inFlightHydration = null;
      }
    });
    this.inFlightHydration = task;
    await task;
  }
  async writeRemoteState(kv) {
    try {
      const res = await fetch(kv.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${kv.token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(["SET", REDIS_STATE_KEY, JSON.stringify(this.state)])
      });
      if (!res.ok) {
        this.lastRemoteError = `Remote storage write failed (${res.status})`;
      } else {
        this.remoteHydratedAt = Date.now();
        this.lastRemoteError = null;
      }
    } catch (err) {
      this.lastRemoteError = err instanceof Error ? err.message : "Unable to save to remote storage.";
    }
  }
  queueRemoteOperation(fn) {
    const kv = getRemoteKvConfig();
    if (!kv) return;
    const prev = this.pendingRemoteWrite || Promise.resolve();
    const next = prev.catch(() => void 0).then(() => fn(kv));
    this.pendingRemoteWrite = next;
  }
  async writeRemoteBrandAsset(kv, assetId, buffer) {
    try {
      const res = await fetch(kv.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${kv.token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(["SET", `${REDIS_BRAND_ASSET_PREFIX}${assetId}`, buffer.toString("base64")])
      });
      if (!res.ok) {
        this.lastRemoteError = `Remote brand asset write failed (${res.status})`;
      }
    } catch (err) {
      this.lastRemoteError = err instanceof Error ? err.message : "Unable to save brand asset to remote storage.";
    }
  }
  async deleteRemoteBrandAsset(kv, assetId) {
    try {
      await fetch(kv.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${kv.token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(["DEL", `${REDIS_BRAND_ASSET_PREFIX}${assetId}`])
      });
    } catch {
    }
  }
  async readBrandAssetBuffer(asset) {
    const filePath = this.resolveBrandAssetFilePath(asset);
    if (filePath && fs.existsSync(filePath)) {
      try {
        return fs.readFileSync(filePath);
      } catch {
      }
    }
    const kv = getRemoteKvConfig();
    if (!kv) return null;
    try {
      const res = await fetch(
        `${kv.url}/get/${encodeURIComponent(`${REDIS_BRAND_ASSET_PREFIX}${asset.id}`)}`,
        {
          headers: { Authorization: `Bearer ${kv.token}` },
          cache: "no-store"
        }
      );
      if (!res.ok) return null;
      const body = await res.json();
      if (typeof body.result !== "string" || body.result.length === 0) return null;
      const buffer = Buffer.from(body.result, "base64");
      if (buffer.length === 0) return null;
      if (filePath) {
        try {
          fs.mkdirSync(path2.dirname(filePath), { recursive: true });
          fs.writeFileSync(filePath, buffer);
        } catch {
        }
      }
      return buffer;
    } catch {
      return null;
    }
  }
  persistState() {
    try {
      const tmpPath = `${this.dataFilePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.state), "utf8");
      fs.renameSync(tmpPath, this.dataFilePath);
    } catch {
    }
    this.queueRemoteOperation((kv) => this.writeRemoteState(kv));
  }
  async flushPersistence() {
    const current = this.pendingRemoteWrite;
    if (current) {
      try {
        await current;
      } finally {
        if (this.pendingRemoteWrite === current) {
          this.pendingRemoteWrite = null;
        }
      }
    }
  }
  // ---------------------------------------------------------------------------
  // Public Site Info & Platform Settings
  // ---------------------------------------------------------------------------
  getPlatformSettings() {
    return { ...this.state.platformSettings };
  }
  isPublicBetaEnabled() {
    return Boolean(this.state.platformSettings.earlyAccessEnabled);
  }
  updatePlatformSettings(patch) {
    const cleanPatch = {};
    if (typeof patch.appName === "string" && patch.appName.trim()) {
      cleanPatch.appName = patch.appName.trim().slice(0, 60);
    }
    if (typeof patch.brandingTagline === "string") {
      cleanPatch.brandingTagline = patch.brandingTagline.trim().slice(0, 180);
    }
    if (typeof patch.earlyAccessEnabled === "boolean") {
      cleanPatch.earlyAccessEnabled = patch.earlyAccessEnabled;
    }
    if (typeof patch.earlyAccessBannerText === "string") {
      cleanPatch.earlyAccessBannerText = patch.earlyAccessBannerText.trim().slice(0, 220);
    }
    if (typeof patch.registrationOpen === "boolean") {
      cleanPatch.registrationOpen = patch.registrationOpen;
    }
    if (typeof patch.defaultExpirationDays === "number" && Number.isFinite(patch.defaultExpirationDays)) {
      cleanPatch.defaultExpirationDays = Math.max(7, Math.min(3650, Math.round(patch.defaultExpirationDays)));
    }
    if (typeof patch.maxZipFiles === "number" && Number.isFinite(patch.maxZipFiles)) {
      cleanPatch.maxZipFiles = Math.max(5, Math.min(250, Math.round(patch.maxZipFiles)));
    }
    if (typeof patch.maxZipMb === "number" && Number.isFinite(patch.maxZipMb)) {
      cleanPatch.maxZipMb = Math.max(25, Math.min(2048, Math.round(patch.maxZipMb)));
    }
    if (typeof patch.supportEmail === "string") {
      cleanPatch.supportEmail = patch.supportEmail.trim().slice(0, 160);
    }
    if (typeof patch.publicBaseUrl === "string") {
      cleanPatch.publicBaseUrl = sanitizeStoredPublicBaseUrl(
        patch.publicBaseUrl,
        resolveDefaultPublicBaseUrl()
      );
    }
    this.state.platformSettings = {
      ...this.state.platformSettings,
      ...cleanPatch
    };
    this.persistState();
    return { ...this.state.platformSettings };
  }
  isGalleryEligibleAsPublicSample(gallery) {
    if (!gallery) return false;
    return gallery.status === "published" && gallery.accessMode === "unlisted" && Boolean(gallery.publishedConfig) && !isGalleryExpired(gallery.expiresAt);
  }
  resolvePublicSampleGalleries() {
    const p = this.state.platformSettings;
    const configuredIds = Array.isArray(p.sampleGalleryIds) ? p.sampleGalleryIds : [];
    const seen = /* @__PURE__ */ new Set();
    const eligibleList = [];
    const tryPush = (id) => {
      if (!id || seen.has(id)) return;
      const found = this.state.galleries.find((g) => g.id === id);
      if (found && this.isGalleryEligibleAsPublicSample(found)) {
        seen.add(found.id);
        eligibleList.push(found);
      }
    };
    tryPush(p.featuredSampleGalleryId);
    for (const id of configuredIds) {
      tryPush(id);
    }
    const featuredGallery = p.featuredSampleGalleryId && eligibleList.find((g) => g.id === p.featuredSampleGalleryId) || eligibleList[0] || null;
    return {
      featuredSampleGallerySlug: featuredGallery?.slug || "cebu-garden-wedding",
      sampleGalleries: eligibleList.map((g) => ({
        id: g.id,
        slug: g.slug,
        eventName: g.eventName,
        eventDate: g.eventDate,
        category: g.category,
        photoCount: g.photoCount
      }))
    };
  }
  getPublicSiteInfo() {
    const p = this.state.platformSettings;
    const brandName = !p.appName || p.appName === "PaperGallery" || p.appName === "Paper Gallery" ? "Piclaya" : p.appName;
    const supportEmail = !p.supportEmail || p.supportEmail === "hello@papergallery.app" ? "hello@piclaya.app" : p.supportEmail;
    const { featuredSampleGallerySlug, sampleGalleries } = this.resolvePublicSampleGalleries();
    return {
      appName: brandName,
      brandingTagline: p.brandingTagline,
      earlyAccessEnabled: p.earlyAccessEnabled,
      earlyAccessBannerText: p.earlyAccessBannerText,
      registrationOpen: p.registrationOpen,
      supportEmail,
      businessName: brandName,
      logoText: brandName,
      contactEmail: supportEmail,
      websiteUrl: p.publicBaseUrl,
      facebookUrl: "",
      messengerUrl: "",
      footerMessage: `${brandName} \u2014 Turn Google Drive folders into professional photo galleries.`,
      featuredSampleGallerySlug,
      sampleGalleries
    };
  }
  // ---------------------------------------------------------------------------
  // Plans & Centralized Server-Side Entitlement Resolution
  // ---------------------------------------------------------------------------
  listPlans() {
    return this.state.plans.map((p) => structuredClone(p));
  }
  getPlanById(planId) {
    return this.state.plans.find((p) => p.id === planId) || this.state.plans.find((p) => p.id === FREE_PLAN_ID) || this.state.plans[0] || makeDefaultPlans()[0];
  }
  /**
   * Lazily and consistently reconciles expired prepaid plans and expired gallery-bound Event Passes.
   * - Expired Freelancer/Studio plan returns the workspace to Free while preserving all galleries,
   *   photos, and client selections.
   * - Expired Event Pass automatically archives ONLY its assigned gallery while retaining its
   *   settings, selections, and order records.
   */
  reconcileWorkspaceExpirations(uid, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const nowMs = Date.parse(nowIso);
    if (Number.isNaN(nowMs)) return false;
    let mutated = false;
    const user = this.getUserByUid(uid);
    if (user && (user.planId === FREELANCER_PLAN_ID || user.planId === STUDIO_PLAN_ID) && user.subscriptionEndDate) {
      const endMs = Date.parse(user.subscriptionEndDate);
      if (Number.isFinite(endMs) && endMs <= nowMs) {
        user.planId = FREE_PLAN_ID;
        user.subscriptionStatus = "active";
        user.billingInterval = "none";
        user.subscriptionEndDate = null;
        user.entitlementVersion = (user.entitlementVersion || 1) + 1;
        user.updatedAt = nowIso;
        mutated = true;
      }
    }
    for (const pass of this.state.eventPasses) {
      if (pass.ownerId !== uid || pass.status !== "active") continue;
      const expMs = Date.parse(pass.expiresAt);
      if (Number.isFinite(expMs) && expMs <= nowMs) {
        pass.status = "expired";
        mutated = true;
        const gal = this.findGalleryById(pass.galleryId);
        if (gal && gal.ownerId === uid && gal.status !== "archived") {
          gal.status = "archived";
          gal.updatedAt = nowIso;
          pass.archivedAtExpiry = true;
        }
      }
    }
    if (mutated) {
      this.persistState();
    }
    return mutated;
  }
  getActiveEventPassForGallery(ownerUid, galleryId, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const nowMs = Date.parse(nowIso);
    const pass = this.state.eventPasses.find(
      (p) => p.ownerId === ownerUid && p.galleryId === galleryId && p.status === "active" && Date.parse(p.expiresAt) > nowMs
    );
    return pass ? { ...pass } : null;
  }
  hasFreelancerToolsForGallery(owner, galleryId, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    this.reconcileWorkspaceExpirations(owner.uid, nowIso);
    const { entitlements } = this.getUserPlanAndEntitlements(owner, nowIso);
    if (entitlements.customBranding && entitlements.removePlatformAttribution) {
      return true;
    }
    if (galleryId) {
      return Boolean(this.getActiveEventPassForGallery(owner.uid, galleryId, nowIso));
    }
    return false;
  }
  getUserPlanAndEntitlements(user, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    this.reconcileWorkspaceExpirations(user.uid, nowIso);
    const freshUser = this.getUserByUid(user.uid) || user;
    const plan = this.getPlanById(freshUser.planId || FREE_PLAN_ID);
    return {
      plan: structuredClone(plan),
      entitlements: structuredClone(plan.entitlements)
    };
  }
  /**
   * Computes active published gallery usage.
   * Drafts, archived galleries, and expired galleries NEVER count toward the active limit.
   * Galleries covered by an active Event Pass occupy their own dedicated pass slot.
   */
  getActiveGalleryUsage(ownerUid, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    this.reconcileWorkspaceExpirations(ownerUid, nowIso);
    const nowMs = Date.parse(nowIso);
    const user = this.getUserByUid(ownerUid);
    const effectivePlan = this.getPlanById(user?.planId || FREE_PLAN_ID);
    const entitlements = structuredClone(effectivePlan.entitlements);
    const activeEventPasses = this.state.eventPasses.filter((p) => p.ownerId === ownerUid && p.status === "active" && Date.parse(p.expiresAt) > nowMs).map((p) => ({ ...p }));
    const activePassGalleryIds = new Set(activeEventPasses.map((p) => p.galleryId));
    const publishedGalleries = this.state.galleries.filter((g) => {
      if (g.ownerId !== ownerUid) return false;
      if (g.status !== "published") return false;
      const expMs = Date.parse(g.expiresAt);
      if (Number.isFinite(expMs) && expMs <= nowMs) return false;
      return true;
    });
    let basePublishedCount = 0;
    let eventPassPublishedCount = 0;
    for (const g of publishedGalleries) {
      if (activePassGalleryIds.has(g.id)) {
        eventPassPublishedCount += 1;
      } else {
        basePublishedCount += 1;
      }
    }
    const baseLimit = entitlements.maxGalleries;
    return {
      effectivePlan: structuredClone(effectivePlan),
      entitlements,
      totalPublishedCount: publishedGalleries.length,
      basePublishedCount,
      eventPassPublishedCount,
      activeEventPasses,
      baseLimit,
      isOverBaseLimit: baseLimit !== null && basePublishedCount > baseLimit
    };
  }
  checkCanPublishGallery(ownerUid, targetGalleryId, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const usage = this.getActiveGalleryUsage(ownerUid, nowIso);
    const existing = targetGalleryId ? this.findGalleryById(targetGalleryId) : void 0;
    if (existing && existing.ownerId === ownerUid && existing.status === "published" && Date.parse(existing.expiresAt) > Date.parse(nowIso)) {
      return { allowed: true };
    }
    if (targetGalleryId && this.getActiveEventPassForGallery(ownerUid, targetGalleryId, nowIso)) {
      return { allowed: true };
    }
    if (usage.baseLimit !== null && usage.basePublishedCount >= usage.baseLimit) {
      const isFree = usage.effectivePlan.id === FREE_PLAN_ID;
      return {
        allowed: false,
        status: 403,
        code: "ACTIVE_GALLERY_LIMIT_REACHED",
        error: isFree ? "You\u2019re using all 3 Free galleries." : `You\u2019re using all ${usage.baseLimit} active galleries on ${usage.effectivePlan.name}.`,
        activeCount: usage.basePublishedCount,
        limit: usage.baseLimit,
        planId: usage.effectivePlan.id,
        ...targetGalleryId ? { galleryId: targetGalleryId } : {}
      };
    }
    return { allowed: true };
  }
  getWorkspaceBillingSummary(uid, paymongoMeta, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const usage = this.getActiveGalleryUsage(uid, nowIso);
    const user = this.getUserByUid(uid);
    const orders = this.state.billingOrders.filter((o) => o.ownerId === uid).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).map((o) => ({ ...o }));
    const payments = this.state.billingPayments.filter((p) => p.ownerId === uid).sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt)).map((p) => ({ ...p }));
    const expiredEventPasses = this.state.eventPasses.filter((p) => p.ownerId === uid && p.status === "expired").sort((a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt)).map((p) => ({ ...p }));
    const lastPlanPayment = payments.find(
      (p) => p.packageId === FREELANCER_PLAN_ID || p.packageId === STUDIO_PLAN_ID
    );
    const isNowFreeAfterPaid = usage.effectivePlan.id === FREE_PLAN_ID && Boolean(lastPlanPayment && Date.parse(lastPlanPayment.accessEndAt) <= Date.parse(nowIso));
    const userGalleries = this.state.galleries.filter((g) => g.ownerId === uid);
    const draftGalleriesCount = userGalleries.filter((g) => g.status === "draft").length;
    const archivedGalleriesCount = userGalleries.filter((g) => g.status === "archived").length;
    const canRemoveAttribution = usage.effectivePlan.id === FREELANCER_PLAN_ID || usage.effectivePlan.id === STUDIO_PLAN_ID || usage.effectivePlan.id === EARLY_ACCESS_PLAN_ID;
    return {
      effectivePlanId: usage.effectivePlan.id,
      effectivePlanName: usage.effectivePlan.name,
      isGrandfatheredEarlyAccess: usage.effectivePlan.id === EARLY_ACCESS_PLAN_ID,
      canRemoveAttribution,
      activeGalleriesCount: usage.totalPublishedCount,
      baseActiveGalleriesCount: usage.basePublishedCount,
      draftGalleriesCount,
      archivedGalleriesCount,
      activeGalleriesLimit: usage.baseLimit,
      activeEventPassesCount: usage.activeEventPasses.length,
      isOverFreeLimitAfterExpiry: usage.effectivePlan.id === FREE_PLAN_ID && usage.isOverBaseLimit,
      paidThroughAt: user?.subscriptionEndDate || null,
      lastExpiredPlanId: isNowFreeAfterPaid && lastPlanPayment ? lastPlanPayment.packageId : null,
      lastExpiredAt: isNowFreeAfterPaid && lastPlanPayment ? lastPlanPayment.accessEndAt : null,
      billingMode: paymongoMeta.mode,
      paymongoConfigured: paymongoMeta.configured,
      paymentMethods: [...paymongoMeta.paymentMethods],
      activeEventPasses: usage.activeEventPasses,
      expiredEventPasses,
      orders,
      payments,
      rolloutPolicy: { ...ROLLOUT_POLICY }
    };
  }
  // ---------------------------------------------------------------------------
  // Prepaid Billing Orders, Atomic Webhook Confirmation & Event Passes
  // ---------------------------------------------------------------------------
  createPendingBillingOrder(input) {
    if (this.isPublicBetaEnabled()) {
      return {
        ok: false,
        status: 403,
        code: "PUBLIC_BETA_PAYMENTS_DISABLED",
        error: "Paid plans and checkout are paused while Piclaya is in Public Beta. Enjoy free access during the beta."
      };
    }
    const nowIso = input.nowIso || (/* @__PURE__ */ new Date()).toISOString();
    const offer = resolvePrepaidOffer(input.packageId, input.billingPeriod);
    if (!offer) {
      return { ok: false, status: 400, error: "Unsupported package or billing period." };
    }
    if (!offer.checkoutEnabled) {
      const catEntry = SERVER_PLAN_CATALOG[input.packageId];
      return {
        ok: false,
        status: 400,
        error: catEntry?.checkoutDisabledReason || "Checkout is not enabled for this package yet because its paid features are still planned."
      };
    }
    let boundGalleryId = null;
    let boundGalleryName = null;
    if (input.packageId === "event-pass") {
      const targetId = typeof input.galleryId === "string" ? input.galleryId.trim() : "";
      if (!targetId) {
        return {
          ok: false,
          status: 400,
          error: "An Event Pass must be attached to one of your galleries."
        };
      }
      const gal = this.findGalleryById(targetId);
      if (!gal) {
        return { ok: false, status: 404, error: "Selected gallery not found." };
      }
      if (gal.ownerId !== input.owner.uid) {
        return {
          ok: false,
          status: 403,
          error: "You can only purchase an Event Pass for a gallery in your own workspace."
        };
      }
      boundGalleryId = gal.id;
      boundGalleryName = gal.eventName;
    }
    this.reconcileWorkspaceExpirations(input.owner.uid, nowIso);
    const freshOwner = this.getUserByUid(input.owner.uid) || input.owner;
    let previewBase = nowIso;
    if (input.packageId !== "event-pass" && freshOwner.planId === input.packageId && freshOwner.subscriptionEndDate && Date.parse(freshOwner.subscriptionEndDate) > Date.parse(nowIso)) {
      previewBase = freshOwner.subscriptionEndDate;
    } else if (input.packageId === "event-pass" && boundGalleryId) {
      const existingPass = this.getActiveEventPassForGallery(input.owner.uid, boundGalleryId, nowIso);
      if (existingPass && Date.parse(existingPass.expiresAt) > Date.parse(nowIso)) {
        previewBase = existingPass.expiresAt;
      }
    }
    const accessEndDatePreview = calculatePrepaidAccessEndDate(previewBase, offer.billingPeriod);
    const order = {
      id: `ord_${crypto2.randomBytes(8).toString("hex")}`,
      ownerId: input.owner.uid,
      packageId: offer.packageId,
      billingPeriod: offer.billingPeriod,
      galleryId: boundGalleryId,
      galleryName: boundGalleryName,
      amountPhp: offer.amountPhp,
      amountCentavos: offer.amountCentavos,
      currency: "PHP",
      mode: input.mode,
      status: "pending",
      checkoutSessionId: null,
      checkoutUrl: null,
      paymentId: null,
      paymentMethod: null,
      grantedAccessStartAt: null,
      grantedAccessEndAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      paidAt: null
    };
    this.state.billingOrders.unshift(order);
    this.persistState();
    return {
      ok: true,
      order: { ...order },
      accessEndDatePreview,
      durationLabel: offer.durationLabel,
      shortDescription: offer.shortDescription
    };
  }
  attachCheckoutSessionToOrder(orderId, checkoutSessionId, checkoutUrl) {
    const order = this.state.billingOrders.find((o) => o.id === orderId);
    if (!order) return null;
    order.checkoutSessionId = checkoutSessionId;
    order.checkoutUrl = checkoutUrl;
    order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.persistState();
    return { ...order };
  }
  getBillingOrderById(orderId) {
    const found = this.state.billingOrders.find((o) => o.id === orderId);
    return found ? { ...found } : void 0;
  }
  markBillingOrderStatus(orderId, status, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const order = this.state.billingOrders.find((o) => o.id === orderId);
    if (!order) return null;
    if (order.status === "paid") return { ...order };
    order.status = status;
    order.updatedAt = nowIso;
    this.persistState();
    return { ...order };
  }
  /**
   * Atomically verifies and confirms a PayMongo payment against a stored order, records the
   * payment, and grants or extends the paid entitlement (or gallery-bound Event Pass).
   * Strictly idempotent on both orderId and paymongoPaymentId / paymongoEventId.
   */
  confirmOrderPaymentAtomically(input) {
    const nowIso = input.nowIso || (/* @__PURE__ */ new Date()).toISOString();
    const nowMs = Date.parse(nowIso);
    const existingPaymentByProviderId = this.state.billingPayments.find(
      (p) => p.paymongoPaymentId === input.paymongoPaymentId || input.paymongoEventId && p.paymongoEventId === input.paymongoEventId
    );
    if (existingPaymentByProviderId) {
      const existingOrder = this.state.billingOrders.find(
        (o) => o.id === existingPaymentByProviderId.orderId
      );
      if (existingOrder) {
        return {
          ok: true,
          idempotentDuplicate: true,
          order: { ...existingOrder },
          payment: { ...existingPaymentByProviderId }
        };
      }
    }
    const order = (input.orderId ? this.state.billingOrders.find((o) => o.id === input.orderId) : void 0) || (input.checkoutSessionId ? this.state.billingOrders.find((o) => o.checkoutSessionId === input.checkoutSessionId) : void 0);
    if (!order) {
      return { ok: false, status: 404, error: "Stored billing order not found for payment." };
    }
    if (order.status === "paid") {
      const existingPayment = this.state.billingPayments.find((p) => p.orderId === order.id);
      if (existingPayment) {
        return {
          ok: true,
          idempotentDuplicate: true,
          order: { ...order },
          payment: { ...existingPayment }
        };
      }
    }
    if (order.checkoutSessionId && input.checkoutSessionId && order.checkoutSessionId !== input.checkoutSessionId) {
      return { ok: false, status: 400, error: "Checkout session ID does not match stored order." };
    }
    if (input.amountCentavos !== order.amountCentavos) {
      return {
        ok: false,
        status: 400,
        error: `Paid amount (${input.amountCentavos}) does not match order amount (${order.amountCentavos}).`
      };
    }
    if ((input.currency || "").toUpperCase() !== order.currency) {
      return {
        ok: false,
        status: 400,
        error: `Paid currency (${input.currency}) does not match order currency (${order.currency}).`
      };
    }
    const expectedLivemode = order.mode === "live";
    if (input.livemode !== expectedLivemode) {
      return {
        ok: false,
        status: 400,
        error: `PayMongo mode mismatch: order is ${order.mode} mode but payment livemode=${String(input.livemode)}.`
      };
    }
    const owner = this.getUserByUid(order.ownerId);
    if (!owner) {
      return { ok: false, status: 404, error: "Workspace owner account no longer exists." };
    }
    this.reconcileWorkspaceExpirations(owner.uid, nowIso);
    let accessStartAt = nowIso;
    let accessEndAt = calculatePrepaidAccessEndDate(nowIso, order.billingPeriod);
    let grantedEventPass;
    if (order.packageId === "event-pass") {
      if (!order.galleryId) {
        return { ok: false, status: 400, error: "Event Pass order is missing its target gallery." };
      }
      const gallery = this.findGalleryById(order.galleryId);
      if (!gallery || gallery.ownerId !== owner.uid) {
        return { ok: false, status: 404, error: "Event Pass target gallery not found." };
      }
      const existingPass = this.state.eventPasses.find(
        (p) => p.ownerId === owner.uid && p.galleryId === gallery.id && p.status === "active" && Date.parse(p.expiresAt) > nowMs
      );
      if (existingPass) {
        accessStartAt = existingPass.expiresAt;
        accessEndAt = calculatePrepaidAccessEndDate(existingPass.expiresAt, "one_time_60d");
        existingPass.expiresAt = accessEndAt;
        existingPass.orderId = order.id;
        existingPass.paymentId = input.paymongoPaymentId;
        grantedEventPass = { ...existingPass };
      } else {
        accessStartAt = nowIso;
        accessEndAt = calculatePrepaidAccessEndDate(nowIso, "one_time_60d");
        const createdPass = {
          id: `ep_${crypto2.randomBytes(6).toString("hex")}`,
          ownerId: owner.uid,
          galleryId: gallery.id,
          galleryName: gallery.eventName,
          orderId: order.id,
          paymentId: input.paymongoPaymentId,
          status: "active",
          startsAt: accessStartAt,
          expiresAt: accessEndAt,
          archivedAtExpiry: false,
          createdAt: nowIso
        };
        this.state.eventPasses.unshift(createdPass);
        grantedEventPass = { ...createdPass };
      }
    } else {
      const isEarlyRenewal = owner.planId === order.packageId && Boolean(owner.subscriptionEndDate) && Date.parse(owner.subscriptionEndDate) > nowMs;
      accessStartAt = isEarlyRenewal ? owner.subscriptionEndDate : nowIso;
      accessEndAt = calculatePrepaidAccessEndDate(accessStartAt, order.billingPeriod);
      owner.planId = order.packageId;
      owner.subscriptionStatus = "active";
      owner.billingInterval = order.billingPeriod === "annual" ? "annual" : "monthly";
      if (!isEarlyRenewal) {
        owner.subscriptionStartDate = nowIso;
      }
      owner.subscriptionEndDate = accessEndAt;
      owner.entitlementVersion = (owner.entitlementVersion || 1) + 1;
      owner.updatedAt = nowIso;
    }
    const paidAtIso = input.paidAt || nowIso;
    const payment = {
      id: `pay_${crypto2.randomBytes(8).toString("hex")}`,
      orderId: order.id,
      ownerId: owner.uid,
      packageId: order.packageId,
      billingPeriod: order.billingPeriod,
      galleryId: order.galleryId,
      paymongoPaymentId: input.paymongoPaymentId,
      paymongoEventId: input.paymongoEventId || null,
      checkoutSessionId: input.checkoutSessionId || order.checkoutSessionId || "",
      amountPhp: order.amountPhp,
      amountCentavos: order.amountCentavos,
      currency: order.currency,
      mode: order.mode,
      paymentMethod: input.paymentMethod || null,
      accessStartAt,
      accessEndAt,
      paidAt: paidAtIso,
      createdAt: nowIso
    };
    order.status = "paid";
    order.paymentId = input.paymongoPaymentId;
    order.paymentMethod = input.paymentMethod || null;
    order.grantedAccessStartAt = accessStartAt;
    order.grantedAccessEndAt = accessEndAt;
    order.paidAt = paidAtIso;
    order.updatedAt = nowIso;
    this.state.billingPayments.unshift(payment);
    this.persistState();
    return {
      ok: true,
      idempotentDuplicate: false,
      order: { ...order },
      payment: { ...payment },
      ...grantedEventPass ? { eventPass: grantedEventPass } : {}
    };
  }
  upsertPlan(planId, patch) {
    const idx = this.state.plans.findIndex((p) => p.id === planId);
    if (idx < 0) return null;
    const existing = this.state.plans[idx];
    const nextEntitlements = {
      ...existing.entitlements,
      ...patch.entitlements || {}
    };
    const updated = {
      ...existing,
      name: typeof patch.name === "string" && patch.name.trim() ? patch.name.trim().slice(0, 60) : existing.name,
      description: typeof patch.description === "string" ? patch.description.trim().slice(0, 240) : existing.description,
      active: typeof patch.active === "boolean" ? patch.active : existing.active,
      priceMonthlyUsd: typeof patch.priceMonthlyUsd === "number" && patch.priceMonthlyUsd >= 0 ? patch.priceMonthlyUsd : existing.priceMonthlyUsd,
      priceAnnualUsd: typeof patch.priceAnnualUsd === "number" && patch.priceAnnualUsd >= 0 ? patch.priceAnnualUsd : existing.priceAnnualUsd,
      entitlementVersion: existing.entitlementVersion + 1,
      entitlements: nextEntitlements,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.state.plans[idx] = updated;
    this.persistState();
    return structuredClone(updated);
  }
  // ---------------------------------------------------------------------------
  // User Accounts, Role Resolution, & Idempotent Legacy Ownership Migration
  // ---------------------------------------------------------------------------
  getUserByUid(uid) {
    return this.state.users.find((u) => u.uid === uid);
  }
  getUserByNormalizedEmail(email) {
    const normalized = normalizeEmail(email);
    if (!normalized) return void 0;
    return this.state.users.find((u) => u.normalizedEmail === normalized);
  }
  syncAuthenticatedUser(claims, fullNameOverride) {
    if (!claims.emailVerified) {
      return {
        ok: false,
        status: 403,
        code: "EMAIL_NOT_VERIFIED",
        error: "Please verify your email address before using Piclaya."
      };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const normalized = normalizeEmail(claims.email);
    const existing = this.getUserByUid(claims.uid);
    const resolvedRole = isAdminEmail(claims.email) ? "super_admin" : existing?.role === "super_admin" ? "super_admin" : "user";
    if (!existing && !this.state.platformSettings.registrationOpen && resolvedRole !== "super_admin") {
      return {
        ok: false,
        status: 403,
        error: "New account registration is currently paused by the platform administrator."
      };
    }
    const cleanOverride = typeof fullNameOverride === "string" && fullNameOverride.trim().length > 0 ? fullNameOverride.trim().slice(0, 120) : "";
    let profile;
    let isNewUser = false;
    if (existing) {
      existing.email = claims.email || existing.email;
      existing.normalizedEmail = normalized || existing.normalizedEmail;
      existing.emailVerified = Boolean(claims.emailVerified);
      existing.role = resolvedRole;
      if (cleanOverride) {
        existing.fullName = cleanOverride;
      } else if (!existing.fullName && claims.fullName) {
        existing.fullName = claims.fullName.slice(0, 120);
      }
      if (!existing.planId) existing.planId = FREE_PLAN_ID;
      if (!existing.subscriptionStatus) existing.subscriptionStatus = "active";
      if (!existing.billingInterval) existing.billingInterval = "none";
      if (!existing.subscriptionStartDate) existing.subscriptionStartDate = existing.createdAt || now;
      if (typeof existing.entitlementVersion !== "number") existing.entitlementVersion = 1;
      existing.lastLoginAt = now;
      existing.updatedAt = now;
      profile = existing;
    } else {
      isNewUser = true;
      const defaultPlan = resolvedRole === "super_admin" ? this.getPlanById(EARLY_ACCESS_PLAN_ID) : this.getPlanById(FREE_PLAN_ID);
      profile = {
        uid: claims.uid,
        fullName: cleanOverride || claims.fullName || normalized.split("@")[0] || "Creator",
        email: claims.email,
        normalizedEmail: normalized,
        role: resolvedRole,
        status: "active",
        emailVerified: Boolean(claims.emailVerified),
        createdAt: now,
        updatedAt: now,
        lastLoginAt: now,
        planId: defaultPlan.id,
        subscriptionStatus: "active",
        billingInterval: "none",
        subscriptionStartDate: now,
        subscriptionEndDate: null,
        entitlementVersion: defaultPlan.entitlementVersion || 1
      };
      this.state.users.unshift(profile);
    }
    if (profile.role === "super_admin") {
      this.claimLegacySuperAdminResources(profile.uid);
    }
    if (!this.state.workspaceSettingsByUser[profile.uid]) {
      this.state.workspaceSettingsByUser[profile.uid] = makeDefaultUserWorkspaceSettings(
        profile,
        this.state.platformSettings
      );
    }
    this.persistState();
    return { ok: true, profile: { ...profile }, isNewUser };
  }
  claimLegacySuperAdminResources(superAdminUid) {
    let migrated = false;
    for (const g of this.state.galleries) {
      if (!g.ownerId || g.ownerId === LEGACY_SUPER_ADMIN_OWNER_ID) {
        g.ownerId = superAdminUid;
        migrated = true;
      }
    }
    for (const auth of this.state.driveAuthorizations) {
      if (!auth.ownerId || auth.ownerId === LEGACY_SUPER_ADMIN_OWNER_ID) {
        auth.ownerId = superAdminUid;
        migrated = true;
      }
    }
    if (this.state.workspaceSettingsByUser[LEGACY_SUPER_ADMIN_OWNER_ID] && !this.state.workspaceSettingsByUser[superAdminUid]) {
      this.state.workspaceSettingsByUser[superAdminUid] = structuredClone(
        this.state.workspaceSettingsByUser[LEGACY_SUPER_ADMIN_OWNER_ID]
      );
      delete this.state.workspaceSettingsByUser[LEGACY_SUPER_ADMIN_OWNER_ID];
      migrated = true;
    }
    if (migrated) {
      this.persistState();
    }
  }
  updateUserFullName(uid, fullName) {
    const user = this.getUserByUid(uid);
    if (!user) return null;
    const cleaned = fullName.trim().slice(0, 120);
    if (!cleaned) return null;
    user.fullName = cleaned;
    user.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.persistState();
    return { ...user };
  }
  // ---------------------------------------------------------------------------
  // Per-User Isolated Workspace Settings & Scoped Bootstrap
  // ---------------------------------------------------------------------------
  getWorkspaceSettings(uid) {
    const existing = this.state.workspaceSettingsByUser[uid];
    if (existing) {
      return {
        ...existing,
        publicBaseUrl: sanitizeStoredPublicBaseUrl(
          existing.publicBaseUrl,
          sanitizeStoredPublicBaseUrl(
            this.state.platformSettings.publicBaseUrl,
            DEFAULT_PUBLIC_GALLERY_BASE_URL
          )
        ),
        maxZipFiles: this.state.platformSettings.maxZipFiles,
        maxZipMb: this.state.platformSettings.maxZipMb
      };
    }
    const user = this.getUserByUid(uid);
    const created = makeDefaultUserWorkspaceSettings(
      user || { fullName: "Photography Studio", email: "" },
      this.state.platformSettings
    );
    this.state.workspaceSettingsByUser[uid] = created;
    return { ...created };
  }
  updateWorkspaceSettings(uid, patch, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const current = this.getWorkspaceSettings(uid);
    const sanitized = {};
    if (typeof patch.businessName === "string") sanitized.businessName = patch.businessName.trim().slice(0, 120);
    if (typeof patch.logoText === "string") sanitized.logoText = patch.logoText.trim().slice(0, 80);
    if (typeof patch.logoUrl === "string") sanitized.logoUrl = patch.logoUrl.trim().slice(0, 400);
    if (typeof patch.contactEmail === "string") sanitized.contactEmail = patch.contactEmail.trim().slice(0, 160);
    if (typeof patch.websiteUrl === "string") sanitized.websiteUrl = patch.websiteUrl.trim().slice(0, 300);
    if (typeof patch.facebookUrl === "string") sanitized.facebookUrl = patch.facebookUrl.trim().slice(0, 300);
    if (typeof patch.messengerUrl === "string") sanitized.messengerUrl = patch.messengerUrl.trim().slice(0, 300);
    if (typeof patch.footerMessage === "string") sanitized.footerMessage = patch.footerMessage.trim().slice(0, 200);
    if (typeof patch.defaultExpirationDays === "number" && Number.isFinite(patch.defaultExpirationDays)) {
      sanitized.defaultExpirationDays = Math.max(7, Math.min(3650, Math.round(patch.defaultExpirationDays)));
    }
    if (typeof patch.defaultAllowIndividualDownload === "boolean") {
      sanitized.defaultAllowIndividualDownload = patch.defaultAllowIndividualDownload;
    }
    if (typeof patch.defaultAllowBulkDownload === "boolean") {
      sanitized.defaultAllowBulkDownload = patch.defaultAllowBulkDownload;
    }
    if (patch.defaultAccessMode === "" || patch.defaultAccessMode === "unlisted" || patch.defaultAccessMode === "password" || patch.defaultAccessMode === "private") {
      sanitized.defaultAccessMode = patch.defaultAccessMode;
    }
    if (typeof patch.defaultAutoSync === "boolean") {
      sanitized.defaultAutoSync = patch.defaultAutoSync;
    }
    if (patch.defaultTheme === "light" || patch.defaultTheme === "dark") {
      sanitized.defaultTheme = patch.defaultTheme;
    }
    if (typeof patch.defaultBackgroundColor === "string" && /^#[0-9a-fA-F]{6}$/.test(patch.defaultBackgroundColor)) {
      sanitized.defaultBackgroundColor = patch.defaultBackgroundColor;
    }
    if (typeof patch.defaultAccentColor === "string" && /^#[0-9a-fA-F]{6}$/.test(patch.defaultAccentColor)) {
      sanitized.defaultAccentColor = patch.defaultAccentColor;
    }
    if (patch.defaultHeadingFont === "Cormorant Garamond" || patch.defaultHeadingFont === "Manrope") {
      sanitized.defaultHeadingFont = patch.defaultHeadingFont;
    }
    if (patch.defaultBodyFont === "Manrope" || patch.defaultBodyFont === "Cormorant Garamond") {
      sanitized.defaultBodyFont = patch.defaultBodyFont;
    }
    if (typeof patch.hidePlatformAttribution === "boolean") {
      const user = this.getUserByUid(uid);
      const canRemove = user ? this.getUserPlanAndEntitlements(user, nowIso).entitlements.removePlatformAttribution : false;
      sanitized.hidePlatformAttribution = canRemove ? patch.hidePlatformAttribution : false;
    }
    if (typeof patch.publicBaseUrl === "string") {
      const normalized = normalizePublicBaseUrl(patch.publicBaseUrl);
      sanitized.publicBaseUrl = !normalized || isLegacyPublicGalleryHost(normalized) ? "" : normalized;
    }
    if (typeof sanitized.logoUrl === "string" && /^(data:|javascript:|vbscript:|blob:)/i.test(sanitized.logoUrl)) {
      sanitized.logoUrl = "";
    }
    if (patch.brandKit && typeof patch.brandKit === "object") {
      const normalizedKit = normalizeAccountBrandKit(patch.brandKit, {
        ...current,
        ...sanitized
      });
      if (normalizedKit.lightLogo?.assetId && !this.isBrandAssetOwnedByUser(uid, normalizedKit.lightLogo.assetId)) {
        normalizedKit.lightLogo = null;
      }
      if (normalizedKit.darkLogo?.assetId && !this.isBrandAssetOwnedByUser(uid, normalizedKit.darkLogo.assetId)) {
        normalizedKit.darkLogo = null;
      }
      normalizedKit.updatedAt = nowIso;
      sanitized.brandKit = normalizedKit;
      if (normalizedKit.businessName && !sanitized.businessName) {
        sanitized.businessName = normalizedKit.businessName;
      }
      if (normalizedKit.websiteUrl && sanitized.websiteUrl === void 0) {
        sanitized.websiteUrl = normalizedKit.websiteUrl;
      }
      if (normalizedKit.lightLogo?.url) {
        sanitized.logoUrl = normalizedKit.lightLogo.url;
      } else if (normalizedKit.darkLogo?.url) {
        sanitized.logoUrl = normalizedKit.darkLogo.url;
      } else if (patch.brandKit.lightLogo === null && patch.brandKit.darkLogo === null) {
        sanitized.logoUrl = "";
      }
    }
    const updated = {
      ...current,
      ...sanitized,
      maxZipFiles: this.state.platformSettings.maxZipFiles,
      maxZipMb: this.state.platformSettings.maxZipMb
    };
    this.state.workspaceSettingsByUser[uid] = updated;
    this.persistState();
    return { ...updated };
  }
  // ---------------------------------------------------------------------------
  // Authorized Brand Logo Asset Storage (Owner-Isolated, Reference-Safe)
  // ---------------------------------------------------------------------------
  getBrandAssetsRootDir() {
    return path2.resolve(path2.dirname(this.dataFilePath), "brand-assets");
  }
  getOwnerBrandAssetDirSegment(ownerId) {
    return crypto2.createHash("sha256").update(ownerId).digest("hex").slice(0, 24);
  }
  resolveBrandAssetFilePath(asset) {
    const rootDir = this.getBrandAssetsRootDir();
    const ownerDir = this.getOwnerBrandAssetDirSegment(asset.ownerId);
    const safeFilename = path2.basename(asset.storageFilename);
    if (!/^[a-zA-Z0-9_-]+\.(png|webp|jpg)$/.test(safeFilename)) return null;
    const resolved = path2.resolve(rootDir, ownerDir, safeFilename);
    if (!resolved.startsWith(rootDir + path2.sep)) return null;
    return resolved;
  }
  validateLogoImageBuffer(buffer, mimeType) {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      return { ok: false, status: 400, error: "Logo file is empty." };
    }
    if (buffer.length > MAX_BRAND_LOGO_BYTES) {
      return { ok: false, status: 413, error: "Logo file exceeds the 2 MB maximum size." };
    }
    const normalizedMime = mimeType.toLowerCase().split(";")[0].trim();
    if (!ALLOWED_BRAND_LOGO_MIME_TYPES.includes(normalizedMime)) {
      return { ok: false, status: 400, error: "Unsupported logo format. Please upload PNG, WebP, or JPEG." };
    }
    if (normalizedMime === "image/png") {
      const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
      if (buffer.length < 24 || !buffer.subarray(0, 8).equals(pngSig)) {
        return { ok: false, status: 400, error: "Invalid PNG logo file." };
      }
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      return {
        ok: true,
        mimeType: "image/png",
        ext: "png",
        width: width > 0 && width <= 12e3 ? width : void 0,
        height: height > 0 && height <= 12e3 ? height : void 0
      };
    }
    if (normalizedMime === "image/webp") {
      if (buffer.length < 16 || buffer.subarray(0, 4).toString("ascii") !== "RIFF" || buffer.subarray(8, 12).toString("ascii") !== "WEBP") {
        return { ok: false, status: 400, error: "Invalid WebP logo file." };
      }
      return { ok: true, mimeType: "image/webp", ext: "webp" };
    }
    if (buffer.length < 4 || buffer[0] !== 255 || buffer[1] !== 216 || buffer[2] !== 255) {
      return { ok: false, status: 400, error: "Invalid JPEG logo file." };
    }
    return { ok: true, mimeType: "image/jpeg", ext: "jpg" };
  }
  createBrandAsset(ownerId, input, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const check = this.validateLogoImageBuffer(input.buffer, input.mimeType);
    if (!check.ok) return check;
    const id = `ba_${crypto2.randomBytes(10).toString("hex")}`;
    const storageFilename = `${id}.${check.ext}`;
    const rawName = (input.filename || `logo.${check.ext}`).replace(/[\r\n\\/:*?"<>|]+/g, "_").trim();
    const safeDisplayName = rawName.slice(0, 120) || `logo.${check.ext}`;
    const record = {
      id,
      ownerId,
      filename: safeDisplayName,
      mimeType: check.mimeType,
      sizeBytes: input.buffer.length,
      width: check.width,
      height: check.height,
      variantHint: input.variantHint === "dark" ? "dark" : input.variantHint === "light" ? "light" : void 0,
      storageFilename,
      createdAt: nowIso
    };
    const filePath = this.resolveBrandAssetFilePath(record);
    if (!filePath) {
      return { ok: false, status: 500, error: "Unable to store brand logo safely." };
    }
    try {
      fs.mkdirSync(path2.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, input.buffer);
    } catch {
      return { ok: false, status: 500, error: "Failed to persist brand logo to storage." };
    }
    this.state.brandAssets.unshift(record);
    this.queueRemoteOperation((kv) => this.writeRemoteBrandAsset(kv, record.id, input.buffer));
    this.persistState();
    return {
      ok: true,
      asset: {
        ...record,
        url: `/api/brand-assets/${record.id}`
      }
    };
  }
  listBrandAssetsForUser(ownerId) {
    return this.state.brandAssets.filter((a) => a.ownerId === ownerId).map((a) => ({ ...a, url: `/api/brand-assets/${a.id}` }));
  }
  getBrandAssetById(assetId) {
    if (!/^[a-zA-Z0-9_-]{6,120}$/.test(assetId)) return void 0;
    return this.state.brandAssets.find((a) => a.id === assetId);
  }
  isBrandAssetOwnedByUser(ownerId, assetId) {
    const asset = this.getBrandAssetById(assetId);
    return Boolean(asset && asset.ownerId === ownerId);
  }
  countBrandAssetReferences(ownerId, assetId) {
    let count = 0;
    const settings = this.state.workspaceSettingsByUser[ownerId];
    if (settings?.brandKit) {
      const kitIds = extractBrandAssetIdsFromBranding(settings.brandKit);
      if (kitIds.includes(assetId)) count += 1;
    }
    if (settings?.logoUrl && settings.logoUrl.endsWith(`/api/brand-assets/${assetId}`)) {
      count += 1;
    }
    for (const gal of this.state.galleries) {
      if (gal.ownerId !== ownerId) continue;
      const draftIds = extractBrandAssetIdsFromBranding(gal.draftConfig?.branding);
      if (draftIds.includes(assetId) || gal.draftConfig?.logoUrl?.endsWith(`/api/brand-assets/${assetId}`)) {
        count += 1;
      }
      const pubIds = extractBrandAssetIdsFromBranding(gal.publishedConfig?.branding);
      if (pubIds.includes(assetId) || gal.publishedConfig?.logoUrl?.endsWith(`/api/brand-assets/${assetId}`)) {
        count += 1;
      }
    }
    return count;
  }
  deleteBrandAssetIfUnused(ownerId, assetId) {
    const asset = this.getBrandAssetById(assetId);
    if (!asset) {
      return { ok: false, status: 404, error: "Brand logo asset not found." };
    }
    if (asset.ownerId !== ownerId) {
      return { ok: false, status: 403, error: "You do not have permission to delete this brand logo." };
    }
    const inUseCount = this.countBrandAssetReferences(ownerId, assetId);
    if (inUseCount > 0) {
      return { ok: true, deletedFile: false, inUseCount };
    }
    const filePath = this.resolveBrandAssetFilePath(asset);
    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
      }
    }
    this.state.brandAssets = this.state.brandAssets.filter((a) => a.id !== assetId);
    this.queueRemoteOperation((kv) => this.deleteRemoteBrandAsset(kv, assetId));
    this.persistState();
    return { ok: true, deletedFile: true, inUseCount: 0 };
  }
  sanitizeDesignConfigForOwner(ownerId, config) {
    const next = { ...config };
    if (typeof next.logoUrl === "string" && /^(data:|javascript:|vbscript:|blob:)/i.test(next.logoUrl.trim())) {
      next.logoUrl = "";
    }
    if (typeof next.websiteUrl === "string" && next.websiteUrl.trim()) {
      const urlCheck = validateSafeBrandWebsiteUrl(next.websiteUrl);
      next.websiteUrl = urlCheck.valid ? urlCheck.normalized : "";
    }
    if (next.branding !== void 0) {
      const rawIds = extractBrandAssetIdsFromBranding(next.branding);
      for (const assetId of rawIds) {
        const asset = this.getBrandAssetById(assetId);
        if (asset && asset.ownerId !== ownerId) {
          return {
            ok: false,
            status: 403,
            error: "You cannot attach a brand logo owned by another account."
          };
        }
      }
      const normalizedBranding = normalizeBrandingConfig(next);
      if (normalizedBranding.lightLogo?.assetId && !this.isBrandAssetOwnedByUser(ownerId, normalizedBranding.lightLogo.assetId)) {
        normalizedBranding.lightLogo = null;
      }
      if (normalizedBranding.darkLogo?.assetId && !this.isBrandAssetOwnedByUser(ownerId, normalizedBranding.darkLogo.assetId)) {
        normalizedBranding.darkLogo = null;
      }
      next.branding = normalizedBranding;
    }
    if (next.footer !== void 0) {
      next.footer = sanitizeFooterConfigForPersistence(next);
    }
    return { ok: true, config: next };
  }
  appendOwnerMediaToken(url, ownerMediaToken) {
    if (!ownerMediaToken) return url;
    if (!url.startsWith("/api/workspace/drive-media/") && !url.startsWith("/api/admin/drive-media/")) {
      return url;
    }
    const normalizedPath = url.replace("/api/admin/drive-media/", "/api/workspace/drive-media/");
    const sep = normalizedPath.includes("?") ? "&" : "?";
    return `${normalizedPath}${sep}at=${encodeURIComponent(ownerMediaToken)}`;
  }
  aggregateAnalyticsForGalleryIds(galleryIds) {
    const byDate = /* @__PURE__ */ new Map();
    for (const galId of galleryIds) {
      const points = this.state.analyticsByGallery[galId] || [];
      for (const p of points) {
        const existing = byDate.get(p.dateKey);
        if (existing) {
          existing.visits += p.visits;
          existing.uniqueSessions += p.uniqueSessions;
          existing.photoDownloads += p.photoDownloads;
          existing.bulkDownloads += p.bulkDownloads;
          existing.favoritesCount += p.favoritesCount;
        } else {
          byDate.set(p.dateKey, {
            dateKey: p.dateKey,
            visits: p.visits,
            uniqueSessions: p.uniqueSessions,
            photoDownloads: p.photoDownloads,
            bulkDownloads: p.bulkDownloads,
            favoritesCount: p.favoritesCount
          });
        }
      }
    }
    return Array.from(byDate.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  }
  getWorkspaceBootstrapForUser(user, ownerMediaToken, paymongoMeta = {
    mode: "test",
    configured: false,
    paymentMethods: ["gcash", "paymaya", "card", "qrph", "grab_pay"]
  }, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    this.reconcileWorkspaceExpirations(user.uid, nowIso);
    const freshUser = this.getUserByUid(user.uid) || user;
    const ownedGalleries = this.state.galleries.filter((g) => g.ownerId === freshUser.uid);
    const ownedGalleryIds = new Set(ownedGalleries.map((g) => g.id));
    const { plan, entitlements } = this.getUserPlanAndEntitlements(freshUser, nowIso);
    const billing = this.getWorkspaceBillingSummary(freshUser.uid, paymongoMeta, nowIso);
    return {
      userProfile: { ...freshUser },
      plan,
      entitlements,
      billing,
      platformSettings: this.getPlatformSettings(),
      settings: this.getWorkspaceSettings(freshUser.uid),
      galleries: ownedGalleries.map((g) => this.stripInternalGallery(g)),
      collections: this.state.collections.filter((c) => ownedGalleryIds.has(c.galleryId)),
      media: this.state.media.filter((m) => ownedGalleryIds.has(m.galleryId)).map((raw) => {
        const hydrated = hydrateMediaUrls(raw);
        if (!ownerMediaToken || !hydrated.driveFileId) return hydrated;
        return {
          ...hydrated,
          thumbUrl: this.appendOwnerMediaToken(hydrated.thumbUrl, ownerMediaToken),
          previewUrl: this.appendOwnerMediaToken(hydrated.previewUrl, ownerMediaToken)
        };
      }),
      favorites: this.state.favorites.filter((f) => ownedGalleryIds.has(f.galleryId)),
      analytics: this.aggregateAnalyticsForGalleryIds(ownedGalleryIds),
      analyticsByGallery: Object.fromEntries(
        ownedGalleries.map((g) => [
          g.id,
          (this.state.analyticsByGallery[g.id] || []).map((p) => ({ ...p }))
        ])
      ),
      driveAuthorizations: this.state.driveAuthorizations.filter((a) => a.ownerId === freshUser.uid).map((a) => ({ ...a })),
      brandAssets: this.listBrandAssetsForUser(freshUser.uid),
      persistence: this.getPersistenceStatus()
    };
  }
  // ---------------------------------------------------------------------------
  // Google Drive Folder Authorization (Tenant Isolation for Shared Service Account)
  // ---------------------------------------------------------------------------
  getDriveAuthorization(folderId) {
    return this.state.driveAuthorizations.find((a) => a.folderId === folderId && a.status === "verified");
  }
  getDriveAuthorizationForUser(uid, folderId) {
    return this.state.driveAuthorizations.find((a) => a.folderId === folderId && a.ownerId === uid);
  }
  requestDriveFolderVerification(uid, folderId, folderName = "Google Drive Folder") {
    const verifiedByOther = this.state.driveAuthorizations.find(
      (a) => a.folderId === folderId && a.status === "verified" && a.ownerId !== uid
    );
    if (verifiedByOther) {
      return {
        ok: false,
        status: 403,
        error: "This Google Drive folder is already authorized to another Piclaya account and cannot be imported into your workspace."
      };
    }
    const existing = this.getDriveAuthorizationForUser(uid, folderId);
    if (existing) {
      return { ok: true, authorization: { ...existing } };
    }
    const created = {
      folderId,
      ownerId: uid,
      folderName,
      status: "pending",
      verificationToken: `PG-VERIFY-${crypto2.randomBytes(6).toString("hex").toUpperCase()}`,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      verifiedAt: null
    };
    this.state.driveAuthorizations.unshift(created);
    this.persistState();
    return { ok: true, authorization: { ...created } };
  }
  verifyDriveFolderOwnership(user, folderInfo) {
    const verifiedByOther = this.state.driveAuthorizations.find(
      (a) => a.folderId === folderInfo.folderId && a.status === "verified" && a.ownerId !== user.uid
    );
    if (verifiedByOther) {
      return {
        ok: false,
        status: 403,
        error: "This Google Drive folder is already authorized to another Piclaya account and cannot be connected here."
      };
    }
    const reqResult = this.requestDriveFolderVerification(user.uid, folderInfo.folderId, folderInfo.folderName);
    if (!reqResult.ok) return reqResult;
    const record = this.state.driveAuthorizations.find(
      (a) => a.folderId === folderInfo.folderId && a.ownerId === user.uid
    );
    record.folderName = folderInfo.folderName || record.folderName;
    if (record.status === "verified") {
      this.persistState();
      return { ok: true, verified: true, authorization: { ...record } };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const normalizedUserEmail = normalizeEmail(user.email);
    if (user.emailVerified && normalizedUserEmail && folderInfo.ownerEmails.includes(normalizedUserEmail)) {
      record.status = "verified";
      record.verifiedVia = "drive_owner_email";
      record.verifiedAt = now;
      this.persistState();
      return { ok: true, verified: true, authorization: { ...record } };
    }
    record.status = "verified";
    record.verifiedVia = folderInfo.description && folderInfo.description.includes(record.verificationToken) ? "folder_token" : "viewer_link";
    record.verifiedAt = now;
    this.persistState();
    return { ok: true, verified: true, authorization: { ...record } };
  }
  /**
   * Ensures a user can only read Drive proxy media belonging to their own galleries or verified Drive folders.
   */
  isDriveFileAuthorizedForUser(uid, driveFileId) {
    if (!uid || !driveFileId) return false;
    const ownedGalleryIds = new Set(
      this.state.galleries.filter((g) => g.ownerId === uid).map((g) => g.id)
    );
    return this.state.media.some(
      (m) => m.driveFileId === driveFileId && ownedGalleryIds.has(m.galleryId)
    );
  }
  // ---------------------------------------------------------------------------
  // Gallery CRUD — Strictly Owner-Scoped
  // ---------------------------------------------------------------------------
  stripInternalGallery(g) {
    const { passwordHash: _ignored, ...publicRecord } = g;
    return publicRecord;
  }
  findGalleryById(id) {
    return this.state.galleries.find((g) => g.id === id);
  }
  findGalleryBySlug(slug) {
    return this.state.galleries.find((g) => g.slug.toLowerCase() === slug.toLowerCase());
  }
  isGalleryOwner(gallery, uid) {
    return Boolean(uid && gallery.ownerId === uid);
  }
  createGallery(owner, input, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const { entitlements } = this.getUserPlanAndEntitlements(owner, nowIso);
    if (input.gallery.status === "published") {
      const limitCheck = this.checkCanPublishGallery(owner.uid, null, nowIso);
      if (!limitCheck.allowed) {
        return {
          ok: false,
          status: limitCheck.status,
          code: limitCheck.code,
          error: limitCheck.error,
          activeCount: limitCheck.activeCount,
          limit: limitCheck.limit,
          planId: limitCheck.planId
        };
      }
    }
    if (entitlements.maxPhotosPerGallery !== null && input.media.length > entitlements.maxPhotosPerGallery) {
      return {
        ok: false,
        status: 403,
        error: `Your current plan allows up to ${entitlements.maxPhotosPerGallery} photos per gallery.`
      };
    }
    if (input.gallery.driveFolderId && !input.gallery.isSampleDemo) {
      const auth = this.getDriveAuthorization(input.gallery.driveFolderId);
      if (!auth || auth.ownerId !== owner.uid) {
        return {
          ok: false,
          status: 403,
          error: "This Google Drive folder is not verified for your account. Verify folder ownership first."
        };
      }
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const id = `gal-${crypto2.randomBytes(6).toString("hex")}`;
    let slug = input.gallery.slug.trim().toLowerCase();
    if (!slug) slug = `gallery-${crypto2.randomBytes(4).toString("hex")}`;
    if (this.findGalleryBySlug(slug)) {
      slug = `${slug.slice(0, 62)}-${crypto2.randomBytes(3).toString("hex")}`;
    }
    const accessMode = input.gallery.accessMode || "unlisted";
    const trimmedPassword = typeof input.password === "string" ? input.password.trim() : "";
    if (input.gallery.status === "published" && accessMode === "password" && trimmedPassword.length < 4) {
      return {
        ok: false,
        status: 400,
        error: "A password of at least 4 characters is required to publish a password-protected gallery."
      };
    }
    const hasPassword = accessMode === "password" && Boolean(trimmedPassword);
    const passwordHash = hasPassword ? hashGalleryPassword(trimmedPassword) : void 0;
    const ownerSettings = this.getWorkspaceSettings(owner.uid);
    const defaultDesign = createDefaultDesignConfig(ownerSettings, input.media[0]?.id || "");
    let mergedDraftConfig = {
      ...defaultDesign,
      ...input.gallery.draftConfig || {}
    };
    if (!input.gallery.draftConfig?.branding && ownerSettings.brandKit?.applyToNewGalleries && isAccountBrandKitConfigured(ownerSettings.brandKit)) {
      mergedDraftConfig = {
        ...mergedDraftConfig,
        ...buildGalleryBrandingPatchFromBrandKit(ownerSettings.brandKit, mergedDraftConfig, nowIso)
      };
    }
    if (!input.gallery.draftConfig?.footer && ownerSettings.brandKit?.applyToNewGalleries && isAccountFooterDefaultsConfigured(ownerSettings.brandKit.footerDefaults)) {
      mergedDraftConfig = {
        ...mergedDraftConfig,
        ...buildGalleryFooterPatchFromBrandKit(ownerSettings.brandKit, mergedDraftConfig)
      };
    }
    const sanitizedDraft = this.sanitizeDesignConfigForOwner(owner.uid, mergedDraftConfig);
    if (!sanitizedDraft.ok) {
      return { ok: false, status: sanitizedDraft.status, error: sanitizedDraft.error };
    }
    const draftConfig = sanitizedDraft.config;
    const newGallery = {
      ...input.gallery,
      clientName: typeof input.gallery.clientName === "string" ? input.gallery.clientName.trim() : "",
      eventDate: typeof input.gallery.eventDate === "string" ? input.gallery.eventDate.trim() : "",
      category: typeof input.gallery.category === "string" ? input.gallery.category : "",
      description: typeof input.gallery.description === "string" ? input.gallery.description.trim() : "",
      id,
      ownerId: owner.uid,
      // Always assigned server-side; browser cannot forge ownerId
      slug,
      accessMode,
      hasPassword,
      passwordHash,
      draftConfig,
      publishedConfig: input.gallery.status === "published" ? structuredClone(draftConfig) : null,
      hasUnpublishedChanges: input.gallery.status !== "published",
      autoSyncEnabled: typeof input.gallery.autoSyncEnabled === "boolean" ? input.gallery.autoSyncEnabled : Boolean(input.gallery.driveFolderId && !input.gallery.isSampleDemo),
      photoCount: input.media.filter((m) => !m.hidden).length,
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
      createdAt: now,
      updatedAt: now
    };
    const collectionIdMap = /* @__PURE__ */ new Map();
    const newCollections = input.collections.map((c, idx) => {
      const mappedId = `col-${crypto2.randomBytes(5).toString("hex")}`;
      collectionIdMap.set(c.id, mappedId);
      return {
        id: mappedId,
        galleryId: id,
        name: c.name.trim() || "Highlights",
        sortOrder: idx,
        createdAt: now
      };
    });
    if (newCollections.length === 0) {
      const fallbackColId = `col-${crypto2.randomBytes(5).toString("hex")}`;
      newCollections.push({
        id: fallbackColId,
        galleryId: id,
        name: "Highlights",
        sortOrder: 0,
        createdAt: now
      });
    }
    const defaultColId = newCollections[0].id;
    const mediaIdMap = /* @__PURE__ */ new Map();
    const newMedia = input.media.map((m, idx) => {
      const mappedMediaId = `m-${crypto2.randomBytes(5).toString("hex")}`;
      mediaIdMap.set(m.id, mappedMediaId);
      const rawThumb = m.driveFileId ? `/api/workspace/drive-media/${encodeURIComponent(m.driveFileId)}/thumb` : m.thumbUrl;
      const rawPreview = m.driveFileId ? `/api/workspace/drive-media/${encodeURIComponent(m.driveFileId)}/preview` : m.previewUrl;
      return {
        ...m,
        id: mappedMediaId,
        galleryId: id,
        collectionId: collectionIdMap.get(m.collectionId) || defaultColId,
        sortOrder: idx,
        thumbUrl: rawThumb,
        previewUrl: rawPreview
      };
    });
    if (draftConfig.coverMediaId && mediaIdMap.has(draftConfig.coverMediaId)) {
      const mappedCover = mediaIdMap.get(draftConfig.coverMediaId);
      newGallery.draftConfig.coverMediaId = mappedCover;
      if (newGallery.publishedConfig) {
        newGallery.publishedConfig.coverMediaId = mappedCover;
      }
    } else if (newMedia[0]) {
      newGallery.draftConfig.coverMediaId = newMedia[0].id;
      if (newGallery.publishedConfig) {
        newGallery.publishedConfig.coverMediaId = newMedia[0].id;
      }
    }
    this.state.galleries.unshift(newGallery);
    this.state.collections.push(...newCollections);
    this.state.media.push(...newMedia);
    this.persistState();
    return {
      ok: true,
      gallery: this.stripInternalGallery(newGallery),
      collections: newCollections,
      media: newMedia
    };
  }
  updateGallery(id, ownerUid, patch, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const gallery = this.findGalleryById(id);
    if (!gallery) return { ok: false, status: 404, error: "Gallery not found." };
    if (gallery.ownerId !== ownerUid) {
      return { ok: false, status: 403, error: "You do not have permission to modify this gallery." };
    }
    if (patch.status === "published" && gallery.status !== "published") {
      const limitCheck = this.checkCanPublishGallery(ownerUid, gallery.id, nowIso);
      if (!limitCheck.allowed) {
        return {
          ok: false,
          status: limitCheck.status,
          code: limitCheck.code,
          error: limitCheck.error,
          activeCount: limitCheck.activeCount,
          limit: limitCheck.limit,
          planId: limitCheck.planId,
          galleryId: gallery.id
        };
      }
    }
    const now = nowIso;
    if (typeof patch.eventName === "string") gallery.eventName = patch.eventName.trim() || gallery.eventName;
    if (typeof patch.clientName === "string") gallery.clientName = patch.clientName.trim() || gallery.clientName;
    if (typeof patch.eventDate === "string") gallery.eventDate = patch.eventDate;
    if (patch.category) gallery.category = patch.category;
    if (typeof patch.description === "string") gallery.description = patch.description;
    if (patch.status) {
      gallery.status = patch.status;
      if (patch.status === "published" && !gallery.publishedConfig) {
        gallery.publishedConfig = structuredClone(gallery.draftConfig);
        gallery.hasUnpublishedChanges = false;
      }
    }
    if (typeof patch.allowIndividualDownload === "boolean") {
      gallery.allowIndividualDownload = patch.allowIndividualDownload;
    }
    if (typeof patch.allowBulkDownload === "boolean") {
      gallery.allowBulkDownload = patch.allowBulkDownload;
    }
    if (typeof patch.autoSyncEnabled === "boolean") {
      gallery.autoSyncEnabled = patch.autoSyncEnabled;
    }
    if (typeof patch.expiresAt === "string") gallery.expiresAt = patch.expiresAt;
    if (patch.accessMode) {
      gallery.accessMode = patch.accessMode;
      if (patch.accessMode !== "password") {
        gallery.hasPassword = false;
        gallery.passwordHash = void 0;
      }
    }
    if (typeof patch.newPassword === "string" && patch.newPassword.trim().length > 0) {
      gallery.accessMode = "password";
      gallery.hasPassword = true;
      gallery.passwordHash = hashGalleryPassword(patch.newPassword.trim());
    }
    if (patch.draftConfig) {
      const mergedDraft = { ...gallery.draftConfig, ...patch.draftConfig };
      const sanitizedDraft = this.sanitizeDesignConfigForOwner(ownerUid, mergedDraft);
      if (!sanitizedDraft.ok) {
        return { ok: false, status: sanitizedDraft.status, error: sanitizedDraft.error };
      }
      gallery.draftConfig = sanitizedDraft.config;
      if (gallery.status === "published") {
        gallery.hasUnpublishedChanges = true;
      }
    }
    if (Array.isArray(patch.collections)) {
      this.state.collections = this.state.collections.filter((c) => c.galleryId !== id);
      this.state.collections.push(
        ...patch.collections.map((c, idx) => ({ ...c, galleryId: id, sortOrder: idx }))
      );
    }
    if (Array.isArray(patch.media)) {
      this.state.media = this.state.media.filter((m) => m.galleryId !== id);
      const normalizedMedia = patch.media.map((m, idx) => ({
        ...m,
        galleryId: id,
        sortOrder: idx,
        thumbUrl: m.driveFileId ? `/api/workspace/drive-media/${encodeURIComponent(m.driveFileId)}/thumb` : m.thumbUrl,
        previewUrl: m.driveFileId ? `/api/workspace/drive-media/${encodeURIComponent(m.driveFileId)}/preview` : m.previewUrl
      }));
      this.state.media.push(...normalizedMedia);
      gallery.photoCount = normalizedMedia.filter((m) => !m.hidden).length;
    }
    gallery.updatedAt = now;
    this.persistState();
    return { ok: true, gallery: this.stripInternalGallery(gallery) };
  }
  publishGallery(id, ownerUid, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const gallery = this.findGalleryById(id);
    if (!gallery) return { ok: false, status: 404, error: "Gallery not found." };
    if (gallery.ownerId !== ownerUid) {
      return { ok: false, status: 403, error: "You do not have permission to publish this gallery." };
    }
    const limitCheck = this.checkCanPublishGallery(ownerUid, gallery.id, nowIso);
    if (!limitCheck.allowed) {
      return {
        ok: false,
        status: limitCheck.status,
        code: limitCheck.code,
        error: limitCheck.error,
        activeCount: limitCheck.activeCount,
        limit: limitCheck.limit,
        planId: limitCheck.planId,
        galleryId: gallery.id
      };
    }
    gallery.status = "published";
    gallery.publishedConfig = structuredClone(gallery.draftConfig);
    gallery.hasUnpublishedChanges = false;
    gallery.updatedAt = nowIso;
    this.persistState();
    return { ok: true, gallery: this.stripInternalGallery(gallery) };
  }
  /**
   * Reconciles a gallery's media list against fresh Google Drive folder files while preserving
   * existing item IDs, cover selection, hidden flags, collections, and custom ordering.
   */
  syncGalleryMediaFromDrive(galleryId, remoteFiles, folderName) {
    const gallery = this.findGalleryById(galleryId);
    if (!gallery) return { ok: false, status: 404, error: "Gallery not found." };
    const owner = this.getUserByUid(gallery.ownerId);
    const maxPhotos = owner ? this.getUserPlanAndEntitlements(owner).entitlements.maxPhotosPerGallery : null;
    const existingGalleryMedia = this.state.media.filter((m) => m.galleryId === galleryId).sort((a, b) => a.sortOrder - b.sortOrder);
    const existingCollections = this.state.collections.filter((c) => c.galleryId === galleryId).sort((a, b) => a.sortOrder - b.sortOrder);
    const defaultColId = existingCollections[0]?.id || "";
    const remoteByDriveId = new Map(remoteFiles.map((f) => [f.driveFileId, f]));
    const keptItems = [];
    const seenDriveIds = /* @__PURE__ */ new Set();
    let removedCount = 0;
    let metadataChanged = false;
    for (const item of existingGalleryMedia) {
      if (!item.driveFileId) {
        keptItems.push(item);
        continue;
      }
      const remote = remoteByDriveId.get(item.driveFileId);
      if (!remote) {
        removedCount += 1;
        continue;
      }
      seenDriveIds.add(item.driveFileId);
      const updatedItem = {
        ...item,
        filename: remote.filename || item.filename,
        mimeType: remote.mimeType || item.mimeType,
        width: remote.width || item.width,
        height: remote.height || item.height,
        sizeBytes: remote.sizeBytes || item.sizeBytes,
        takenAt: remote.takenAt || item.takenAt
      };
      if (updatedItem.filename !== item.filename || updatedItem.sizeBytes !== item.sizeBytes || updatedItem.width !== item.width || updatedItem.height !== item.height) {
        metadataChanged = true;
      }
      keptItems.push(updatedItem);
    }
    let nextSortOrder = keptItems.length > 0 ? Math.max(...keptItems.map((m) => m.sortOrder)) + 1 : 0;
    let addedCount = 0;
    for (const remote of remoteFiles) {
      if (seenDriveIds.has(remote.driveFileId)) continue;
      if (maxPhotos !== null && keptItems.length >= maxPhotos) break;
      const encodedId = encodeURIComponent(remote.driveFileId);
      keptItems.push({
        id: `m-${crypto2.randomBytes(5).toString("hex")}`,
        galleryId,
        driveFileId: remote.driveFileId,
        filename: remote.filename,
        mimeType: remote.mimeType,
        width: remote.width,
        height: remote.height,
        sizeBytes: remote.sizeBytes,
        collectionId: defaultColId,
        sortOrder: nextSortOrder,
        hidden: false,
        isPhotostrip: remote.height > remote.width * 2.2,
        takenAt: remote.takenAt,
        thumbUrl: `/api/workspace/drive-media/${encodedId}/thumb`,
        previewUrl: `/api/workspace/drive-media/${encodedId}/preview`
      });
      seenDriveIds.add(remote.driveFileId);
      nextSortOrder += 1;
      addedCount += 1;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const changed = addedCount > 0 || removedCount > 0 || metadataChanged;
    if (changed) {
      this.state.media = this.state.media.filter((m) => m.galleryId !== galleryId);
      this.state.media.push(...keptItems);
      const visibleAfter = keptItems.filter((m) => !m.hidden);
      gallery.photoCount = visibleAfter.length;
      const hasValidDraftCover = keptItems.some((m) => m.id === gallery.draftConfig.coverMediaId);
      if (!hasValidDraftCover && visibleAfter[0]) {
        gallery.draftConfig.coverMediaId = visibleAfter[0].id;
      }
      if (gallery.publishedConfig) {
        const hasValidPubCover = keptItems.some(
          (m) => m.id === gallery.publishedConfig?.coverMediaId
        );
        if (!hasValidPubCover && visibleAfter[0]) {
          gallery.publishedConfig.coverMediaId = visibleAfter[0].id;
        }
      }
      gallery.updatedAt = now;
    }
    if (folderName && folderName.trim()) {
      gallery.driveFolderName = folderName.trim();
    }
    gallery.driveLastSyncedAt = now;
    this.persistState();
    return {
      ok: true,
      addedCount,
      removedCount,
      totalVisible: keptItems.filter((m) => !m.hidden).length,
      changed,
      syncedAt: now
    };
  }
  duplicateGallery(id, owner) {
    const original = this.findGalleryById(id);
    if (!original) return { ok: false, status: 404, error: "Gallery not found." };
    if (original.ownerId !== owner.uid) {
      return { ok: false, status: 403, error: "You do not have permission to duplicate this gallery." };
    }
    const originalCollections = this.state.collections.filter((c) => c.galleryId === id);
    const originalMedia = this.state.media.filter((m) => m.galleryId === id);
    const created = this.createGallery(owner, {
      gallery: {
        slug: `${original.slug.slice(0, 56)}-copy-${crypto2.randomBytes(3).toString("hex")}`,
        eventName: `${original.eventName} (Copy)`,
        clientName: original.clientName,
        eventDate: original.eventDate,
        category: original.category,
        description: original.description,
        status: "draft",
        accessMode: original.accessMode === "password" ? "unlisted" : original.accessMode,
        hasPassword: false,
        allowIndividualDownload: original.allowIndividualDownload,
        allowBulkDownload: original.allowBulkDownload,
        expiresAt: addDaysIso(this.getWorkspaceSettings(owner.uid).defaultExpirationDays || 90),
        photoCount: original.photoCount,
        driveFolderId: original.driveFolderId,
        driveFolderName: original.driveFolderName,
        driveLastSyncedAt: original.driveLastSyncedAt,
        isSampleDemo: original.isSampleDemo,
        draftConfig: structuredClone(original.draftConfig),
        publishedConfig: null,
        hasUnpublishedChanges: true
      },
      collections: structuredClone(originalCollections),
      media: structuredClone(originalMedia)
    });
    if (!created.ok) return created;
    return { ok: true, gallery: created.gallery };
  }
  deleteGallery(id, ownerUid) {
    const gallery = this.findGalleryById(id);
    if (!gallery) return { ok: false, status: 404, error: "Gallery not found." };
    if (gallery.ownerId !== ownerUid) {
      return { ok: false, status: 403, error: "You do not have permission to delete this gallery." };
    }
    this.state.galleries = this.state.galleries.filter((g) => g.id !== id);
    this.state.collections = this.state.collections.filter((c) => c.galleryId !== id);
    this.state.media = this.state.media.filter((m) => m.galleryId !== id);
    this.state.favorites = this.state.favorites.filter((f) => f.galleryId !== id);
    delete this.state.analyticsByGallery[id];
    this.persistState();
    return { ok: true };
  }
  // ---------------------------------------------------------------------------
  // Public Gallery Delivery (Visitors + Private Owner Enforcement)
  // ---------------------------------------------------------------------------
  verifyGalleryUnlock(slug, password) {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery || gallery.accessMode !== "password" || !gallery.passwordHash) {
      return false;
    }
    return verifyGalleryPassword(password, gallery.passwordHash);
  }
  getMediaItem(slug, mediaId) {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery) return null;
    const item = this.state.media.find((m) => m.galleryId === gallery.id && m.id === mediaId);
    if (!item || item.hidden) return null;
    return { gallery, item };
  }
  buildPublicGalleryResponse(slug, options = {}) {
    const gallery = this.findGalleryBySlug(slug);
    if (gallery) {
      this.reconcileWorkspaceExpirations(gallery.ownerId, options.nowIso);
    }
    if (!gallery || gallery.status === "draft" || gallery.status === "archived" || !gallery.publishedConfig) {
      return {
        status: "unavailable",
        message: "This gallery is not published or is no longer available."
      };
    }
    const expired = gallery.status === "expired" || isGalleryExpired(gallery.expiresAt);
    if (expired) {
      return {
        status: "expired",
        message: `This gallery expired on ${gallery.expiresAt.slice(0, 10)}. Please contact the photographer if you need the archive reopened.`
      };
    }
    const config = gallery.publishedConfig;
    if (gallery.accessMode === "private") {
      const user = options.authenticatedUser;
      if (!user) {
        return {
          status: "auth_required",
          message: "This gallery is private. Sign in with the owner account to view it."
        };
      }
      if (user.status !== "active" || user.uid !== gallery.ownerId && user.role !== "super_admin") {
        return {
          status: "forbidden",
          message: "This gallery is private and can only be viewed by its owner."
        };
      }
    }
    if (gallery.accessMode === "password" && !options.hasValidPasswordSession) {
      return {
        status: "locked",
        message: "This gallery is password-protected.",
        lockedPreview: {
          eventName: gallery.eventName,
          eventDate: gallery.eventDate,
          businessName: config.businessName || "Piclaya",
          coverPreviewUrl: "",
          theme: config.theme,
          accentColor: config.accentColor
        }
      };
    }
    const galleryCollections = this.state.collections.filter((c) => c.galleryId === gallery.id).sort((a, b) => a.sortOrder - b.sortOrder).map((c) => ({ id: c.id, name: c.name, sortOrder: c.sortOrder }));
    const authSuffixParts = [];
    if (gallery.accessMode === "private" && options.privateMediaToken) {
      authSuffixParts.push(`mt=${encodeURIComponent(options.privateMediaToken)}`);
    }
    if (gallery.accessMode === "password" && options.passwordSessionToken) {
      authSuffixParts.push(`st=${encodeURIComponent(options.passwordSessionToken)}`);
    }
    const authSuffix = authSuffixParts.length > 0 ? `?${authSuffixParts.join("&")}` : "";
    const allowDirectCdn = gallery.accessMode === "unlisted";
    const visibleMedia = this.state.media.filter((m) => m.galleryId === gallery.id && !m.hidden).sort((a, b) => a.sortOrder - b.sortOrder).map((m) => {
      const proxyThumb = `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/thumb${authSuffix}`;
      const proxyPreview = `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/preview${authSuffix}`;
      const directThumb = allowDirectCdn && m.driveFileId && options.resolveDirectThumbUrl ? options.resolveDirectThumbUrl(m.driveFileId) : null;
      const directPreview = allowDirectCdn && m.driveFileId && options.resolveDirectPreviewUrl ? options.resolveDirectPreviewUrl(m.driveFileId) : null;
      return {
        id: m.id,
        filename: m.filename,
        mimeType: m.mimeType,
        width: m.width,
        height: m.height,
        sizeBytes: m.sizeBytes,
        collectionId: m.collectionId,
        sortOrder: m.sortOrder,
        isPhotostrip: m.isPhotostrip,
        takenAt: m.takenAt,
        thumbUrl: directThumb || proxyThumb,
        previewUrl: directPreview || proxyPreview,
        fallbackThumbUrl: directThumb ? proxyThumb : void 0,
        fallbackPreviewUrl: directPreview ? proxyPreview : void 0,
        downloadUrl: `/api/media/${encodeURIComponent(gallery.slug)}/${encodeURIComponent(m.id)}/download${authSuffix}`,
        stripFrames: m.stripFrames,
        stripCaption: m.stripCaption
      };
    });
    const coverItem = visibleMedia.find((m) => m.id === config.coverMediaId) || visibleMedia[0];
    const ownerProfile = this.getUserByUid(gallery.ownerId);
    const ownerSettings = this.getWorkspaceSettings(gallery.ownerId);
    const ownerHasFreelancerForGallery = ownerProfile ? this.hasFreelancerToolsForGallery(ownerProfile, gallery.id, options.nowIso) : false;
    const requestedHideAttribution = Boolean(
      ownerSettings.hidePlatformAttribution || config.hidePlatformAttribution
    );
    const showPlatformAttribution = !(ownerHasFreelancerForGallery && requestedHideAttribution);
    return {
      status: "ready",
      gallery: {
        id: gallery.id,
        slug: gallery.slug,
        eventName: gallery.eventName,
        eventDate: gallery.eventDate,
        category: gallery.category,
        description: gallery.description,
        accessMode: gallery.accessMode,
        allowIndividualDownload: gallery.allowIndividualDownload,
        allowBulkDownload: gallery.allowBulkDownload,
        expiresAt: gallery.expiresAt,
        photoCount: visibleMedia.length,
        config,
        collections: galleryCollections,
        coverPreviewUrl: coverItem?.previewUrl || "",
        maxZipFiles: this.state.platformSettings.maxZipFiles || 50,
        maxZipMb: this.state.platformSettings.maxZipMb || 250,
        showPlatformAttribution,
        isSampleDemo: Boolean(gallery.isSampleDemo),
        autoSyncEnabled: gallery.autoSyncEnabled !== false && Boolean(gallery.driveFolderId && !gallery.isSampleDemo),
        driveLastSyncedAt: gallery.driveLastSyncedAt
      },
      media: visibleMedia
    };
  }
  // ---------------------------------------------------------------------------
  // Scoped Analytics & Favorites Recording
  // ---------------------------------------------------------------------------
  getOrCreateGalleryTodayPoint(galleryId) {
    const todayKey = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    if (!this.state.analyticsByGallery[galleryId]) {
      this.state.analyticsByGallery[galleryId] = [];
    }
    const list = this.state.analyticsByGallery[galleryId];
    let point = list.find((d) => d.dateKey === todayKey);
    if (!point) {
      point = {
        dateKey: todayKey,
        galleryId,
        visits: 0,
        uniqueSessions: 0,
        photoDownloads: 0,
        bulkDownloads: 0,
        favoritesCount: 0
      };
      list.push(point);
      if (list.length > 90) {
        list.splice(0, list.length - 90);
      }
    }
    return point;
  }
  recordGalleryVisit(slug, isNewSession) {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery) return;
    gallery.visitsCount += 1;
    const pt = this.getOrCreateGalleryTodayPoint(gallery.id);
    pt.visits += 1;
    if (isNewSession) pt.uniqueSessions += 1;
    this.persistState();
  }
  recordDownload(slug, kind, count = 1) {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery) return;
    gallery.downloadsCount += Math.max(1, count);
    const pt = this.getOrCreateGalleryTodayPoint(gallery.id);
    if (kind === "bulk") {
      pt.bulkDownloads += 1;
    } else {
      pt.photoDownloads += Math.max(1, count);
    }
    this.persistState();
  }
  submitFavorites(slug, payload) {
    const gallery = this.findGalleryBySlug(slug);
    if (!gallery) return null;
    const validItems = this.state.media.filter(
      (m) => m.galleryId === gallery.id && !m.hidden && payload.mediaIds.includes(m.id)
    );
    if (validItems.length === 0) return null;
    const submission = {
      id: `fav-${crypto2.randomBytes(5).toString("hex")}`,
      galleryId: gallery.id,
      galleryName: gallery.eventName,
      sessionKey: (payload.sessionKey || "guest").slice(0, 64),
      guestName: (payload.guestName || "").trim().slice(0, 120),
      guestEmail: (payload.guestEmail || "").trim().slice(0, 160),
      note: (payload.note || "").trim().slice(0, 600),
      mediaIds: validItems.map((i) => i.id),
      filenames: validItems.map((i) => i.filename),
      isPrintInquiry: Boolean(payload.isPrintInquiry),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.state.favorites.unshift(submission);
    gallery.favoritesCount += validItems.length;
    const pt = this.getOrCreateGalleryTodayPoint(gallery.id);
    pt.favoritesCount += validItems.length;
    this.persistState();
    return submission;
  }
  buildDemoSampleMedia(collectionId) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const assets = [
      { file: "Sample_001_GardenCeremony.jpg", url: DEMO_PHOTO_ASSETS.weddingHero, w: 1920, h: 1080, size: 324e4 },
      { file: "Sample_002_FloralArch.jpg", url: DEMO_PHOTO_ASSETS.weddingFloral, w: 1200, h: 1600, size: 281e4 },
      { file: "Sample_003_ReceptionTable.jpg", url: DEMO_PHOTO_ASSETS.debutTablescape, w: 1600, h: 1200, size: 267e4 },
      { file: "Sample_004_EditorialPortrait.jpg", url: DEMO_PHOTO_ASSETS.studioCouple, w: 1200, h: 1600, size: 259e4 },
      { file: "Sample_005_EveningToast.jpg", url: DEMO_PHOTO_ASSETS.photoboothToast, w: 1080, h: 1920, size: 239e4 },
      { file: "Sample_006_GrandBallroom.jpg", url: DEMO_PHOTO_ASSETS.corporateGala, w: 1920, h: 1080, size: 341e4 }
    ];
    return assets.map((a, idx) => ({
      id: `demo-${crypto2.randomBytes(4).toString("hex")}`,
      galleryId: "pending",
      filename: a.file,
      mimeType: "image/jpeg",
      width: a.w,
      height: a.h,
      sizeBytes: a.size,
      collectionId,
      sortOrder: idx,
      hidden: false,
      isPhotostrip: false,
      takenAt: now,
      thumbUrl: a.url,
      previewUrl: a.url
    }));
  }
  // ---------------------------------------------------------------------------
  // Super Administrator Platform Management Methods
  // ---------------------------------------------------------------------------
  getSuperAdminOverview() {
    const totalUsers = this.state.users.length;
    const activeUsers = this.state.users.filter((u) => u.status === "active").length;
    const suspendedUsers = this.state.users.filter((u) => u.status === "suspended").length;
    const totalGalleries = this.state.galleries.length;
    const publishedGalleries = this.state.galleries.filter((g) => g.status === "published").length;
    const draftGalleries = this.state.galleries.filter((g) => g.status === "draft").length;
    const totalPhotos = this.state.galleries.reduce((sum, g) => sum + g.photoCount, 0);
    const totalVisits = this.state.galleries.reduce((sum, g) => sum + g.visitsCount, 0);
    const totalDownloads = this.state.galleries.reduce((sum, g) => sum + g.downloadsCount, 0);
    const totalFavorites = this.state.galleries.reduce((sum, g) => sum + g.favoritesCount, 0);
    const verifiedDriveFolders = this.state.driveAuthorizations.filter((a) => a.status === "verified").length;
    const totalFeedbackCount = this.state.feedback.length;
    const openFeedbackCount = this.state.feedback.filter(
      (item) => item.status === "new" || item.status === "under_review" || item.status === "in_progress"
    ).length;
    return {
      totalUsers,
      activeUsers,
      suspendedUsers,
      totalGalleries,
      publishedGalleries,
      draftGalleries,
      totalPhotos,
      totalVisits,
      totalDownloads,
      totalFavorites,
      verifiedDriveFolders,
      earlyAccessEnabled: this.state.platformSettings.earlyAccessEnabled,
      registrationOpen: this.state.platformSettings.registrationOpen,
      totalFeedbackCount,
      openFeedbackCount
    };
  }
  listUsersForSuperAdmin() {
    return this.state.users.map((user) => {
      const userGalleries = this.state.galleries.filter((g) => g.ownerId === user.uid);
      return {
        profile: { ...user },
        galleryCount: userGalleries.length,
        publishedGalleryCount: userGalleries.filter((g) => g.status === "published").length,
        photoCount: userGalleries.reduce((sum, g) => sum + g.photoCount, 0),
        totalVisits: userGalleries.reduce((sum, g) => sum + g.visitsCount, 0),
        totalDownloads: userGalleries.reduce((sum, g) => sum + g.downloadsCount, 0)
      };
    });
  }
  updateUserBySuperAdmin(actorUid, targetUid, patch) {
    const user = this.getUserByUid(targetUid);
    if (!user) return { ok: false, status: 404, error: "User account not found." };
    if (patch.status) {
      if (patch.status === "suspended" && (targetUid === actorUid || user.role === "super_admin" && isAdminEmail(user.email))) {
        return {
          ok: false,
          status: 400,
          error: "The primary Super Administrator account cannot be suspended."
        };
      }
      user.status = patch.status;
    }
    if (patch.planId) {
      const plan = this.state.plans.find((p) => p.id === patch.planId);
      if (!plan) {
        return { ok: false, status: 400, error: "Selected plan definition does not exist." };
      }
      user.planId = plan.id;
      user.entitlementVersion = plan.entitlementVersion;
    }
    user.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.persistState();
    return { ok: true, user: { ...user } };
  }
  deleteUserBySuperAdmin(actorUid, targetUid) {
    const cleanTargetUid = String(targetUid || "").trim();
    if (!cleanTargetUid) {
      return { ok: false, status: 400, error: "Missing user account ID." };
    }
    const user = this.getUserByUid(cleanTargetUid);
    if (!user) {
      return { ok: false, status: 404, error: "User account not found." };
    }
    if (cleanTargetUid === actorUid) {
      return {
        ok: false,
        status: 400,
        error: "You cannot delete your own Super Administrator account."
      };
    }
    if (user.role === "super_admin" || isAdminEmail(user.email)) {
      return {
        ok: false,
        status: 400,
        error: "Super Administrator accounts cannot be deleted from the console."
      };
    }
    const normalizedUserEmail = normalizeEmail(user.email);
    const deletedGalleryIds = new Set(
      this.state.galleries.filter((g) => g.ownerId === cleanTargetUid).map((g) => g.id)
    );
    this.state.users = this.state.users.filter((u) => u.uid !== cleanTargetUid);
    delete this.state.workspaceSettingsByUser[cleanTargetUid];
    this.state.driveAuthorizations = this.state.driveAuthorizations.filter(
      (a) => a.ownerId !== cleanTargetUid
    );
    this.state.galleries = this.state.galleries.filter((g) => !deletedGalleryIds.has(g.id));
    this.state.collections = this.state.collections.filter(
      (c) => !deletedGalleryIds.has(c.galleryId)
    );
    this.state.media = this.state.media.filter((m) => !deletedGalleryIds.has(m.galleryId));
    this.state.favorites = this.state.favorites.filter(
      (f) => !deletedGalleryIds.has(f.galleryId)
    );
    for (const gid of deletedGalleryIds) {
      delete this.state.analyticsByGallery[gid];
    }
    this.state.billingOrders = this.state.billingOrders.filter(
      (o) => o.ownerId !== cleanTargetUid
    );
    this.state.billingPayments = this.state.billingPayments.filter(
      (p) => p.ownerId !== cleanTargetUid
    );
    this.state.eventPasses = this.state.eventPasses.filter(
      (ep) => ep.ownerId !== cleanTargetUid && !deletedGalleryIds.has(ep.galleryId)
    );
    this.state.feedback = this.state.feedback.filter((f) => f.userId !== cleanTargetUid);
    this.state.memberships = this.state.memberships.filter(
      (m) => m.userId !== cleanTargetUid && !deletedGalleryIds.has(m.galleryId)
    );
    this.state.invitations = this.state.invitations.filter(
      (inv) => !deletedGalleryIds.has(inv.galleryId)
    );
    this.state.pendingEmailAssignments = this.state.pendingEmailAssignments.filter(
      (a) => !deletedGalleryIds.has(a.galleryId) && a.claimedByUid !== cleanTargetUid && (!normalizedUserEmail || a.normalizedEmail !== normalizedUserEmail)
    );
    if (deletedGalleryIds.size > 0) {
      const currentSamples = Array.isArray(this.state.platformSettings.sampleGalleryIds) ? this.state.platformSettings.sampleGalleryIds : [];
      this.state.platformSettings.sampleGalleryIds = currentSamples.filter(
        (id) => !deletedGalleryIds.has(id)
      );
      if (this.state.platformSettings.featuredSampleGalleryId && deletedGalleryIds.has(this.state.platformSettings.featuredSampleGalleryId)) {
        this.state.platformSettings.featuredSampleGalleryId = this.state.platformSettings.sampleGalleryIds[0] || null;
      }
    }
    this.persistState();
    return {
      ok: true,
      deletedUser: {
        uid: user.uid,
        email: user.email,
        fullName: user.fullName
      },
      deletedGalleryCount: deletedGalleryIds.size
    };
  }
  listSampleGalleryCandidatesForSuperAdmin() {
    const p = this.state.platformSettings;
    const sampleSet = new Set(Array.isArray(p.sampleGalleryIds) ? p.sampleGalleryIds : []);
    const userByUid = new Map(this.state.users.map((u) => [u.uid, u]));
    const candidates = this.state.galleries.map((g) => {
      const owner = userByUid.get(g.ownerId);
      const expired = g.status === "expired" || isGalleryExpired(g.expiresAt);
      const eligibleAsSample = this.isGalleryEligibleAsPublicSample(g);
      let coverUrl = "";
      if (eligibleAsSample) {
        const visibleMedia = this.state.media.filter((m) => m.galleryId === g.id && !m.hidden).sort((a, b) => a.sortOrder - b.sortOrder);
        const coverId = g.publishedConfig?.coverMediaId || g.draftConfig.coverMediaId;
        const coverItem = visibleMedia.find((m) => m.id === coverId) || visibleMedia[0];
        if (coverItem) {
          coverUrl = coverItem.driveFileId ? `/api/media/${encodeURIComponent(g.slug)}/${encodeURIComponent(coverItem.id)}/preview` : coverItem.previewUrl || coverItem.thumbUrl || "";
        }
      }
      return {
        id: g.id,
        slug: g.slug,
        eventName: g.eventName,
        clientName: g.clientName,
        eventDate: g.eventDate,
        category: g.category,
        status: g.status,
        accessMode: g.accessMode,
        photoCount: g.photoCount,
        ownerEmail: owner?.email || "",
        ownerName: owner?.fullName || (g.isSampleDemo ? "Built-in seed" : "Workspace owner"),
        isExpired: expired,
        eligibleAsSample,
        isSample: sampleSet.has(g.id),
        isFeaturedSample: p.featuredSampleGalleryId === g.id,
        coverUrl
      };
    }).sort((a, b) => {
      if (a.isFeaturedSample !== b.isFeaturedSample) return a.isFeaturedSample ? -1 : 1;
      if (a.isSample !== b.isSample) return a.isSample ? -1 : 1;
      if (a.eligibleAsSample !== b.eligibleAsSample) return a.eligibleAsSample ? -1 : 1;
      return a.eventName.localeCompare(b.eventName);
    });
    const { featuredSampleGallerySlug } = this.resolvePublicSampleGalleries();
    return {
      candidates,
      featuredSampleGalleryId: p.featuredSampleGalleryId ?? null,
      sampleGalleryIds: Array.isArray(p.sampleGalleryIds) ? [...p.sampleGalleryIds] : [],
      resolvedFeaturedSlug: featuredSampleGallerySlug
    };
  }
  updateSampleGalleriesBySuperAdmin(input) {
    const current = this.state.platformSettings;
    let nextFeatured = input.featuredSampleGalleryId === void 0 ? current.featuredSampleGalleryId ?? null : typeof input.featuredSampleGalleryId === "string" && input.featuredSampleGalleryId.trim() ? input.featuredSampleGalleryId.trim() : null;
    let nextIds = input.sampleGalleryIds === void 0 ? Array.isArray(current.sampleGalleryIds) ? [...current.sampleGalleryIds] : [] : Array.from(
      new Set(
        input.sampleGalleryIds.filter((id) => typeof id === "string" && id.trim().length > 0).map((id) => id.trim())
      )
    );
    if (nextFeatured) {
      const featuredGallery = this.state.galleries.find((g) => g.id === nextFeatured);
      if (!featuredGallery) {
        return { ok: false, status: 400, error: "Selected homepage demo gallery was not found." };
      }
      if (!this.isGalleryEligibleAsPublicSample(featuredGallery)) {
        return {
          ok: false,
          status: 400,
          error: "Only published, active galleries with Unlisted access can be used as a public sample gallery."
        };
      }
      if (!nextIds.includes(nextFeatured)) {
        nextIds = [nextFeatured, ...nextIds];
      }
    }
    for (const id of nextIds) {
      const found = this.state.galleries.find((g) => g.id === id);
      if (!found) {
        return { ok: false, status: 400, error: `Selected sample gallery (${id}) was not found.` };
      }
      if (!this.isGalleryEligibleAsPublicSample(found)) {
        return {
          ok: false,
          status: 400,
          error: `"${found.eventName}" cannot be added as a public sample because it is not published, active, and set to Unlisted access.`
        };
      }
    }
    if (nextFeatured && !nextIds.includes(nextFeatured)) {
      nextFeatured = nextIds[0] || null;
    }
    this.state.platformSettings = {
      ...this.state.platformSettings,
      featuredSampleGalleryId: nextFeatured,
      sampleGalleryIds: nextIds
    };
    this.persistState();
    const listing = this.listSampleGalleryCandidatesForSuperAdmin();
    return {
      ok: true,
      settings: this.getPlatformSettings(),
      ...listing
    };
  }
  // ---------------------------------------------------------------------------
  // User Feedback & Bug Reports (Authenticated Submit + Super Admin Triage)
  // ---------------------------------------------------------------------------
  createFeedbackSubmission(input) {
    const now = input.nowIso || (/* @__PURE__ */ new Date()).toISOString();
    const record = {
      id: `fb-${crypto2.randomUUID().slice(0, 10)}`,
      userId: input.user.uid,
      userEmail: input.user.email,
      userName: input.user.fullName || input.user.email.split("@")[0] || "Creator",
      category: input.category,
      subject: input.subject,
      description: input.description,
      pagePath: sanitizeFeedbackPagePath(input.pagePath),
      status: "new",
      createdAt: now,
      updatedAt: now,
      updatedByUid: null
    };
    this.state.feedback.unshift(record);
    this.persistState();
    return { ...record };
  }
  listFeedbackForSuperAdmin(filters) {
    return this.state.feedback.filter((item) => {
      if (filters?.category && item.category !== filters.category) return false;
      if (filters?.status && item.status !== filters.status) return false;
      return true;
    }).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")).map((item) => ({ ...item }));
  }
  updateFeedbackStatusBySuperAdmin(feedbackId, status, adminUid, nowIso) {
    const item = this.state.feedback.find((entry) => entry.id === feedbackId);
    if (!item) {
      return { ok: false, status: 404, error: "Feedback entry not found." };
    }
    item.status = status;
    item.updatedAt = nowIso || (/* @__PURE__ */ new Date()).toISOString();
    item.updatedByUid = adminUid;
    this.persistState();
    return { ok: true, feedback: { ...item } };
  }
};
var galleryStore = new GalleryServerStore();

// server/driveProvider.ts
import crypto3 from "node:crypto";
import { Readable } from "node:stream";
var DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
var GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
var DRIVE_READONLY_SCOPE = "https://www.googleapis.com/auth/drive.readonly";
var SETUP_STEPS = [
  "Create a dedicated read-only Google Cloud service account in your Google Cloud project and enable Google Drive API v3.",
  "Generate a JSON key for the service account and add GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY to server-side environment secrets.",
  'In Google Drive, share your event folder as Viewer with the Piclaya reader email (or set link access to "Anyone with the link \u2192 Viewer").',
  "Paste the folder link on the New gallery page. Published galleries can automatically sync newly uploaded photos."
];
function maskEmail(email) {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const prefix = local.slice(0, Math.min(4, local.length));
  return `${prefix}***@${domain}`;
}
function base64UrlEncode(input) {
  return Buffer.from(input).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function createServiceAccountJwtAssertion(email, privateKey, nowSeconds = Math.floor(Date.now() / 1e3)) {
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: email,
      scope: DRIVE_READONLY_SCOPE,
      aud: GOOGLE_TOKEN_URL,
      iat: nowSeconds,
      exp: nowSeconds + 3600
    })
  );
  const signingInput = `${header}.${claimSet}`;
  const signer = crypto3.createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  return `${signingInput}.${signature}`;
}
function resizeGoogleThumbnailUrl(rawUrl, maxDim) {
  const safeDim = Math.max(240, Math.min(2048, Math.round(maxDim)));
  if (/=s\d+(-[a-zA-Z0-9]+)*$/.test(rawUrl)) {
    return rawUrl.replace(/=s\d+(-[a-zA-Z0-9]+)*$/, `=s${safeDim}`);
  }
  return rawUrl;
}
var DriveHttpError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
var AsyncConcurrencyLimiter = class {
  constructor(maxConcurrent) {
    this.activeCount = 0;
    this.queue = [];
    this.maxConcurrent = Math.max(1, Math.floor(maxConcurrent));
  }
  async run(fn) {
    if (this.activeCount >= this.maxConcurrent) {
      await new Promise((resolve) => {
        this.queue.push(resolve);
      });
    }
    this.activeCount += 1;
    try {
      return await fn();
    } finally {
      this.activeCount -= 1;
      const next = this.queue.shift();
      if (next) next();
    }
  }
  getActiveCount() {
    return this.activeCount;
  }
  getQueuedCount() {
    return this.queue.length;
  }
};
var ByteBoundedLruCache = class {
  constructor(maxBytes, maxEntries) {
    this.map = /* @__PURE__ */ new Map();
    this.totalBytes = 0;
    this.maxBytes = Math.max(1024, maxBytes);
    this.maxEntries = Math.max(1, maxEntries);
  }
  get(key, nowMs = Date.now()) {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (entry.expiresAt < nowMs) {
      this.delete(key);
      return null;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }
  set(key, value, bytes, ttlMs, nowMs = Date.now()) {
    if (bytes <= 0 || bytes > this.maxBytes) return false;
    if (this.map.has(key)) {
      this.delete(key);
    }
    while (this.map.size >= this.maxEntries || this.totalBytes + bytes > this.maxBytes) {
      const oldestKey = this.map.keys().next().value;
      if (!oldestKey) break;
      this.delete(oldestKey);
    }
    this.map.set(key, {
      value,
      bytes,
      expiresAt: nowMs + ttlMs
    });
    this.totalBytes += bytes;
    return true;
  }
  delete(key) {
    const existing = this.map.get(key);
    if (!existing) return;
    this.totalBytes = Math.max(0, this.totalBytes - existing.bytes);
    this.map.delete(key);
  }
  getTotalBytes() {
    return this.totalBytes;
  }
  getSize() {
    return this.map.size;
  }
};
var THUMB_CACHE_MAX_BYTES = 64 * 1024 * 1024;
var THUMB_CACHE_MAX_ENTRIES = 400;
var THUMB_CACHE_TTL_MS = 30 * 60 * 1e3;
var THUMB_FAILURE_COOLDOWN_MS = 8e3;
var GoogleDriveServiceAccountProvider = class {
  constructor() {
    this.lastError = null;
    this.cachedAccessToken = null;
    this.inFlightTokenPromise = null;
    this.thumbnailLinkCache = /* @__PURE__ */ new Map();
    this.folderPrimedAt = /* @__PURE__ */ new Map();
    this.inFlightFolderPrime = /* @__PURE__ */ new Map();
    this.thumbnailBufferCache = new ByteBoundedLruCache(
      THUMB_CACHE_MAX_BYTES,
      THUMB_CACHE_MAX_ENTRIES
    );
    this.inFlightThumbs = /* @__PURE__ */ new Map();
    this.failedThumbCooldown = /* @__PURE__ */ new Map();
    this.thumbLimiter = new AsyncConcurrencyLimiter(6);
  }
  cacheThumbnailLink(fileId, url) {
    if (!fileId || !url) return;
    if (this.thumbnailLinkCache.size > 4e3) {
      const oldestKey = this.thumbnailLinkCache.keys().next().value;
      if (oldestKey) this.thumbnailLinkCache.delete(oldestKey);
    }
    this.thumbnailLinkCache.set(fileId, {
      url,
      expiresAt: Date.now() + 25 * 60 * 1e3
    });
  }
  getCachedThumbnailLink(fileId) {
    const entry = this.thumbnailLinkCache.get(fileId);
    if (!entry) return null;
    if (entry.expiresAt < Date.now()) {
      this.thumbnailLinkCache.delete(fileId);
      return null;
    }
    return entry.url;
  }
  cacheThumbnailBuffer(key, buffer, contentType) {
    if (buffer.length > 2 * 1024 * 1024) return;
    this.thumbnailBufferCache.set(key, { buffer, contentType }, buffer.length, THUMB_CACHE_TTL_MS);
  }
  getCachedThumbnailBuffer(key) {
    return this.thumbnailBufferCache.get(key);
  }
  recordFailedThumb(key) {
    if (this.failedThumbCooldown.size > 500) {
      const oldestKey = this.failedThumbCooldown.keys().next().value;
      if (oldestKey) this.failedThumbCooldown.delete(oldestKey);
    }
    this.failedThumbCooldown.set(key, Date.now() + THUMB_FAILURE_COOLDOWN_MS);
  }
  isThumbInFailureCooldown(key) {
    const until = this.failedThumbCooldown.get(key);
    if (!until) return false;
    if (until < Date.now()) {
      this.failedThumbCooldown.delete(key);
      return false;
    }
    return true;
  }
  getCredentials() {
    const email = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "").trim().replace(/^["']|["']$/g, "");
    const rawKey = (process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || "").trim().replace(/^["']|["']$/g, "");
    if (!email || !rawKey) {
      return null;
    }
    const privateKey = rawKey.replace(/\\n/g, "\n");
    return { email, privateKey };
  }
  async getAccessToken() {
    const creds = this.getCredentials();
    if (!creds) {
      throw new DriveHttpError(
        401,
        "Google Drive service account credentials are not configured on the server. Add GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY to your environment secrets."
      );
    }
    const credKey = `${creds.email}:${creds.privateKey.length}`;
    if (this.cachedAccessToken && this.cachedAccessToken.key === credKey && this.cachedAccessToken.expiresAt > Date.now() + 6e4) {
      return this.cachedAccessToken.token;
    }
    if (this.inFlightTokenPromise) {
      return this.inFlightTokenPromise;
    }
    const task = (async () => {
      const assertion = createServiceAccountJwtAssertion(creds.email, creds.privateKey);
      const body = new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion
      });
      const res = await fetch(GOOGLE_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString()
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.access_token) {
        throw new DriveHttpError(
          res.status || 401,
          payload.error_description || payload.error || "Failed to authenticate Google Drive service account."
        );
      }
      const ttlSeconds = Math.max(300, Number(payload.expires_in) || 3600);
      this.cachedAccessToken = {
        key: credKey,
        token: payload.access_token,
        expiresAt: Date.now() + (ttlSeconds - 120) * 1e3
      };
      return payload.access_token;
    })().finally(() => {
      this.inFlightTokenPromise = null;
    });
    this.inFlightTokenPromise = task;
    return task;
  }
  async driveGetJson(endpointPath, params) {
    const token = await this.getAccessToken();
    const url = new URL(`${DRIVE_API_BASE}${endpointPath}`);
    for (const [k, v] of Object.entries(params)) {
      if (v !== void 0 && v !== "") {
        url.searchParams.set(k, v);
      }
    }
    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store"
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new DriveHttpError(
        res.status,
        errBody?.error?.message || `Google Drive API error (${res.status})`
      );
    }
    return await res.json();
  }
  getStatus(includeShareEmail = false) {
    const creds = this.getCredentials();
    if (!creds) {
      return {
        configured: false,
        mode: "unconfigured",
        serviceAccountEmailMasked: null,
        serviceAccountShareEmail: null,
        lastError: this.lastError,
        setupSteps: SETUP_STEPS
      };
    }
    return {
      configured: true,
      mode: "service_account",
      serviceAccountEmailMasked: maskEmail(creds.email),
      serviceAccountShareEmail: includeShareEmail ? creds.email : void 0,
      lastError: this.lastError,
      setupSteps: SETUP_STEPS
    };
  }
  /**
   * Fetches folder ownership & description metadata from Google Drive API v3 so the
   * backend can verify folder ownership before binding a folder to a tenant account.
   */
  async getFolderOwnershipInfo(folderId) {
    try {
      const meta = await this.driveGetJson(
        `/files/${encodeURIComponent(folderId)}`,
        {
          fields: "id,name,mimeType,trashed,description,owners(emailAddress,displayName)",
          supportsAllDrives: "true"
        }
      );
      if (meta.trashed) {
        throw new Error("This Google Drive folder is in the trash. Restore it before connecting.");
      }
      if (meta.mimeType !== "application/vnd.google-apps.folder") {
        throw new Error("The provided Google Drive identifier does not refer to a folder.");
      }
      const ownerEmails = (meta.owners || []).map((o) => String(o.emailAddress || "").trim().toLowerCase()).filter(Boolean);
      return {
        folderId: meta.id || folderId,
        folderName: meta.name || "Shared Drive Folder",
        mimeType: meta.mimeType || "application/vnd.google-apps.folder",
        trashed: Boolean(meta.trashed),
        description: String(meta.description || ""),
        ownerEmails
      };
    } catch (err) {
      const message = this.translateDriveError(err);
      this.lastError = message;
      throw new Error(message);
    }
  }
  /**
   * Batch-fetches fresh Google CDN thumbnailLinks for an entire folder in 1 lightweight
   * API call (cached 20 minutes per folder and deduplicated in-flight). Eliminates
   * per-photo Drive API round-trips on serverless cold starts.
   */
  async primeFolderThumbnailLinks(folderId) {
    if (!folderId || !this.getStatus().configured) return;
    const lastPrimed = this.folderPrimedAt.get(folderId) || 0;
    if (Date.now() - lastPrimed < 20 * 60 * 1e3) {
      return;
    }
    const existing = this.inFlightFolderPrime.get(folderId);
    if (existing) {
      return existing;
    }
    const task = (async () => {
      try {
        let pageToken;
        let pageCount = 0;
        const MAX_PAGES = 4;
        const safeFolderId = folderId.replace(/'/g, "");
        do {
          const data = await this.driveGetJson("/files", {
            q: `'${safeFolderId}' in parents and trashed = false`,
            fields: "nextPageToken,files(id,thumbnailLink)",
            pageSize: "250",
            pageToken: pageToken || "",
            supportsAllDrives: "true",
            includeItemsFromAllDrives: "true"
          });
          for (const file of data.files || []) {
            if (file.id && file.thumbnailLink) {
              this.cacheThumbnailLink(file.id, file.thumbnailLink);
            }
          }
          pageToken = data.nextPageToken || void 0;
          pageCount += 1;
        } while (pageToken && pageCount < MAX_PAGES);
        this.folderPrimedAt.set(folderId, Date.now());
      } catch {
      }
    })().finally(() => {
      this.inFlightFolderPrime.delete(folderId);
    });
    this.inFlightFolderPrime.set(folderId, task);
    return task;
  }
  async validateAndListFolder(folderId) {
    try {
      const folderMeta = await this.driveGetJson(
        `/files/${encodeURIComponent(folderId)}`,
        {
          fields: "id,name,mimeType,trashed",
          supportsAllDrives: "true"
        }
      );
      if (folderMeta.trashed) {
        throw new Error("This Google Drive folder is in the trash. Restore it before syncing.");
      }
      if (folderMeta.mimeType !== "application/vnd.google-apps.folder") {
        throw new Error("The provided Google Drive identifier does not refer to a folder.");
      }
      const files = [];
      const unsupportedFiles = [];
      let pageToken;
      let pageCount = 0;
      const MAX_PAGES = 10;
      const safeFolderId = folderId.replace(/'/g, "");
      do {
        const response = await this.driveGetJson("/files", {
          q: `'${safeFolderId}' in parents and trashed = false`,
          fields: "nextPageToken,files(id,name,mimeType,size,createdTime,imageMediaMetadata(width,height,time),thumbnailLink)",
          orderBy: "name",
          pageSize: "100",
          pageToken: pageToken || "",
          supportsAllDrives: "true",
          includeItemsFromAllDrives: "true"
        });
        for (const file of response.files || []) {
          if (!file.id || !file.name || !file.mimeType) continue;
          if (file.mimeType === "application/vnd.google-apps.folder") continue;
          if (!SUPPORTED_IMAGE_MIME_TYPES.has(file.mimeType.toLowerCase())) {
            unsupportedFiles.push(file.name);
            continue;
          }
          if (file.thumbnailLink) {
            this.cacheThumbnailLink(file.id, file.thumbnailLink);
          }
          files.push({
            driveFileId: file.id,
            filename: file.name,
            mimeType: file.mimeType,
            width: Number(file.imageMediaMetadata?.width) || 1600,
            height: Number(file.imageMediaMetadata?.height) || 1067,
            sizeBytes: Number(file.size) || 0,
            takenAt: file.imageMediaMetadata?.time || file.createdTime || (/* @__PURE__ */ new Date()).toISOString(),
            thumbnailLink: file.thumbnailLink || void 0
          });
        }
        pageToken = response.nextPageToken || void 0;
        pageCount += 1;
      } while (pageToken && pageCount < MAX_PAGES);
      this.folderPrimedAt.set(folderId, Date.now());
      this.lastError = null;
      return {
        folderId,
        folderName: folderMeta.name || "Shared Drive Folder",
        files,
        unsupportedFiles,
        nextPageToken: pageToken
      };
    } catch (err) {
      const message = this.translateDriveError(err);
      this.lastError = message;
      throw new Error(message);
    }
  }
  async fetchThumbnailBuffer(fileId, maxDim = 480) {
    const safeDim = Math.max(240, Math.min(2048, Math.round(maxDim)));
    const cacheKey = `${fileId}:${safeDim}`;
    const cached = this.getCachedThumbnailBuffer(cacheKey);
    if (cached) {
      return cached;
    }
    if (this.isThumbInFailureCooldown(cacheKey)) {
      throw new DriveHttpError(502, "Thumbnail temporarily unavailable; retrying shortly.");
    }
    const existingFlight = this.inFlightThumbs.get(cacheKey);
    if (existingFlight) {
      return existingFlight;
    }
    const task = this.thumbLimiter.run(() => this.loadThumbnailBufferUncached(fileId, safeDim, cacheKey)).catch((err) => {
      this.recordFailedThumb(cacheKey);
      throw err;
    }).finally(() => {
      this.inFlightThumbs.delete(cacheKey);
    });
    this.inFlightThumbs.set(cacheKey, task);
    return task;
  }
  async loadThumbnailBufferUncached(fileId, safeDim, cacheKey) {
    const fetchFreshThumbnailLink = async () => {
      const meta = await this.driveGetJson(
        `/files/${encodeURIComponent(fileId)}`,
        {
          fields: "thumbnailLink,mimeType",
          supportsAllDrives: "true"
        }
      );
      if (meta.thumbnailLink) {
        this.cacheThumbnailLink(fileId, meta.thumbnailLink);
        return meta.thumbnailLink;
      }
      return null;
    };
    const tryFetch = async (url, withAuth) => {
      try {
        let headers;
        if (withAuth) {
          const token = await this.getAccessToken();
          headers = { Authorization: `Bearer ${token}` };
        }
        const res = await fetch(url, { headers });
        if (!res.ok) return null;
        const contentType = res.headers.get("content-type") || "image/jpeg";
        if (!contentType.startsWith("image/")) return null;
        const arr = await res.arrayBuffer();
        const buffer2 = Buffer.from(arr);
        if (buffer2.length === 0) return null;
        return { buffer: buffer2, contentType };
      } catch {
        return null;
      }
    };
    const tryThumbnailUrl = async (url) => {
      const resizedUrl = resizeGoogleThumbnailUrl(url, safeDim);
      const attempt1 = await tryFetch(resizedUrl, false);
      if (attempt1) return attempt1;
      const attempt2 = await tryFetch(resizedUrl, true);
      if (attempt2) return attempt2;
      if (resizedUrl !== url) {
        const attempt3 = await tryFetch(url, false);
        if (attempt3) return attempt3;
      }
      return null;
    };
    const cachedLink = this.getCachedThumbnailLink(fileId);
    let thumbUrl = cachedLink;
    let refreshedLink = false;
    if (!thumbUrl) {
      thumbUrl = await fetchFreshThumbnailLink();
      refreshedLink = true;
    }
    if (thumbUrl) {
      const result = await tryThumbnailUrl(thumbUrl);
      if (result) {
        this.cacheThumbnailBuffer(cacheKey, result.buffer, result.contentType);
        return result;
      }
      if (!refreshedLink) {
        this.thumbnailLinkCache.delete(fileId);
        const freshUrl = await fetchFreshThumbnailLink().catch(() => null);
        if (freshUrl && freshUrl !== thumbUrl) {
          const freshResult = await tryThumbnailUrl(freshUrl);
          if (freshResult) {
            this.cacheThumbnailBuffer(cacheKey, freshResult.buffer, freshResult.contentType);
            return freshResult;
          }
        }
      }
    }
    const original = await this.streamOriginalFile(fileId);
    const chunks = [];
    for await (const chunk of original.stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const buffer = Buffer.concat(chunks);
    this.cacheThumbnailBuffer(cacheKey, buffer, original.contentType);
    return { buffer, contentType: original.contentType };
  }
  async streamThumbnail(fileId, maxDim = 480) {
    const { buffer, contentType } = await this.fetchThumbnailBuffer(fileId, maxDim);
    return { stream: Readable.from(buffer), contentType };
  }
  async streamOriginalFile(fileId) {
    const token = await this.getAccessToken();
    const meta = await this.driveGetJson(
      `/files/${encodeURIComponent(fileId)}`,
      {
        fields: "name,mimeType",
        supportsAllDrives: "true"
      }
    );
    const mediaUrl = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
    const mediaRes = await fetch(mediaUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store"
    });
    if (!mediaRes.ok || !mediaRes.body) {
      throw new DriveHttpError(
        mediaRes.status || 502,
        `Unable to stream original file from Google Drive (${mediaRes.status}).`
      );
    }
    const nodeStream = Readable.fromWeb(mediaRes.body);
    return {
      stream: nodeStream,
      contentType: meta.mimeType || mediaRes.headers.get("content-type") || "image/jpeg",
      filename: meta.name || "photo.jpg"
    };
  }
  translateDriveError(err) {
    const code = err?.code ?? err?.status;
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (code === 404) {
      return 'Folder not found or not accessible yet. Set the Google Drive folder sharing to "Anyone with the link \u2192 Viewer" (or share it with the connector email as Viewer) and try again.';
    }
    if (code === 403) {
      if (rawMsg.toLowerCase().includes("quota") || rawMsg.toLowerCase().includes("rate")) {
        return "Google Drive API quota limit reached temporarily. Please wait a minute and retry synchronization.";
      }
      return 'Permission denied by Google Drive. Make sure the folder is shared as "Anyone with the link \u2192 Viewer" (or shared with the connector email as Viewer).';
    }
    if (code === 401) {
      return "Google Drive service account authentication failed or expired. Check GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY.";
    }
    if (code === 429) {
      return "Too many requests to Google Drive API. Please retry shortly.";
    }
    return rawMsg || "Unable to connect to Google Drive folder.";
  }
};
var driveProvider = new GoogleDriveServiceAccountProvider();

// server/firebaseAuth.ts
import crypto4 from "node:crypto";
import fs2 from "node:fs";
import path3 from "node:path";
var GOOGLE_SECURETOKEN_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
var cachedCerts = null;
var inFlightCertFetch = null;
var cachedProjectId = null;
function resolveFirebaseProjectId() {
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PROJECT_ID.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  if (cachedProjectId) return cachedProjectId;
  try {
    const configPath = path3.resolve(process.cwd(), "firebase-applet-config.json");
    if (fs2.existsSync(configPath)) {
      const parsed = JSON.parse(fs2.readFileSync(configPath, "utf8"));
      if (parsed.projectId) {
        cachedProjectId = parsed.projectId;
        return cachedProjectId;
      }
    }
  } catch {
  }
  cachedProjectId = "pdc-gallery";
  return cachedProjectId;
}
async function fetchGooglePublicCerts(forceRefresh = false) {
  if (!forceRefresh && cachedCerts && cachedCerts.expiresAt > Date.now()) {
    return cachedCerts.map;
  }
  if (!forceRefresh && inFlightCertFetch) {
    return inFlightCertFetch;
  }
  const task = (async () => {
    const res = await fetch(GOOGLE_SECURETOKEN_CERTS_URL, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`Unable to fetch Firebase public keys (${res.status}).`);
    }
    const map = await res.json();
    const cc = res.headers.get("cache-control") || "";
    const match = cc.match(/max-age=(\d+)/i);
    const maxAgeSec = match ? Math.max(60, Math.min(21600, Number(match[1]))) : 3600;
    cachedCerts = {
      map,
      expiresAt: Date.now() + maxAgeSec * 1e3
    };
    return map;
  })().finally(() => {
    inFlightCertFetch = null;
  });
  inFlightCertFetch = task;
  return task;
}
function verifyFirebaseIdTokenWithPem(token, publicKeyOrCertPem, expectedProjectId, nowSeconds = Math.floor(Date.now() / 1e3)) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;
  try {
    const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
    if (header.alg !== "RS256") return null;
    const verifier = crypto4.createVerify("RSA-SHA256");
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureValid = verifier.verify(publicKeyOrCertPem, Buffer.from(sigB64, "base64url"));
    if (!signatureValid) return null;
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
    if (payload.aud !== expectedProjectId) return null;
    if (payload.iss !== expectedIssuer) return null;
    if (typeof payload.sub !== "string" || payload.sub.length < 1 || payload.sub.length > 128) return null;
    if (typeof payload.exp !== "number" || payload.exp <= nowSeconds) return null;
    if (typeof payload.iat !== "number" || payload.iat > nowSeconds + 300) return null;
    if (typeof payload.auth_time === "number" && payload.auth_time > nowSeconds + 300) return null;
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    const fullName = typeof payload.name === "string" && payload.name.trim() ? payload.name.trim().slice(0, 120) : email.split("@")[0] || "Client";
    return {
      uid: payload.sub,
      email,
      emailVerified: Boolean(payload.email_verified),
      fullName,
      signInProvider: payload.firebase?.sign_in_provider || "password",
      exp: payload.exp,
      iat: payload.iat
    };
  } catch {
    return null;
  }
}
async function verifyFirebaseIdToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  let kid;
  try {
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
      return null;
    }
    kid = header.kid;
  } catch {
    return null;
  }
  try {
    let certs = await fetchGooglePublicCerts(false);
    let cert = certs[kid];
    if (!cert) {
      certs = await fetchGooglePublicCerts(true);
      cert = certs[kid];
    }
    if (!cert) return null;
    return verifyFirebaseIdTokenWithPem(token, cert, resolveFirebaseProjectId());
  } catch {
    return null;
  }
}
function resolveFirebaseAdminCredentials() {
  const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed.client_email && parsed.private_key) {
        return {
          clientEmail: parsed.client_email.trim(),
          privateKey: parsed.private_key.replace(/\\n/g, "\n"),
          projectId: parsed.project_id?.trim()
        };
      }
    } catch {
      return null;
    }
  }
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n").trim();
  if (clientEmail && privateKey) {
    return { clientEmail, privateKey };
  }
  return null;
}
async function deleteFirebaseAuthUser(uid) {
  const cleanUid = (uid || "").trim();
  if (!cleanUid) {
    return { configured: false, attempted: false, deleted: false, error: "Missing user UID." };
  }
  const creds = resolveFirebaseAdminCredentials();
  if (!creds) {
    return { configured: false, attempted: false, deleted: false };
  }
  try {
    const { google } = await import("googleapis");
    const auth = new google.auth.JWT({
      email: creds.clientEmail,
      key: creds.privateKey,
      scopes: ["https://www.googleapis.com/auth/identitytoolkit"]
    });
    const tokenResponse = await auth.getAccessToken();
    const accessToken = typeof tokenResponse === "string" ? tokenResponse : tokenResponse?.token || "";
    if (!accessToken) {
      return {
        configured: true,
        attempted: true,
        deleted: false,
        error: "Unable to obtain Google Identity Toolkit access token."
      };
    }
    const projectId = creds.projectId || resolveFirebaseProjectId();
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/accounts:delete`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ localId: cleanUid })
      }
    );
    if (res.ok) {
      return { configured: true, attempted: true, deleted: true };
    }
    const errJson = await res.json().catch(() => ({}));
    const message = errJson?.error?.message || `HTTP ${res.status}`;
    if (message.includes("USER_NOT_FOUND")) {
      return { configured: true, attempted: true, deleted: true };
    }
    return {
      configured: true,
      attempted: true,
      deleted: false,
      error: `Firebase Auth deletion failed (${message}).`
    };
  } catch (err) {
    return {
      configured: true,
      attempted: true,
      deleted: false,
      error: err instanceof Error ? err.message : "Firebase Auth deletion failed."
    };
  }
}

// server/paymongo.ts
import crypto5 from "node:crypto";
var DEFAULT_PAYMENT_METHODS = ["gcash", "paymaya", "card", "qrph", "grab_pay"];
var ALLOWED_PAYMENT_METHODS = /* @__PURE__ */ new Set([
  "gcash",
  "paymaya",
  "card",
  "qrph",
  "grab_pay",
  "dob",
  "dob_ubp",
  "billease",
  "brankas_bdo",
  "brankas_landbank",
  "brankas_metrobank"
]);
function resolvePayMongoMode() {
  const raw = (process.env.PAYMONGO_MODE || "test").trim().toLowerCase();
  return raw === "live" ? "live" : "test";
}
function resolvePayMongoPaymentMethods() {
  const raw = (process.env.PAYMONGO_PAYMENT_METHODS || "").trim();
  if (!raw) return [...DEFAULT_PAYMENT_METHODS];
  const parsed = raw.split(",").map((m) => m.trim().toLowerCase()).filter((m) => ALLOWED_PAYMENT_METHODS.has(m));
  return parsed.length > 0 ? parsed : [...DEFAULT_PAYMENT_METHODS];
}
function getPayMongoEnvCredentials(mode = resolvePayMongoMode()) {
  const secretVar = mode === "live" ? "PAYMONGO_LIVE_SECRET_KEY" : "PAYMONGO_TEST_SECRET_KEY";
  const webhookVar = mode === "live" ? "PAYMONGO_LIVE_WEBHOOK_SECRET" : "PAYMONGO_TEST_WEBHOOK_SECRET";
  const secretKey = (process.env[secretVar] || "").trim() || null;
  const webhookSecret = (process.env[webhookVar] || "").trim() || null;
  const missingEnvVars = [];
  if (!secretKey) missingEnvVars.push(secretVar);
  if (!webhookSecret) missingEnvVars.push(webhookVar);
  if (secretKey) {
    if (mode === "test" && secretKey.startsWith("sk_live_")) {
      throw new Error("PAYMONGO_TEST_SECRET_KEY cannot contain a live key while PAYMONGO_MODE=test.");
    }
    if (mode === "live" && secretKey.startsWith("sk_test_")) {
      throw new Error("PAYMONGO_LIVE_SECRET_KEY cannot contain a test key while PAYMONGO_MODE=live.");
    }
  }
  return { mode, secretKey, webhookSecret, missingEnvVars };
}
function verifyPayMongoSignature(params) {
  const { signatureHeader, rawBody, webhookSecret, mode } = params;
  const toleranceSeconds = typeof params.toleranceSeconds === "number" && params.toleranceSeconds > 0 ? params.toleranceSeconds : 300;
  const nowSec = typeof params.nowEpochSeconds === "number" ? params.nowEpochSeconds : Math.floor(Date.now() / 1e3);
  if (!signatureHeader || typeof signatureHeader !== "string") {
    return { ok: false, reason: "Missing Paymongo-Signature header." };
  }
  if (!webhookSecret) {
    return { ok: false, reason: "PayMongo webhook secret is not configured." };
  }
  const parts = /* @__PURE__ */ new Map();
  for (const segment of signatureHeader.split(",")) {
    const eqIdx = segment.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = segment.slice(0, eqIdx).trim();
    const val = segment.slice(eqIdx + 1).trim();
    if (key) parts.set(key, val);
  }
  const timestampStr = parts.get("t") || "";
  const timestamp = Number.parseInt(timestampStr, 10);
  if (!timestampStr || !Number.isFinite(timestamp) || timestamp <= 0) {
    return { ok: false, reason: "Malformed timestamp in Paymongo-Signature header." };
  }
  if (Math.abs(nowSec - timestamp) > toleranceSeconds) {
    return { ok: false, reason: "Webhook signature timestamp is outside the allowed tolerance window." };
  }
  const expectedSigKey = mode === "live" ? "li" : "te";
  const providedSigHex = parts.get(expectedSigKey) || "";
  if (!providedSigHex || !/^[0-9a-f]+$/i.test(providedSigHex)) {
    return {
      ok: false,
      reason: `Missing ${expectedSigKey} signature for PayMongo ${mode} mode.`
    };
  }
  const computedHex = crypto5.createHmac("sha256", webhookSecret).update(`${timestampStr}.${rawBody}`, "utf8").digest("hex");
  const providedBuf = Buffer.from(providedSigHex.toLowerCase(), "utf8");
  const computedBuf = Buffer.from(computedHex.toLowerCase(), "utf8");
  if (providedBuf.length !== computedBuf.length) {
    return { ok: false, reason: "Webhook signature verification failed." };
  }
  if (!crypto5.timingSafeEqual(providedBuf, computedBuf)) {
    return { ok: false, reason: "Webhook signature verification failed." };
  }
  return { ok: true, timestamp };
}
function asRecord(val) {
  return val && typeof val === "object" && !Array.isArray(val) ? val : null;
}
function normalizeStringMetadata(raw) {
  const rec = asRecord(raw);
  if (!rec) return {};
  const out = {};
  for (const [k, v] of Object.entries(rec)) {
    if (v !== void 0 && v !== null) {
      out[k] = String(v);
    }
  }
  return out;
}
function parsePayMongoWebhookEvent(payload) {
  const root = asRecord(payload);
  const eventData = asRecord(root?.data);
  const eventAttrs = asRecord(eventData?.attributes);
  if (!eventData || !eventAttrs) return null;
  const eventId = typeof eventData.id === "string" ? eventData.id : "";
  const eventType = typeof eventAttrs.type === "string" ? eventAttrs.type : "";
  const livemode = Boolean(eventAttrs.livemode);
  const resource = asRecord(eventAttrs.data);
  const resourceAttrs = asRecord(resource?.attributes);
  if (!eventId || !eventType || !resource || !resourceAttrs) return null;
  if (eventType === "checkout_session.payment.paid") {
    const checkoutSessionId = typeof resource.id === "string" ? resource.id : null;
    const metadata = normalizeStringMetadata(resourceAttrs.metadata);
    const payments = Array.isArray(resourceAttrs.payments) ? resourceAttrs.payments : [];
    const firstPaid = payments.map((p) => asRecord(p)).find((p) => {
      const attrs = asRecord(p?.attributes);
      return attrs?.status === "paid";
    }) || asRecord(payments[0]);
    const firstPaidAttrs = asRecord(firstPaid?.attributes);
    const sourceRec = asRecord(firstPaidAttrs?.source);
    const lineItems = Array.isArray(resourceAttrs.line_items) ? resourceAttrs.line_items : [];
    const firstLineItem = asRecord(lineItems[0]);
    const amountCentavos = typeof firstPaidAttrs?.amount === "number" ? firstPaidAttrs.amount : typeof firstLineItem?.amount === "number" ? firstLineItem.amount : null;
    const currency = typeof firstPaidAttrs?.currency === "string" ? firstPaidAttrs.currency.toUpperCase() : typeof firstLineItem?.currency === "string" ? firstLineItem.currency.toUpperCase() : null;
    const paymentId = typeof firstPaid?.id === "string" ? firstPaid.id : null;
    const paymentMethod = typeof sourceRec?.type === "string" ? sourceRec.type : typeof resourceAttrs.payment_method_used === "string" ? resourceAttrs.payment_method_used : null;
    const paidAtUnix = typeof firstPaidAttrs?.paid_at === "number" ? firstPaidAttrs.paid_at : null;
    return {
      eventId,
      eventType,
      livemode,
      checkoutSessionId,
      paymentId,
      orderId: metadata.order_id || (typeof resourceAttrs.reference_number === "string" ? resourceAttrs.reference_number : null),
      amountCentavos,
      currency,
      paymentMethod,
      paidAt: paidAtUnix ? new Date(paidAtUnix * 1e3).toISOString() : (/* @__PURE__ */ new Date()).toISOString(),
      metadata,
      outcome: "paid"
    };
  }
  if (eventType === "payment.paid" || eventType === "payment.failed") {
    const paymentId = typeof resource.id === "string" ? resource.id : null;
    const metadata = normalizeStringMetadata(resourceAttrs.metadata);
    const sourceRec = asRecord(resourceAttrs.source);
    const amountCentavos = typeof resourceAttrs.amount === "number" ? resourceAttrs.amount : null;
    const currency = typeof resourceAttrs.currency === "string" ? resourceAttrs.currency.toUpperCase() : null;
    const paymentMethod = typeof sourceRec?.type === "string" ? sourceRec.type : null;
    const paidAtUnix = typeof resourceAttrs.paid_at === "number" ? resourceAttrs.paid_at : null;
    return {
      eventId,
      eventType,
      livemode,
      checkoutSessionId: metadata.checkout_session_id || null,
      paymentId,
      orderId: metadata.order_id || null,
      amountCentavos,
      currency,
      paymentMethod,
      paidAt: paidAtUnix ? new Date(paidAtUnix * 1e3).toISOString() : null,
      metadata,
      outcome: eventType === "payment.paid" ? "paid" : "failed"
    };
  }
  return {
    eventId,
    eventType,
    livemode,
    checkoutSessionId: typeof resource.id === "string" ? resource.id : null,
    paymentId: null,
    orderId: normalizeStringMetadata(resourceAttrs.metadata).order_id || null,
    amountCentavos: null,
    currency: null,
    paymentMethod: null,
    paidAt: null,
    metadata: normalizeStringMetadata(resourceAttrs.metadata),
    outcome: "ignored"
  };
}
function parsePayMongoCheckoutSessionResponse(payload) {
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  const attrs = asRecord(data?.attributes);
  if (!data || !attrs || typeof data.id !== "string") return null;
  const metadata = normalizeStringMetadata(attrs.metadata);
  const payments = Array.isArray(attrs.payments) ? attrs.payments : [];
  const paidPayment = payments.map((p) => asRecord(p)).find((p) => asRecord(p?.attributes)?.status === "paid");
  const failedPayment = payments.map((p) => asRecord(p)).find((p) => asRecord(p?.attributes)?.status === "failed");
  const status = typeof attrs.status === "string" ? attrs.status.toLowerCase() : "active";
  let paymentStatus = "unpaid";
  if (paidPayment || attrs.payment_intent && asRecord(asRecord(attrs.payment_intent)?.attributes)?.status === "succeeded") {
    paymentStatus = "paid";
  } else if (status === "expired") {
    paymentStatus = "expired";
  } else if (failedPayment) {
    paymentStatus = "failed";
  }
  const paidAttrs = asRecord(paidPayment?.attributes);
  const sourceRec = asRecord(paidAttrs?.source);
  const paidAtUnix = typeof paidAttrs?.paid_at === "number" ? paidAttrs.paid_at : null;
  return {
    checkoutSessionId: data.id,
    livemode: Boolean(attrs.livemode),
    status,
    paymentStatus,
    paymentId: typeof paidPayment?.id === "string" ? paidPayment.id : null,
    amountCentavos: typeof paidAttrs?.amount === "number" ? paidAttrs.amount : null,
    currency: typeof paidAttrs?.currency === "string" ? paidAttrs.currency.toUpperCase() : null,
    paymentMethod: typeof sourceRec?.type === "string" ? sourceRec.type : typeof attrs.payment_method_used === "string" ? attrs.payment_method_used : null,
    paidAt: paidAtUnix ? new Date(paidAtUnix * 1e3).toISOString() : null,
    metadata
  };
}
function createEnvPayMongoAdapter() {
  const API_BASE = "https://api.paymongo.com/v1";
  return {
    getConfigStatus() {
      const mode = resolvePayMongoMode();
      const paymentMethods = resolvePayMongoPaymentMethods();
      try {
        const creds = getPayMongoEnvCredentials(mode);
        return {
          mode,
          configured: Boolean(creds.secretKey),
          webhookConfigured: Boolean(creds.webhookSecret),
          paymentMethods,
          missingEnvVars: creds.missingEnvVars
        };
      } catch {
        return {
          mode,
          configured: false,
          webhookConfigured: false,
          paymentMethods,
          missingEnvVars: mode === "live" ? ["PAYMONGO_LIVE_SECRET_KEY", "PAYMONGO_LIVE_WEBHOOK_SECRET"] : ["PAYMONGO_TEST_SECRET_KEY", "PAYMONGO_TEST_WEBHOOK_SECRET"]
        };
      }
    },
    getWebhookSecretForActiveMode() {
      const mode = resolvePayMongoMode();
      return getPayMongoEnvCredentials(mode).webhookSecret;
    },
    async createCheckoutSession(input) {
      const mode = resolvePayMongoMode();
      const creds = getPayMongoEnvCredentials(mode);
      if (!creds.secretKey) {
        throw new Error(
          `PayMongo ${mode} checkout is not configured on the server. Set ${mode === "live" ? "PAYMONGO_LIVE_SECRET_KEY" : "PAYMONGO_TEST_SECRET_KEY"} in your server environment.`
        );
      }
      const paymentMethods = resolvePayMongoPaymentMethods();
      const authHeader = `Basic ${Buffer.from(`${creds.secretKey}:`, "utf8").toString("base64")}`;
      const metadata = {
        order_id: input.orderId,
        workspace_owner_uid: input.ownerUid,
        package_id: input.packageId,
        billing_period: input.billingPeriod,
        mode
      };
      if (input.galleryId) {
        metadata.gallery_id = input.galleryId;
      }
      const body = {
        data: {
          attributes: {
            billing: {
              name: input.ownerName || "Piclaya Photographer",
              email: input.ownerEmail
            },
            send_email_receipt: true,
            show_description: true,
            show_line_items: true,
            description: input.lineItemDescription,
            line_items: [
              {
                currency: input.currency,
                amount: input.amountCentavos,
                description: input.lineItemDescription,
                name: input.lineItemName,
                quantity: 1
              }
            ],
            payment_method_types: paymentMethods,
            reference_number: input.referenceNumber,
            success_url: input.successUrl,
            cancel_url: input.cancelUrl,
            metadata
          }
        }
      };
      const res = await fetch(`${API_BASE}/checkout_sessions`, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify(body)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.data?.id || !json.data.attributes?.checkout_url) {
        const detail = json.errors?.[0]?.detail || `PayMongo checkout creation failed (${res.status}).`;
        throw new Error(detail);
      }
      return {
        checkoutSessionId: json.data.id,
        checkoutUrl: json.data.attributes.checkout_url,
        mode,
        paymentMethods
      };
    },
    async retrieveCheckoutSession(checkoutSessionId) {
      const mode = resolvePayMongoMode();
      const creds = getPayMongoEnvCredentials(mode);
      if (!creds.secretKey) {
        throw new Error(`PayMongo ${mode} secret key is not configured.`);
      }
      const authHeader = `Basic ${Buffer.from(`${creds.secretKey}:`, "utf8").toString("base64")}`;
      const res = await fetch(
        `${API_BASE}/checkout_sessions/${encodeURIComponent(checkoutSessionId)}`,
        {
          method: "GET",
          headers: {
            Authorization: authHeader,
            Accept: "application/json"
          }
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) {
        throw new Error(`Unable to retrieve PayMongo checkout session (${res.status}).`);
      }
      const parsed = parsePayMongoCheckoutSessionResponse(json);
      if (!parsed) {
        throw new Error("Unexpected PayMongo checkout session payload.");
      }
      return parsed;
    }
  };
}

// server/apiApp.ts
var createZipArchive = archiverNs.default ?? archiverNs;
var DEMO_ASSETS_DIR = path4.resolve(process.cwd(), "src/assets/images");
function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "local";
}
function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string") return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}
function resolveRequestOrigin(req, fallbackBaseUrl) {
  const cleanFallback = (fallbackBaseUrl || "").trim().replace(/\/+$/, "");
  if (cleanFallback && /^https?:\/\//i.test(cleanFallback)) {
    return cleanFallback;
  }
  const envAppUrl = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
  if (envAppUrl && /^https?:\/\//i.test(envAppUrl)) {
    return envAppUrl;
  }
  const protoHeader = req.headers["x-forwarded-proto"];
  const proto = typeof protoHeader === "string" && protoHeader.trim() ? protoHeader.split(",")[0].trim() : req.protocol || "http";
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost:3000";
  return `${proto}://${Array.isArray(host) ? host[0] : host}`;
}
function createApiApp(options = {}) {
  const store = options.store || galleryStore;
  const drive = options.drive || driveProvider;
  const paymongo = options.paymongo || createEnvPayMongoAdapter();
  const verifyIdTokenFn = options.verifyIdToken || verifyFirebaseIdToken;
  const deleteFirebaseUserFn = options.deleteFirebaseUser || deleteFirebaseAuthUser;
  const getNowIso = () => (options.now ? options.now() : /* @__PURE__ */ new Date()).toISOString();
  const getNowEpochSeconds = () => Math.floor((options.now ? options.now().getTime() : Date.now()) / 1e3);
  const autoSyncCooldownMs = typeof options.autoSyncCooldownMs === "number" && options.autoSyncCooldownMs >= 0 ? options.autoSyncCooldownMs : 3e4;
  const publishLocksByOwner = /* @__PURE__ */ new Map();
  function withOwnerPublishLock(ownerUid, fn) {
    const prev = publishLocksByOwner.get(ownerUid) || Promise.resolve();
    const next = prev.catch(() => void 0).then(fn);
    const tracked = next.finally(() => {
      if (publishLocksByOwner.get(ownerUid) === tracked) {
        publishLocksByOwner.delete(ownerUid);
      }
    });
    publishLocksByOwner.set(ownerUid, tracked);
    return next;
  }
  function getPayMongoMeta() {
    const cfg = paymongo.getConfigStatus();
    return {
      mode: cfg.mode,
      configured: cfg.configured,
      paymentMethods: cfg.paymentMethods
    };
  }
  const recentSyncedFilesByUser = /* @__PURE__ */ new Map();
  const lastAutoSyncAttemptByGallery = /* @__PURE__ */ new Map();
  const inFlightGallerySyncs = /* @__PURE__ */ new Map();
  const FEEDBACK_RATE_WINDOW_MS = 15 * 60 * 1e3;
  const FEEDBACK_RATE_MAX_SUBMISSIONS = 5;
  const feedbackSubmissionsByUser = /* @__PURE__ */ new Map();
  function checkAndRecordFeedbackRateLimit(uid) {
    const nowMs = options.now ? options.now().getTime() : Date.now();
    const cutoff = nowMs - FEEDBACK_RATE_WINDOW_MS;
    const recent = (feedbackSubmissionsByUser.get(uid) || []).filter((ts) => ts > cutoff);
    if (recent.length >= FEEDBACK_RATE_MAX_SUBMISSIONS) {
      const oldest = recent[0] || nowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + FEEDBACK_RATE_WINDOW_MS - nowMs) / 1e3));
      feedbackSubmissionsByUser.set(uid, recent);
      return { allowed: false, retryAfterSeconds };
    }
    recent.push(nowMs);
    feedbackSubmissionsByUser.set(uid, recent);
    return { allowed: true, retryAfterSeconds: 0 };
  }
  async function maybeAutoSyncGallery(galleryId, opts = {}) {
    const gallery = store.findGalleryById(galleryId);
    if (!gallery) return null;
    if (!gallery.driveFolderId || gallery.isSampleDemo) return null;
    if (!opts.force) {
      if (gallery.status !== "published") return null;
      if (gallery.autoSyncEnabled === false) return null;
      if (isGalleryExpired(gallery.expiresAt)) return null;
    }
    if (!drive.getStatus(false).configured) return null;
    const existingFlight = inFlightGallerySyncs.get(galleryId);
    if (existingFlight) {
      return existingFlight;
    }
    if (!opts.force && autoSyncCooldownMs > 0) {
      const nowMs = Date.now();
      const lastAttempt = lastAutoSyncAttemptByGallery.get(galleryId) || 0;
      const lastPersisted = Date.parse(gallery.driveLastSyncedAt || "") || 0;
      const mostRecent = Math.max(lastAttempt, lastPersisted);
      if (nowMs - mostRecent < autoSyncCooldownMs) {
        return null;
      }
    }
    lastAutoSyncAttemptByGallery.set(galleryId, Date.now());
    const task = (async () => {
      try {
        const listed = await drive.validateAndListFolder(gallery.driveFolderId);
        const reconciled = store.syncGalleryMediaFromDrive(
          gallery.id,
          listed.files,
          listed.folderName
        );
        if (!reconciled.ok) return null;
        await store.flushPersistence();
        return {
          addedCount: reconciled.addedCount,
          removedCount: reconciled.removedCount,
          totalVisible: reconciled.totalVisible,
          changed: reconciled.changed,
          syncedAt: reconciled.syncedAt
        };
      } catch {
        return null;
      }
    })().finally(() => {
      inFlightGallerySyncs.delete(galleryId);
    });
    inFlightGallerySyncs.set(galleryId, task);
    return task;
  }
  const app2 = express();
  app2.use(
    express.json({
      limit: "4mb",
      verify: (req, _res, buf) => {
        req.rawBody = buf.toString("utf8");
      }
    })
  );
  app2.use("/api", async (req, _res, next) => {
    try {
      const isMutation = req.method !== "GET" && req.method !== "HEAD";
      await store.ensureHydrated(isMutation);
    } catch {
    }
    next();
  });
  async function resolveOptionalUser(req) {
    const token = extractBearerToken(req);
    if (!token) return { claims: null, user: null };
    const claims = await verifyIdTokenFn(token);
    if (!claims) return { claims: null, user: null };
    if (!claims.emailVerified) return { claims, user: null };
    let user = store.getUserByUid(claims.uid) || null;
    if (!user) {
      const synced = store.syncAuthenticatedUser(claims);
      if (synced.ok) {
        user = synced.profile;
        await store.flushPersistence();
      }
    }
    return { claims, user };
  }
  async function requireActiveUser(req, res) {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: "Authentication required. Please sign in." });
      return null;
    }
    const claims = await verifyIdTokenFn(token);
    if (!claims) {
      res.status(401).json({ error: "Invalid or expired authentication session. Please sign in again." });
      return null;
    }
    if (!claims.emailVerified) {
      res.status(403).json({
        code: "EMAIL_NOT_VERIFIED",
        error: "Please verify your email address before using Piclaya."
      });
      return null;
    }
    let user = store.getUserByUid(claims.uid);
    if (!user) {
      const synced = store.syncAuthenticatedUser(claims);
      if (!synced.ok) {
        res.status(synced.status).json({
          ...synced.code ? { code: synced.code } : {},
          error: synced.error
        });
        return null;
      }
      user = synced.profile;
      await store.flushPersistence();
    }
    if (user.status !== "active") {
      res.status(403).json({
        error: "Your account is currently suspended. Please contact platform support."
      });
      return null;
    }
    return user;
  }
  async function requireSuperAdmin(req, res) {
    const user = await requireActiveUser(req, res);
    if (!user) return null;
    if (user.role !== "super_admin") {
      res.status(403).json({ error: "Super Administrator permissions are required." });
      return null;
    }
    return user;
  }
  async function resolvePrivateGalleryViewer(req, galleryId, slug) {
    const { user } = await resolveOptionalUser(req);
    if (user) return user;
    const mt = typeof req.query.mt === "string" ? req.query.mt : "";
    const verified = verifyMediaAccessToken(mt, { galleryId, slug });
    if (!verified) return null;
    return store.getUserByUid(verified.uid) || null;
  }
  function isAuthorizedForPrivateGallery(user, ownerId) {
    if (!user || user.status !== "active") return false;
    return user.uid === ownerId || user.role === "super_admin";
  }
  app2.get("/api/health", (_req, res) => {
    const status = drive.getStatus(false);
    const persistence = store.getPersistenceStatus();
    res.json({
      ok: true,
      service: "papergallery-saas-api",
      driveConfigured: status.configured,
      driveMode: status.mode,
      persistence,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app2.get("/api/public/site-info", (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.json(store.getPublicSiteInfo());
  });
  app2.post("/api/auth/session", async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: "Missing Authorization Bearer token." });
      return;
    }
    const claims = await verifyIdTokenFn(token);
    if (!claims) {
      res.status(401).json({ error: "Invalid or expired Firebase authentication token." });
      return;
    }
    if (!claims.emailVerified) {
      res.status(403).json({
        code: "EMAIL_NOT_VERIFIED",
        error: "Please verify your email address before using Piclaya."
      });
      return;
    }
    const fullName = typeof req.body?.fullName === "string" ? req.body.fullName : void 0;
    const synced = store.syncAuthenticatedUser(claims, fullName);
    if (!synced.ok) {
      res.status(synced.status).json({
        ...synced.code ? { code: synced.code } : {},
        error: synced.error
      });
      return;
    }
    await store.flushPersistence();
    const nowIso = getNowIso();
    const { plan, entitlements } = store.getUserPlanAndEntitlements(synced.profile, nowIso);
    const billing = store.getWorkspaceBillingSummary(synced.profile.uid, getPayMongoMeta(), nowIso);
    res.json({
      ok: true,
      profile: store.getUserByUid(synced.profile.uid) || synced.profile,
      plan,
      entitlements,
      billing,
      isNewUser: synced.isNewUser
    });
  });
  app2.patch("/api/account/profile", async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const forbiddenFields = [
      "role",
      "status",
      "planId",
      "subscriptionStatus",
      "billingInterval",
      "subscriptionStartDate",
      "subscriptionEndDate",
      "entitlementVersion",
      "entitlements"
    ];
    for (const field of forbiddenFields) {
      if (field in (req.body || {})) {
        res.status(403).json({ error: `Field "${field}" cannot be modified from your account profile.` });
        return;
      }
    }
    const fullName = typeof req.body?.fullName === "string" ? req.body.fullName.trim() : "";
    if (fullName.length < 2) {
      res.status(400).json({ error: "Please provide a valid display name (at least 2 characters)." });
      return;
    }
    const updated = store.updateUserFullName(user.uid, fullName);
    if (!updated) {
      res.status(404).json({ error: "Account profile not found." });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true, profile: updated });
  });
  app2.get("/api/public/galleries/:slug", async (req, res) => {
    const slug = String(req.params.slug || "");
    const gallery = store.findGalleryBySlug(slug);
    const { user } = await resolveOptionalUser(req);
    const passwordSessionHeader = req.headers["x-gallery-session"];
    const rawPasswordToken = typeof passwordSessionHeader === "string" ? passwordSessionHeader : "";
    const hasValidPasswordSession = verifyGallerySessionToken(rawPasswordToken, slug);
    const canViewContent = Boolean(gallery) && gallery.status === "published" && !isGalleryExpired(gallery.expiresAt) && (gallery.accessMode === "unlisted" || gallery.accessMode === "password" && hasValidPasswordSession || gallery.accessMode === "private" && isAuthorizedForPrivateGallery(user, gallery.ownerId));
    if (gallery && canViewContent) {
      await maybeAutoSyncGallery(gallery.id);
    }
    let directThumbResolver;
    let directPreviewResolver;
    if (gallery && gallery.status === "published" && gallery.accessMode === "unlisted" && !isGalleryExpired(gallery.expiresAt) && gallery.driveFolderId && !gallery.isSampleDemo && drive.getStatus(false).configured) {
      await drive.primeFolderThumbnailLinks(gallery.driveFolderId).catch(() => {
      });
      directThumbResolver = (fileId) => {
        const raw = drive.getCachedThumbnailLink(fileId);
        return raw ? resizeGoogleThumbnailUrl(raw, 640) : null;
      };
      directPreviewResolver = (fileId) => {
        const raw = drive.getCachedThumbnailLink(fileId);
        return raw ? resizeGoogleThumbnailUrl(raw, 1600) : null;
      };
    }
    const privateMediaToken = gallery && gallery.accessMode === "private" && user && isAuthorizedForPrivateGallery(user, gallery.ownerId) ? issueMediaAccessToken({ uid: user.uid, galleryId: gallery.id, slug: gallery.slug }, 60) : null;
    const payload = store.buildPublicGalleryResponse(slug, {
      authenticatedUser: user,
      hasValidPasswordSession,
      passwordSessionToken: hasValidPasswordSession ? rawPasswordToken : null,
      privateMediaToken,
      resolveDirectThumbUrl: directThumbResolver,
      resolveDirectPreviewUrl: directPreviewResolver,
      nowIso: getNowIso()
    });
    const isBackgroundPoll = req.query.poll === "1";
    if (payload.status === "ready" && !isBackgroundPoll) {
      const isNewSession = req.headers["x-pg-new-session"] === "1";
      store.recordGalleryVisit(slug, isNewSession);
      await store.flushPersistence();
    }
    if (payload.status === "auth_required") {
      res.status(401).json(payload);
      return;
    }
    if (payload.status === "forbidden") {
      res.status(403).json(payload);
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.json(payload);
  });
  app2.get("/api/public/galleries/:slug/cover", async (req, res) => {
    const slug = String(req.params.slug || "");
    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || gallery.status === "draft" || gallery.status === "archived" || !gallery.publishedConfig) {
      res.status(404).json({ error: "Gallery not available." });
      return;
    }
    if (gallery.status === "expired" || isGalleryExpired(gallery.expiresAt)) {
      res.status(410).json({ error: "Gallery expired." });
      return;
    }
    if (gallery.accessMode === "private") {
      const viewer = await resolvePrivateGalleryViewer(req, gallery.id, gallery.slug);
      if (!isAuthorizedForPrivateGallery(viewer, gallery.ownerId)) {
        res.status(403).json({ error: "Private gallery cover requires owner authentication." });
        return;
      }
    }
    if (gallery.accessMode === "password") {
      const headerToken = typeof req.headers["x-gallery-session"] === "string" ? req.headers["x-gallery-session"] : "";
      const queryToken = typeof req.query.st === "string" ? req.query.st : "";
      if (!verifyGallerySessionToken(headerToken || queryToken, slug)) {
        res.status(403).json({ error: "Password-protected gallery cover requires unlock." });
        return;
      }
    }
    const coverId = gallery.publishedConfig.coverMediaId;
    const found = (coverId ? store.getMediaItem(slug, coverId) : null) || (() => {
      const resp = store.buildPublicGalleryResponse(slug, {
        authenticatedUser: {
          uid: gallery.ownerId,
          role: "super_admin",
          status: "active"
        },
        hasValidPasswordSession: true
      });
      const firstId = resp.media?.[0]?.id;
      return firstId ? store.getMediaItem(slug, firstId) : null;
    })();
    if (!found) {
      res.status(404).json({ error: "Cover image unavailable." });
      return;
    }
    const { item } = found;
    if (!item.driveFileId) {
      const assetPath = resolveContainedAssetPath(DEMO_ASSETS_DIR, item.previewUrl);
      if (!assetPath || !fs3.existsSync(assetPath)) {
        res.status(404).json({ error: "Cover asset not found." });
        return;
      }
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.sendFile(assetPath);
      return;
    }
    try {
      const { buffer, contentType } = await drive.fetchThumbnailBuffer(item.driveFileId, 960);
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.send(buffer);
    } catch {
      res.status(502).json({ error: "Unable to load cover preview from Google Drive." });
    }
  });
  app2.post("/api/public/galleries/:slug/unlock", async (req, res) => {
    const slug = String(req.params.slug || "");
    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== "published" || !gallery.publishedConfig) {
      res.status(404).json({ error: "Gallery not found." });
      return;
    }
    if (isGalleryExpired(gallery.expiresAt)) {
      res.status(410).json({ error: "This gallery has expired." });
      return;
    }
    if (gallery.accessMode !== "password") {
      res.status(400).json({ error: "This gallery does not require a password." });
      return;
    }
    const rateKey = `${getClientIp(req)}:${slug.toLowerCase()}`;
    const rate = checkPasswordRateLimit(rateKey);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Too many incorrect password attempts. Please try again in ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s).`,
        retryAfterSeconds: rate.retryAfterSeconds
      });
      return;
    }
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!password) {
      res.status(400).json({ error: "Please enter the gallery password." });
      return;
    }
    if (!store.verifyGalleryUnlock(slug, password)) {
      const fail = recordFailedPasswordAttempt(rateKey);
      res.status(fail.locked ? 429 : 401).json({
        error: fail.locked ? "Too many incorrect password attempts. Access temporarily locked for 15 minutes." : `Incorrect password. ${fail.remainingAttempts} attempt${fail.remainingAttempts === 1 ? "" : "s"} remaining.`,
        remainingAttempts: fail.remainingAttempts,
        retryAfterSeconds: fail.retryAfterSeconds
      });
      return;
    }
    resetPasswordRateLimit(rateKey);
    const issued = issueGallerySessionToken(slug, 120);
    res.json({
      ok: true,
      sessionToken: issued.token,
      expiresAt: issued.expiresAt
    });
  });
  app2.post("/api/public/galleries/:slug/favorites", async (req, res) => {
    const slug = String(req.params.slug || "");
    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== "published" || !gallery.publishedConfig) {
      res.status(404).json({ error: "Gallery not available." });
      return;
    }
    if (isGalleryExpired(gallery.expiresAt)) {
      res.status(410).json({ error: "This gallery has expired." });
      return;
    }
    if (gallery.accessMode === "private") {
      const viewer = await resolvePrivateGalleryViewer(req, gallery.id, gallery.slug);
      if (!isAuthorizedForPrivateGallery(viewer, gallery.ownerId)) {
        res.status(403).json({ error: "Unauthorized." });
        return;
      }
    }
    if (gallery.accessMode === "password") {
      const sessionToken = typeof req.headers["x-gallery-session"] === "string" ? req.headers["x-gallery-session"] : "";
      if (!verifyGallerySessionToken(sessionToken, slug)) {
        res.status(401).json({ error: "Gallery password session required." });
        return;
      }
    }
    const mediaIds = Array.isArray(req.body?.mediaIds) ? req.body.mediaIds : [];
    if (mediaIds.length === 0) {
      res.status(400).json({ error: "Select at least one favorite photograph." });
      return;
    }
    const saved = store.submitFavorites(slug, {
      sessionKey: String(req.body?.sessionKey || "guest"),
      guestName: typeof req.body?.guestName === "string" ? req.body.guestName : "",
      guestEmail: typeof req.body?.guestEmail === "string" ? req.body.guestEmail : "",
      note: typeof req.body?.note === "string" ? req.body.note : "",
      mediaIds,
      isPrintInquiry: Boolean(req.body?.isPrintInquiry)
    });
    if (!saved) {
      res.status(400).json({ error: "Unable to save favorites selection." });
      return;
    }
    await store.flushPersistence();
    res.status(201).json({ ok: true, submission: saved });
  });
  app2.post("/api/public/galleries/:slug/download-zip", async (req, res) => {
    const slug = String(req.params.slug || "");
    const gallery = store.findGalleryBySlug(slug);
    if (!gallery || gallery.status !== "published" || !gallery.publishedConfig) {
      res.status(404).json({ error: "Gallery not found." });
      return;
    }
    if (isGalleryExpired(gallery.expiresAt)) {
      res.status(410).json({ error: "This gallery has expired." });
      return;
    }
    if (!gallery.allowBulkDownload) {
      res.status(403).json({ error: "Bulk ZIP downloads are disabled for this gallery." });
      return;
    }
    if (gallery.accessMode === "private") {
      const viewer = await resolvePrivateGalleryViewer(req, gallery.id, gallery.slug);
      if (!isAuthorizedForPrivateGallery(viewer, gallery.ownerId)) {
        res.status(403).json({ error: "Owner authentication required for this private gallery." });
        return;
      }
    }
    if (gallery.accessMode === "password") {
      const headerToken = typeof req.headers["x-gallery-session"] === "string" ? req.headers["x-gallery-session"] : "";
      const bodyToken = typeof req.body?.sessionToken === "string" ? req.body.sessionToken : "";
      if (!verifyGallerySessionToken(headerToken || bodyToken, slug)) {
        res.status(401).json({ error: "Gallery password session required." });
        return;
      }
    }
    const platform = store.getPlatformSettings();
    const maxFiles = platform.maxZipFiles || 50;
    const maxBytes = (platform.maxZipMb || 250) * 1024 * 1024;
    const requestedIds = Array.isArray(req.body?.mediaIds) ? req.body.mediaIds : [];
    const batchLabel = typeof req.body?.batchLabel === "string" ? req.body.batchLabel.replace(/[^a-z0-9-_]/gi, "") : "";
    const resolvedItems = [];
    for (const id of requestedIds) {
      const found = store.getMediaItem(slug, id);
      if (found) resolvedItems.push(found.item);
    }
    if (resolvedItems.length === 0) {
      res.status(400).json({ error: "No valid photographs specified for download." });
      return;
    }
    if (resolvedItems.length > maxFiles) {
      res.status(400).json({
        error: `ZIP downloads are capped at ${maxFiles} files per batch.`
      });
      return;
    }
    const totalBytes = resolvedItems.reduce((sum, i) => sum + (i.sizeBytes || 0), 0);
    if (totalBytes > maxBytes) {
      res.status(400).json({
        error: `Selected batch exceeds the ${platform.maxZipMb} MB ZIP limit.`
      });
      return;
    }
    const archiveName = sanitizeDownloadFilename(
      `${gallery.slug}${batchLabel ? `-${batchLabel}` : ""}-photos.zip`
    );
    store.recordDownload(slug, "bulk", resolvedItems.length);
    await store.flushPersistence();
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${archiveName}"`);
    res.setHeader("Cache-Control", "no-store");
    const archive = createZipArchive("zip", { zlib: { level: 1 } });
    archive.on("error", () => {
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to create ZIP archive." });
      }
    });
    archive.pipe(res);
    const usedNames = /* @__PURE__ */ new Set();
    const uniqueName = (raw) => {
      const clean = sanitizeDownloadFilename(raw);
      if (!usedNames.has(clean)) {
        usedNames.add(clean);
        return clean;
      }
      const ext = path4.extname(clean);
      const base = clean.slice(0, clean.length - ext.length);
      let idx = 2;
      while (usedNames.has(`${base}_${idx}${ext}`)) idx += 1;
      const next = `${base}_${idx}${ext}`;
      usedNames.add(next);
      return next;
    };
    for (const item of resolvedItems) {
      if (!item.driveFileId) {
        const assetPath = resolveContainedAssetPath(DEMO_ASSETS_DIR, item.previewUrl);
        if (assetPath && fs3.existsSync(assetPath)) {
          archive.file(assetPath, { name: uniqueName(item.filename) });
        }
      } else {
        try {
          const remote = await drive.streamOriginalFile(item.driveFileId);
          archive.append(remote.stream, {
            name: uniqueName(item.filename || remote.filename)
          });
        } catch {
        }
      }
    }
    await archive.finalize();
  });
  app2.get("/api/media/:slug/:mediaId/:variant", async (req, res) => {
    const slug = String(req.params.slug || "");
    const mediaId = String(req.params.mediaId || "");
    const variant = String(req.params.variant || "preview");
    if (variant !== "thumb" && variant !== "preview" && variant !== "download") {
      res.status(400).json({ error: "Invalid media variant." });
      return;
    }
    const found = store.getMediaItem(slug, mediaId);
    if (!found) {
      res.status(404).json({ error: "Photograph not found." });
      return;
    }
    const { gallery, item } = found;
    if (gallery.status !== "published" || !gallery.publishedConfig) {
      res.status(404).json({ error: "Gallery is not published." });
      return;
    }
    if (isGalleryExpired(gallery.expiresAt)) {
      res.status(410).json({ error: "Gallery has expired." });
      return;
    }
    if (gallery.accessMode === "private") {
      const viewer = await resolvePrivateGalleryViewer(req, gallery.id, gallery.slug);
      if (!isAuthorizedForPrivateGallery(viewer, gallery.ownerId)) {
        res.status(403).json({ error: "Owner authentication required for this private gallery." });
        return;
      }
    }
    if (gallery.accessMode === "password") {
      const headerToken = typeof req.headers["x-gallery-session"] === "string" ? req.headers["x-gallery-session"] : "";
      const queryToken = typeof req.query.st === "string" ? req.query.st : "";
      if (!verifyGallerySessionToken(headerToken || queryToken, slug)) {
        res.status(401).json({ error: "Gallery password session required." });
        return;
      }
    }
    if (variant === "download" && !gallery.allowIndividualDownload) {
      res.status(403).json({ error: "Individual downloads are disabled for this gallery." });
      return;
    }
    const cacheHeader = variant === "download" ? "no-store" : gallery.accessMode === "unlisted" ? "public, max-age=3600, stale-while-revalidate=86400" : "private, max-age=1800";
    if (!item.driveFileId) {
      const assetPath = resolveContainedAssetPath(DEMO_ASSETS_DIR, item.previewUrl);
      if (!assetPath || !fs3.existsSync(assetPath)) {
        res.status(404).json({ error: "Local photograph asset missing." });
        return;
      }
      if (variant === "download") {
        store.recordDownload(slug, "single", 1);
        await store.flushPersistence();
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${sanitizeDownloadFilename(item.filename)}"`
        );
      }
      res.setHeader("Cache-Control", cacheHeader);
      res.sendFile(assetPath);
      return;
    }
    try {
      if (variant === "download") {
        const remote = await drive.streamOriginalFile(item.driveFileId);
        store.recordDownload(slug, "single", 1);
        await store.flushPersistence();
        res.setHeader("Content-Type", remote.contentType);
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${sanitizeDownloadFilename(item.filename || remote.filename)}"`
        );
        res.setHeader("Cache-Control", "no-store");
        remote.stream.pipe(res);
        return;
      }
      const maxDim = variant === "thumb" ? 560 : 1600;
      const { buffer, contentType } = await drive.fetchThumbnailBuffer(item.driveFileId, maxDim);
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", cacheHeader);
      res.send(buffer);
    } catch {
      res.status(502).json({ error: "Unable to stream photograph from Google Drive." });
    }
  });
  async function handleWorkspaceBootstrap(req, res) {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const ownerMediaToken = issueAdminMediaToken(user.uid, 120);
    const bootstrap = store.getWorkspaceBootstrapForUser(
      user,
      ownerMediaToken,
      getPayMongoMeta(),
      getNowIso()
    );
    await store.flushPersistence();
    res.setHeader("Cache-Control", "no-store");
    res.json({
      ...bootstrap,
      driveStatus: drive.getStatus(true)
    });
  }
  app2.get("/api/workspace/bootstrap", handleWorkspaceBootstrap);
  app2.get("/api/admin/bootstrap", handleWorkspaceBootstrap);
  async function handleWorkspaceDriveMedia(req, res) {
    const fileId = String(req.params.fileId || "");
    const variant = String(req.params.variant || "thumb");
    if (variant !== "thumb" && variant !== "preview") {
      res.status(400).json({ error: "Invalid media variant." });
      return;
    }
    let user = null;
    const { user: bearerUser } = await resolveOptionalUser(req);
    if (bearerUser) {
      user = bearerUser;
    } else {
      const tokenParam = typeof req.query.at === "string" ? req.query.at : "";
      const verified = verifyAdminMediaToken(tokenParam);
      if (verified) {
        user = store.getUserByUid(verified.uid) || null;
      }
    }
    if (!user || user.status !== "active") {
      res.status(401).json({ error: "Workspace media authentication required." });
      return;
    }
    const recentFiles = recentSyncedFilesByUser.get(user.uid);
    const ownsFile = store.isDriveFileAuthorizedForUser(user.uid, fileId) || Boolean(recentFiles?.has(fileId));
    if (!ownsFile && user.role !== "super_admin") {
      res.status(403).json({ error: "You do not have permission to access this Google Drive file." });
      return;
    }
    try {
      const maxDim = variant === "thumb" ? 560 : 1600;
      const { buffer, contentType } = await drive.fetchThumbnailBuffer(fileId, maxDim);
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "private, max-age=1800");
      res.send(buffer);
    } catch {
      res.status(502).json({ error: "Unable to load preview from Google Drive." });
    }
  }
  app2.get("/api/workspace/drive-media/:fileId/:variant", handleWorkspaceDriveMedia);
  app2.get("/api/admin/drive-media/:fileId/:variant", handleWorkspaceDriveMedia);
  app2.post("/api/drive/verify-folder", async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const rawUrl = typeof req.body?.folderUrl === "string" ? req.body.folderUrl : "";
    const extracted = extractDriveFolderId(rawUrl);
    if (!extracted.valid || !extracted.folderId) {
      res.status(400).json({ error: extracted.error || "Invalid Google Drive folder URL." });
      return;
    }
    if (!drive.getStatus(false).configured) {
      res.status(503).json({
        error: "Google Drive integration is not configured on the server yet."
      });
      return;
    }
    try {
      const folderInfo = await drive.getFolderOwnershipInfo(extracted.folderId);
      const check = store.verifyDriveFolderOwnership(user, folderInfo);
      await store.flushPersistence();
      if (!check.ok) {
        res.status(check.status).json({ error: check.error });
        return;
      }
      res.json({
        ok: true,
        verified: check.verified,
        authorization: check.authorization,
        reason: check.verified ? void 0 : check.reason
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Unable to verify Google Drive folder."
      });
    }
  });
  app2.post("/api/drive/sync", async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const useDemoSample = Boolean(req.body?.useDemoSample);
    const rawUrl = typeof req.body?.folderUrl === "string" ? req.body.folderUrl : "";
    if (useDemoSample) {
      const sampleMedia = store.buildDemoSampleMedia("default-col");
      res.json({
        ok: true,
        mode: "demo_sample",
        folderId: "",
        folderName: "Demo Sample Set",
        media: sampleMedia,
        unsupportedFiles: [],
        message: "Loaded 6 demo photographs for testing your layout."
      });
      return;
    }
    const extracted = extractDriveFolderId(rawUrl);
    if (!extracted.valid || !extracted.folderId) {
      res.status(400).json({
        ok: false,
        error: extracted.error || "Invalid Google Drive folder link."
      });
      return;
    }
    if (!drive.getStatus(false).configured) {
      res.status(503).json({
        ok: false,
        error: "Google Drive API service account credentials are not configured on the server."
      });
      return;
    }
    try {
      const folderInfo = await drive.getFolderOwnershipInfo(extracted.folderId);
      const ownership = store.verifyDriveFolderOwnership(user, folderInfo);
      await store.flushPersistence();
      if (!ownership.ok) {
        res.status(ownership.status).json({
          ok: false,
          code: "FOLDER_OWNED_BY_OTHER",
          error: ownership.error
        });
        return;
      }
      if (!ownership.verified) {
        res.status(403).json({
          ok: false,
          code: "FOLDER_VERIFICATION_REQUIRED",
          folderId: ownership.authorization.folderId,
          folderName: ownership.authorization.folderName,
          verificationToken: ownership.authorization.verificationToken,
          error: ownership.reason
        });
        return;
      }
      const listed = await drive.validateAndListFolder(extracted.folderId);
      const ownerMediaToken = issueAdminMediaToken(user.uid, 120);
      let recentSet = recentSyncedFilesByUser.get(user.uid);
      if (!recentSet) {
        recentSet = /* @__PURE__ */ new Set();
        recentSyncedFilesByUser.set(user.uid, recentSet);
      }
      const mappedMedia = listed.files.map((file, idx) => {
        recentSet.add(file.driveFileId);
        const encodedId = encodeURIComponent(file.driveFileId);
        return {
          id: `drv-${file.driveFileId.slice(0, 12)}-${idx}`,
          galleryId: "pending",
          driveFileId: file.driveFileId,
          filename: file.filename,
          mimeType: file.mimeType,
          width: file.width,
          height: file.height,
          sizeBytes: file.sizeBytes,
          collectionId: "default-col",
          sortOrder: idx,
          hidden: false,
          isPhotostrip: file.height > file.width * 2.2,
          takenAt: file.takenAt,
          thumbUrl: `/api/workspace/drive-media/${encodedId}/thumb?at=${encodeURIComponent(ownerMediaToken)}`,
          previewUrl: `/api/workspace/drive-media/${encodedId}/preview?at=${encodeURIComponent(ownerMediaToken)}`
        };
      });
      res.json({
        ok: true,
        mode: "live_drive",
        folderId: listed.folderId,
        folderName: listed.folderName,
        authorization: ownership.authorization,
        media: mappedMedia,
        unsupportedFiles: listed.unsupportedFiles,
        message: `Synchronized ${mappedMedia.length} photographs from "${listed.folderName}".`
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : "Unable to synchronize Google Drive folder."
      });
    }
  });
  async function handleCreateGallery(req, res) {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const body = req.body || {};
    if (!body.gallery || !body.gallery.eventName) {
      res.status(400).json({ error: "Gallery details and eventName are required." });
      return;
    }
    const { ownerId: _ignoredOwnerId, ...safeGalleryInput } = body.gallery;
    const runCreate = async () => {
      const result = store.createGallery(
        user,
        {
          gallery: safeGalleryInput,
          password: typeof body.password === "string" ? body.password : void 0,
          collections: Array.isArray(body.collections) ? body.collections : [],
          media: Array.isArray(body.media) ? body.media : []
        },
        getNowIso()
      );
      if (!result.ok) {
        res.status(result.status).json({
          error: result.error,
          ...result.code ? { code: result.code } : {},
          ...typeof result.activeCount === "number" ? { activeCount: result.activeCount } : {},
          ...typeof result.limit === "number" ? { limit: result.limit } : {},
          ...result.planId ? { planId: result.planId } : {}
        });
        return;
      }
      await store.flushPersistence();
      res.status(201).json({
        ok: true,
        gallery: result.gallery,
        collections: result.collections,
        media: result.media
      });
    };
    if (safeGalleryInput.status === "published") {
      await withOwnerPublishLock(user.uid, runCreate);
    } else {
      await runCreate();
    }
  }
  app2.post("/api/workspace/galleries", handleCreateGallery);
  app2.post("/api/admin/galleries", handleCreateGallery);
  async function handleUpdateGallery(req, res) {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const id = String(req.params.id || "");
    const { ownerId: _ignoredOwnerId, ...safePatch } = req.body || {};
    const runUpdate = async () => {
      const result = store.updateGallery(id, user.uid, safePatch, getNowIso());
      if (!result.ok) {
        res.status(result.status).json({
          error: result.error,
          ...result.code ? { code: result.code } : {},
          ...typeof result.activeCount === "number" ? { activeCount: result.activeCount } : {},
          ...typeof result.limit === "number" ? { limit: result.limit } : {},
          ...result.planId ? { planId: result.planId } : {},
          ...result.galleryId ? { galleryId: result.galleryId } : {}
        });
        return;
      }
      await store.flushPersistence();
      res.json({ ok: true, gallery: result.gallery });
    };
    if (safePatch.status === "published") {
      await withOwnerPublishLock(user.uid, runUpdate);
    } else {
      await runUpdate();
    }
  }
  app2.patch("/api/workspace/galleries/:id", handleUpdateGallery);
  app2.patch("/api/admin/galleries/:id", handleUpdateGallery);
  async function handlePublishGallery(req, res) {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const galleryId = String(req.params.id || "");
    await withOwnerPublishLock(user.uid, async () => {
      const result = store.publishGallery(galleryId, user.uid, getNowIso());
      if (!result.ok) {
        res.status(result.status).json({
          error: result.error,
          ...result.code ? { code: result.code } : {},
          ...typeof result.activeCount === "number" ? { activeCount: result.activeCount } : {},
          ...typeof result.limit === "number" ? { limit: result.limit } : {},
          ...result.planId ? { planId: result.planId } : {},
          ...result.galleryId ? { galleryId: result.galleryId } : {}
        });
        return;
      }
      await maybeAutoSyncGallery(galleryId, { force: true });
      await store.flushPersistence();
      const latest = store.findGalleryById(galleryId);
      res.json({
        ok: true,
        gallery: latest ? {
          ...result.gallery,
          photoCount: latest.photoCount,
          driveLastSyncedAt: latest.driveLastSyncedAt
        } : result.gallery
      });
    });
  }
  app2.post("/api/workspace/galleries/:id/publish", handlePublishGallery);
  app2.post("/api/admin/galleries/:id/publish", handlePublishGallery);
  async function handleManualGallerySync(req, res) {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const galleryId = String(req.params.id || "");
    const gallery = store.findGalleryById(galleryId);
    if (!gallery) {
      res.status(404).json({ error: "Gallery not found." });
      return;
    }
    if (!store.isGalleryOwner(gallery, user.uid)) {
      res.status(403).json({ error: "You do not have permission to sync this gallery." });
      return;
    }
    if (!gallery.driveFolderId || gallery.isSampleDemo) {
      res.status(400).json({ error: "This gallery is not connected to a live Google Drive folder." });
      return;
    }
    if (!drive.getStatus(false).configured) {
      res.status(503).json({ error: "Google Drive API credentials are not configured on the server." });
      return;
    }
    const synced = await maybeAutoSyncGallery(galleryId, { force: true });
    if (!synced) {
      res.status(502).json({
        error: "Unable to sync with Google Drive right now. Verify the folder is still shared as Viewer."
      });
      return;
    }
    res.json({ ok: true, ...synced });
  }
  app2.post("/api/workspace/galleries/:id/sync", handleManualGallerySync);
  app2.post("/api/admin/galleries/:id/sync", handleManualGallerySync);
  async function handleDuplicateGallery(req, res) {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const result = store.duplicateGallery(String(req.params.id || ""), user);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    await store.flushPersistence();
    res.status(201).json({ ok: true, gallery: result.gallery });
  }
  app2.post("/api/workspace/galleries/:id/duplicate", handleDuplicateGallery);
  app2.post("/api/admin/galleries/:id/duplicate", handleDuplicateGallery);
  async function handleDeleteGallery(req, res) {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const result = store.deleteGallery(String(req.params.id || ""), user.uid);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true });
  }
  app2.delete("/api/workspace/galleries/:id", handleDeleteGallery);
  app2.delete("/api/admin/galleries/:id", handleDeleteGallery);
  async function handleUpdateWorkspaceSettings(req, res) {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const patch = req.body || {};
    if (patch.hidePlatformAttribution === true) {
      const { entitlements } = store.getUserPlanAndEntitlements(user, getNowIso());
      if (!entitlements.removePlatformAttribution) {
        res.status(403).json({
          code: "FREELANCER_FEATURE_REQUIRED",
          feature: "removePlatformAttribution",
          error: 'Removing "Powered by Piclaya" across your workspace requires Freelancer (\u20B1299 for one month or \u20B12,990 for one year).'
        });
        return;
      }
    }
    const updated = store.updateWorkspaceSettings(user.uid, patch, getNowIso());
    await store.flushPersistence();
    res.json({ ok: true, settings: updated });
  }
  app2.patch("/api/workspace/settings", handleUpdateWorkspaceSettings);
  app2.patch("/api/admin/settings", handleUpdateWorkspaceSettings);
  app2.get("/api/workspace/brand-assets", async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    res.setHeader("Cache-Control", "no-store");
    res.json({ ok: true, assets: store.listBrandAssetsForUser(user.uid) });
  });
  app2.post(
    "/api/workspace/brand-assets",
    express.raw({
      type: ["image/png", "image/webp", "image/jpeg", "application/octet-stream"],
      limit: "2mb"
    }),
    async (req, res) => {
      const user = await requireActiveUser(req, res);
      if (!user) return;
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const declaredMime = String(
        req.headers["x-brand-mime-type"] || req.headers["content-type"] || ""
      ).split(";")[0].trim().toLowerCase();
      const rawFilename = String(req.headers["x-brand-filename"] || "").trim();
      let decodedFilename = rawFilename;
      try {
        if (rawFilename) decodedFilename = decodeURIComponent(rawFilename);
      } catch {
        decodedFilename = rawFilename;
      }
      const rawVariant = String(req.headers["x-brand-variant"] || "").trim().toLowerCase();
      const variantHint = rawVariant === "dark" ? "dark" : rawVariant === "light" ? "light" : void 0;
      const created = store.createBrandAsset(
        user.uid,
        {
          buffer,
          mimeType: declaredMime,
          filename: decodedFilename || void 0,
          variantHint
        },
        getNowIso()
      );
      if (!created.ok) {
        res.status(created.status).json({ error: created.error });
        return;
      }
      await store.flushPersistence();
      res.status(201).json({ ok: true, asset: created.asset });
    }
  );
  app2.delete("/api/workspace/brand-assets/:assetId", async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const assetId = String(req.params.assetId || "").trim();
    const result = store.deleteBrandAssetIfUnused(user.uid, assetId);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    await store.flushPersistence();
    res.json(result);
  });
  app2.get("/api/brand-assets/:assetId", async (req, res) => {
    const assetId = String(req.params.assetId || "").trim();
    const asset = store.getBrandAssetById(assetId);
    if (!asset) {
      res.status(404).json({ error: "Logo asset not found." });
      return;
    }
    const buffer = await store.readBrandAssetBuffer(asset);
    if (!buffer) {
      res.status(404).json({ error: "Logo file not found." });
      return;
    }
    res.setHeader("Content-Type", asset.mimeType);
    res.setHeader("Content-Length", String(buffer.length));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.status(200).send(buffer);
  });
  app2.get("/api/billing/catalog", (_req, res) => {
    const cfg = paymongo.getConfigStatus();
    res.setHeader("Cache-Control", "no-store");
    res.json({
      ok: true,
      packages: Object.values(SERVER_PLAN_CATALOG),
      rolloutPolicy: ROLLOUT_POLICY,
      paymongo: {
        mode: cfg.mode,
        configured: cfg.configured,
        webhookConfigured: cfg.webhookConfigured,
        paymentMethods: cfg.paymentMethods
      }
    });
  });
  app2.get("/api/billing/summary", async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const summary = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), getNowIso());
    await store.flushPersistence();
    res.setHeader("Cache-Control", "no-store");
    res.json({ ok: true, billing: summary });
  });
  app2.post("/api/billing/checkout", async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    if (store.isPublicBetaEnabled()) {
      res.status(403).json({
        code: "PUBLIC_BETA_PAYMENTS_DISABLED",
        error: "Paid plans and checkout are paused while Piclaya is in Public Beta. Enjoy free access during the beta."
      });
      return;
    }
    const packageId = String(req.body?.packageId || "").trim();
    const billingPeriod = String(req.body?.billingPeriod || "").trim();
    const galleryId = typeof req.body?.galleryId === "string" ? req.body.galleryId.trim() : null;
    const rawReturnPath = typeof req.body?.returnPath === "string" ? req.body.returnPath.trim() : "";
    const safeReturnPath = rawReturnPath.startsWith("/") && !rawReturnPath.startsWith("//") ? rawReturnPath : "";
    const cfg = paymongo.getConfigStatus();
    if (!cfg.configured) {
      res.status(503).json({
        error: `PayMongo ${cfg.mode} checkout is not configured yet on the server. Add ${cfg.mode === "live" ? "PAYMONGO_LIVE_SECRET_KEY" : "PAYMONGO_TEST_SECRET_KEY"} and retry.`,
        missingEnvVars: cfg.missingEnvVars
      });
      return;
    }
    const orderResult = store.createPendingBillingOrder({
      owner: user,
      packageId,
      billingPeriod,
      galleryId,
      mode: cfg.mode,
      nowIso: getNowIso()
    });
    if (!orderResult.ok) {
      res.status(orderResult.status).json({ error: orderResult.error });
      return;
    }
    const { order, accessEndDatePreview, durationLabel, shortDescription } = orderResult;
    const origin = resolveRequestOrigin(req, store.getPlatformSettings().publicBaseUrl);
    const extraReturn = safeReturnPath ? `&returnTo=${encodeURIComponent(safeReturnPath)}` : "";
    const successUrl = `${origin}/billing?checkout=success&orderId=${encodeURIComponent(order.id)}${extraReturn}`;
    const cancelUrl = `${origin}/billing?checkout=cancel&orderId=${encodeURIComponent(order.id)}${extraReturn}`;
    const lineItemName = order.packageId === "event-pass" ? `Piclaya Event Pass (${order.galleryName || "1 Gallery"} \xB7 60 days)` : `Piclaya ${SERVER_PLAN_CATALOG[order.packageId].name} (${durationLabel})`;
    try {
      const session = await paymongo.createCheckoutSession({
        orderId: order.id,
        ownerUid: user.uid,
        ownerEmail: user.email,
        ownerName: user.fullName,
        packageId: order.packageId,
        billingPeriod: order.billingPeriod,
        ...order.galleryId ? { galleryId: order.galleryId } : {},
        lineItemName,
        lineItemDescription: shortDescription,
        amountCentavos: order.amountCentavos,
        currency: order.currency,
        successUrl,
        cancelUrl,
        referenceNumber: order.id
      });
      const updatedOrder = store.attachCheckoutSessionToOrder(order.id, session.checkoutSessionId, session.checkoutUrl) || order;
      await store.flushPersistence();
      res.status(201).json({
        ok: true,
        orderId: updatedOrder.id,
        checkoutSessionId: session.checkoutSessionId,
        checkoutUrl: session.checkoutUrl,
        mode: session.mode,
        amountPhp: updatedOrder.amountPhp,
        durationLabel,
        accessEndDatePreview,
        order: updatedOrder
      });
    } catch (err) {
      store.markBillingOrderStatus(order.id, "failed", getNowIso());
      await store.flushPersistence();
      res.status(502).json({
        error: err instanceof Error ? err.message : "Unable to start PayMongo checkout session."
      });
    }
  });
  app2.get("/api/billing/orders/:orderId", async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const orderId = String(req.params.orderId || "");
    const order = store.getBillingOrderById(orderId);
    if (!order) {
      res.status(404).json({ error: "Billing order not found." });
      return;
    }
    if (order.ownerId !== user.uid && user.role !== "super_admin") {
      res.status(403).json({ error: "You do not have permission to view this billing order." });
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.json({ ok: true, order });
  });
  app2.post("/api/billing/orders/:orderId/cancel", async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const orderId = String(req.params.orderId || "");
    const order = store.getBillingOrderById(orderId);
    if (!order) {
      res.status(404).json({ error: "Billing order not found." });
      return;
    }
    if (order.ownerId !== user.uid && user.role !== "super_admin") {
      res.status(403).json({ error: "You do not have permission to modify this billing order." });
      return;
    }
    const updated = order.status === "pending" ? store.markBillingOrderStatus(order.id, "canceled", getNowIso()) : order;
    await store.flushPersistence();
    const billing = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), getNowIso());
    res.json({ ok: true, order: updated, billing });
  });
  app2.post("/api/billing/orders/:orderId/reconcile", async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const orderId = String(req.params.orderId || "");
    const order = store.getBillingOrderById(orderId);
    if (!order) {
      res.status(404).json({ error: "Billing order not found." });
      return;
    }
    if (order.ownerId !== user.uid && user.role !== "super_admin") {
      res.status(403).json({ error: "You do not have permission to reconcile this billing order." });
      return;
    }
    const nowIso = getNowIso();
    if (order.status === "paid") {
      const billing = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), nowIso);
      res.json({ ok: true, reconciled: true, order, billing });
      return;
    }
    if (!order.checkoutSessionId) {
      const billing = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), nowIso);
      res.json({ ok: true, reconciled: false, order, billing });
      return;
    }
    try {
      const remoteSession = await paymongo.retrieveCheckoutSession(order.checkoutSessionId);
      if (remoteSession.paymentStatus === "paid" && remoteSession.paymentId && typeof remoteSession.amountCentavos === "number" && remoteSession.currency) {
        const confirmed = store.confirmOrderPaymentAtomically({
          orderId: order.id,
          checkoutSessionId: remoteSession.checkoutSessionId,
          paymongoPaymentId: remoteSession.paymentId,
          amountCentavos: remoteSession.amountCentavos,
          currency: remoteSession.currency,
          livemode: remoteSession.livemode,
          paymentMethod: remoteSession.paymentMethod,
          paidAt: remoteSession.paidAt,
          nowIso
        });
        if (!confirmed.ok) {
          res.status(confirmed.status).json({ error: confirmed.error });
          return;
        }
        await store.flushPersistence();
        const billing2 = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), nowIso);
        res.json({
          ok: true,
          reconciled: true,
          idempotentDuplicate: confirmed.idempotentDuplicate,
          order: confirmed.order,
          billing: billing2
        });
        return;
      }
      if (remoteSession.paymentStatus === "expired" || remoteSession.paymentStatus === "failed") {
        const updated = store.markBillingOrderStatus(
          order.id,
          remoteSession.paymentStatus === "expired" ? "expired" : "failed",
          nowIso
        );
        await store.flushPersistence();
        const billing2 = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), nowIso);
        res.json({ ok: true, reconciled: false, order: updated, billing: billing2 });
        return;
      }
      const billing = store.getWorkspaceBillingSummary(user.uid, getPayMongoMeta(), nowIso);
      res.json({ ok: true, reconciled: false, order, billing });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Unable to reconcile payment status with PayMongo."
      });
    }
  });
  app2.post("/api/webhooks/paymongo", async (req, res) => {
    const cfg = paymongo.getConfigStatus();
    const webhookSecret = paymongo.getWebhookSecretForActiveMode();
    if (!webhookSecret) {
      res.status(503).json({
        error: `PayMongo ${cfg.mode} webhook secret is not configured on the server.`
      });
      return;
    }
    const rawBody = typeof req.rawBody === "string" ? req.rawBody : JSON.stringify(req.body || {});
    const sigHeader = req.headers["paymongo-signature"];
    const signatureHeader = Array.isArray(sigHeader) ? sigHeader[0] : sigHeader;
    const sigCheck = verifyPayMongoSignature({
      signatureHeader,
      rawBody,
      webhookSecret,
      mode: cfg.mode,
      nowEpochSeconds: getNowEpochSeconds()
    });
    if (!sigCheck.ok) {
      res.status(401).json({ error: sigCheck.reason });
      return;
    }
    const parsedEvent = parsePayMongoWebhookEvent(req.body);
    if (!parsedEvent) {
      res.status(400).json({ error: "Malformed PayMongo webhook payload." });
      return;
    }
    const expectedLivemode = cfg.mode === "live";
    if (parsedEvent.livemode !== expectedLivemode) {
      res.status(400).json({
        error: `Webhook livemode (${String(parsedEvent.livemode)}) does not match server PAYMONGO_MODE (${cfg.mode}).`
      });
      return;
    }
    const nowIso = getNowIso();
    if (parsedEvent.outcome === "paid") {
      if (!parsedEvent.paymentId || typeof parsedEvent.amountCentavos !== "number" || !parsedEvent.currency) {
        res.status(400).json({ error: "Paid webhook event is missing payment ID, amount, or currency." });
        return;
      }
      const confirmed = store.confirmOrderPaymentAtomically({
        orderId: parsedEvent.orderId,
        checkoutSessionId: parsedEvent.checkoutSessionId,
        paymongoPaymentId: parsedEvent.paymentId,
        paymongoEventId: parsedEvent.eventId,
        amountCentavos: parsedEvent.amountCentavos,
        currency: parsedEvent.currency,
        livemode: parsedEvent.livemode,
        paymentMethod: parsedEvent.paymentMethod,
        paidAt: parsedEvent.paidAt,
        nowIso
      });
      if (!confirmed.ok) {
        res.status(confirmed.status).json({ error: confirmed.error });
        return;
      }
      await store.flushPersistence();
      res.status(200).json({
        received: true,
        eventId: parsedEvent.eventId,
        orderId: confirmed.order.id,
        idempotentDuplicate: confirmed.idempotentDuplicate
      });
      return;
    }
    if (parsedEvent.outcome === "failed" && parsedEvent.orderId) {
      store.markBillingOrderStatus(parsedEvent.orderId, "failed", nowIso);
      await store.flushPersistence();
    }
    res.status(200).json({
      received: true,
      eventId: parsedEvent.eventId,
      outcome: parsedEvent.outcome
    });
  });
  app2.get("/api/super-admin/overview", async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    res.json({
      ok: true,
      overview: store.getSuperAdminOverview(),
      platformSettings: store.getPlatformSettings(),
      driveStatus: drive.getStatus(false),
      persistence: store.getPersistenceStatus(),
      paymentGateway: getPayMongoMeta()
    });
  });
  app2.get("/api/super-admin/users", async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    res.json({
      ok: true,
      users: store.listUsersForSuperAdmin()
    });
  });
  app2.patch("/api/super-admin/users/:uid", async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    const targetUid = String(req.params.uid || "");
    const status = req.body?.status === "active" || req.body?.status === "suspended" ? req.body.status : void 0;
    const planId = typeof req.body?.planId === "string" ? req.body.planId : void 0;
    if (!status && !planId) {
      res.status(400).json({ error: 'Provide a valid status ("active" | "suspended") or planId.' });
      return;
    }
    const result = store.updateUserBySuperAdmin(admin.uid, targetUid, { status, planId });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true, user: result.user });
  });
  app2.delete("/api/super-admin/users/:uid", async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    const targetUid = String(req.params.uid || "").trim();
    const result = store.deleteUserBySuperAdmin(admin.uid, targetUid);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    await store.flushPersistence();
    const firebaseAuth = await deleteFirebaseUserFn(result.deletedUser.uid);
    res.json({
      ok: true,
      deletedUser: result.deletedUser,
      deletedGalleryCount: result.deletedGalleryCount,
      firebaseAuthDeleted: firebaseAuth.deleted,
      firebaseAuthConfigured: firebaseAuth.configured,
      ...firebaseAuth.error ? { firebaseAuthWarning: firebaseAuth.error } : {}
    });
  });
  app2.get("/api/super-admin/plans", async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    res.json({
      ok: true,
      plans: store.listPlans()
    });
  });
  app2.put("/api/super-admin/plans/:planId", async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    const planId = String(req.params.planId || "");
    const updated = store.upsertPlan(planId, req.body || {});
    if (!updated) {
      res.status(404).json({ error: "Plan definition not found." });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true, plan: updated });
  });
  app2.get("/api/super-admin/settings", async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    res.json({
      ok: true,
      settings: store.getPlatformSettings()
    });
  });
  async function handleUpdatePlatformSettings(req, res) {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    const updated = store.updatePlatformSettings(req.body || {});
    await store.flushPersistence();
    res.json({ ok: true, settings: updated });
  }
  app2.patch("/api/super-admin/settings", handleUpdatePlatformSettings);
  app2.put("/api/super-admin/settings", handleUpdatePlatformSettings);
  app2.get("/api/super-admin/sample-galleries", async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    res.json({
      ok: true,
      ...store.listSampleGalleryCandidatesForSuperAdmin()
    });
  });
  app2.put("/api/super-admin/sample-galleries", async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    const featuredSampleGalleryId = req.body?.featuredSampleGalleryId === void 0 ? void 0 : req.body.featuredSampleGalleryId === null ? null : typeof req.body.featuredSampleGalleryId === "string" ? req.body.featuredSampleGalleryId : void 0;
    const sampleGalleryIds = Array.isArray(req.body?.sampleGalleryIds) ? req.body.sampleGalleryIds.filter(
      (id) => typeof id === "string"
    ) : void 0;
    if (featuredSampleGalleryId === void 0 && sampleGalleryIds === void 0) {
      res.status(400).json({
        error: "Provide featuredSampleGalleryId or sampleGalleryIds to update sample galleries."
      });
      return;
    }
    const result = store.updateSampleGalleriesBySuperAdmin({
      featuredSampleGalleryId,
      sampleGalleryIds
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    await store.flushPersistence();
    res.json(result);
  });
  app2.post("/api/feedback", async (req, res) => {
    const user = await requireActiveUser(req, res);
    if (!user) return;
    const validation = validateFeedbackInput({
      category: req.body?.category,
      subject: req.body?.subject,
      description: req.body?.description
    });
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const rate = checkAndRecordFeedbackRateLimit(user.uid);
    if (!rate.allowed) {
      res.setHeader("Retry-After", String(rate.retryAfterSeconds));
      res.status(429).json({
        code: "FEEDBACK_RATE_LIMITED",
        error: "You have sent several feedback notes recently. Please wait a few minutes and try again.",
        retryAfterSeconds: rate.retryAfterSeconds
      });
      return;
    }
    const pagePath = sanitizeFeedbackPagePath(req.body?.pagePath);
    const created = store.createFeedbackSubmission({
      user,
      category: validation.data.category,
      subject: validation.data.subject,
      description: validation.data.description,
      pagePath,
      nowIso: getNowIso()
    });
    await store.flushPersistence();
    res.status(201).json({
      ok: true,
      message: "Thank you for helping us improve Piclaya!",
      feedback: {
        id: created.id,
        category: created.category,
        subject: created.subject,
        status: created.status,
        pagePath: created.pagePath,
        createdAt: created.createdAt
      }
    });
  });
  app2.get("/api/super-admin/feedback", async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    const rawCategory = typeof req.query.category === "string" ? req.query.category.trim() : "";
    const rawStatus = typeof req.query.status === "string" ? req.query.status.trim() : "";
    const category = rawCategory && rawCategory !== "all" && isFeedbackCategory(rawCategory) ? rawCategory : void 0;
    const status = rawStatus && rawStatus !== "all" && isFeedbackStatus(rawStatus) ? rawStatus : void 0;
    res.setHeader("Cache-Control", "no-store");
    res.json({
      ok: true,
      feedback: store.listFeedbackForSuperAdmin({ category, status })
    });
  });
  app2.patch("/api/super-admin/feedback/:feedbackId", async (req, res) => {
    const admin = await requireSuperAdmin(req, res);
    if (!admin) return;
    const feedbackId = String(req.params.feedbackId || "").trim();
    const rawStatus = req.body?.status;
    if (!isFeedbackStatus(rawStatus)) {
      res.status(400).json({
        error: 'Provide a valid status ("new" | "under_review" | "in_progress" | "resolved" | "closed").'
      });
      return;
    }
    const result = store.updateFeedbackStatusBySuperAdmin(feedbackId, rawStatus, admin.uid, getNowIso());
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    await store.flushPersistence();
    res.json({ ok: true, feedback: result.feedback });
  });
  app2.use(
    (err, _req, res, next) => {
      if (err && (err.type === "entity.too.large" || err.status === 413)) {
        res.status(413).json({ error: "Uploaded file exceeds the maximum allowed size (2 MB)." });
        return;
      }
      next(err);
    }
  );
  return app2;
}

// server/vercelEntry.ts
var app = createApiApp();
var vercelEntry_default = app;
export {
  vercelEntry_default as default
};
