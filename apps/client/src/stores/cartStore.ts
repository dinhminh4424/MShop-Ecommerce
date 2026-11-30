import { CartStoreActionsType, CartStoreStateType } from "@repo/types";

import { persist, createJSONStorage } from "zustand/middleware";

import { create } from "zustand";

const useCartStore = create<CartStoreStateType & CartStoreActionsType>()(
  persist(
    (set) => ({
      cart: [],
      hasHydrated: false,
      setHasHydrated: (value) =>
        set({
          hasHydrated: value,
        }),

      addToCart: (product) =>
        set((state) => {
          const existingIndex = state.cart.findIndex(
            (p) =>
              p.id === product.id &&
              p.selectedSize === product.selectedSize &&
              p.selectedColor === product.selectedColor,
          );

          if (existingIndex !== -1) {
            const updateCart = [...state.cart];
            const existingItem = updateCart[existingIndex];

            if (existingItem) {
              existingItem.quantity =
                existingItem.quantity + (product.quantity || 1);
            }

            return { cart: updateCart };
          }

          return {
            cart: [
              ...state.cart,
              {
                ...product,
                quantity: product.quantity || 1,
                selectedColor: product.selectedColor,
                selectedSize: product.selectedSize,
              },
            ],
          };
        }),
      removeFromCart: (product) =>
        set((state) => ({
          cart: state.cart.filter(
            (item) =>
              !(
                item.id === product.id &&
                item.selectedColor === product.selectedColor &&
                item.selectedSize === product.selectedSize
              ),
          ),
        })),
      clearCart: () => set({ cart: [] }),
    }),
    {
      name: "cart",

      storage: createJSONStorage(() => localStorage),

      // Chỉ lưu cart vào localStorage
      partialize: (state) => ({
        cart: state.cart,
      }),

      // Sau khi Zustand lấy cart từ localStorage
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

export default useCartStore;
