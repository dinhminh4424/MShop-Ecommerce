import mongoose from "mongoose";

let isConnected = false;

export const connectOrderDB = async () => {
  if (isConnected) {
    return;
  }

  if (!process.env.MONGO_URL) {
    throw new Error("MONGO _URL is not defiled in env file! ");
  }

  try {
    await mongoose.connect(process.env.MONGO_URL);

    isConnected = true;

    console.log("CONNECT TO MONGO DB 🎉 !!!!");
  } catch (error) {
    console.log(error);
    throw error;
  }
};
