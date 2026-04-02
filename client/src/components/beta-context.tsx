import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { apiRequest } from "@/lib/queryClient";

interface BetaContextValue {
  betaEmail: string | null;
  betaName: string | null;
  agreed: boolean;
  loading: boolean;
  signNda: (name: string, email: string, password?: string) => Promise<void>;
  checkAgreement: (email: string) => Promise<boolean>;
  discountCode: string | null;
}

const BetaContext = createContext<BetaContextValue>({
  betaEmail: null,
  betaName: null,
  agreed: false,
  loading: false,
  signNda: async () => {},
  checkAgreement: async () => false,
  discountCode: null,
});

export function BetaProvider({ children }: { children: ReactNode }) {
  const [betaEmail, setBetaEmail] = useState<string | null>(null);
  const [betaName, setBetaName] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [discountCode, setDiscountCode] = useState<string | null>(null);

  const fetchReward = useCallback(async (email: string) => {
    try {
      const res = await fetch(`/api/beta/my-reward?email=${encodeURIComponent(email)}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.discountCode) setDiscountCode(data.discountCode);
      }
    } catch {}
  }, []);

  const signNda = useCallback(async (name: string, email: string, password?: string) => {
    setLoading(true);
    try {
      await apiRequest("POST", "/api/beta/agree", { testerName: name, testerEmail: email, password: password || "beta123" });
      setBetaEmail(email);
      setBetaName(name);
      setAgreed(true);
      await fetchReward(email);
    } finally {
      setLoading(false);
    }
  }, [fetchReward]);

  const checkAgreement = useCallback(async (email: string): Promise<boolean> => {
    setLoading(true);
    try {
      const res = await fetch(`/api/beta/agreement-check?email=${encodeURIComponent(email)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.agreed) {
          setBetaEmail(email);
          setBetaName(data.agreement?.testerName || null);
          setAgreed(true);
          await fetchReward(email);
          return true;
        }
      }
      return false;
    } finally {
      setLoading(false);
    }
  }, [fetchReward]);

  return (
    <BetaContext.Provider value={{ betaEmail, betaName, agreed, loading, signNda, checkAgreement, discountCode }}>
      {children}
    </BetaContext.Provider>
  );
}

export function useBeta() {
  return useContext(BetaContext);
}
