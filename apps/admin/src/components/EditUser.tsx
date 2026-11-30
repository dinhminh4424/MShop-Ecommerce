"use client";

import {
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { AuthUser } from "@repo/types";
import UserEditForm from "./UserEditForm";
import { ScrollArea } from "./ui/scroll-area";

type EditUserProps = {
  user: AuthUser;
  onSuccess?: () => void;
};

const EditUser = ({ user, onSuccess }: EditUserProps) => {
  return (
    <SheetContent>
      <ScrollArea className="h-screen">
        <div className="px-4 pb-8">
          <SheetHeader>
            <SheetTitle className="mb-4">Edit User</SheetTitle>
            <SheetDescription>
              {`Update the profile, role and access of "${user.username}".`}
            </SheetDescription>
          </SheetHeader>
          <UserEditForm user={user} onSuccess={onSuccess} />
        </div>
      </ScrollArea>
    </SheetContent>
  );
};

export default EditUser;
