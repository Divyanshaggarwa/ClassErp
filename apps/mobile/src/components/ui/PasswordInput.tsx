import { useState } from "react";
import { Pressable, Text } from "react-native";
import { Input } from "./Input";

type Props = Omit<React.ComponentProps<typeof Input>, "rightSlot"> & {
  secureTextEntry?: boolean;
};

export function PasswordInput(props: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      {...props}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      rightSlot={
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={visible ? "Hide password" : "Show password"}
          className="pl-2 py-3"
        >
          <Text className="text-xs font-semibold text-primary">
            {visible ? "HIDE" : "SHOW"}
          </Text>
        </Pressable>
      }
    />
  );
}