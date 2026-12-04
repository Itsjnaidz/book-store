import { useNetwork } from "../context/NetworkStatusContext.jsx";
import { WifiOffIcon } from "./Icons.jsx";

// Persistent, non-intrusive banner shown whenever navigator.onLine is false.
export default function OfflineBanner() {
  const { online } = useNetwork();
  if (online) return null;
  return (
    <div className="offline-banner" role="status">
      <WifiOffIcon width={18} height={18} />
      <span>You're offline. Showing saved books and your cart.</span>
    </div>
  );
}
