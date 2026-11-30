import MessagesClient from "./MessagesClient";

const MessagesPage = () => {
  return (
    <div className="">
      <div className="mb-8 px-4 py-2 bg-secondary rounded-md">
        <h1 className="font-semibold">Customer Messages</h1>
      </div>
      <MessagesClient />
    </div>
  );
};

export default MessagesPage;
