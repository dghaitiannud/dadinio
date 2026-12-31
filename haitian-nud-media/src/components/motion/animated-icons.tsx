import UseAnimations from "react-useanimations";
import heart from "react-useanimations/lib/heart";
import bookmark from "react-useanimations/lib/bookmark";
import settings2 from "react-useanimations/lib/settings2";
import download from "react-useanimations/lib/download";
import share from "react-useanimations/lib/share";
import lock from "react-useanimations/lib/lock";
import loading from "react-useanimations/lib/loading";
import checkCircle from "react-useanimations/lib/checkCircle";

interface ToggleIconProps {
  active: boolean;
  size?: number;
  strokeColor?: string;
  fillColor?: string;
  className?: string;
}

interface ActionIconProps {
  size?: number;
  strokeColor?: string;
  className?: string;
  interaction?: "hover" | "click-replay" | "loop";
}

/**
 * Animated Heart micro-icon powered by useAnimations (Lottie).
 * Respects prefers-reduced-motion automatically via react-useanimations v3.
 */
export function AnimatedHeartIcon({
  active,
  size = 20,
  strokeColor,
  fillColor = "#F43F5E",
  className,
}: ToggleIconProps) {
  return (
    <UseAnimations
      animation={heart}
      interaction="click-toggle"
      active={active}
      size={size}
      strokeColor={strokeColor ?? (active ? fillColor : "currentColor")}
      fillColor={fillColor}
      speed={1.6}
      className={className}
      aria-hidden="true"
    />
  );
}

/**
 * Animated Bookmark micro-icon powered by useAnimations (Lottie).
 */
export function AnimatedBookmarkIcon({
  active,
  size = 20,
  strokeColor,
  fillColor = "#F5C451",
  className,
}: ToggleIconProps) {
  return (
    <UseAnimations
      animation={bookmark}
      interaction="click-toggle"
      active={active}
      size={size}
      strokeColor={strokeColor ?? (active ? fillColor : "currentColor")}
      fillColor={fillColor}
      speed={1.6}
      className={className}
      aria-hidden="true"
    />
  );
}

/**
 * Animated Settings gear icon for video player settings & account actions.
 */
export function AnimatedSettingsIcon({
  size = 18,
  strokeColor = "currentColor",
  className,
  interaction = "hover",
}: ActionIconProps) {
  return (
    <UseAnimations
      animation={settings2}
      interaction={interaction}
      size={size}
      strokeColor={strokeColor}
      speed={1.5}
      className={className}
      aria-hidden="true"
    />
  );
}

/**
 * Animated Download icon.
 */
export function AnimatedDownloadIcon({
  size = 18,
  strokeColor = "currentColor",
  className,
  interaction = "hover",
}: ActionIconProps) {
  return (
    <UseAnimations
      animation={download}
      interaction={interaction}
      size={size}
      strokeColor={strokeColor}
      speed={1.4}
      className={className}
      aria-hidden="true"
    />
  );
}

/**
 * Animated Share icon.
 */
export function AnimatedShareIcon({
  size = 18,
  strokeColor = "currentColor",
  className,
  interaction = "hover",
}: ActionIconProps) {
  return (
    <UseAnimations
      animation={share}
      interaction={interaction}
      size={size}
      strokeColor={strokeColor}
      speed={1.4}
      className={className}
      aria-hidden="true"
    />
  );
}

/**
 * Animated Lock icon for VIP-gated elements.
 */
export function AnimatedLockIcon({
  active = false,
  size = 18,
  strokeColor = "currentColor",
  className,
}: Partial<ToggleIconProps>) {
  return (
    <UseAnimations
      animation={lock}
      interaction="click-toggle"
      active={active}
      size={size}
      strokeColor={strokeColor}
      speed={1.4}
      className={className}
      aria-hidden="true"
    />
  );
}

/**
 * Animated Loading spinner icon.
 */
export function AnimatedLoadingIcon({
  size = 20,
  strokeColor = "currentColor",
  className,
}: Omit<ActionIconProps, "interaction">) {
  return (
    <UseAnimations
      animation={loading}
      interaction="loop"
      size={size}
      strokeColor={strokeColor}
      className={className}
      aria-hidden="true"
    />
  );
}

/**
 * Animated CheckCircle confirmation icon.
 */
export function AnimatedCheckCircleIcon({
  size = 24,
  strokeColor = "#10B981",
  className,
}: Omit<ActionIconProps, "interaction">) {
  return (
    <UseAnimations
      animation={checkCircle}
      interaction="click-replay"
      autoplay
      loop={false}
      size={size}
      strokeColor={strokeColor}
      className={className}
      aria-hidden="true"
    />
  );
}
