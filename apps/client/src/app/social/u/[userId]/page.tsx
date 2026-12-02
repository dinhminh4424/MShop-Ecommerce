import SocialProfileView from "@/components/Social/SocialProfileView";
import { Suspense } from "react";

export const metadata = {
  title: "Hồ sơ cộng đồng",
};

const SocialProfilePage = async ({
  params,
}: {
  params: Promise<{ userId: string }>;
}) => {
  const { userId } = await params;

  return (
    <Suspense fallback={null}>
      <SocialProfileView userId={userId} />
    </Suspense>
  );
};

export default SocialProfilePage;
