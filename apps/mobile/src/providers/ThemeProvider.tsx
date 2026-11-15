import { useEffect, useState, createContext, useContext } from "react";
import { View } from "react-native";
import { useColorScheme, colorScheme as nwScheme, vars } from "nativewind";
import AsyncStorage from "@react-native-async-storage/async-storage";

const lightVars = vars({
  "--color-bg": "#F8FAFC",
  "--color-surface": "#FFFFFF",
  "--color-surface-subtle": "#F1F5F9",
  "--color-border": "#E2E8F0",
  "--color-text": "#0F172A",
  "--color-text-muted": "#475569",
  "--color-primary": "#4F46E5",
  "--color-primary-container": "#4F46E5",
  "--color-primary-text": "#FFFFFF",
  "--color-success": "#16A34A",
  "--color-success-soft": "#DCFCE7",
  "--color-warning": "#D97706",
  "--color-warning-soft": "#FEF3C7",
  "--color-danger": "#DC2626",
  "--color-danger-soft": "#FEE2E2",
});

const darkVars = vars({
  "--color-bg": "#0B1020",
  "--color-surface": "#121935",
  "--color-surface-subtle": "#1A2244",
  "--color-border": "#273056",
  "--color-text": "#E8ECFF",
  "--color-text-muted": "#9AA6D1",
  "--color-primary": "#818CF8",
  "--color-primary-container": "#4F46E5",
  "--color-primary-text": "#0B1020",
  "--color-success": "#4ADE80",
  "--color-success-soft": "#0F2E1D",
  "--color-warning": "#FBBF24",
  "--color-warning-soft": "#33260A",
  "--color-danger": "#F87171",
  "--color-danger-soft": "#3A1212",
});

type Pref = "light" | "dark" | "system";
type Ctx = { pref: Pref; setPref: (p: Pref) => void };
const ThemeCtx = createContext<Ctx>({ pref: "system", setPref: () => {} });
const KEY = "classerp-theme";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [pref, setPrefState] = useState<Pref>("system");
  const { colorScheme } = useColorScheme();

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if (v === "light" || v === "dark" || v === "system") {
        setPrefState(v);
        nwScheme.set(v);
      }
    });
  }, []);

  const setPref = (p: Pref) => {
    setPrefState(p);
    nwScheme.set(p);
    AsyncStorage.setItem(KEY, p);
  };

  return (
    <ThemeCtx.Provider value={{ pref, setPref }}>
      <View style={colorScheme === "dark" ? darkVars : lightVars} className="flex-1 bg-bg">
        {children}
      </View>
    </ThemeCtx.Provider>
  );
}
export const useThemePref = () => useContext(ThemeCtx);