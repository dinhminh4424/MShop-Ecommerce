import { Kafka, Producer } from "kafkajs";
import type { KafkaMessage } from "./types";

export const createProducer = (kafka: Kafka) => {
  const producer: Producer = kafka.producer();

  const connect = async () => {
    await producer.connect();
    console.log("KAFKA PRODUCER CONNECTED");
  };

  // The message is sent as `{ value }`, matching the `message.value` contract
  // expected by the consumers in this repo.
  const send = async (topic: string, message: KafkaMessage) => {
    await producer.send({
      topic,
      messages: [{ value: JSON.stringify(message) }],
    });
  };

  const disconnect = async () => {
    await producer.disconnect();
    console.log("KAFKA PRODUCER DISCONNECTED");
  };

  return { connect, send, disconnect };
};
