/**
 * HUSTLE — content tables.
 * Every number here is taken from the printed prototype (paper deck, board
 * art and business cards). Sources noted inline so RULES.md can be audited.
 */

export type Industry = "food" | "fashion" | "tech" | "media";

export const INDUSTRIES: Industry[] = ["food", "fashion", "tech", "media"];

export const INDUSTRY_META: Record<
  Industry,
  { name: string; color: string; ink: string }
> = {
  food: { name: "Food", color: "#F28C28", ink: "#17140F" },
  fashion: { name: "Fashion", color: "#C2478C", ink: "#FFFFFF" },
  tech: { name: "Tech", color: "#2C6FD1", ink: "#FFFFFF" },
  media: { name: "Media", color: "#2F7D4F", ink: "#FFFFFF" },
};

export type StrategyId = "cost_leader" | "differentiator" | "niche" | "diversifier";

export interface Strategy {
  id: StrategyId;
  name: string;
  tagline: string;
  description: string;
}

export const STRATEGIES: Record<StrategyId, Strategy> = {
  cost_leader: {
    id: "cost_leader",
    name: "Cost Leader",
    tagline: "Spend less",
    description: "Pay $30 less for every business and every upgrade.",
  },
  differentiator: {
    id: "differentiator",
    name: "Differentiator",
    tagline: "Charge more",
    description: "Collect $30 extra every time someone pays you rent.",
  },
  niche: {
    id: "niche",
    name: "Niche Focus",
    tagline: "Own a niche",
    description: "Pick one industry. Collect $60 extra rent there.",
  },
  diversifier: {
    id: "diversifier",
    name: "Diversifier",
    tagline: "Spread bets",
    description: "At START, collect $40 extra for each industry you own a business in.",
  },
};

/** Commas are visible in the deck's strategy cards. */
export const STRATEGY_ORDER: StrategyId[] = [
  "cost_leader",
  "differentiator",
  "niche",
  "diversifier",
];

export interface Business {
  id: string;
  name: string;
  industry: Industry;
  price: number;
  /** Rent ladder: [base, 1 staff, 2 staff, 3 staff, branch]. */
  rent: [number, number, number, number, number];
  /** "Each upgrade $X" — the price of one Staff or a Branch. */
  upgrade: number;
  /** "Sell back to bank $X". */
  sell: number;
}

/** Every number below is printed on the HUSTLE business cards (Printables sheet 02–03). */
export const BUSINESSES: Business[] = [
  // FOOD — bottom edge
  { id: "tea_stall", name: "Tea Stall", industry: "food", price: 80, rent: [15, 45, 90, 150, 225], upgrade: 50, sell: 40 },
  { id: "burger_cart", name: "Burger Cart", industry: "food", price: 100, rent: [20, 60, 120, 200, 300], upgrade: 50, sell: 50 },
  { id: "cafe", name: "Café", industry: "food", price: 120, rent: [25, 75, 150, 250, 375], upgrade: 50, sell: 60 },
  // FASHION — left edge
  { id: "thrift_store", name: "Thrift Store", industry: "fashion", price: 140, rent: [30, 90, 180, 300, 450], upgrade: 100, sell: 70 },
  { id: "sneaker_shop", name: "Sneaker Shop", industry: "fashion", price: 160, rent: [35, 105, 210, 350, 525], upgrade: 100, sell: 80 },
  { id: "clothing_brand", name: "Clothing Brand", industry: "fashion", price: 180, rent: [40, 120, 240, 400, 600], upgrade: 100, sell: 90 },
  // TECH — top edge
  { id: "phone_repair", name: "Phone Repair", industry: "tech", price: 200, rent: [45, 135, 270, 450, 675], upgrade: 150, sell: 100 },
  { id: "gaming_cafe", name: "Gaming Café", industry: "tech", price: 220, rent: [50, 150, 300, 500, 750], upgrade: 150, sell: 110 },
  { id: "app_startup", name: "App Startup", industry: "tech", price: 260, rent: [55, 165, 330, 550, 825], upgrade: 150, sell: 130 },
  // MEDIA — right edge
  { id: "youtube_channel", name: "YouTube Channel", industry: "media", price: 280, rent: [60, 180, 360, 600, 900], upgrade: 200, sell: 140 },
  { id: "podcast", name: "Podcast", industry: "media", price: 300, rent: [65, 195, 390, 650, 975], upgrade: 200, sell: 150 },
  { id: "creative_agency", name: "Creative Agency", industry: "media", price: 350, rent: [75, 225, 450, 750, 1125], upgrade: 200, sell: 175 },
];

export const BUSINESS_BY_ID = Object.fromEntries(
  BUSINESSES.map((b) => [b.id, b]),
) as Record<string, Business>;

export type SpaceType =
  | "start"
  | "burnout"
  | "coworking"
  | "audit"
  | "office_rent"
  | "tax"
  | "business"
  | "lucky"
  | "plot_twist";

export interface Space {
  index: number;
  type: SpaceType;
  /** Business id for business spaces. */
  business?: string;
  /** Fixed fee for office_rent / tax spaces. */
  fee?: number;
  label: string;
}

/**
 * The loop, clockwise from START (bottom-right corner).
 * Layout matches the printed board exactly.
 */
export const SPACES: Space[] = [
  { index: 0, type: "start", label: "START" },
  { index: 1, type: "business", business: "tea_stall", label: "Tea Stall" },
  { index: 2, type: "lucky", label: "Lucky" },
  { index: 3, type: "business", business: "burger_cart", label: "Burger Cart" },
  { index: 4, type: "business", business: "cafe", label: "Café" },
  { index: 5, type: "office_rent", fee: 100, label: "Office Rent" },
  { index: 6, type: "burnout", label: "Burnout" },
  { index: 7, type: "business", business: "thrift_store", label: "Thrift Store" },
  { index: 8, type: "plot_twist", label: "Plot Twist" },
  { index: 9, type: "business", business: "sneaker_shop", label: "Sneaker Shop" },
  { index: 10, type: "business", business: "clothing_brand", label: "Clothing Brand" },
  { index: 11, type: "lucky", label: "Lucky" },
  { index: 12, type: "coworking", label: "Co-working" },
  { index: 13, type: "business", business: "phone_repair", label: "Phone Repair" },
  { index: 14, type: "lucky", label: "Lucky" },
  { index: 15, type: "business", business: "gaming_cafe", label: "Gaming Café" },
  { index: 16, type: "business", business: "app_startup", label: "App Startup" },
  { index: 17, type: "tax", fee: 150, label: "Tax" },
  { index: 18, type: "audit", label: "Audit" },
  { index: 19, type: "business", business: "youtube_channel", label: "YouTube Channel" },
  { index: 20, type: "plot_twist", label: "Plot Twist" },
  { index: 21, type: "business", business: "podcast", label: "Podcast" },
  { index: 22, type: "business", business: "creative_agency", label: "Creative Agency" },
  { index: 23, type: "lucky", label: "Lucky" },
];

export const SPACE_BY_BUSINESS = Object.fromEntries(
  SPACES.filter((s) => s.business).map((s) => [s.business!, s.index]),
) as Record<string, number>;

export const BOARD_SIZE = SPACES.length;
export const START_BONUS = 200;
export const STARTING_CASH = 1500;
export const ROUNDS = 12;

/** New Regulation: "Pay $20 now for each business you own." */
export const REGULATION_FEE = 20;
/** Staff needed before a Branch may open. */
export const STAFF_FOR_BRANCH = 3;
/** Businesses in an industry needed before you may hire Staff. */
export const BUSINESSES_FOR_STAFF = 2;

/** Strategy card effects. */
export const COST_LEADER_DISCOUNT = 30;
export const DIFFERENTIATOR_BONUS = 30;
export const NICHE_BONUS = 60;
export const DIVERSIFIER_BONUS = 40;

/** Loans. */
export const LOAN_PRINCIPAL = 300;
export const LOAN_REPAY = 400;
export const RATE_HIKE_EXTRA = 50;
export const MAX_LOANS = 2;

/** Audit sends you to Burnout and you skip your next turn. */
export const AUDIT_BURNOUT_SKIP = 1;

export type MarketId =
  | "food_festival"
  | "sneaker_hype"
  | "ai_boom"
  | "creator_fund"
  | "recession"
  | "hiring_season"
  | "rate_hike"
  | "new_regulation";

export interface MarketCard {
  id: MarketId;
  name: string;
  text: string;
}

/**
 * Market effects are interpreted in engine/effects.ts.
 * Wording follows the deck's card list (8 cards).
 */
export const MARKET_CARDS: MarketCard[] = [
  { id: "food_festival", name: "Food Festival", text: "Food rent doubles." },
  { id: "sneaker_hype", name: "Sneaker Hype", text: "Fashion rent doubles." },
  { id: "ai_boom", name: "AI Boom", text: "Tech rent doubles." },
  { id: "creator_fund", name: "Creator Fund", text: "Media rent doubles." },
  { id: "recession", name: "Recession", text: "All rent is halved. Round up to $5." },
  { id: "hiring_season", name: "Hiring Season", text: "All upgrades cost half." },
  { id: "rate_hike", name: "Rate Hike", text: "Pay $50 now for each unpaid loan." },
  { id: "new_regulation", name: "New Regulation", text: "Pay $20 now for each business you own." },
];

export const MARKET_BY_ID = Object.fromEntries(
  MARKET_CARDS.map((c) => [c.id, c]),
) as Record<MarketId, MarketCard>;

/** Market card accent bar colour, as printed. */
export const MARKET_ACCENT: Record<MarketId, string> = {
  food_festival: "#F28C1B",
  sneaker_hype: "#D63384",
  ai_boom: "#2C6FD1",
  creator_fund: "#2E9D4F",
  recession: "#16201C",
  hiring_season: "#16201C",
  rate_hike: "#16201C",
  new_regulation: "#16201C",
};

export type LuckyEffect = "cash" | "brand_deal" | "free_intern";
export type TwistEffect = "cash" | "bad_review" | "cofounder_quit" | "tax_season";

export interface LuckyCard {
  id: string;
  title: string;
  text: string;
  effect: LuckyEffect;
  /** Positive amount; meaning depends on the effect. */
  amount: number;
}

/** Lucky deck, as printed (sheets 04–05). */
export const LUCKY_CARDS: LuckyCard[] = [
  { id: "angel_1", title: "Angel Investor", text: "Collect $300 from the bank.", effect: "cash", amount: 300 },
  { id: "angel_2", title: "Angel Investor", text: "Collect $300 from the bank.", effect: "cash", amount: 300 },
  { id: "viral", title: "Went Viral!", text: "Collect $200 from the bank.", effect: "cash", amount: 200 },
  { id: "brand_deal", title: "Brand Deal", text: "Every player pays you $50.", effect: "brand_deal", amount: 50 },
  { id: "free_intern", title: "Free Intern", text: "Add 1 Staff free where you can upgrade, or collect $50.", effect: "free_intern", amount: 50 },
];

export interface TwistCard {
  id: string;
  title: string;
  text: string;
  effect: TwistEffect;
  amount: number;
}

/** Plot Twist deck, as printed (sheets 05–06). */
export const TWIST_CARDS: TwistCard[] = [
  { id: "wifi", title: "Wi-Fi Down", text: "Pay $100 to the bank.", effect: "cash", amount: 100 },
  { id: "bad_review", title: "Bad Review", text: "Collect only half rent until your next turn.", effect: "bad_review", amount: 0 },
  { id: "cofounder_quit", title: "Cofounder Quit", text: "Lose 1 Staff, or pay $50 if you have none.", effect: "cofounder_quit", amount: 50 },
  { id: "tax_season", title: "Tax Season", text: "Pay $25 for each Staff you own.", effect: "tax_season", amount: 25 },
];

/** Pixel sprites cut from the HUSTLE Printables sheets (16×16 crisp sprite SVG). */
export const SPRITES: Record<string, string> = {
  tea: "sprites/tea.svg",
  cafe: "sprites/cafe.svg",
  burger: "sprites/burger.svg",
  thrift: "sprites/thrift.svg",
  sneaker: "sprites/sneaker.svg",
  clothing: "sprites/clothing.svg",
  startup: "sprites/startup.svg",
  gaming: "sprites/gaming.svg",
  phone: "sprites/phone.svg",
  youtube: "sprites/youtube.svg",
  podcast: "sprites/podcast.svg",
  creative: "sprites/creative.svg",
  lucky: "sprites/lucky.svg",
  twist: "sprites/twist.svg",
  office: "sprites/office.svg",
  tax: "sprites/tax.svg",
  burnout: "sprites/burnout.svg",
  coworking: "sprites/coworking.svg",
  audit: "sprites/audit.svg",
  startArrow: "sprites/start-arrow.svg",
};

/** Card faces, scanned from the print sheets. */
export const CARD_ART: Record<string, string> = {
  tea_stall: "cards/tea-stall.png",
  cafe: "cards/cafe.png",
  burger_cart: "cards/burger-cart.png",
  thrift_store: "cards/thrift-store.png",
  sneaker_shop: "cards/sneaker-shop.png",
  clothing_brand: "cards/clothing-brand.png",
  app_startup: "cards/app-startup.png",
  gaming_cafe: "cards/gaming-cafe.png",
  phone_repair: "cards/phone-repair.png",
  creative_agency: "cards/creative-agency.png",
  podcast: "cards/podcast.png",
  youtube_channel: "cards/youtube-channel.png",
  lucky: "cards/lucky.png",
  plot_twist: "cards/plot-twist.png",
  office_rent: "cards/office-rent.png",
  tax: "cards/tax.png",
  start: "cards/corner-start.png",
  burnout: "cards/corner-burnout.png",
  coworking: "cards/corner-coworking.png",
  audit: "cards/corner-audit.png",
  cost_leader: "cards/strategy-cost-leader.png",
  differentiator: "cards/strategy-differentiator.png",
  niche: "cards/strategy-niche.png",
  diversifier: "cards/strategy-diversifier.png",
  food_festival: "cards/market-food-festival.png",
  rate_hike: "cards/market-rate-hike.png",
};

export const PLAYER_COLORS = [
  { id: "blue", name: "Blue", hex: "#1250D0", tint: "#E8EFFD" },
  { id: "red", name: "Red", hex: "#E5484D", tint: "#FCEBEC" },
  { id: "green", name: "Green", hex: "#2E9D6B", tint: "#E6F4EC" },
  { id: "amber", name: "Amber", hex: "#F0A020", tint: "#FDF3E1" },
];
