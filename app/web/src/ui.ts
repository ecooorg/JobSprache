// Three interfaces on trial. They share every screen and all data and differ in these choices and in the
// colours and layout of styles.css (`data-ui`). When one is chosen, the others are deleted here and there.
export interface Ui {
  id: "a" | "b" | "c";
  name: string;
  theme: string;
  nav: [page: string, title: string][];
  /** How the start page is built. */
  home: "next" | "tiles" | "course";
  lessons: "path" | "grid" | "rows";
  /** How a word is practised: recall and rate, choose from four, or understand the dialect. */
  study: "rate" | "choice" | "understand";
}

export const UIS: Ui[] = [
  {
    id: "a",
    name: "Guide",
    theme: "#040a12",
    nav: [["today", "Today"], ["lessons", "Lessons"], ["practice", "Practice"], ["dictionary", "Dictionary"]],
    home: "next",
    lessons: "path",
    study: "rate",
  },
  {
    id: "b",
    name: "Tiles",
    theme: "#eef4f8",
    nav: [["today", "Home"], ["lessons", "Lessons"], ["practice", "Practice"], ["dictionary", "Dictionary"]],
    home: "tiles",
    lessons: "grid",
    study: "choice",
  },
  {
    id: "c",
    name: "Focus",
    theme: "#fffaf2",
    nav: [["today", "Learn"], ["practice", "Talk"], ["dictionary", "Words"]],
    home: "course",
    lessons: "rows",
    study: "understand",
  },
];

/** First lesson of each group in the list of lessons. */
export const GROUPS: [first: number, title: string][] = [
  [1, "Basics"],
  [9, "Work"],
  [14, "Body, home and family"],
  [19, "Food, shopping and clothes"],
  [25, "Weather, travel and nature"],
  [29, "Language and people"],
  [35, "Games, customs and slang"],
];
