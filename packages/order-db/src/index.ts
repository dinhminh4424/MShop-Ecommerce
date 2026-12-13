export { Order, type OrderSchemaType } from "./order-model";
export {
  ORDER_STATUSES,
  ORDER_STATUS_TRANSITIONS,
  canTransitionOrderStatus,
  isOrderStatus,
  isTerminalOrderStatus,
  transitionOrderStatus,
  type OrderStatus,
  type OrderStatusTransitionResult,
} from "./order-status";
export {
  FULFILLMENT_STATUSES,
  FULFILLMENT_TRANSITIONS,
  canTransitionFulfillmentStatus,
  fulfillmentAfterRefund,
  isFulfillmentStatus,
  isTerminalFulfillmentStatus,
  normalizeFulfillmentStatus,
  transitionFulfillmentStatus,
  type FulfillmentStatus,
  type FulfillmentTransitionResult,
} from "./order-fulfillment-status";
export {
  Voucher,
  VoucherDiscountTypes,
  type VoucherSchemaType,
} from "./voucher-model";
export {
  VoucherRedemption,
  VoucherRedemptionStatuses,
  type VoucherRedemptionSchemaType,
} from "./voucher-redemption-model";

export { connectOrderDB } from "./connection";
