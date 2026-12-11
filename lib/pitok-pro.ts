export const PITOK_PRO_AMOUNT = 2;
export const PITOK_PRO_DAYS = 30;
export const PITOK_PRO_PRODUCT = "pitok_pro";
export const PITOK_PRO_PRICE_LABEL = `${PITOK_PRO_AMOUNT} Pi / month`;

export type ProStatus = {
  isPro: boolean;
  proUntil: string | null;
};
