// Small shared constants for the API layer (kept separate so api.ts and
// liveApi.ts can both import them without a circular value import).

// Top Rated Verified Sellers (Home) needs at least this many reviews.
export const TOP_SELLER_MIN_REVIEWS = 3;

// Public pages, hosted on Google Sites (their text comes from frontend/public/).
// Google Play needs the privacy and account-deletion URLs in the Play Console.
export const PRIVACY_POLICY_URL = "https://sites.google.com/view/oloo-plus/home";
export const ACCOUNT_DELETION_URL = "https://sites.google.com/view/oloo-plus-delete/home";
// TODO before release: the Terms page isn't on Google Sites yet.
export const TERMS_URL = "https://oloo-plus.expo.app/terms.html";
