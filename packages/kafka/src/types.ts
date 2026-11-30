/**
 * Payload shape used on the wire. Producers always send `{ value }` and
 * consumers always receive it back, so `message.value` is the actual data.
 */
export type KafkaMessage<T = any> = {
  value: T;
};

export type TopicHandler<T = any> = (
  message: KafkaMessage<T>,
) => Promise<void> | void;

export type Subscription<T = any> = {
  topicName: string;
  topicHandler: TopicHandler<T>;
};

export type ConsumerOptions = {
  fromBeginning?: boolean;
  /** Create the missing topics on startup so the consumer never crashes on UNKNOWN_TOPIC_OR_PARTITION. */
  ensureTopics?: boolean;
  numPartitions?: number;
  replicationFactor?: number;
};
