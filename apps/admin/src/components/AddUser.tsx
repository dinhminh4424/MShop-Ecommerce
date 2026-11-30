"use client";

import {
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import UserForm from "./UserForm";
import { ScrollArea } from "./ui/scroll-area";

const AddUser = () => {
  return (
    <SheetContent>
      <ScrollArea className="h-screen">
        <div className="px-4 pb-8">
          <SheetHeader>
            <SheetTitle className="mb-4">Add User</SheetTitle>
            <SheetDescription>
              Fill in the information below to create a new user.
            </SheetDescription>
          </SheetHeader>
          <UserForm />
        </div>
      </ScrollArea>
    </SheetContent>
  );
};

export default AddUser;
