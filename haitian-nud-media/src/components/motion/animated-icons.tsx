import { lazy, Suspense, type ReactNode } from "react";
import {
  Bookmark,
  CheckCircle2,
  Download,
  Heart,
  Loader2,
  Lock,
  Settings,
  Share2,
} from "lucide-react";
import heart from "react-useanimations/lib/heart";
import bookmark from "react-useanimations/lib/bookmark";
import settings2 from "react-useanimations/lib/settings2";
import download from "react-useanimations/lib/download";
import share from "react-useanimations/lib/share";
import lock from "react-useanimations/lib/lock";
import loading from "react-useanimations/lib/loading";
import checkCircle from "react-useanimations/lib/checkCircle";

// Lazy-load lottie-web + react-useanimations so the ~300KB Lottie runtime
// streams asynchronously without blocking First Contentful Paint.
const LazyUseAnimations = lazy(() => import("react-useanimations"));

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

function LottieShell({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  return <Suspense fallback={fallback}>{children}</Suspense>;
}

/**
 * Animated Heart micro-icon powered by useAnimations (Lottie).
 * Renders an instant crisp SVG fallback while the Lottie runtime streams in.
 */
export function AnimatedHeartIcon({
  active,
  size = 20,
  strokeColor,
  fillColor = "#F43F5E",
  className,
}: ToggleIconProps) {
  const color = strokeColor ?? (active ? fillColor : "currentColor");
  return (
    <LottieShell
      fallback={
        <Heart
          width={size}
          height={size}
          className={className}
          style={{ color }}
          fill={active ? fillColor : "none"}
          aria-hidden="true"
        />
      }
    >
      <LazyUseAnimations
        animation={heart}
        interaction="click-toggle"
        active={active}
        size={size}
        strokeColor={color}
        fillColor={fillColor}
        speed={1.6}
        className={className}
        aria-hidden="true"
      />
    </LottieShell>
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
  const color = strokeColor ?? (active ? fillColor : "currentColor");
  return (
    <LottieShell
      fallback={
        <Bookmark
          width={size}
          height={size}
          className={className}
          style={{ color }}
          fill={active ? fillColor : "none"}
          aria-hidden="true"
        />
      }
    >
      <LazyUseAnimations
        animation={bookmark}
        interaction="click-toggle"
        active={active}
        size={size}
        strokeColor={color}
        fillColor={fillColor}
        speed={1.6}
        className={className}
        aria-hidden="true"
      />
    </LottieShell>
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
    <LottieShell
      fallback={
        <Settings
          width={size}
          height={size}
          className={className}
          style={{ color: strokeColor }}
          aria-hidden="true"
        />
      }
    >
      <LazyUseAnimations
        animation={settings2}
        interaction={interaction}
        size={size}
        strokeColor={strokeColor}
        speed={1.5}
        className={className}
        aria-hidden="true"
      />
    </LottieShell>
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
    <LottieShell
      fallback={
        <Download
          width={size}
          height={size}
          className={className}
          style={{ color: strokeColor }}
          aria-hidden="true"
        />
      }
    >
      <LazyUseAnimations
        animation={download}
        interaction={interaction}
        size={size}
        strokeColor={strokeColor}
        speed={1.4}
        className={className}
        aria-hidden="true"
      />
    </LottieShell>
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
    <LottieShell
      fallback={
        <Share2
          width={size}
          height={size}
          className={className}
          style={{ color: strokeColor }}
          aria-hidden="true"
        />
      }
    >
      <LazyUseAnimations
        animation={share}
        interaction={interaction}
        size={size}
        strokeColor={strokeColor}
        speed={1.4}
        className={className}
        aria-hidden="true"
      />
    </LottieShell>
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
    <LottieShell
      fallback={
        <Lock
          width={size}
          height={size}
          className={className}
          style={{ color: strokeColor }}
          aria-hidden="true"
        />
      }
    >
      <LazyUseAnimations
        animation={lock}
        interaction="click-toggle"
        active={active}
        size={size}
        strokeColor={strokeColor}
        speed={1.4}
        className={className}
        aria-hidden="true"
      />
    </LottieShell>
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
    <LottieShell
      fallback={
        <Loader2
          width={size}
          height={size}
          className={className ? `${className} animate-spin` : "animate-spin"}
          style={{ color: strokeColor }}
          aria-hidden="true"
        />
      }
    >
      <LazyUseAnimations
        animation={loading}
        interaction="loop"
        size={size}
        strokeColor={strokeColor}
        className={className}
        aria-hidden="true"
      />
    </LottieShell>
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
    <LottieShell
      fallback={
        <CheckCircle2
          width={size}
          height={size}
          className={className}
          style={{ color: strokeColor }}
          aria-hidden="true"
        />
      }
    >
      <LazyUseAnimations
        animation={checkCircle}
        interaction="click-replay"
        autoplay
        loop={false}
        size={size}
        strokeColor={strokeColor}
        className={className}
        aria-hidden="true"
      />
    </LottieShell>
  );
}
