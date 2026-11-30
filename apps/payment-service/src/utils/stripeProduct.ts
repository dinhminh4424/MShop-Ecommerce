import { StripeProductType } from "@repo/types";
import stripe from "./stripe";

const CURRENCY = "usd";

const toUnitAmount = (price: number) => Math.round(price * 100);

export const createStripeProduct = async (item: StripeProductType) => {
  try {
    const res = await stripe.products.create({
      id: item.id,
      name: item.name,
      default_price_data: {
        currency: CURRENCY,
        unit_amount: toUnitAmount(item.price),
      },
    });

    return res;
  } catch (error) {
    console.log(error);
    return error;
  }
};

export const updateStripeProduct = async (item: StripeProductType) => {
  try {
    const product = await stripe.products.retrieve(item.id, {
      expand: ["default_price"],
    });

    await stripe.products.update(item.id, { name: item.name });

    const defaultPrice = product.default_price;
    const currentPriceId =
      typeof defaultPrice === "string"
        ? defaultPrice
        : (defaultPrice?.id ?? null);
    const currentUnitAmount =
      typeof defaultPrice === "object" ? defaultPrice?.unit_amount : null;

    // Stripe price là immutable: đổi giá = tạo price mới + set default + archive price cũ
    if (currentUnitAmount !== toUnitAmount(item.price)) {
      const newPrice = await stripe.prices.create({
        product: item.id,
        currency: CURRENCY,
        unit_amount: toUnitAmount(item.price),
      });

      await stripe.products.update(item.id, {
        default_price: newPrice.id,
      });

      if (currentPriceId) {
        await stripe.prices.update(currentPriceId, { active: false });
      }
    }

    return product;
  } catch (error) {
    // Product có thể chưa được sync (tạo trước khi có subscription) → tạo mới
    if ((error as { code?: string }).code === "resource_missing") {
      return createStripeProduct(item);
    }

    console.log(error);
    return error;
  }
};

export const getStripeProductPrice = async (productId: number) => {
  try {
    const res = await stripe.prices.list({
      product: productId.toString(),
      active: true,
      limit: 1,
    });

    return res.data[0]?.unit_amount;
  } catch (error) {
    console.log(error);
    return error;
  }
};

export const deleteStripeProduct = async (productId: number) => {
  try {
    const res = await stripe.products.del(productId.toString());

    return res;
  } catch {
    // Stripe không xoá được product còn price → archive để ngừng bán
    try {
      const archived = await stripe.products.update(productId.toString(), {
        active: false,
      });

      return archived;
    } catch (archiveError) {
      console.log(archiveError);
      return archiveError;
    }
  }
};
