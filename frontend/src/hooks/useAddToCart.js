import { useCallback, useState } from "react";
import { useCart } from "../context/CartContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { friendlyMessage } from "../utils/errors.js";
import { idOf } from "../utils/currency.js";

// Shared "add to cart" behaviour with toast feedback and in-flight id tracking.
export default function useAddToCart() {
  const { addItem } = useCart();
  const { toast } = useToast();
  const [addingId, setAddingId] = useState(null);

  const add = useCallback(
    async (book, quantity = 1) => {
      setAddingId(idOf(book));
      try {
        await addItem(book, quantity);
        toast(`Added "${book.title}" to cart`, "success");
        return true;
      } catch (err) {
        toast(friendlyMessage(err), "error");
        return false;
      } finally {
        setAddingId(null);
      }
    },
    [addItem, toast]
  );
  return { add, addingId };
}
