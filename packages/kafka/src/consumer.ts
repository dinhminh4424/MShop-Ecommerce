import { Consumer, Kafka } from "kafkajs";
import type {
  ConsumerOptions,
  KafkaMessage,
  Subscription,
  TopicHandler,
} from "./types";

export const createConsumer = (
  kafka: Kafka,
  groupId: string,
  options: ConsumerOptions = {},
) => {
  const {
    fromBeginning = true,
    ensureTopics = true,
    numPartitions = 1,
    replicationFactor = 1,
  } = options;
  const consumer: Consumer = kafka.consumer({ groupId });

  const handlers = new Map<string, TopicHandler>();
  let isRunning = false;

  const connect = async () => {
    await consumer.connect();
    console.log("KAFKA CONSUMER CONNECTED:", groupId);
  };

  // Subscribing to a topic that does not exist yet fails with
  // UNKNOWN_TOPIC_OR_PARTITION, so the topics are created up front
  // (createTopics is a no-op when they already exist).
  const createTopicsIfMissing = async (topicNames: string[]) => {
    const admin = kafka.admin();
    await admin.connect();

    try {
      const created = await admin.createTopics({
        topics: topicNames.map((topic) => ({
          topic,
          numPartitions,
          replicationFactor,
        })),
        waitForLeaders: true,
      });

      console.log(
        created ? "KAFKA TOPICS CREATED:" : "KAFKA TOPICS ALREADY EXIST:",
        topicNames.join(", "),
      );
    } finally {
      await admin.disconnect();
    }
  };

  const subscribe = async (subscriptions: Subscription[]) => {
    if (isRunning) {
      throw new Error(
        `KAFKA CONSUMER ALREADY RUNNING (${groupId}): subscribe to every topic before calling run()`,
      );
    }

    for (const { topicName, topicHandler } of subscriptions) {
      handlers.set(topicName, topicHandler);
    }

    const topicNames = subscriptions.map(({ topicName }) => topicName);

    if (ensureTopics) {
      await createTopicsIfMissing(topicNames);
    }

    await consumer.subscribe({
      topics: topicNames,
      fromBeginning,
    });
  };

  const run = async () => {
    if (isRunning) {
      console.log("KAFKA CONSUMER ALREADY RUNNING:", groupId);
      return;
    }

    if (handlers.size === 0) {
      console.log(
        "KAFKA CONSUMER HAS NO SUBSCRIPTIONS, SKIPPING RUN:",
        groupId,
      );
      return;
    }

    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        const handler = handlers.get(topic);

        if (!handler) {
          console.log("EMPTY TOPIC CONFIG:", topic);
          return;
        }

        const rawValue = message.value?.toString();

        if (!rawValue) {
          console.log("EMPTY MESSAGE:", topic, partition, message.offset);
          return;
        }

        let payload: KafkaMessage;

        try {
          payload = JSON.parse(rawValue);
        } catch (error) {
          console.error(
            "INVALID JSON MESSAGE:",
            topic,
            partition,
            message.offset,
            error,
          );
          return;
        }

        try {
          // The handler must be awaited, otherwise its rejection escapes this
          // try/catch and the offset is committed before the work is done.
          await handler(payload);
        } catch (error) {
          // Throwing here would make KafkaJS retry the same batch forever and
          // block the partition, so only the current message is skipped.
          console.error(
            "ERROR PROCESSING MESSAGE:",
            topic,
            partition,
            message.offset,
            error,
          );
        }
      },
    });

    isRunning = true;
    console.log("KAFKA CONSUMER RUNNING:", groupId);
  };

  const disconnect = async () => {
    await consumer.disconnect();
    isRunning = false;
    console.log("KAFKA CONSUMER DISCONNECTED:", groupId);
  };

  return { connect, subscribe, run, disconnect };
};
