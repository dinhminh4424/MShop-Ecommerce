import { createConsumer, createKafkaClient } from "@repo/kafka";
import sendMail from "./utils/mailer";

const kafka = createKafkaClient("email-service");
const consumer = createConsumer(kafka, "email-service");

const start = async () => {
  try {
    await consumer.connect();

    await consumer.subscribe([
      {
        topicName: "user.created",
        topicHandler: async (message) => {
          const { email, username } = message.value;
          if (email) {
            await sendMail({
              email: email,
              subject: "Welcome to E-commerce App ",
              text: `Welcome ${username}. You account been created!`,
            });
          }
        },
      },
      {
        topicName: "order.created",
        topicHandler: async (message) => {
          const { email, amount, status } = message.value;
          if (email) {
            await sendMail({
              email: email,
              subject: "Order has been created! ",
              text: `Hello! You order: Amount: ${amount} , Status: ${status}`,
            });
          }
        },
      },
    ]);

    await consumer.run();
  } catch (error) {
    console.log("ERROR: ", error);
    process.exit(1);
  }
};

start();
