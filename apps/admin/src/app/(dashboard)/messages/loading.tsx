import { ChatLoading } from "@/components/RouteLoading";
import { Skeleton } from "@/components/ui/skeleton";

export default function MessagesLoadingPage() {
  return (
    <div>
      <div className="mb-8 px-4 py-2 bg-secondary rounded-md">
        <Skeleton className="h-5 w-48" />
      </div>
      <ChatLoading />
    </div>
  );
}
