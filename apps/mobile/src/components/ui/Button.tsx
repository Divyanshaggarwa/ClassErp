import { Pressable, Text, ActivityIndicator, View } from "react-native";

type Variant = "primary" | "secondary" | "ghost" | "destructive";

type Props = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
};

const base =
  "h-[52px] px-5 rounded-md items-center justify-center flex-row gap-2";

const variants: Record<Variant, { container: string; label: string }> = {
  primary: {
    container: "bg-primary",
    label: "text-primary-fg font-semibold",
  },
  secondary: {
    container: "bg-surface border border-border",
    label: "text-fg font-semibold",
  },
  ghost: {
    container: "bg-transparent",
    label: "text-primary font-semibold",
  },
  destructive: {
    container: "bg-danger-soft border border-danger",
    label: "text-danger font-semibold",
  },
};

export function Button({
  label,
  onPress,
  variant = "primary",
  loading,
  disabled,
  fullWidth = true,
}: Props) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={isDisabled ? undefined : onPress}
      className={`${base} ${variants[variant].container} ${
        fullWidth ? "w-full" : ""
      } ${isDisabled ? "opacity-60" : ""}`}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === "primary" ? "#FFFFFF" : "#4F46E5"}
        />
      ) : (
        <Text className={variants[variant].label}>{label}</Text>
      )}
    </Pressable>
  );
}