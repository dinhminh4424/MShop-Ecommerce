import { Kafka } from "kafkajs";

// Only port 9094 is published by docker-compose.yml (127.0.0.1:9094:9094).
// Listing unused brokers here makes KafkaJS retry dead seeds on every reconnect.
const DEFAULT_BROKERS = ["localhost:9094"];

const resolveBrokers = () => {
  const brokers = (process.env.KAFKA_BROKERS ?? "")
    .split(",")
    .map((broker) => broker.trim())
    .filter(Boolean);

  return brokers.length > 0 ? brokers : DEFAULT_BROKERS;
};

export const createKafkaClient = (clientId: string) => {
  return new Kafka({
    clientId,
    brokers: resolveBrokers(),
  });
};
