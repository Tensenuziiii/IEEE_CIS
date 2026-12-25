"use client";
import * as React from "react";
import { motion, useMotionValue, useSpring, type HTMLMotionProps } from "motion/react";
import { AppLink } from "@/components/layout/PageTransition";
import { buttonVariants, type ButtonVariantProps } from "@/components/ui/button";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { springs } from "@/lib/motion";
import { cn } from "@/lib/utils";

const MotionLink = motion.create(AppLink);

type Common = ButtonVariantProps & {
  className?: string;
  children: React.ReactNode;
  /** Magnetic: the button drifts toward the pointer while hovered. */
  magnetic?: boolean;
};

type AsButton = Common & Omit<HTMLMotionProps<"button">, "children" | "className"> & { href?: undefined };
type AsLink = Common & { href: string; onClick?: React.MouseEventHandler<HTMLAnchorElement>; "aria-label"?: string; target?: string; rel?: string };

/**
 * Press Cancellation (20): compresses to 0.96 on pointer-down. If the pointer
 * leaves the button bounds before release (or the browser cancels the
 * pointer), the press is cancelled, it springs back and onClick never fires.
 * Keyboard activation (Enter / Space) always works.
 */
export function TactileButton(props: AsButton | AsLink) {
  const { variant, size, className, children, magnetic } = props;
  const reduce = useReducedMotion();
  const [pressed, setPressed] = React.useState(false);
  const cancelled = React.useRef(false);
  const active = React.useRef(false);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, springs.snappy);
  const y = useSpring(my, springs.snappy);

  const inside = (el: Element, e: React.PointerEvent) => {
    const r = el.getBoundingClientRect();
    const pad = 8; // tolerate scale/magnetic shift during a normal click
    return e.clientX >= r.left - pad && e.clientX <= r.right + pad && e.clientY >= r.top - pad && e.clientY <= r.bottom + pad;
  };

  const handlers = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      active.current = true;
      cancelled.current = false;
      setPressed(true);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (magnetic && !reduce && e.pointerType === "mouse") {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - (r.left + r.width / 2)) * 0.18);
        my.set((e.clientY - (r.top + r.height / 2)) * 0.28);
      }
      if (active.current && !inside(e.currentTarget, e)) {
        cancelled.current = true;
        active.current = false;
        setPressed(false);
      }
    },
    onPointerUp: () => {
      active.current = false;
      setPressed(false);
    },
    onPointerCancel: () => {
      cancelled.current = true;
      active.current = false;
      setPressed(false);
    },
    onPointerLeave: () => {
      mx.set(0);
      my.set(0);
      if (active.current) {
        cancelled.current = true;
        active.current = false;
        setPressed(false);
      }
    },
  };

  const guardClick = <E extends React.MouseEvent>(e: E, cb?: (e: E) => void) => {
    if (cancelled.current && e.detail !== 0) {
      e.preventDefault();
      e.stopPropagation();
      cancelled.current = false;
      return;
    }
    cb?.(e);
  };

  const motionStyle = { x: magnetic ? x : 0, y: magnetic ? y : 0 };
  const animate = { scale: pressed && !reduce ? 0.96 : 1 };
  const classes = cn(buttonVariants({ variant, size }), className);

  if ("href" in props && props.href !== undefined) {
    const { href, onClick, target, rel } = props;
    return (
      <MotionLink
        href={href}
        target={target}
        rel={rel}
        aria-label={props["aria-label"]}
        className={classes}
        style={motionStyle}
        animate={animate}
        transition={springs.snappy}
        {...handlers}
        onClick={(e: React.MouseEvent<HTMLAnchorElement>) => guardClick(e, onClick)}
        draggable={false}
      >
        {children}
      </MotionLink>
    );
  }

  const {
    variant: _v, size: _s, className: _c, children: _ch, magnetic: _m, onClick, type, style, ...rest
  } = props as AsButton;
  return (
    <motion.button
      type={type ?? "button"}
      className={classes}
      style={{ ...motionStyle, ...(style as object) }}
      animate={animate}
      transition={springs.snappy}
      {...rest}
      {...handlers}
      onClick={(e) => guardClick(e, onClick as ((e: React.MouseEvent<HTMLButtonElement>) => void) | undefined)}
    >
      {children}
    </motion.button>
  );
}
