export const APP_NAME = 'SheetClean Local';
export const APP_VERSION = '1.0.0';

export const FREE_ROW_LIMIT = 1000;

/**
 * Configure your Gumroad Product ID & Checkout URL via .env:
 *   VITE_GUMROAD_PRODUCT_ID=...
 *   VITE_GUMROAD_CHECKOUT_URL=...
 * Or replace the default placeholders below before building for production.
 */
export const GUMROAD_PRODUCT_ID: string =
  import.meta.env.VITE_GUMROAD_PRODUCT_ID || 'xex4XTtugAfZiyd1YcVrmA==';

export const GUMROAD_CHECKOUT_URL: string =
  import.meta.env.VITE_GUMROAD_CHECKOUT_URL || 'https://truongster65.gumroad.com/l/sheetclean-pro/LAUNCH12';

export const GUMROAD_VERIFY_ENDPOINT = 'https://api.gumroad.com/v2/licenses/verify';

export const PRO_PRICE_LABEL = '$19';
