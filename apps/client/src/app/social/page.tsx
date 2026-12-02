import SocialFeed from "@/components/Social/SocialFeed";
import { Suspense } from "react";

export const metadata = {
  title: "Cộng đồng",
  description:
    "Bảng tin cộng đồng M. Store: chia sẻ cảm nhận, sản phẩm yêu thích và nhắn tin với người mua khác.",
};

const SocialPage = () => {
  return (
    // useSearchParams (chia sẻ sản phẩm) cần Suspense boundary khi render tĩnh
    <Suspense fallback={null}>
      <SocialFeed />
    </Suspense>
  );
};

export default SocialPage;
