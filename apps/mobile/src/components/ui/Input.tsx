import { forwardRef } from "react";
import { TextInput, Text, View, TextInputProps } from "react-native";

type Props = TextInputProps & {
  label: string;
  hint?: string;
  error?: string | null;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
};

export const Input = forwardRef<React.ComponentRef<typeof TextInput>, Props>(function Input(
  { label, hint, error, leftIcon, rightSlot, style, ...rest },
  ref,
) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-fg">{label}</Text>
      <View
        className={`flex-row items-center bg-surface-2 border rounded-md px-3 ${
          error ? "border-danger" : "border-border"
        }`}
      >
        {leftIcon}
        <TextInput
          ref={ref}
          {...rest}
          placeholderTextColor="#9AA6D1"
          className="flex-1 h-[48px] text-fg text-base"
          style={style}
        />
        {rightSlot}
      </View>
      {error ? (
        <Text className="text-xs text-danger">{error}</Text>
      ) : hint ? (
        <Text className="text-xs text-fg-muted">{hint}</Text>
      ) : null}
    </View>
  );
});