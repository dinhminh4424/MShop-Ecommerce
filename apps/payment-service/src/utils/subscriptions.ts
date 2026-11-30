import { consumer } from "./kafka.js";
import {
  createStripeProduct,
  deleteStripeProduct,
  updateStripeProduct,
} from "./stripeProduct.js";

export const runKafkaSubscriptions = async () => {
  await consumer.subscribe([
    {
      topicName: "product.created",
      topicHandler: async (message) => {
        const product = message.value;
        console.log("Received message: product.created: ", product);

        await createStripeProduct(product);
      },
    },
    {
      topicName: "product.updated",
      topicHandler: async (message) => {
        const product = message.value;
        console.log("Received message: product.updated: ", product);

        await updateStripeProduct(product);
      },
    },
    {
      topicName: "product.deleted",
      topicHandler: async (message) => {
        const productId = message.value;
        console.log("Received message: product.deleted: ", productId);

        await deleteStripeProduct(productId);
      },
    },
  ]);
};
