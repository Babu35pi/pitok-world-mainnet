export const PITOK_PRO_AMOUNT = 2;
export const PITOK_PRO_DAYS = 30;
export const PITOK_PRO_PRODUCT = "pitok_pro";
export const PITOK_PRO_PRICE_LABEL = `${PITOK_PRO_AMOUNT} Pi / 30 days`;
export const CREATOR_PRODUCT_PRICES = {
  tip: 0.5,
  download: 0.1,
  feature: 1,
} as const;
export const CREATOR_PLATFORM_FEE_RATE = 0.1;

export type CreatorProduct = keyof typeof CREATOR_PRODUCT_PRICES;

export type ProStatus = {
  isPro: boolean;
  proUntil: string | null;
};
