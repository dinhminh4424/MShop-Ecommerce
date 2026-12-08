import type { Models, FieldInputTypes } from "./prisma/contract.d";

export { db } from "./prisma/db";
export type { Contract } from "./prisma/contract.d";

export type User = Models.public_User;
export type Product = Models.public_Product;
export type Category = Models.public_Category;
export type Review = Models.public_Review;
export type RefreshToken = Models.public_RefreshToken;
export type StockMovement = Models.public_StockMovement;
export type UserInput = FieldInputTypes["public"]["User"];
export type ProductInput = FieldInputTypes["public"]["Product"];
export type CategoryInput = FieldInputTypes["public"]["Category"];
export type ReviewInput = FieldInputTypes["public"]["Review"];
export type RefreshTokenInput = FieldInputTypes["public"]["RefreshToken"];
export type StockMovementInput = FieldInputTypes["public"]["StockMovement"];
