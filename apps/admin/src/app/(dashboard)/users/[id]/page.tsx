import { AUTH_SERVICE_URL } from "@/lib/auth-server";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { Progress } from "@/components/ui/progress";
import { Ban, BadgeCheck, Shield, UserRound } from "lucide-react";
import { Sheet, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import EditUser from "@/components/EditUser";
import UserBanToggle from "@/components/UserBanToggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import AppLineChart from "@/components/AppLineChart";
import { getSession } from "@/lib/session";
import { AuthUser } from "@repo/types";

const getData = async (id: string): Promise<AuthUser | null> => {
  try {
    const session = await getSession();

    if (!session) return null;

    const res = await fetch(`${AUTH_SERVICE_URL}/users/${id}`, {
      headers: {
        Authorization: `Bearer ${session.token}`,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      console.log(`auth-service /users/${id} responded with ${res.status}`);

      return null;
    }

    return (await res.json()) as AuthUser;
  } catch (error) {
    console.log("ERROR: ", error);

    return null;
  }
};

/**
 * Các trường có thể điền — dùng để hiển thị % hoàn thiện hồ sơ.
 * `username` và `email` luôn có nên chỉ tính những trường người dùng tự nhập.
 */
const getProfileCompletion = (user: AuthUser): number => {
  const fields = [user.firstName, user.lastName, user.imageUrl];
  const filled = fields.filter((value) => Boolean(value?.trim())).length;

  return Math.round((filled / fields.length) * 100);
};

const SingleUserPage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;
  const data = await getData(id);

  if (!data) {
    return <div>USER NOT FOUND!</div>;
  }

  const displayName =
    [data.firstName, data.lastName].filter(Boolean).join(" ") ||
    data.username ||
    data.email;

  const initials = (data.firstName?.[0] ?? data.email[0] ?? "U").toUpperCase();

  return (
    <div className="">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Dashboard</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink href="/users">Users</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{displayName}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      {/* CONTAINER */}
      <div className="mt-4 flex flex-col xl:flex-row gap-8">
        {/* LEFT */}
        <div className="w-full xl:w-1/3 space-y-6">
          {/* USER BADGES CONTAINER */}
          <div className="bg-primary-foreground p-4 rounded-lg">
            <h1 className="text-xl font-semibold">User Badges</h1>
            <div className="flex gap-4 mt-4">
              <HoverCard>
                <HoverCardTrigger>
                  <BadgeCheck
                    size={36}
                    className="rounded-full bg-primary/10 text-primary border border-primary/30 p-2"
                  />
                </HoverCardTrigger>
                <HoverCardContent>
                  <h1 className="font-bold mb-2">
                    {data.imageUrl ? "Profile complete" : "No avatar"}
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    {data.imageUrl
                      ? "This user has uploaded an avatar."
                      : "This user has not uploaded an avatar yet."}
                  </p>
                </HoverCardContent>
              </HoverCard>
              <HoverCard>
                <HoverCardTrigger>
                  <Shield
                    size={36}
                    className="rounded-full bg-secondary text-secondary-foreground border border-border p-2"
                  />
                </HoverCardTrigger>
                <HoverCardContent>
                  <h1 className="font-bold mb-2">
                    {data.role === "admin" ? "Admin" : "Customer"}
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    {data.role === "admin"
                      ? "Admin users have access to all features and can manage users."
                      : "Customer accounts can shop and track their own orders."}
                  </p>
                </HoverCardContent>
              </HoverCard>
              <HoverCard>
                <HoverCardTrigger>
                  <Ban
                    size={36}
                    className="rounded-full bg-destructive/10 text-destructive border border-destructive/30 p-2"
                  />
                </HoverCardTrigger>
                <HoverCardContent>
                  <h1 className="font-bold mb-2">
                    {data.banned ? "Banned" : "Active"}
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    {data.banned
                      ? "This account is banned and cannot sign in."
                      : "This account can sign in normally."}
                  </p>
                </HoverCardContent>
              </HoverCard>
            </div>
          </div>
          {/* USER CARD CONTAINER */}
          <div className="bg-primary-foreground p-4 rounded-lg space-y-2">
            <div className="flex items-center gap-3">
              <Avatar className="size-14">
                <AvatarImage
                  src={data.imageUrl || undefined}
                  alt={displayName}
                />
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <h1 className="text-xl font-semibold truncate">
                  {displayName}
                </h1>
                <p className="text-sm text-muted-foreground truncate">
                  @{data.username}
                </p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">{data.email}</p>
          </div>
          {/* INFORMATION CONTAINER */}
          <div className="bg-primary-foreground p-4 rounded-lg">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-xl font-semibold">User Information</h1>
              <div className="flex items-center gap-2">
                <UserBanToggle user={data} />
                <Sheet>
                  <SheetTrigger asChild>
                    <Button>Edit User</Button>
                  </SheetTrigger>
                  <EditUser user={data} />
                </Sheet>
              </div>
            </div>
            <div className="space-y-4 mt-4">
              <div className="flex flex-col gap-2 mb-8">
                <p className="text-sm text-muted-foreground">
                  Profile completion
                </p>
                <Progress value={getProfileCompletion(data)} />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold">Name:</span>
                <span>{displayName}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold">Email:</span>
                <span>{data.email || "-"}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold">Username:</span>
                <span>{data.username || "-"}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold">Role:</span>
                <Badge
                  variant={data.role === "admin" ? "default" : "secondary"}
                >
                  <UserRound className="h-3 w-3 mr-1" />
                  {data.role}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold">Status:</span>
                <Badge variant={data.banned ? "destructive" : "secondary"}>
                  {data.banned ? "Banned" : "Active"}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold">Avatar:</span>
                <span>{data.imageUrl ? "Uploaded" : "Not set"}</span>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              Joined on {new Date(data.createdAt).toLocaleDateString("vi-VN")}
            </p>
          </div>
        </div>
        {/* RIGHT */}
        <div className="w-full xl:w-2/3 space-y-6">
          {/* CHART CONTAINER */}
          <div className="bg-primary-foreground p-4 rounded-lg">
            <h1 className="text-xl font-semibold">User Activity</h1>
            <AppLineChart />
          </div>
        </div>
      </div>
    </div>
  );
};

export default SingleUserPage;
