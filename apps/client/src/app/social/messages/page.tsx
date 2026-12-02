import MessagesView from "@/components/Social/MessagesView";
import { Suspense } from "react";

export const metadata = {
  title: "Tin nhắn cộng đồng",
};

const SocialMessagesPage = () => {
  return (
    <Suspense fallback={null}>
      <MessagesView />
    </Suspense>
  );
};

export default SocialMessagesPage;
