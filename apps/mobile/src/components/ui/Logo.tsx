import { View, Text } from "react-native";
import Svg, { Path } from "react-native-svg";

export function Logo({
  isWhite = false,
  className = "w-9 h-9",
  subtitle = "University Attendance",
}: {
  isWhite?: boolean;
  className?: string;
  subtitle?: string;
}) {
  return (
    <View className="flex-row items-center gap-3">
      <View className={`${className} rounded-xl items-center justify-center shadow-sm ${isWhite ? 'bg-white' : 'bg-primary'}`}>
        <Svg viewBox="0 0 24 24" fill="none" width="60%" height="60%">
          <Path d="M12 3L1 9L5 11.18V17.18L12 21L19 17.18V11.18L21 10.09V17H23V9L12 3ZM18.82 9L12 12.72L5.18 9L12 5.28L18.82 9ZM17 15.99L12 18.72L7 15.99V12.27L12 15L17 12.27V15.99Z" fill={isWhite ? "#4F46E5" : "white"} />
        </Svg>
      </View>
      <View className="flex-col">
        <Text className={`text-[22px] font-bold leading-none tracking-tight ${isWhite ? 'text-white' : 'text-text'}`}>ClassERP</Text>
        <Text className={`text-[11px] mt-1 font-medium ${isWhite ? 'text-white/70' : 'text-text-muted'}`}>{subtitle}</Text>
      </View>
    </View>
  );
}