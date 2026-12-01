/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GUMROAD_PRODUCT_ID?: string;
  readonly VITE_GUMROAD_CHECKOUT_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
