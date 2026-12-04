import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { cartApi } from "../api/endpoints.js";
import { useAuth } from "./AuthContext.jsx";
import { idOf } from "../utils/currency.js";

// Signed-in users: the cart lives on the server (/api/v1/cart) and updates are OPTIMISTIC
// (rolled back if the server rejects them). Guests: a local list that is merged into the
// server cart at login. Prices/stock shown here are display only; the server recalculates.
const CartContext = createContext(null);
const GUEST_KEY = "bookstore_guest_cart";
const CACHE_KEY = "bookstore_cart_cache";

const empty = { items: [], subtotal: 0, itemCount: 0 };

const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
};

function recalc(items) {
  const withTotals = items.map((i) => ({ ...i, lineTotal: i.book.price * i.quantity }));
  return {
    items: withTotals,
    subtotal: withTotals.filter((i) => i.available !== false).reduce((s, i) => s + i.lineTotal, 0),
    itemCount: withTotals.filter((i) => i.available !== false).reduce((s, i) => s + i.quantity, 0),
  };
}

const toCartBook = (b) => ({
  id: idOf(b), title: b.title, author: b.author, price: b.price, imageUrl: b.imageUrl || "", stock: b.stock, isActive: true,
});

export function CartProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [cart, setCart] = useState(() => recalc(load(GUEST_KEY, [])));
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const cartRef = useRef(cart);
  cartRef.current = cart;

  const guestMode = !isAuthenticated;

  // Load the cart whenever the signed-in user changes (merging any guest items first).
  useEffect(() => {
    const controller = new AbortController();
    if (!isAuthenticated) {
      setCart(recalc(load(GUEST_KEY, [])));
      return undefined;
    }
    (async () => {
      setLoading(true);
      try {
        const guest = load(GUEST_KEY, []);
        for (const g of guest) {
          try { await cartApi.add(g.book.id, g.quantity); } catch { /* skip items that can't be added */ }
        }
        if (guest.length) save(GUEST_KEY, []);
        const { data } = await cartApi.get(controller.signal);
        setCart(data);
        save(CACHE_KEY, data);
      } catch (err) {
        if (err.name !== "AbortError") setCart(load(CACHE_KEY, empty)); // offline: last known cart
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [isAuthenticated, user?.id]);

  const commit = (next) => {
    setCart(next);
    if (guestMode) save(GUEST_KEY, next.items.map((i) => ({ book: i.book, quantity: i.quantity })));
    else save(CACHE_KEY, next);
  };

  // Optimistic update: apply locally, call the API, then replace with the server's truth.
  const mutate = useCallback(
    async (optimistic, apiCall) => {
      const previous = cartRef.current;
      commit(optimistic);
      if (guestMode) return;
      setSyncing(true);
      try {
        const { data } = await apiCall();
        if (data) commit(data);
        else commit(empty);
      } catch (err) {
        commit(previous); // rollback
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [guestMode]
  );

  const addItem = useCallback(
    (book, quantity = 1) => {
      const id = idOf(book);
      const items = cartRef.current.items;
      const existing = items.find((i) => i.book.id === id);
      const newQty = (existing ? existing.quantity : 0) + quantity;
      if (guestMode && newQty > book.stock) {
        return Promise.reject(Object.assign(new Error(`Only ${book.stock} in stock`), { code: "INSUFFICIENT_STOCK" }));
      }
      const nextItems = existing
        ? items.map((i) => (i.book.id === id ? { ...i, quantity: newQty } : i))
        : [...items, { book: toCartBook(book), quantity: newQty, available: true }];
      return mutate(recalc(nextItems), () => cartApi.add(id, quantity));
    },
    [guestMode, mutate]
  );

  const setQuantity = useCallback(
    (bookId, quantity) => {
      const items = cartRef.current.items.map((i) => (i.book.id === bookId ? { ...i, quantity } : i));
      return mutate(recalc(items), () => cartApi.update(bookId, quantity));
    },
    [mutate]
  );

  const removeItem = useCallback(
    (bookId) =>
      mutate(recalc(cartRef.current.items.filter((i) => i.book.id !== bookId)), () => cartApi.remove(bookId)),
    [mutate]
  );

  const clear = useCallback(() => mutate(empty, () => cartApi.clear()), [mutate]);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) return;
    const { data } = await cartApi.get();
    commit(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const value = useMemo(
    () => ({ cart, loading, syncing, guestMode, addItem, setQuantity, removeItem, clear, refresh }),
    [cart, loading, syncing, guestMode, addItem, setQuantity, removeItem, clear, refresh]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
