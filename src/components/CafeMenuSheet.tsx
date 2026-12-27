"use client";

import React from "react";
import { Coffee, CupSoda, Popcorn, Sparkles, UtensilsCrossed } from "lucide-react";
import { SwipeSheet } from "./SwipeSheet";
import type { SnackItem } from "../../app/cinema-scene";

export interface CafeMenuSheetProps {
  isOpen: boolean;
  onClose: () => void;
  targetSeat: string | null;
  activeItem: SnackItem | null;
  onOrder: (item: SnackItem, label: string) => void;
}

const MENU_ITEMS: Array<{
  id: SnackItem;
  title: string;
  desc: string;
  tag: string;
  icon: React.ReactNode;
}> = [
  {
    id: "popcorn",
    title: "Butter Popcorn",
    desc: "Warm sea-salt kettle batch with chilled cup.",
    tag: "Classic",
    icon: <Popcorn size={17} />,
  },
  {
    id: "latte",
    title: "Iced Latte",
    desc: "Double espresso poured over silky oat milk.",
    tag: "Barista",
    icon: <Coffee size={17} />,
  },
  {
    id: "nachos",
    title: "Cheddar Nachos",
    desc: "Crisp tortilla chips with warm cheese dip.",
    tag: "Savory",
    icon: <UtensilsCrossed size={17} />,
  },
  {
    id: "soda",
    title: "Craft Soda",
    desc: "Chilled citrus cola over crushed ice.",
    tag: "Cold",
    icon: <CupSoda size={17} />,
  },
  {
    id: "combo",
    title: "Premiere Combo",
    desc: "Large popcorn, iced latte, and craft soda.",
    tag: "Popular",
    icon: <Sparkles size={17} />,
  },
];

export function CafeMenuSheet({
  isOpen,
  onClose,
  targetSeat,
  activeItem,
  onOrder,
}: CafeMenuSheetProps) {
  return (
    <SwipeSheet
      isOpen={isOpen}
      onClose={onClose}
      eyebrow="Left Exit · Draft Espresso & Snack Bar"
      title="Intermission Café"
      subtitle={
        targetSeat
          ? `Delivered straight to your recliner tray at Seat ${targetSeat}.`
          : "Pick a snack or coffee to carry back into Hall 01."
      }
    >
      <div className="ed-cafe-grid">
        {MENU_ITEMS.map((item) => {
          const isSelected = activeItem === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`ed-cafe-card ${isSelected ? "is-active" : ""}`}
              onClick={() => {
                onOrder(item.id, item.title);
                onClose();
              }}
            >
              <span className="ed-cafe-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="ed-cafe-copy">
                <strong>{item.title}</strong>
                <span>{item.desc}</span>
              </span>
              <span className="ed-cafe-tag">{isSelected ? "Ready" : item.tag}</span>
            </button>
          );
        })}
      </div>
    </SwipeSheet>
  );
}
