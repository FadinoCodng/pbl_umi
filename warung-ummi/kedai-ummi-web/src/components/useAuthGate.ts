import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useStore } from "../data/store";
import { useToast } from "./Toast";

/**
 * Tamu boleh melihat menu, tetapi aksi seperti keranjang dan checkout harus
 * lewat login. Hook ini mengarahkan tamu ke halaman masuk lalu kembali ke
 * halaman asal setelah berhasil masuk.
 */
export function useAuthGate() {
  const { currentUser } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(
    (
      message = "Masuk dulu untuk memesan ya.",
      nextOverride?: string,
    ): boolean => {
      if (currentUser) return true;
      const next =
        nextOverride ??
        `${location.pathname}${location.search}${location.hash}`;
      toast(message);
      navigate(`/login?next=${encodeURIComponent(next)}`);
      return false;
    },
    [
      currentUser,
      location.hash,
      location.pathname,
      location.search,
      navigate,
      toast,
    ],
  );
}
