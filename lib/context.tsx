"use client";

import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { light, dark } from "./ds";
import { supabase } from "./supabase";
import { translateUI, type UILang } from "./i18n";

export type Role = "farmer" | "buyer" | "seller" | "expert" | "admin";

export type BuyerCategory = "Wholesaler" | "Retailer" | "Restaurant" | "Exporter" | "Dealer" | "Society";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  capabilities?: Role[];
  avatar: string;
  language: string;
  buyerType?: BuyerCategory;
  shopName?: string;
  phone?: string;
  state?: string;
  district?: string;
  village?: string;
  farmSize?: string;
  crops?: string[];
}

interface AuthCtx {
  user: User | null;
  login: (u: User) => void;
  logout: () => void;
  loading: boolean;
}
interface ThemeCtx {
  isDark: boolean;
  toggle: () => void;
  d: typeof light;
  uiLang: UILang;
  setUiLang: (lang: UILang) => void;
  t: (key: string) => string;
}

export const AuthContext = createContext<AuthCtx>({ user: null, login: () => {}, logout: () => {}, loading: true });
export const ThemeContext = createContext<ThemeCtx>({
  isDark: false,
  toggle: () => {},
  d: light,
  uiLang: "English",
  setUiLang: () => {},
  t: (k: string) => k,
});

export const useAuth = () => useContext(AuthContext);
export const useTheme = () => useContext(ThemeContext);

export function Providers({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDark, setIsDark] = useState(false);
  const [uiLang, setUiLangState] = useState<UILang>("English");

  useEffect(() => {
    try {
      const savedLang = window.localStorage.getItem("agriguard_lang") as UILang | null;
      if (savedLang) setUiLangState(savedLang);
    } catch {
      // Ignore storage error
    }
  }, []);

  const setUiLang = (lang: UILang) => {
    setUiLangState(lang);
    try {
      window.localStorage.setItem("agriguard_lang", lang);
    } catch {
      // Ignore storage error
    }
  };

  const t = (key: string) => translateUI(uiLang, key);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      try {
        const stored = window.localStorage.getItem("agriguard_user");
        if (stored) {
          setUser(JSON.parse(stored) as User);
        }
      } catch {
        // Ignore storage read errors
      } finally {
        setLoading(false);
      }
      return;
    }

    let active = true;

    const fetchProfile = async (uid: string, email: string) => {
      try {
        const { data, error } = await client
          .from("profiles")
          .select("*")
          .eq("id", uid)
          .single();
        
        if (error) throw error;
        if (data && active) {
          setUser({
            id: data.id,
            name: data.name || "New Farmer",
            email: data.email || email,
            role: data.role || "farmer",
            buyerType: (data.buyer_type as BuyerCategory) || undefined,
            avatar: data.avatar || "RK",
            language: data.language || "en",
            phone: data.phone || undefined,
            state: data.state || undefined,
            district: data.district || undefined,
            village: data.village || undefined,
            farmSize: data.farm_size || undefined,
            crops: data.crops || undefined,
          });
        }
      } catch (e) {
        console.warn("Could not load user profile. Setting basic details.", e);
        if (active) {
          setUser({
            id: uid,
            name: "Farmer",
            email: email,
            role: "farmer",
            avatar: "RK",
            language: "en",
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    // Check active session on startup
    client.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        fetchProfile(session.user.id, session.user.email || "");
      } else {
        if (active) setLoading(false);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        fetchProfile(session.user.id, session.user.email || "");
      } else {
        if (active) {
          setUser(null);
          setLoading(false);
        }
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = (u: User) => {
    setUser(u);
    try {
      window.localStorage.setItem("agriguard_user", JSON.stringify(u));
    } catch {
      // Ignore storage write errors
    }
  };
  const logout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    try {
      window.localStorage.removeItem("agriguard_user");
    } catch {
      // Ignore storage remove errors
    }
    setUser(null);
  };
  const toggle = () => setIsDark(v => !v);
  const d = isDark ? dark : light;

  return (
    <ThemeContext.Provider value={{ isDark, toggle, d, uiLang, setUiLang, t }}>
      <AuthContext.Provider value={{ user, login, logout, loading }}>
        {children}
      </AuthContext.Provider>
    </ThemeContext.Provider>
  );
}
