import type { NextConfig } from "next";

/**
 * 🔒 SECURITY HEADERS (legal audit 2026-12-23, finding 13; GDPR Art. 32).
 *
 * Live production sent HSTS and nothing else: no CSP, no frame protection, no
 * nosniff, and `X-Powered-By: Next.js`. These go on every route.
 *
 * The CSP is built from what the site really talks to, and nothing more:
 * - Clerk's Frontend API host, DECODED FROM THE PUBLISHABLE KEY so a dev
 *   instance (`*.clerk.accounts.dev`) and production (`clerk.comedycommunity.club`)
 *   both work without a second list to keep in step;
 * - Cloudflare Turnstile (Clerk's sign-up captcha) and Clerk's image CDN;
 * - the Django API from `NEXT_PUBLIC_API_URL` (browser-side writes);
 * - Google's YouTube image hosts (see `lib/image-loader.ts`);
 * - Vercel Web Analytics, which is same-origin (`/_vercel/insights`).
 *
 * ⚠️ `script-src` keeps `'unsafe-inline'`: the App Router streams inline
 * `self.__next_f` scripts, and a nonce would need a per-request proxy step on
 * every page. The directives that matter most here - framing, base-uri,
 * object-src and where data may be SENT (connect-src, form-action) - are strict.
 *
 * 🚨 Rollout knob: `CSP_REPORT_ONLY=1` in the Vercel env sends the same policy
 * as `Content-Security-Policy-Report-Only`, so a preview deployment can prove
 * that Clerk sign-in still works before the policy is enforced.
 */
function clerkFrontendApiOrigin(): string | null {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  const encoded = key.split("_")[2];
  if (!encoded) return null;
  try {
    const host = Buffer.from(encoded, "base64").toString("utf8").replace(/\$$/, "");
    return /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : null;
  } catch {
    return null;
  }
}

function apiOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
  try {
    return new URL(raw).origin;
  } catch {
    return "http://localhost:8000";
  }
}

function contentSecurityPolicy(): string {
  const clerk = clerkFrontendApiOrigin();
  const isDev = process.env.NODE_ENV !== "production";
  // Vercel's comment toolbar is injected on preview deployments only.
  const isPreview = process.env.VERCEL_ENV === "preview";

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(isDev ? ["'unsafe-eval'"] : []),
      ...(clerk ? [clerk] : []),
      "https://challenges.cloudflare.com",
      "https://va.vercel-scripts.com",
      ...(isPreview ? ["https://vercel.live"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": [
      "'self'",
      "data:",
      "blob:",
      "https://img.youtube.com",
      "https://i.ytimg.com",
      "https://yt3.googleusercontent.com",
      "https://img.clerk.com",
      ...(isPreview ? ["https://vercel.live", "https://vercel.com"] : []),
    ],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      apiOrigin(),
      ...(clerk ? [clerk] : []),
      "https://clerk-telemetry.com",
      ...(isDev ? ["ws:", "wss:"] : []),
      ...(isPreview ? ["https://vercel.live", "wss://ws-us3.pusher.com"] : []),
    ],
    "frame-src": [
      "https://challenges.cloudflare.com",
      ...(isPreview ? ["https://vercel.live"] : []),
    ],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'", ...(clerk ? [clerk] : [])],
    "frame-ancestors": ["'none'"],
  };

  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

const SECURITY_HEADERS = [
  {
    key:
      process.env.CSP_REPORT_ONLY === "1"
        ? "Content-Security-Policy-Report-Only"
        : "Content-Security-Policy",
    value: contentSecurityPolicy(),
  },
  // Two years, subdomains included (api. and clerk. are HTTPS-only already).
  // No `preload`: joining the browser preload list is a one-way door.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  // `frame-ancestors 'none'` is the modern form; this covers older browsers.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
];

/**
 * 🚨 NOTHING ON THIS SITE IS OPTIMIZED BY VERCEL. `images.loaderFile` points at
 * `lib/image-loader.ts`, which returns Google CDN URLs directly, so
 * `/_next/image` is never requested and no image transformation is ever billed.
 *
 * That file carries the full reasoning and the incident it came out of (the
 * optimizer's allowance ran out on 2026-08-22 and started answering
 * `402 Payment Required`, which emptied every thumbnail on the site). Read it
 * before changing anything in this block - the two files have to agree.
 */
const nextConfig: NextConfig = {
  // 🔒 No `X-Powered-By: Next.js` - it only helps someone pick an exploit.
  poweredByHeader: false,

  /**
   * People land on the episodes list (owner, 2026-12-25). Answered at the edge,
   * before any page renders. Temporary (307) on purpose: browsers remember a
   * permanent redirect forever, and this is a preference that can change.
   */
  async redirects() {
    return [{ source: "/", destination: "/episodes", permanent: false }];
  },

  experimental: {
    /**
     * ⚡ A page you just left is shown again at once for 30 seconds instead of
     * being asked for from zero, which is what made switching tabs feel slow.
     *
     * 🚨 So anything that WRITES something a server-rendered page shows must call
     * `router.refresh()` after it, or the member comes back to the page from
     * before their change. Ratings, moments and cast do.
     */
    staleTimes: { dynamic: 30 },
  },

  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },

  images: {
    /**
     * Every `<Image>` goes through here. Removing this line silently restores
     * the paid optimizer, and the symptom (blank thumbnails) shows up only once
     * the allowance runs out again - i.e. long after the change.
     */
    loaderFile: "./lib/image-loader.ts",

    /**
     * Thumbnails are served straight from Google's CDN at a URL derived from the
     * 11-character video id. The project deliberately NEVER uploads or mirrors
     * them: zero API calls, zero storage cost, and Google keeps them fresh.
     *
     * i.ytimg.com is the same CDN under its other hostname - some YouTube
     * responses hand back that form, so both are allowed.
     *
     * ⚠️ A custom loader bypasses this allow-list, so these no longer gate
     * anything at runtime. They stay because they document the only hosts the
     * loader is written to understand, and because they are what would protect
     * the app if the loader were ever removed.
     */
    remotePatterns: [
      { protocol: "https", hostname: "img.youtube.com", pathname: "/vi/**" },
      { protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" },

      /**
       * Channel avatars and banners. These live on a different host AND follow a
       * different rule from thumbnails: a thumbnail URL is derived from the video
       * id, but an avatar sits at an opaque content hash that nothing in our data
       * predicts, so the API stores the URL. Still never mirrored - Google's CDN
       * serves it. See apps/api/podcast/ingestion/channel_images.py.
       */
      { protocol: "https", hostname: "yt3.googleusercontent.com" },
    ],

    /**
     * 🚨 THE LADDER IS THE OTHER HALF OF THE LOADER'S BUCKETING - the two must
     * move together, and neither makes sense read alone.
     *
     * There are exactly THREE distinct files the loader can return, so there
     * are exactly three rungs: 320 -> `mqdefault` (320x180), 828 -> `hqdefault`
     * (480x360), 1280 -> whatever the API verified exists (normally
     * `maxresdefault`, 1280x720).
     *
     * ⚠️ A fourth rung is not a finer choice, it is a DUPLICATE URL in every
     * srcSet on the site - the ladder was [320, 480, 828, 1280] for one build
     * and 480 emitted the same `hqdefault` as 828, costing bytes to say the
     * same thing twice. Add a rung only when the loader gains a real bucket.
     *
     * 828 is the load-bearing one. A phone at 2x asks for roughly double its
     * CSS width, so without a rung just above that the browser jumps straight
     * to the 1,280px source and pays ~208 KB per card instead of ~21 KB.
     *
     * Anything above 1280 would be an upscale - no YouTube thumbnail is wider.
     */
    deviceSizes: [320, 828, 1280],

    /**
     * Concatenated with deviceSizes for any image that passes `sizes`, and used
     * on its own for the fixed-size avatars, which are 18-96px and resolve to a
     * re-derived `=sNNN` on the Google URL rather than to a bucket. 256 is here
     * for the 96px avatar at 2x; 384 was dropped because it only ever produced
     * a second copy of the `hqdefault` that 828 already covers.
     */
    imageSizes: [64, 128, 256],

    /** Required from Next 16. The loader ignores it - Google has no quality knob. */
    qualities: [75],
  },
};

export default nextConfig;
